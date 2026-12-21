import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { ProductRecord, StorefrontSettings } from '../types';
import { formatPkr } from '../lib/validation';
import { InteractiveBottleStage } from './InteractiveBottleStage';

interface HeroSectionProps {
  products: ProductRecord[];
  selectedProduct: ProductRecord;
  settings: StorefrontSettings;
  onSelectProduct: (productId: string) => void;
  onReserveClick: (productId: string) => void;
  onDiscoverClick: () => void;
}

const AVAILABILITY_LABEL: Record<ProductRecord['availability'], string> = {
  preorder_open: 'First-Batch Pre-Order Open',
  limited_allocation: 'Limited First-Batch Allocation',
  sold_out: 'Batch Sold Out',
};

export const HeroSection: React.FC<HeroSectionProps> = ({
  products,
  selectedProduct,
  settings,
  onSelectProduct,
  onReserveClick,
  onDiscoverClick,
}) => {
  const accent =
    settings.brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(settings.brandAccentHex)
      ? settings.brandAccentHex
      : '#C4C4C0';
  const discountPercent =
    typeof settings.onlineDiscountPercent === 'number' && settings.onlineDiscountPercent >= 0
      ? Math.min(30, settings.onlineDiscountPercent)
      : 10;

  return (
    <section
      id="hero"
      className="relative bg-[#111111] text-white overflow-x-clip border-b border-white/10"
    >
      {/* Subtle ambient glow matched to uploaded RE:FORM logo shade */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background: `radial-gradient(circle at 74% 44%, ${accent}38 0%, rgba(25,25,25,0.10) 42%, rgba(17,17,17,0) 72%)`,
        }}
        aria-hidden="true"
      />

      <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-8 lg:py-4">
            <div className="space-y-6">
              <p
                className="text-xs font-medium tracking-[0.22em]"
                style={{ color: accent }}
              >
                {settings.tagline || "MEN'S SKINCARE"} · PAKISTAN
              </p>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="font-display font-bold text-white leading-[1.03] tracking-[-0.03em]"
                style={{ fontSize: 'clamp(2.6rem, 5.2vw, 4.4rem)' }}
              >
                Your Skin.
                <br />
                Redefined.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="text-base sm:text-lg text-[#D6D6D2] max-w-[44ch] leading-relaxed"
              >
                A better everyday skincare routine starts here. Tap the bottle to pop the cap and
                reserve your first batch with{' '}
                <span className="text-white font-medium">RAAST QR rewards</span> or nationwide Cash
                on Delivery.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2"
              >
                <button
                  type="button"
                  onClick={() => onReserveClick(selectedProduct.id)}
                  disabled={selectedProduct.availability === 'sold_out'}
                  style={{
                    backgroundColor: 'var(--brand-accent, #FFFFFF)',
                    color: 'var(--brand-accent-contrast, #111111)',
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 font-semibold text-sm rounded-full hover:brightness-105 active:scale-[0.985] transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Reserve Your Product</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onDiscoverClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 border border-white/25 text-white font-medium text-sm rounded-full hover:border-white/55 hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Discover the Formula</span>
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#A7A7A7]" aria-hidden="true" />
                </button>
              </motion.div>
            </div>

            {/* Clean Hairline Spec Row */}
            <div className="pt-6 border-t border-white/12 grid grid-cols-2 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#A7A7A7]">
                  Starting From
                </p>
                <p className="mt-1 font-mono text-lg font-medium text-white tabular-nums">
                  {formatPkr(selectedProduct.pricePkr)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#A7A7A7]">
                  Availability
                </p>
                <p className="mt-1 text-sm font-medium text-white">
                  {AVAILABILITY_LABEL[selectedProduct.availability]}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#A7A7A7]">
                  RAAST QR Reward
                </p>
                <p className="mt-1 text-sm font-medium text-white">
                  Perfume or {discountPercent}% Voucher
                </p>
                <p className="text-[11px] text-[#A7A7A7] mt-0.5">
                  COD also available nationwide
                </p>
              </div>
            </div>
          </div>

          {/* Right Interactive Animated Bottle Stage */}
          <div className="lg:col-span-6 flex items-stretch">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              <InteractiveBottleStage
                products={products}
                selectedProduct={selectedProduct}
                onSelectProduct={onSelectProduct}
                onOpenPreorder={onReserveClick}
                logoDataUrl={settings.logoDataUrl}
                brandAccentHex={settings.brandAccentHex}
                discountPercent={discountPercent}
              />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
