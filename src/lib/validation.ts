import { z } from 'zod';
import type { OnlinePerk, PaymentMethod } from '../types';

export function normalizePakistanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('03')) {
    return `+92${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('923')) {
    return `+${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return `+92${digits}`;
  }
  if (digits.length === 13 && digits.startsWith('00923')) {
    return `+${digits.slice(2)}`;
  }
  return null;
}

export function formatPakistanPhoneDisplay(raw: string): string {
  const normalized = normalizePakistanPhone(raw);
  if (!normalized) return raw;
  const local = normalized.slice(3);
  return `+92 ${local.slice(0, 3)} ${local.slice(3, 10)}`;
}

export function isValidPakistanPhone(raw: string): boolean {
  return normalizePakistanPhone(raw) !== null;
}

export function formatPkr(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function buildWhatsappUrl(whatsappDigits: string, message: string): string {
  const cleanDigits = whatsappDigits.replace(/\D/g, '');
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

export function calculateRaastDiscountPkr(params: {
  subtotalPkr: number;
  paymentMethod: PaymentMethod;
  onlinePerk: OnlinePerk;
  discountEnabled?: boolean;
  discountPercent?: number;
}): number {
  if (
    params.paymentMethod !== 'raast' ||
    params.onlinePerk !== 'discount_10' ||
    params.discountEnabled === false
  ) {
    return 0;
  }
  const pct =
    typeof params.discountPercent === 'number' && params.discountPercent >= 0 && params.discountPercent <= 30
      ? params.discountPercent
      : 10;
  return Math.round((params.subtotalPkr * pct) / 100);
}

export function buildPreorderWhatsappMessage(params: {
  reference: string;
  customerName: string;
  productName: string;
  quantity: number;
  totalPkr: number;
  discountPkr?: number;
  paymentMethod: PaymentMethod;
  onlinePerk?: OnlinePerk;
  onlinePerkLabel?: string;
  rewardVoucherCode?: string;
  paymentReference?: string;
  city: string;
}): string {
  const paymentLabel =
    params.paymentMethod === 'raast' ? 'RAAST QR (Online)' : 'Cash on Delivery (COD)';
  const lines = [
    'Hello RE:FORM Team!',
    '',
    'I would like to confirm my pre-order.',
    '',
    `Order Reference: ${params.reference}`,
    `Name: ${params.customerName}`,
    `Product: ${params.productName}`,
    `Quantity: ${params.quantity}`,
    `Payment Method: ${paymentLabel}`,
  ];

  if (params.paymentMethod === 'raast' && params.onlinePerkLabel && params.onlinePerk !== 'none') {
    lines.push(`Selected Online Reward: ${params.onlinePerkLabel}`);
  }
  if (params.paymentMethod === 'raast' && params.rewardVoucherCode) {
    lines.push(`10% Next-Order Voucher Code: ${params.rewardVoucherCode}`);
  }
  if (params.discountPkr && params.discountPkr > 0) {
    lines.push(`Online Discount Applied: -PKR ${Math.round(params.discountPkr).toLocaleString('en-PK')}`);
  }
  if (params.paymentMethod === 'raast' && params.paymentReference) {
    lines.push(`RAAST TID / Ref: ${params.paymentReference}`);
  }

  lines.push(`Total Payable: PKR ${Math.round(params.totalPkr).toLocaleString('en-PK')}`);
  lines.push(`City: ${params.city}`);
  lines.push('');
  if (params.paymentMethod === 'raast') {
    lines.push('I am attaching my RAAST payment screenshot here for verification.');
  }
  lines.push('Please confirm my order and share the next steps.');
  lines.push('');
  lines.push('Thank you!');
  lines.push('RE:FORM Customer');
  return lines.join('\n');
}

export function safeExternalHref(url: string | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '#';
}

export const preorderPrepareSchema = z.object({
  productId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  quantity: z.number().int().min(1).max(20),
  customerName: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z.string().trim().min(10, 'Enter a valid Pakistani mobile number').max(24),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Enter a valid email address',
    }),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  address: z.string().trim().min(10, 'Enter your complete delivery address').max(500),
  paymentMethod: z.enum(['cod', 'raast']),
  onlinePerk: z
    .enum(['none', 'voucher_10', 'discount_10', 'free_perfume', 'free_gift'])
    .default('none'),
  paymentReference: z.string().trim().max(120).optional(),
  campaignCode: z.string().trim().max(64).optional(),
  referralCode: z.string().trim().max(64).optional(),
  termsAccepted: z.literal(true, {
    message: 'Please agree to the pre-order terms and privacy policy',
  }),
  websiteTrap: z.string().optional(),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});
