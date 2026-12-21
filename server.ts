import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  buildPreorderWhatsappMessage,
  buildWhatsappUrl,
  normalizePakistanPhone,
  preorderPrepareSchema,
} from './src/lib/validation';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Read server-only signing key (fallback to ephemeral random key if unset)
const ORDER_SIGNING_SECRET =
  process.env.ORDER_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

// -----------------------------------------------------------------------------
// In-memory rate limiting & duplicate-submission protection
// -----------------------------------------------------------------------------
const ipSubmissions = new Map<string, number[]>();
const recentFingerprints = new Map<string, { ref: string; createdAt: number }>();

const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 12;
const DUPLICATE_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipSubmissions.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    ipSubmissions.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  ipSubmissions.set(ip, timestamps);
  return true;
}

function cleanupExpiredMaps(): void {
  const now = Date.now();
  for (const [key, list] of ipSubmissions.entries()) {
    const active = list.filter((ts) => now - ts < RATE_WINDOW_MS);
    if (active.length === 0) ipSubmissions.delete(key);
    else ipSubmissions.set(key, active);
  }
  for (const [key, entry] of recentFingerprints.entries()) {
    if (now - entry.createdAt > DUPLICATE_COOLDOWN_MS) {
      recentFingerprints.delete(key);
    }
  }
}

setInterval(cleanupExpiredMaps, 5 * 60 * 1000).unref();

function generateOrderReference(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `RFM-${yy}${mm}${dd}-${suffix}`;
}

function generatePreorderId(): string {
  return `rfm_${crypto.randomBytes(10).toString('hex')}`;
}

function generateVoucherCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `RFM10-${suffix}`;
}

function signOrderPayload(payload: string): string {
  return crypto.createHmac('sha256', ORDER_SIGNING_SECRET).update(payload).digest('hex');
}

// -----------------------------------------------------------------------------
// Express App Setup
// -----------------------------------------------------------------------------
async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Server-side validation, spam protection, rate-limiting & reference generation
  // Final price, discount %, and delivery fee enforcement are mathematically verified in Firestore rules.
  app.post('/api/preorders/prepare', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many pre-order attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const parsed = preorderPrepareSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        error: firstIssue?.message || 'Please check your order details and try again.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const data = parsed.data;

    // Silent honeypot check for spam bots
    if (data.websiteTrap && data.websiteTrap.trim().length > 0) {
      res.status(400).json({ error: 'Submission could not be processed.' });
      return;
    }

    const normalizedPhone = normalizePakistanPhone(data.phone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Please enter a valid Pakistani mobile number (e.g. 0300 1234567).',
      });
      return;
    }

    // COD orders cannot claim an online payment perk
    const sanitizedPerk = data.paymentMethod === 'raast' ? data.onlinePerk : 'none';
    const rewardVoucherCode =
      data.paymentMethod === 'raast' && sanitizedPerk === 'voucher_10'
        ? generateVoucherCode()
        : undefined;

    // Duplicate submission protection
    const fingerprintSource = data.idempotencyKey
      ? `idem:${data.idempotencyKey}`
      : `${normalizedPhone}|${data.productId}|${data.quantity}|${data.paymentMethod}|${sanitizedPerk}`;
    const fingerprint = crypto.createHash('sha256').update(fingerprintSource).digest('hex');
    const existing = recentFingerprints.get(fingerprint);
    if (existing && Date.now() - existing.createdAt < DUPLICATE_COOLDOWN_MS) {
      res.status(409).json({
        error: `A matching pre-order (${existing.ref}) was just submitted. Please wait 2 minutes or confirm it on WhatsApp.`,
        duplicateReference: existing.ref,
      });
      return;
    }

    const reference = generateOrderReference();
    const preorderId = generatePreorderId();
    const sig = signOrderPayload(
      `${preorderId}:${reference}:${normalizedPhone}:${data.productId}:${data.quantity}:${data.paymentMethod}:${sanitizedPerk}:${rewardVoucherCode || ''}`,
    );

    recentFingerprints.set(fingerprint, { ref: reference, createdAt: Date.now() });

    res.json({
      preorderId,
      reference,
      normalizedPhone,
      onlinePerk: sanitizedPerk,
      rewardVoucherCode,
      signature: sig,
      whatsappBuilderReady: true,
    });
  });

  // 2. Canonical WhatsApp click-to-chat URL builder
  app.post('/api/preorders/whatsapp-link', (req: Request, res: Response) => {
    const {
      whatsappNumber,
      reference,
      customerName,
      productName,
      quantity,
      totalPkr,
      discountPkr,
      paymentMethod,
      onlinePerk,
      onlinePerkLabel,
      rewardVoucherCode,
      paymentReference,
      city,
    } = req.body ?? {};
    if (
      typeof whatsappNumber !== 'string' ||
      !/^[0-9]{10,15}$/.test(whatsappNumber.replace(/\D/g, '')) ||
      typeof reference !== 'string' ||
      !/^RFM-[0-9]{6}-[A-Z0-9]{6}$/.test(reference)
    ) {
      res.status(400).json({ error: 'Invalid parameters' });
      return;
    }
    const message = buildPreorderWhatsappMessage({
      reference,
      customerName: String(customerName || '').slice(0, 120),
      productName: String(productName || '').slice(0, 120),
      quantity: Math.max(1, Math.min(20, Number(quantity) || 1)),
      totalPkr: Math.max(0, Number(totalPkr) || 0),
      discountPkr: Math.max(0, Number(discountPkr) || 0),
      paymentMethod: paymentMethod === 'raast' ? 'raast' : 'cod',
      onlinePerk: ['voucher_10', 'discount_10', 'free_perfume', 'free_gift'].includes(onlinePerk)
        ? onlinePerk
        : 'none',
      onlinePerkLabel: typeof onlinePerkLabel === 'string' ? onlinePerkLabel.slice(0, 100) : '',
      rewardVoucherCode:
        typeof rewardVoucherCode === 'string' && /^RFM10-[A-Z0-9]{4}$/.test(rewardVoucherCode)
          ? rewardVoucherCode
          : undefined,
      paymentReference: typeof paymentReference === 'string' ? paymentReference.slice(0, 120) : '',
      city: String(city || '').slice(0, 80),
    });
    res.json({
      message,
      whatsappUrl: buildWhatsappUrl(whatsappNumber, message),
    });
  });

  // Vite middleware (dev) or static build serving (prod)
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const clientDir = fs.existsSync(path.join(distDir, 'index.html'))
      ? distDir
      : path.resolve(__dirname, 'dist');
    app.use(express.static(clientDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RE:FORM server running on port ${PORT}`);
  });
}

void startServer();
