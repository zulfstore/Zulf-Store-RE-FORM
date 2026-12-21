import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Copy,
  Gift,
  MessageCircle,
  RotateCcw,
  Ticket,
} from 'lucide-react';
import type { ConfirmedOrderSummary, StorefrontSettings } from '../types';
import { getContrastTextForHex } from '../lib/colorExtractor';
import { BRAND_LOGO_URL } from '../lib/defaults';
import { formatPkr } from '../lib/validation';

interface FulfillmentExperienceProps {
  order: ConfirmedOrderSummary;
  settings: StorefrontSettings;
  onClose: () => void;
}

type PackingStage = 'filling' | 'capping' | 'boxing' | 'bagging' | 'ready';

const STAGE_CAPTION: Record<PackingStage, { title: string; subtitle: string }> = {
  filling: {
    title: 'Filling your bottle...',
    subtitle: 'Preparing your fresh first-batch formula.',
  },
  capping: {
    title: 'Sealing the cap tightly...',
    subtitle: 'Checking closure before packing.',
  },
  boxing: {
    title: 'Packing inside your RE:FORM box...',
    subtitle: 'Tucking your bottle safely into matte protective packaging.',
  },
  bagging: {
    title: 'Placing into courier shopper bag...',
    subtitle: 'Branded dispatch bag ready for WhatsApp confirmation.',
  },
  ready: {
    title: 'Tap the shopper bag to confirm on WhatsApp',
    subtitle: 'Opens WhatsApp with your order reference, reward, and details pre-filled.',
  },
};

function getLiquidHex(productName: string): { top: string; bottom: string } {
  const lower = productName.toLowerCase();
  if (lower.includes('moistur') || lower.includes('cream') || lower.includes('lotion')) {
    return { top: '#ECEAE3', bottom: '#CFCBC0' };
  }
  if (lower.includes('serum') || lower.includes('drop')) {
    return { top: '#E2D4BA', bottom: '#B09568' };
  }
  return { top: '#D8DDE0', bottom: '#8E99A2' };
}

export const FulfillmentExperience: React.FC<FulfillmentExperienceProps> = ({
  order,
  settings,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState<PackingStage>(prefersReducedMotion ? 'ready' : 'filling');
  const [cycleKey, setCycleKey] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const accent =
    settings.brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(settings.brandAccentHex)
      ? settings.brandAccentHex
      : '#C4C4C0';
  const accentText = getContrastTextForHex(accent);
  const courierLabel = (settings.courierName || 'RE:FORM EXPRESS').trim();
  const liquid = getLiquidHex(order.productName);

  useEffect(() => {
    if (prefersReducedMotion) {
      setStage('ready');
      return;
    }
    setStage('filling');
    const timers = [
      window.setTimeout(() => setStage('capping'), 1300),
      window.setTimeout(() => setStage('boxing'), 2300),
      window.setTimeout(() => setStage('bagging'), 3500),
      window.setTimeout(() => setStage('ready'), 4700),
    ];
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [cycleKey, prefersReducedMotion]);

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore if clipboard access is unavailable
    }
  }

  function handleReplay() {
    setCycleKey((k) => k + 1);
  }

  const stageIdx = ['filling', 'capping', 'boxing', 'bagging', 'ready'].indexOf(stage);
  const caption = STAGE_CAPTION[stage];

  return (
    <motion.div
      key="fulfillment"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Animated Packing Stage Canvas */}
      <div className="relative rounded-2xl bg-[#141414] text-white p-5 sm:p-6 overflow-hidden border border-white/10">
        {/* Soft accent glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 50% 48%, ${accent}66 0%, transparent 65%)`,
          }}
          aria-hidden="true"
        />

        {/* Progress hairline */}
        <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            {(['filling', 'capping', 'boxing', 'bagging', 'ready'] as PackingStage[]).map(
              (s, idx) => (
                <span
                  key={s}
                  className="h-1 rounded-full transition-all duration-300"
                  style={{
                    width: idx === stageIdx ? 22 : 10,
                    backgroundColor: idx <= stageIdx ? accent : 'rgba(255,255,255,0.2)',
                  }}
                />
              ),
            )}
          </div>
          {stage === 'ready' && !prefersReducedMotion && (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1 text-[11px] text-[#D6D6D2] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Replay</span>
            </button>
          )}
        </div>

        {/* Visual Choreography */}
        <div className="relative z-10 min-h-[250px] sm:min-h-[270px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {/* STAGES 1–2: Filling + Capping */}
            {(stage === 'filling' || stage === 'capping') && (
              <motion.div
                key={`bottle-stage-${cycleKey}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.72, y: 24 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <svg viewBox="0 0 220 260" className="w-[190px] sm:w-[210px] h-auto overflow-visible">
                  <defs>
                    <clipPath id="fulfill-bottle-inner">
                      <rect x="74" y="102" width="72" height="132" rx="14" />
                    </clipPath>
                    <linearGradient id="fulfill-liquid" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={liquid.top} />
                      <stop offset="100%" stopColor={liquid.bottom} />
                    </linearGradient>
                  </defs>

                  {/* Pouring serum / face wash stream */}
                  {stage === 'filling' && (
                    <motion.g
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <motion.rect
                        x="105"
                        y="0"
                        width="10"
                        height="118"
                        rx="5"
                        fill="url(#fulfill-liquid)"
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.3 }}
                        style={{ transformOrigin: '110px 0px' }}
                      />
                      {/* Little droplet highlights */}
                      <motion.circle
                        cx="110"
                        cy="26"
                        r="3"
                        fill="#FFFFFF"
                        opacity="0.7"
                        animate={{ y: [0, 80] }}
                        transition={{ duration: 0.55, repeat: Infinity, ease: 'linear' }}
                      />
                    </motion.g>
                  )}

                  {/* Bottle Neck */}
                  <rect x="92" y="76" width="36" height="22" rx="3" fill="#2B2B2B" stroke="#555" strokeWidth="1" />
                  <rect x="80" y="92" width="60" height="8" rx="3" fill={accent} />

                  {/* Matte Bottle Silhouette */}
                  <path
                    d="M80 98 C66 100 60 112 60 128 L60 226 C60 239 70 248 84 248 L136 248 C150 248 160 239 160 226 L160 128 C160 112 154 100 140 98 Z"
                    fill="#1C1C1C"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.2"
                  />

                  {/* Rising liquid inside the bottle */}
                  <g clipPath="url(#fulfill-bottle-inner)">
                    <rect x="74" y="102" width="72" height="132" fill="#0E0E0E" />
                    <motion.rect
                      x="70"
                      y="108"
                      width="80"
                      height="130"
                      fill="url(#fulfill-liquid)"
                      initial={{ scaleY: 0.08 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: '110px 236px' }}
                    />
                    {/* Minimal label band */}
                    <rect x="74" y="148" width="72" height="54" fill="#121212" opacity="0.94" />
                    <line x1="80" y1="149" x2="140" y2="149" stroke={accent} strokeWidth="1.2" />
                    <clipPath id="fulfill-logo-clip">
                      <rect x="78" y="156" width="64" height="24" />
                    </clipPath>
                    <image
                      href={settings.logoDataUrl || BRAND_LOGO_URL}
                      x={settings.logoDataUrl ? 80 : 65}
                      y={settings.logoDataUrl ? 156 : 123}
                      width={settings.logoDataUrl ? 60 : 90}
                      height={settings.logoDataUrl ? 24 : 90}
                      preserveAspectRatio="xMidYMid meet"
                      clipPath="url(#fulfill-logo-clip)"
                      style={{ mixBlendMode: 'screen', filter: 'brightness(1.1) contrast(1.25)' }}
                    />
                    <text
                      x="110"
                      y="191"
                      textAnchor="middle"
                      fill={accent}
                      fontSize="5.6"
                      letterSpacing="0.8"
                    >
                      {order.paymentMethod === 'raast' && order.onlinePerk !== 'none'
                        ? 'REWARD PENDING VERIFY'
                        : 'PRE-ORDER BATCH'}
                    </text>
                  </g>

                  {/* Descending Cap on 'capping' stage */}
                  <motion.g
                    initial={{ y: -92, opacity: 0 }}
                    animate={
                      stage === 'capping'
                        ? { y: 0, opacity: 1 }
                        : { y: -92, opacity: 0 }
                    }
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  >
                    <rect
                      x="81"
                      y="36"
                      width="58"
                      height="56"
                      rx="11"
                      fill="#222222"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1.2"
                    />
                    <rect x="83" y="86" width="54" height="3.5" rx="2" fill={accent} />
                  </motion.g>
                </svg>
              </motion.div>
            )}

            {/* STAGE 3: Boxing */}
            {stage === 'boxing' && (
              <motion.div
                key={`boxing-stage-${cycleKey}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: 36, scale: 0.7 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <svg viewBox="0 0 240 240" className="w-[210px] h-auto overflow-visible">
                  {/* Small bottle dropping into box */}
                  <motion.g
                    initial={{ y: -76 }}
                    animate={{ y: 34 }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <rect x="102" y="42" width="36" height="24" rx="5" fill="#292929" />
                    <rect x="94" y="64" width="52" height="72" rx="10" fill="#181818" stroke={accent} strokeWidth="1" />
                    <text x="120" y="102" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
                      RE:FORM
                    </text>
                  </motion.g>

                  {/* Gift slip peeking in for online orders */}
                  {order.paymentMethod === 'raast' && order.onlinePerk !== 'none' && (
                    <motion.g
                      initial={{ y: -62, x: 24, opacity: 0 }}
                      animate={{ y: 24, x: 24, opacity: 1 }}
                      transition={{ duration: 0.55, delay: 0.15 }}
                    >
                      <rect x="116" y="70" width="28" height="36" rx="4" fill={accent} />
                      <text x="130" y="92" textAnchor="middle" fill={accentText} fontSize="6" fontWeight="800">
                        {order.onlinePerk === 'voucher_10' ? '10%' : 'GIFT'}
                      </text>
                    </motion.g>
                  )}

                  {/* Matte Charcoal RE:FORM Box */}
                  <rect
                    x="56"
                    y="108"
                    width="128"
                    height="104"
                    rx="10"
                    fill="#1E1E1E"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.2"
                  />
                  {/* Accent vertical seal tape */}
                  <rect x="114" y="108" width="12" height="104" fill={accent} opacity="0.82" />
                  <rect x="68" y="140" width="104" height="42" rx="4" fill="#161616" opacity="0.94" />
                  <clipPath id="fulfill-box-logo-clip">
                    <rect x="72" y="143" width="96" height="36" />
                  </clipPath>
                  <image
                    href={settings.logoDataUrl || BRAND_LOGO_URL}
                    x={settings.logoDataUrl ? 76 : 56}
                    y={settings.logoDataUrl ? 145 : 97}
                    width={settings.logoDataUrl ? 88 : 128}
                    height={settings.logoDataUrl ? 32 : 128}
                    preserveAspectRatio="xMidYMid meet"
                    clipPath="url(#fulfill-box-logo-clip)"
                    style={{ mixBlendMode: 'screen', filter: 'brightness(1.1) contrast(1.25)' }}
                  />

                  {/* Left Box Flap Closing */}
                  <motion.rect
                    x="56"
                    y="88"
                    width="64"
                    height="22"
                    rx="3"
                    fill="#2A2A2A"
                    stroke="rgba(255,255,255,0.2)"
                    initial={{ rotate: -48 }}
                    animate={{ rotate: 0 }}
                    transition={{ duration: 0.45, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: '56px 108px' }}
                  />
                  {/* Right Box Flap Closing */}
                  <motion.rect
                    x="120"
                    y="88"
                    width="64"
                    height="22"
                    rx="3"
                    fill="#2A2A2A"
                    stroke="rgba(255,255,255,0.2)"
                    initial={{ rotate: 48 }}
                    animate={{ rotate: 0 }}
                    transition={{ duration: 0.45, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: '184px 108px' }}
                  />
                </svg>
              </motion.div>
            )}

            {/* STAGES 4–5: Bagging + Clickable Courier Shopper Bag */}
            {(stage === 'bagging' || stage === 'ready') && (
              <motion.div
                key={`bag-stage-${cycleKey}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                className="flex flex-col items-center"
              >
                <a
                  href={order.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Tap the courier shopper bag to open WhatsApp and confirm your pre-order"
                  className={`group relative flex flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-4 rounded-3xl p-2 ${
                    stage === 'ready' ? 'cursor-pointer' : 'pointer-events-none'
                  }`}
                  style={{ outlineColor: accent }}
                >
                  {/* Subtle ready pulse halo behind shopper bag */}
                  {stage === 'ready' && (
                    <motion.div
                      animate={{ scale: [0.96, 1.07, 0.96], opacity: [0.3, 0.58, 0.3] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-6 rounded-full blur-2xl pointer-events-none"
                      style={{ backgroundColor: '#16A34A' }}
                      aria-hidden="true"
                    />
                  )}

                  <motion.svg
                    viewBox="0 0 240 250"
                    className="relative z-10 w-[210px] sm:w-[228px] h-auto overflow-visible"
                    animate={
                      stage === 'ready'
                        ? { y: [0, -6, 0] }
                        : { y: 0 }
                    }
                    transition={
                      stage === 'ready'
                        ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                        : undefined
                    }
                    whileHover={stage === 'ready' ? { scale: 1.04 } : undefined}
                    whileTap={stage === 'ready' ? { scale: 0.97 } : undefined}
                  >
                    {/* Box sliding into the courier bag during 'bagging' */}
                    {stage === 'bagging' && (
                      <motion.g
                        initial={{ y: -74, opacity: 1 }}
                        animate={{ y: 26, opacity: 0.2 }}
                        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <rect x="78" y="28" width="84" height="68" rx="8" fill="#1E1E1E" stroke={accent} strokeWidth="1.4" />
                        <text x="120" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" letterSpacing="1.6">
                          RE:FORM
                        </text>
                      </motion.g>
                    )}

                    {/* Shopper Bag Rope Handles */}
                    <path
                      d="M84 78 C84 36 156 36 156 78"
                      fill="none"
                      stroke={accent}
                      strokeWidth="5"
                      strokeLinecap="round"
                    />

                    {/* Shopper / Courier Mailer Bag Body */}
                    <path
                      d="M52 78 L188 78 L198 220 C199 229 191 236 182 236 L58 236 C49 236 41 229 42 220 Z"
                      fill="#F7F7F5"
                      stroke="rgba(255,255,255,0.4)"
                      strokeWidth="1.5"
                    />
                    {/* Subtle bag side crease */}
                    <path d="M52 78 L66 236" stroke="#111111" strokeOpacity="0.06" strokeWidth="2" />
                    <path d="M188 78 L174 236" stroke="#111111" strokeOpacity="0.08" strokeWidth="2" />

                    {/* Top Dispatch Strip */}
                    <path
                      d="M52 78 L188 78 L189 96 L51 96 Z"
                      fill="#111111"
                    />
                    <text
                      x="120"
                      y="90"
                      textAnchor="middle"
                      fill={accent}
                      fontSize="7"
                      fontWeight="700"
                      letterSpacing="2"
                    >
                      DISPATCH READY
                    </text>

                    {/* Courier Logo (Admin-uploaded) or Fallback Courier Name */}
                    {settings.courierLogoDataUrl ? (
                      <image
                        href={settings.courierLogoDataUrl}
                        x="72"
                        y="116"
                        width="96"
                        height="54"
                        preserveAspectRatio="xMidYMid meet"
                      />
                    ) : (
                      <g>
                        <rect x="68" y="120" width="104" height="44" rx="8" fill="#111111" />
                        <text
                          x="120"
                          y="141"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          fontWeight="800"
                          letterSpacing="1.2"
                        >
                          {courierLabel.slice(0, 18).toUpperCase()}
                        </text>
                        <text
                          x="120"
                          y="154"
                          textAnchor="middle"
                          fill={accent}
                          fontSize="6"
                          fontWeight="600"
                          letterSpacing="1.5"
                        >
                          COURIER PARTNER
                        </text>
                      </g>
                    )}

                    {/* Parcel Reference Tag */}
                    <rect x="74" y="182" width="92" height="28" rx="6" fill="#EFEFEC" stroke="#D6D6D2" />
                    <text
                      x="120"
                      y="194"
                      textAnchor="middle"
                      fill="#5C5C5C"
                      fontSize="6"
                      fontWeight="600"
                      letterSpacing="1"
                    >
                      ORDER REF
                    </text>
                    <text
                      x="120"
                      y="204"
                      textAnchor="middle"
                      fill="#111111"
                      fontSize="7.4"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {order.reference}
                    </text>

                    {/* WhatsApp Action Badge on Corner */}
                    {stage === 'ready' && (
                      <g transform="translate(166, 198)">
                        <circle r="19" fill="#16A34A" stroke="#141414" strokeWidth="3" />
                        <path
                          d="M-6 -2 C-6 -6 -2 -9 2 -8 C7 -7 9 -2 7 3 C5 7 0 8 -4 6 L-9 8 L-7 3 C-7 1 -6 -1 -6 -2 Z"
                          fill="#FFFFFF"
                        />
                      </g>
                    )}
                  </motion.svg>

                  {stage === 'ready' && (
                    <span className="relative z-10 mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#16A34A] text-white text-[11px] font-bold tracking-wide shadow-lg group-hover:bg-[#15803D] transition-colors">
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tap Shopper to Open WhatsApp</span>
                    </span>
                  )}
                </a>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Dynamic Stage Caption */}
        <div className="relative z-10 text-center pt-2">
          <p className="font-display text-base font-bold text-white">{caption.title}</p>
          <p className="text-xs text-[#A7A7A7] mt-0.5">{caption.subtitle}</p>
        </div>
      </div>

      {/* Reward Voucher Card (for 10% Next-Order Voucher) */}
      {order.rewardVoucherCode && (
        <div className="p-4 rounded-2xl bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Ticket className="w-5 h-5 mt-0.5 shrink-0" style={{ color: accent }} aria-hidden="true" />
            <div>
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#A7A7A7]">
                10% Off Next-Order Voucher
              </p>
              <p className="font-mono text-lg font-bold tracking-wider" style={{ color: accent }}>
                {order.rewardVoucherCode}
              </p>
              <p className="text-[11px] text-[#D6D6D2]">
                Save this code for your next RE:FORM order (verified after RAAST payment).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void copyText(order.rewardVoucherCode || '', 'voucher')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: accent, color: accentText }}
          >
            {copiedKey === 'voucher' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Free Perfume / Gift Confirmation Strip */}
      {order.paymentMethod === 'raast' &&
        (order.onlinePerk === 'free_perfume' || order.onlinePerk === 'free_gift') && (
          <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#D6D6D2] flex items-center gap-3 text-xs">
            <Gift className="w-5 h-5 text-[#111111] shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#111111]">{order.onlinePerkLabel}</p>
              <p className="text-[#5C5C5C]">
                Reserved for your parcel once our team verifies your RAAST screenshot on WhatsApp.
              </p>
            </div>
          </div>
        )}

      {/* Compact Order Reference Card */}
      <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#E2E2DD] grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-[#5C5C5C]">Order Reference</p>
          <button
            type="button"
            onClick={() => void copyText(order.reference, 'ref')}
            className="mt-0.5 inline-flex items-center gap-1.5 font-mono font-bold text-[#111111] cursor-pointer"
          >
            <span>{order.reference}</span>
            {copiedKey === 'ref' ? (
              <Check className="w-3.5 h-3.5 text-[#15803D]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#5C5C5C]" />
            )}
          </button>
        </div>
        <div className="text-right">
          <p className="text-[#5C5C5C]">Total Payable</p>
          <p className="mt-0.5 font-mono font-bold text-[#111111] tabular-nums">
            {formatPkr(order.totalPkr)}
          </p>
        </div>
        <div className="col-span-2 pt-2 border-t border-[#E2E2DD] flex flex-wrap justify-between gap-2 text-[#5C5C5C]">
          <span>
            {order.productName} × {order.quantity}
          </span>
          <span className="font-medium text-[#111111]">
            {order.paymentMethod === 'raast' ? 'RAAST QR · Payment Pending' : 'Cash on Delivery'}
          </span>
        </div>
      </div>

      {/* Accessible WhatsApp Fallback CTA + Manual Send Reminder */}
      <div className="space-y-2.5">
        <a
          href={order.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-4 px-5 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>SEND ON WHATSAPP TO CONFIRM</span>
        </a>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => void copyText(order.whatsappMessage, 'msg')}
            className="inline-flex items-center gap-1.5 text-[#5C5C5C] hover:text-[#111111] cursor-pointer"
          >
            {copiedKey === 'msg' ? (
              <Check className="w-3.5 h-3.5 text-[#15803D]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedKey === 'msg' ? 'Message copied' : 'Copy WhatsApp message'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="font-medium text-[#5C5C5C] hover:text-[#111111] underline cursor-pointer"
          >
            Back to storefront
          </button>
        </div>

        <p className="text-[11px] text-[#5C5C5C] text-center leading-relaxed">
          WhatsApp opens with your pre-filled order message.{' '}
          {order.paymentMethod === 'raast'
            ? 'Please attach your RAAST payment screenshot and tap Send in WhatsApp to confirm.'
            : 'Please tap Send in WhatsApp so our team can confirm your delivery.'}
        </p>
      </div>
    </motion.div>
  );
};
