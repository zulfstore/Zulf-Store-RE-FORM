import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { ProductRecord } from '../types';
import { getContrastTextForHex } from '../lib/colorExtractor';
import { BRAND_LOGO_URL } from '../lib/defaults';
import { formatPkr } from '../lib/validation';

interface InteractiveBottleStageProps {
  products: ProductRecord[];
  selectedProduct: ProductRecord;
  onSelectProduct: (productId: string) => void;
  onOpenPreorder: (productId: string) => void;
  logoDataUrl?: string;
  brandAccentHex?: string;
  discountPercent?: number;
}

function getLiquidPalette(product: ProductRecord): { top: string; bottom: string; label: string } {
  const name = product.name.toLowerCase();
  if (name.includes('moistur') || name.includes('cream') || name.includes('lotion')) {
    return { top: '#ECEAE3', bottom: '#CFCBC0', label: 'DAILY MOISTURIZER' };
  }
  if (name.includes('duo') || name.includes('set') || name.includes('routine')) {
    return { top: '#C8C5BA', bottom: '#7F7B71', label: 'ROUTINE DUO' };
  }
  if (name.includes('serum') || name.includes('drop')) {
    return { top: '#DFD2B8', bottom: '#AE9468', label: 'CONCENTRATE SERUM' };
  }
  return { top: '#D8DDE0', bottom: '#8E99A2', label: 'DAILY CLEANSER' };
}

export const InteractiveBottleStage: React.FC<InteractiveBottleStageProps> = ({
  products,
  selectedProduct,
  onSelectProduct,
  onOpenPreorder,
  logoDataUrl,
  brandAccentHex,
  discountPercent = 10,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const accent =
    brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(brandAccentHex) ? brandAccentHex : '#C4C4C0';
  const accentText = getContrastTextForHex(accent);
  const liquid = getLiquidPalette(selectedProduct);
  const isSoldOut = selectedProduct.availability === 'sold_out';

  function handleToggle() {
    setIsOpen((prev) => !prev);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  }

  return (
    <div className="relative w-full min-h-[450px] sm:min-h-[520px] lg:min-h-[580px] rounded-2xl overflow-hidden bg-[#161616] border border-white/10 flex flex-col justify-between p-5 sm:p-7">
      {/* Soft ambient lighting tinted subtly by uploaded logo shade */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${accent}44 0%, rgba(25,25,25,0.18) 42%, rgba(17,17,17,0) 72%)`,
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="animate-sheen-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent" />
      </div>

      {/* Top quiet header row */}
      <div className="relative z-20 flex items-center justify-between gap-3">
        <span className="text-[11px] font-medium tracking-[0.18em] text-[#A7A7A7] uppercase">
          {isOpen ? 'Bottle Opened' : 'Tap Bottle to Open'}
        </span>
        {isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D6D6D2] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Close cap</span>
          </button>
        )}
      </div>

      {/* Interactive Center Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-4">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isOpen}
          aria-label={
            isOpen
              ? `Close ${selectedProduct.name} bottle cap`
              : `Tap to open ${selectedProduct.name} bottle and reveal pre-order button`
          }
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
          className="group relative flex flex-col items-center justify-center cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 rounded-3xl px-6 py-2"
          style={{ outlineColor: accent }}
        >
          {/* Floating ground shadow */}
          <motion.div
            animate={{
              scaleX: isOpen ? 0.92 : 1,
              opacity: isOpen ? 0.48 : 0.65,
            }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-3 w-44 h-6 rounded-full bg-black/80 blur-md pointer-events-none"
            aria-hidden="true"
          />

          <motion.svg
            viewBox="0 0 260 360"
            className="w-[210px] sm:w-[242px] h-auto overflow-visible"
            animate={
              isOpen
                ? { y: 10, rotate: 0 }
                : { y: [0, -7, 0], rotate: [-0.9, 0.9, -0.9] }
            }
            transition={
              isOpen
                ? { type: 'spring', stiffness: 210, damping: 20 }
                : { duration: 6.2, repeat: Infinity, ease: 'easeInOut' }
            }
          >
            <defs>
              <linearGradient id="rfm-body-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0D0D0D" />
                <stop offset="22%" stopColor="#262626" />
                <stop offset="52%" stopColor="#1B1B1B" />
                <stop offset="85%" stopColor="#101010" />
                <stop offset="100%" stopColor="#222222" />
              </linearGradient>
              <linearGradient id="rfm-cap-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#121212" />
                <stop offset="30%" stopColor="#353535" />
                <stop offset="62%" stopColor="#1E1E1E" />
                <stop offset="100%" stopColor="#0E0E0E" />
              </linearGradient>
              <linearGradient id={`rfm-liquid-${selectedProduct.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={liquid.top} />
                <stop offset="100%" stopColor={liquid.bottom} />
              </linearGradient>
              <clipPath id="rfm-window-clip">
                <rect x="86" y="138" width="88" height="176" rx="18" />
              </clipPath>
            </defs>

            {/* Inner glowing aura released when cap pops off */}
            <AnimatePresence>
              {isOpen && (
                <motion.g
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ellipse cx="130" cy="108" rx="46" ry="18" fill={accent} opacity="0.28" />
                  <ellipse cx="130" cy="104" rx="22" ry="7" fill={accent} opacity="0.55" />
                </motion.g>
              )}
            </AnimatePresence>

            {/* Bottle Neck (revealed underneath the cap) */}
            <g>
              <rect x="108" y="88" width="44" height="32" rx="4" fill="#2A2A2A" stroke="#4A4A4A" strokeWidth="1" />
              {/* Screw threads */}
              <line x1="108" y1="96" x2="152" y2="94" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
              <line x1="108" y1="104" x2="152" y2="102" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
              <ellipse cx="130" cy="88" rx="22" ry="5" fill="#0B0B0B" stroke={accent} strokeOpacity="0.8" strokeWidth="1" />
              <ellipse cx="130" cy="88" rx="14" ry="2.8" fill={liquid.top} opacity="0.7" />
            </g>

            {/* Anodized Accent Collar Ring */}
            <rect
              x="92"
              y="112"
              width="76"
              height="10"
              rx="4"
              fill={accent}
              opacity="0.92"
            />
            <rect
              x="92"
              y="112"
              width="76"
              height="3.5"
              rx="2"
              fill="#FFFFFF"
              opacity="0.32"
            />

            {/* Bottle Shoulders & Main Matte Charcoal Body */}
            <path
              d="M92 120 C76 122 68 136 68 156 L68 310 C68 326 80 336 96 336 L164 336 C180 336 192 326 192 310 L192 156 C192 136 184 122 168 120 Z"
              fill="url(#rfm-body-grad)"
              stroke="#FFFFFF"
              strokeOpacity="0.14"
              strokeWidth="1.2"
            />

            {/* Subtle vertical glass rim highlight */}
            <rect x="78" y="148" width="4" height="162" rx="2" fill="#FFFFFF" opacity="0.11" />
            <rect x="178" y="156" width="2.5" height="148" rx="1.2" fill={accent} opacity="0.24" />

            {/* Recessed Label / Liquid Window */}
            <g clipPath="url(#rfm-window-clip)">
              <rect x="86" y="138" width="88" height="176" fill="#0F0F0F" />
              {/* Liquid volume inside */}
              <motion.rect
                x="84"
                y="174"
                width="92"
                height="146"
                fill={`url(#rfm-liquid-${selectedProduct.id})`}
                animate={{
                  y: isOpen ? 168 : 178,
                }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
              {/* Matte label overlay */}
              <rect x="86" y="190" width="88" height="106" fill="#141414" opacity="0.93" />
              <line x1="94" y1="191" x2="166" y2="191" stroke={accent} strokeWidth="1.4" />
              <line x1="94" y1="295" x2="166" y2="295" stroke={accent} strokeOpacity="0.6" strokeWidth="1" />
            </g>

            {/* Official RE:FORM Logo on Bottle Label (seamless screen blend) */}
            <g>
              <clipPath id="rfm-bottle-logo-clip">
                <rect x="89" y="204" width="82" height="32" rx="2" />
              </clipPath>
              {logoDataUrl ? (
                <image
                  href={logoDataUrl}
                  x="94"
                  y="204"
                  width="72"
                  height="32"
                  preserveAspectRatio="xMidYMid meet"
                />
              ) : (
                <image
                  href={BRAND_LOGO_URL}
                  x="76"
                  y="166"
                  width="108"
                  height="108"
                  preserveAspectRatio="xMidYMid meet"
                  clipPath="url(#rfm-bottle-logo-clip)"
                  style={{ mixBlendMode: 'screen', filter: 'brightness(1.1) contrast(1.25)' }}
                />
              )}
            </g>

            <text
              x="130"
              y="251"
              textAnchor="middle"
              fill={accent}
              fontSize="7"
              fontWeight="600"
              letterSpacing="1.6"
              fontFamily="DM Sans, sans-serif"
            >
              {liquid.label}
            </text>
            <text
              x="130"
              y="269"
              textAnchor="middle"
              fill="#D6D6D2"
              fontSize="7.2"
              fontFamily="IBM Plex Mono, monospace"
            >
              {selectedProduct.sizeLabel}
            </text>

            {/* Interactive Pop-Off Cap */}
            <motion.g
              animate={
                isOpen
                  ? { y: -88, x: 46, rotate: 24, opacity: 0.96 }
                  : { y: 0, x: 0, rotate: 0, opacity: 1 }
              }
              transition={{ type: 'spring', stiffness: 200, damping: 18 }}
              style={{ transformOrigin: '130px 76px' }}
            >
              <rect
                x="94"
                y="42"
                width="72"
                height="72"
                rx="14"
                fill="url(#rfm-cap-grad)"
                stroke="#FFFFFF"
                strokeOpacity="0.16"
                strokeWidth="1.2"
              />
              {/* Knurled brushed silver edge lines */}
              <line x1="108" y1="50" x2="108" y2="106" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
              <line x1="122" y1="50" x2="122" y2="106" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
              <line x1="138" y1="50" x2="138" y2="106" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
              <line x1="152" y1="50" x2="152" y2="106" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
              <rect x="96" y="106" width="68" height="4" rx="2" fill={accent} opacity="0.7" />
              <ellipse cx="130" cy="42" rx="33" ry="6" fill="#2A2A2A" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1" />
            </motion.g>
          </motion.svg>

          {/* Animated Pre-Order CTA Revealed Right When Cap Pops Off */}
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className="absolute top-[16%] sm:top-[18%] z-30 flex flex-col items-center gap-2.5 px-4"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => onOpenPreorder(selectedProduct.id)}
                  style={{ backgroundColor: accent, color: accentText }}
                  className="inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 rounded-full font-display font-bold text-xs sm:text-sm tracking-wide shadow-2xl hover:brightness-105 active:scale-[0.97] transition-all whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <span>{isSoldOut ? 'BATCH SOLD OUT' : 'PRE-ORDER NOW'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <div className="px-3.5 py-1.5 rounded-full bg-[#111111]/92 border border-white/15 text-center backdrop-blur-sm">
                  <p className="font-mono text-[11px] font-semibold text-white tabular-nums">
                    {formatPkr(selectedProduct.pricePkr)} · {selectedProduct.sizeLabel}
                  </p>
                  <p className="text-[10px] text-[#D6D6D2]">
                    Free perfume tester or {discountPercent}% voucher on RAAST QR
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Helpful tap prompt when bottle is still closed */}
        {!isOpen && (
          <motion.button
            type="button"
            onClick={() => setIsOpen(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-1 text-xs text-[#D6D6D2] hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
          >
            <span
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span>Click the bottle to pop the cap &amp; pre-order</span>
          </motion.button>
        )}
      </div>

      {/* Clean Product Switcher Row */}
      {products.length > 1 && (
        <div className="relative z-20 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {products.map((prod) => {
              const active = prod.id === selectedProduct.id;
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => onSelectProduct(prod.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#111111]'
                      : 'text-[#A7A7A7] hover:text-white border border-white/12'
                  }`}
                >
                  {prod.name.replace(/^RE:FORM\s+/i, '').split(' ').slice(0, 2).join(' ')}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-white/90 tabular-nums">
            {formatPkr(selectedProduct.pricePkr)}
          </span>
        </div>
      )}
    </div>
  );
};
