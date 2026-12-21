import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  MessageCircle,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import type { PreorderRefRecord, StorefrontSettings } from '../types';
import { TEXTURE_MACRO_IMAGE } from '../lib/defaults';
import { lookupPreorderByRef } from '../lib/firestoreService';
import { buildWhatsappUrl, formatPkr, safeExternalHref } from '../lib/validation';
import { BrandImage } from './BrandImage';
import { ReformLogo } from './ReformLogo';

interface TrustAndPolicySectionsProps {
  settings: StorefrontSettings;
  onReserveClick: () => void;
  onOpenAdmin: () => void;
}

const ORDER_STATUS_LABEL: Record<PreorderRefRecord['orderStatus'], string> = {
  pending_confirmation: 'Pending Confirmation',
  confirmed: 'Confirmed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABEL: Record<PreorderRefRecord['paymentStatus'], string> = {
  pending: 'Pending',
  verified: 'Verified',
  failed: 'Failed',
  refunded: 'Refunded',
};

export const TrustAndPolicySections: React.FC<TrustAndPolicySectionsProps> = ({
  settings,
  onReserveClick,
  onOpenAdmin,
}) => {
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    settings.faqs?.[0]?.id ?? null,
  );
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<PreorderRefRecord | null>(null);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | 'returns' | null>(null);

  const generalWhatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    'Hello RE:FORM Team! I have a question about the pre-order lineup.',
  );

  async function handleOrderLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    const cleaned = lookupInput.trim().toUpperCase();
    if (!/^RFM-[0-9]{6}-[A-Z0-9]{6}$/.test(cleaned)) {
      setLookupError('Enter a valid reference like RFM-261220-AB12CD.');
      return;
    }
    setLookupLoading(true);
    try {
      const record = await lookupPreorderByRef(cleaned);
      if (!record) {
        setLookupError('No pre-order was found for that reference number.');
      } else {
        setLookupResult(record);
      }
    } catch {
      setLookupError('Unable to check order status right now. Please contact us on WhatsApp.');
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <>
      {/* Editorial Macro Band: Why Choose RE:FORM & Routine */}
      <section
        id="routine"
        className="bg-[#111111] text-white py-16 sm:py-24 border-b border-white/10"
      >
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium tracking-[0.2em] text-[#A7A7A7]">
                  02 · Built for Consistency
                </p>
                <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.025em]">
                  Why Choose RE:FORM
                </h2>
                <p className="text-sm sm:text-base text-[#D6D6D2] leading-relaxed">
                  No 10-step confusion, no exaggerated medical promises, and no hidden checkout
                  fees. Every pre-order gives you clear PKR pricing, transparent formulation
                  status, and direct confirmation with our team in Pakistan.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-white/12">
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    Step 1 — Cleanse
                  </h3>
                  <p className="mt-1.5 text-xs text-[#A7A7A7] leading-relaxed">
                    Start morning and evening with lukewarm water and the Daily Face Cleanser.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    Step 2 — Moisturize
                  </h3>
                  <p className="mt-1.5 text-xs text-[#A7A7A7] leading-relaxed">
                    Follow with an even layer of Daily Moisturizer to finish the routine.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-white/10 bg-[#191919]">
                <BrandImage
                  src={TEXTURE_MACRO_IMAGE}
                  alt="RE:FORM translucent gel and smooth cream texture study"
                  tone="dark"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 3 Honest Commitments */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-white/12">
            <div className="space-y-2">
              <p className="font-mono text-xs text-[#A7A7A7]">01</p>
              <h3 className="font-display text-lg font-semibold text-white">
                Transparent Ingredients
              </h3>
              <p className="text-sm text-[#A7A7A7] leading-relaxed">
                Verified INCI lists are controlled directly from the RE:FORM Admin Dashboard. We
                never invent active claims or clinical statistics.
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-xs text-[#A7A7A7]">02</p>
              <h3 className="font-display text-lg font-semibold text-white">
                COD & RAAST QR Rewards
              </h3>
              <p className="text-sm text-[#A7A7A7] leading-relaxed">
                Reserve with Cash on Delivery anywhere in Pakistan, or pay online via RAAST QR to
                choose 10% instant off, a free mini perfume, or a launch gift.
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-xs text-[#A7A7A7]">03</p>
              <h3 className="font-display text-lg font-semibold text-white">
                Direct WhatsApp Confirmation
              </h3>
              <p className="text-sm text-[#A7A7A7] leading-relaxed">
                Your order is saved with a unique RFM reference number before you send your
                confirmation message directly to our team.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Delivery, Returns & Order Lookup */}
      <section className="bg-white text-[#111111] py-16 sm:py-20 border-b border-[#E2E2DD]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Delivery & Returns */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-[0.2em] text-[#5C5C5C]">
                03 · Fulfillment & Policies
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.02em]">
                Delivery & Pre-Order Information
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-[#F7F7F5] space-y-2.5">
                <Truck className="w-5 h-5 text-[#111111]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold">Nationwide Shipping</h3>
                <p className="text-sm text-[#3A3A3A] leading-relaxed">
                  {settings.deliveryNote}
                </p>
                <p className="font-mono text-xs text-[#5C5C5C] pt-1 tabular-nums">
                  Standard fee: {formatPkr(settings.deliveryFeePkr)} · Free above{' '}
                  {formatPkr(settings.freeDeliveryThresholdPkr)}
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#F7F7F5] space-y-2.5">
                <ShieldCheck className="w-5 h-5 text-[#111111]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold">Returns & Refunds</h3>
                <p className="text-sm text-[#3A3A3A] leading-relaxed">
                  {settings.returnsPolicy}
                </p>
              </div>
            </div>
          </div>

          {/* Non-PII Reference Lookup */}
          <div id="track" className="lg:col-span-5">
            <div className="p-6 sm:p-7 rounded-2xl bg-[#F7F7F5] border border-[#E2E2DD] space-y-5">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#111111]">
                  Track Your Pre-Order
                </h3>
                <p className="mt-1 text-sm text-[#5C5C5C]">
                  Enter your exact reference number to view order and payment status. No personal
                  details are shown publicly.
                </p>
              </div>

              <form onSubmit={handleOrderLookup} className="space-y-3">
                <label htmlFor="order-lookup-input" className="sr-only">
                  Order reference number
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="order-lookup-input"
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                    placeholder="RFM-261220-AB12CD"
                    className="flex-1 min-w-0 px-4 py-3 bg-white border border-[#D6D6D2] rounded-xl font-mono text-sm text-[#111111] placeholder:text-[#A7A7A7] focus:outline-none focus:border-[#111111]"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-3 bg-[#111111] text-white text-sm font-medium rounded-xl hover:bg-[#262626] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>{lookupLoading ? 'Checking' : 'Check'}</span>
                  </button>
                </div>
              </form>

              {lookupError && (
                <p className="text-xs text-red-700" role="alert">
                  {lookupError}
                </p>
              )}

              {lookupResult && (
                <div className="p-4 rounded-xl bg-white border border-[#E2E2DD] space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#5C5C5C]">
                      {lookupResult.reference}
                    </span>
                    <span className="text-xs font-semibold text-[#111111]">
                      {ORDER_STATUS_LABEL[lookupResult.orderStatus]}
                    </span>
                  </div>
                  <p className="font-medium text-[#111111]">
                    {lookupResult.productName} × {lookupResult.quantity}
                  </p>
                  <div className="flex items-center justify-between text-xs text-[#5C5C5C] pt-1 border-t border-[#EFEFEC] tabular-nums">
                    <span>
                      {lookupResult.paymentMethod === 'raast'
                        ? 'RAAST QR'
                        : lookupResult.paymentMethod === 'payfast'
                          ? 'Online'
                          : 'COD'}{' '}
                      · {PAYMENT_STATUS_LABEL[lookupResult.paymentStatus]}
                    </span>
                    <span className="font-mono font-medium text-[#111111]">
                      {formatPkr(lookupResult.totalPkr)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="bg-[#F7F7F5] text-[#111111] py-16 sm:py-24">
        <div className="max-w-[900px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="text-center space-y-3">
            <p className="text-xs font-medium tracking-[0.2em] text-[#5C5C5C]">
              04 · Questions
            </p>
            <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.025em]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-[#D6D6D2] border-y border-[#D6D6D2]">
            {(settings.faqs ?? []).map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-[#111111]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5C5C5C] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm text-[#3A3A3A] leading-relaxed max-w-[68ch]">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Closing Conversion Band */}
          <div className="mt-12 p-8 sm:p-10 rounded-2xl bg-[#111111] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold tracking-[-0.02em]">
                Ready for the first batch?
              </h3>
              <p className="text-sm text-[#A7A7A7]">
                Reserve now and confirm directly with our team on WhatsApp.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onReserveClick}
                className="px-6 py-3.5 bg-white text-[#111111] text-sm font-semibold rounded-full hover:bg-[#EFEFEC] transition-colors whitespace-nowrap cursor-pointer"
              >
                Reserve Your Product
              </button>
              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 bg-[#16A34A] text-white text-sm font-semibold rounded-full hover:bg-[#15803D] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#111111] text-[#A7A7A7] border-t border-white/10 pb-24 md:pb-10 pt-12">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
            <div className="space-y-3">
              <ReformLogo variant="light" size="md" logoDataUrl={settings.logoDataUrl} showTagline />
              <p className="text-xs text-[#A7A7A7] max-w-xs leading-relaxed">
                Minimalist everyday men&apos;s skincare pre-order storefront for Pakistan.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-white tracking-wider">Connect</p>
                <ul className="space-y-2 text-xs">
                  <li>
                    <a
                      href={generalWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      WhatsApp Support
                    </a>
                  </li>
                  <li>
                    <a
                      href={safeExternalHref(settings.instagramUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      Instagram
                    </a>
                  </li>
                  <li>
                    <a
                      href={safeExternalHref(settings.tiktokUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      TikTok
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium text-white tracking-wider">Policies</p>
                <ul className="space-y-2 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyModal('returns')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Returns & Refunds
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyModal('privacy')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyModal('terms')}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Pre-Order Terms
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium text-white tracking-wider">Operations</p>
                <ul className="space-y-2 text-xs">
                  <li>
                    <a href="#track" className="hover:text-white transition-colors">
                      Track Pre-Order
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      Admin Dashboard
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#8C8C8C]">
            <span>© {new Date().getFullYear()} {settings.brandName}. All rights reserved.</span>
            <span>Pakistan · Prices in PKR</span>
          </div>
        </div>
      </footer>

      {/* Policy Modal */}
      <AnimatePresence>
        {policyModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPolicyModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-lg rounded-2xl bg-white text-[#111111] p-6 sm:p-7 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E2E2DD]">
                <h3 className="font-display text-lg font-bold">
                  {policyModal === 'privacy'
                    ? 'Privacy Policy'
                    : policyModal === 'returns'
                      ? 'Returns & Refund Policy'
                      : 'Pre-Order Terms'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPolicyModal(null)}
                  className="p-1.5 rounded-full hover:bg-[#EFEFEC] cursor-pointer"
                  aria-label="Close policy dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-[#3A3A3A] leading-relaxed whitespace-pre-line">
                {policyModal === 'privacy'
                  ? settings.privacyPolicy
                  : policyModal === 'returns'
                    ? settings.returnsPolicy
                    : settings.preorderTerms}
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPolicyModal(null)}
                  className="px-5 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-full hover:bg-[#262626] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
