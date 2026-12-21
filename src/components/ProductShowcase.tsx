import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, Info } from 'lucide-react';
import type { ProductRecord } from '../types';
import { formatPkr } from '../lib/validation';
import { BrandImage } from './BrandImage';

interface ProductShowcaseProps {
  products: ProductRecord[];
  selectedProductId: string;
  onSelectProduct: (productId: string) => void;
  onReserveClick: (productId: string) => void;
}

const AVAILABILITY_TEXT: Record<ProductRecord['availability'], string> = {
  preorder_open: 'Pre-Order Open',
  limited_allocation: 'Limited Allocation',
  sold_out: 'Sold Out',
};

export const ProductShowcase: React.FC<ProductShowcaseProps> = ({
  products,
  selectedProductId,
  onSelectProduct,
  onReserveClick,
}) => {
  const activeProduct =
    products.find((p) => p.id === selectedProductId) || products[0];

  const gallery =
    activeProduct?.galleryImages && activeProduct.galleryImages.length > 0
      ? activeProduct.galleryImages
      : activeProduct
        ? [activeProduct.primaryImageUrl]
        : [];

  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [activeProduct?.id]);

  if (!activeProduct) return null;

  const currentImage = gallery[activeImageIdx] || activeProduct.primaryImageUrl;

  return (
    <section
      id="formula"
      className="bg-[#F7F7F5] text-[#111111] py-16 sm:py-24 border-b border-[#D6D6D2]"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Section Heading + Product Switcher Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#D6D6D2]">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.2em] text-[#5C5C5C] mb-2">
              01 · Product Information
            </p>
            <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.025em] text-[#111111]">
              The First-Batch Lineup
            </h2>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFEFEC] rounded-full w-fit"
            role="tablist"
            aria-label="Select RE:FORM product"
          >
            {products.map((product) => {
              const isSelected = product.id === activeProduct.id;
              const shortLabel =
                product.name.replace(/^RE:FORM\s+/i, '').replace('Complete Routine ', '') ||
                product.sku;
              return (
                <button
                  key={product.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectProduct(product.id)}
                  className={`px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#111111] text-white'
                      : 'text-[#5C5C5C] hover:text-[#111111]'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contiguous PDP Split: Sticky Gallery Left + Specifications Right */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeProduct.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start"
          >
            {/* Gallery Column */}
            <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-white border border-[#E2E2DD]">
                <BrandImage
                  src={currentImage}
                  alt={`${activeProduct.name} studio photograph`}
                  tone="light"
                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-3 gap-3">
                  {gallery.slice(0, 3).map((imgUrl, idx) => (
                    <button
                      key={`${activeProduct.id}-thumb-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`aspect-[4/3] rounded-xl overflow-hidden border transition-all cursor-pointer ${
                        idx === activeImageIdx
                          ? 'border-[#111111] ring-1 ring-[#111111]'
                          : 'border-[#D6D6D2] opacity-75 hover:opacity-100'
                      }`}
                      aria-label={`View image ${idx + 1} of ${activeProduct.name}`}
                    >
                      <BrandImage
                        src={imgUrl}
                        alt={`${activeProduct.name} view ${idx + 1}`}
                        tone="light"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Specification Column */}
            <div className="lg:col-span-6 space-y-7">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5C5C]">
                  <span className="font-mono">{activeProduct.sku}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProduct.sizeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#111111]">
                    {AVAILABILITY_TEXT[activeProduct.availability]}
                  </span>
                </div>

                <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.02em] text-[#111111]">
                  {activeProduct.name}
                </h3>

                <div className="flex items-baseline gap-4 pt-1">
                  <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#111111] tabular-nums">
                    {formatPkr(activeProduct.pricePkr)}
                  </span>
                  {typeof activeProduct.allocationRemaining === 'number' &&
                    activeProduct.allocationRemaining > 0 && (
                      <span className="text-xs text-[#5C5C5C] tabular-nums">
                        {activeProduct.allocationRemaining} batch units open
                      </span>
                    )}
                </div>

                {activeProduct.description && (
                  <p className="text-sm sm:text-base text-[#3A3A3A] leading-relaxed pt-1">
                    {activeProduct.description}
                  </p>
                )}
              </div>

              {/* Dispatch + Reserve Action */}
              <div className="py-5 border-y border-[#D6D6D2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] text-[#5C5C5C]">
                    Estimated Dispatch
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#111111]">
                    {activeProduct.estimatedDispatch}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onReserveClick(activeProduct.id)}
                  disabled={activeProduct.availability === 'sold_out'}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#111111] text-white text-sm font-semibold rounded-full hover:bg-[#262626] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>
                    {activeProduct.availability === 'sold_out'
                      ? 'Batch Sold Out'
                      : 'Reserve This Product'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Key Features */}
              {activeProduct.features && activeProduct.features.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-display text-sm font-semibold tracking-wide text-[#111111]">
                    Key Product Features
                  </h4>
                  <ul className="space-y-2.5">
                    {activeProduct.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-[#333333]">
                        <Check
                          className="w-4 h-4 mt-0.5 text-[#111111] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Honest Verified Ingredients Disclosure */}
              <div className="p-5 rounded-xl bg-white border border-[#E2E2DD] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-display text-sm font-semibold text-[#111111]">
                    Ingredients Disclosure
                  </h4>
                  <span className="text-[11px] font-medium text-[#5C5C5C]">
                    {activeProduct.ingredientsStatus === 'verified'
                      ? 'Verified INCI'
                      : 'Pending confirmation'}
                  </span>
                </div>
                {activeProduct.ingredientsStatus === 'pending_confirmation' && (
                  <p className="flex items-start gap-2 text-xs text-[#5C5C5C] leading-relaxed">
                    <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      RE:FORM never publishes guessed formulas or unverified claims. Confirmed
                      ingredients are updated directly from the Admin Dashboard before dispatch.
                    </span>
                  </p>
                )}
                {activeProduct.ingredients && activeProduct.ingredients.length > 0 && (
                  <p className="text-sm text-[#2A2A2A] leading-relaxed">
                    {activeProduct.ingredients.join(', ')}
                  </p>
                )}
              </div>

              {/* Usage, Suitability & Warnings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
                {activeProduct.usageInstructions && activeProduct.usageInstructions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-semibold text-[#111111]">
                      How to Use
                    </h4>
                    <ol className="space-y-1.5 text-sm text-[#3A3A3A] list-decimal list-inside">
                      {activeProduct.usageInstructions.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="space-y-4">
                  {activeProduct.suitability && (
                    <div className="space-y-1">
                      <h4 className="font-display text-sm font-semibold text-[#111111]">
                        Suitability
                      </h4>
                      <p className="text-sm text-[#3A3A3A] leading-relaxed">
                        {activeProduct.suitability}
                      </p>
                    </div>
                  )}
                  {activeProduct.warnings && (
                    <div className="space-y-1">
                      <h4 className="font-display text-sm font-semibold text-[#111111]">
                        Warnings
                      </h4>
                      <p className="text-xs text-[#5C5C5C] leading-relaxed">
                        {activeProduct.warnings}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
