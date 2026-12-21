import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Gift,
  Minus,
  Percent,
  Plus,
  QrCode,
  Ticket,
  Truck,
  X,
} from 'lucide-react';
import type {
  ConfirmedOrderSummary,
  OnlinePerk,
  PaymentMethod,
  ProductRecord,
  StorefrontSettings,
} from '../types';
import { PAKISTAN_CITIES } from '../lib/defaults';
import { getContrastTextForHex } from '../lib/colorExtractor';
import { createPreorderAtomic, recordCampaignEvent } from '../lib/firestoreService';
import {
  buildPreorderWhatsappMessage,
  buildWhatsappUrl,
  calculateRaastDiscountPkr,
  formatPakistanPhoneDisplay,
  formatPkr,
  isValidPakistanPhone,
  normalizePakistanPhone,
} from '../lib/validation';
import { BrandImage } from './BrandImage';
import { FulfillmentExperience } from './FulfillmentExperience';
import { ReformLogo } from './ReformLogo';

interface PreorderModalProps {
  open: boolean;
  onClose: () => void;
  products: ProductRecord[];
  initialProductId: string;
  settings: StorefrontSettings;
  campaignCode?: string;
  initialReferralCode?: string;
}

type ModalStep = 'details' | 'bottle_reveal' | 'payment' | 'review' | 'processing' | 'fulfillment';

const STEP_META = [
  { id: 'details', label: 'Details' },
  { id: 'payment', label: 'Payment' },
  { id: 'review', label: 'Confirm' },
] as const;

export const PreorderModal: React.FC<PreorderModalProps> = ({
  open,
  onClose,
  products,
  initialProductId,
  settings,
  campaignCode,
  initialReferralCode,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const revealTimerRef = useRef<number | null>(null);

  const [step, setStep] = useState<ModalStep>('details');
  const [productId, setProductId] = useState(initialProductId);
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [customCity, setCustomCity] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('raast');
  const [onlinePerk, setOnlinePerk] = useState<OnlinePerk>('free_perfume');
  const [paymentReference, setPaymentReference] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');

  const [stepError, setStepError] = useState('');
  const [showPolicy, setShowPolicy] = useState<'terms' | 'privacy' | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedOrderSummary | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const accent =
    settings.brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(settings.brandAccentHex)
      ? settings.brandAccentHex
      : '#C4C4C0';
  const accentText = getContrastTextForHex(accent);

  const raastAvailable = settings.raastEnabled !== false;
  const discountEnabled = settings.onlineDiscountEnabled !== false;
  const discountPercent =
    typeof settings.onlineDiscountPercent === 'number' && settings.onlineDiscountPercent >= 0
      ? Math.min(30, settings.onlineDiscountPercent)
      : 10;
  const perfumeLabel = settings.freePerfumeGiftLabel || 'Free Perfume Tester Gift';
  const perfumeNote =
    settings.freePerfumeGiftNote ||
    'Complimentary travel perfume tester packed inside your parcel.';
  const voucherLabel = settings.nextOrderVoucherLabel || '10% Off Next-Order Voucher';
  const voucherNote =
    settings.nextOrderVoucherNote ||
    'Receive a unique coupon code valid for 10% off your next RE:FORM order.';
  const bonusLabel = settings.freeBonusGiftLabel || '';
  const bonusNote = settings.freeBonusGiftNote || '';

  useEffect(() => {
    return () => {
      if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setProductId(initialProductId || products[0]?.id || '');
      setStep('details');
      setStepError('');
      setConfirmed(null);
      setCopiedKey(null);
      setTermsAccepted(false);
      setWebsiteTrap('');
      if (initialReferralCode) setReferralCode(initialReferralCode);
      setIdempotencyKey(`rfm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      if (!raastAvailable) {
        setPaymentMethod('cod');
        setOnlinePerk('none');
      } else {
        setPaymentMethod('raast');
        setOnlinePerk('free_perfume');
      }
    }
  }, [open, initialProductId, products, initialReferralCode, raastAvailable]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === productId) || products[0],
    [products, productId],
  );

  const effectivePerk: OnlinePerk =
    paymentMethod === 'raast' ? (onlinePerk === 'none' ? 'free_perfume' : onlinePerk) : 'none';

  const subtotalPkr = (activeProduct?.pricePkr ?? 0) * quantity;
  const discountPkr = calculateRaastDiscountPkr({
    subtotalPkr,
    paymentMethod,
    onlinePerk: effectivePerk,
    discountEnabled,
    discountPercent,
  });
  const freeDeliveryReached =
    settings.freeDeliveryThresholdPkr > 0 && subtotalPkr >= settings.freeDeliveryThresholdPkr;
  const deliveryFeePkr = freeDeliveryReached ? 0 : settings.deliveryFeePkr;
  const totalPkr = Math.max(0, subtotalPkr - discountPkr + deliveryFeePkr);

  const potentialDiscountPkr = calculateRaastDiscountPkr({
    subtotalPkr,
    paymentMethod: 'raast',
    onlinePerk: 'discount_10',
    discountEnabled,
    discountPercent,
  });

  const effectivePerkLabel =
    paymentMethod !== 'raast'
      ? ''
      : effectivePerk === 'free_perfume'
        ? perfumeLabel
        : effectivePerk === 'voucher_10'
          ? voucherLabel
          : effectivePerk === 'discount_10'
            ? `${discountPercent}% Instant Online Discount (-${formatPkr(discountPkr)})`
            : effectivePerk === 'free_gift'
              ? bonusLabel || 'Free Bonus Gift'
              : '';

  const effectiveCity = city === '__other__' ? customCity.trim() : city.trim();
  const normalizedPhone = normalizePakistanPhone(phone);

  function handleSelectPaymentMethod(method: PaymentMethod) {
    setPaymentMethod(method);
    setStepError('');
    if (method === 'cod') {
      setOnlinePerk('none');
    } else if (onlinePerk === 'none') {
      setOnlinePerk('free_perfume');
    }
  }

  function goNext() {
    setStepError('');

    if (step === 'details') {
      if (!activeProduct || activeProduct.availability === 'sold_out') {
        setStepError('Please select an available product.');
        return;
      }
      if (quantity < 1 || quantity > 20) {
        setStepError('Quantity must be between 1 and 20.');
        return;
      }
      if (customerName.trim().length < 2) {
        setStepError('Please enter your full name.');
        return;
      }
      if (!isValidPakistanPhone(phone)) {
        setStepError('Enter a valid Pakistani mobile/WhatsApp number (e.g. 0300 1234567).');
        return;
      }
      if (effectiveCity.length < 2) {
        setStepError('Please select or enter your delivery city.');
        return;
      }
      if (address.trim().length < 10) {
        setStepError('Please enter your complete street/house delivery address.');
        return;
      }
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStepError('Please enter a valid email address or leave it blank.');
        return;
      }

      // Bottle pops open animation revealing RAAST QR & COD options
      if (prefersReducedMotion) {
        setStep('payment');
        return;
      }
      setStep('bottle_reveal');
      if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = window.setTimeout(() => {
        setStep('payment');
      }, 1150);
      return;
    }

    if (step === 'payment') {
      if (paymentMethod === 'raast' && !raastAvailable) {
        setStepError('RAAST online payment is currently paused. Please choose Cash on Delivery.');
        return;
      }
      setStep('review');
    }
  }

  function goBack() {
    setStepError('');
    if (step === 'payment') setStep('details');
    else if (step === 'review') setStep('payment');
  }

  async function handleSubmitOrder() {
    setStepError('');
    if (!activeProduct) return;
    if (!termsAccepted) {
      setStepError('Please agree to the pre-order terms and privacy policy before submitting.');
      return;
    }
    if (!normalizedPhone) {
      setStepError('Invalid Pakistani mobile number. Please go back and check your details.');
      return;
    }

    setStep('processing');

    try {
      // Honeypot check (client fallback parity)
      if (websiteTrap.trim().length > 0) {
        throw new Error('Submission could not be processed.');
      }

      let preorderId = '';
      let reference = '';
      let rewardVoucherCode: string | undefined;

      // Try server-side preparation endpoint first (rate-limiting + duplicate protection).
      // If hosted on a static preview where /api/* returns non-JSON 404, fall back safely:
      // all prices, discounts, fees, statuses & schemas remain enforced by Firestore rules.
      let usedServer = false;
      try {
        const prepRes = await fetch('/api/preorders/prepare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: activeProduct.id,
            quantity,
            customerName: customerName.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            city: effectiveCity,
            address: address.trim(),
            paymentMethod,
            onlinePerk: effectivePerk,
            paymentReference:
              paymentMethod === 'raast' ? paymentReference.trim() || undefined : undefined,
            campaignCode: campaignCode || undefined,
            referralCode: referralCode.trim() || undefined,
            termsAccepted: true,
            websiteTrap,
            idempotencyKey,
          }),
        });

        const contentType = prepRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const prepData = (await prepRes.json()) as {
            error?: string;
            preorderId?: string;
            reference?: string;
            rewardVoucherCode?: string;
          };
          if (!prepRes.ok) {
            throw new Error(prepData.error || 'Could not validate your pre-order.');
          }
          if (prepData.preorderId && prepData.reference) {
            preorderId = prepData.preorderId;
            reference = prepData.reference;
            rewardVoucherCode = prepData.rewardVoucherCode;
            usedServer = true;
          }
        }
      } catch (fetchErr) {
        // Re-throw real server validation / duplicate / rate-limit errors
        if (
          fetchErr instanceof Error &&
          !fetchErr.message.includes('Failed to fetch') &&
          !fetchErr.message.includes('NetworkError') &&
          !fetchErr.message.includes('Load failed') &&
          !fetchErr.message.toLowerCase().includes('json')
        ) {
          throw fetchErr;
        }
      }

      if (!usedServer) {
        const now = new Date();
        const yy = String(now.getUTCFullYear()).slice(-2);
        const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(now.getUTCDate()).padStart(2, '0');
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

        const refBytes = new Uint8Array(6);
        crypto.getRandomValues(refBytes);
        const refSuffix = Array.from(refBytes, (b) => alphabet[b % alphabet.length]).join('');
        reference = `RFM-${yy}${mm}${dd}-${refSuffix}`;

        const idBytes = new Uint8Array(10);
        crypto.getRandomValues(idBytes);
        preorderId = `rfm_${Array.from(idBytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;

        if (paymentMethod === 'raast' && effectivePerk === 'voucher_10') {
          const vBytes = new Uint8Array(4);
          crypto.getRandomValues(vBytes);
          const vSuffix = Array.from(vBytes, (b) => alphabet[b % alphabet.length]).join('');
          rewardVoucherCode = `RFM10-${vSuffix}`;
        }
      }

      await createPreorderAtomic({
        preorderId,
        reference,
        customerName: customerName.trim(),
        phone: normalizedPhone,
        email: email.trim() || undefined,
        city: effectiveCity,
        address: address.trim(),
        product: activeProduct,
        quantity,
        unitPricePkr: activeProduct.pricePkr,
        subtotalPkr,
        discountPkr,
        deliveryFeePkr,
        totalPkr,
        paymentMethod,
        onlinePerk: effectivePerk,
        onlinePerkLabel: effectivePerkLabel || undefined,
        rewardVoucherCode,
        paymentReference: paymentMethod === 'raast' ? paymentReference.trim() || undefined : undefined,
        campaignCode,
        referralCode: referralCode.trim() || undefined,
      });

      if (campaignCode) {
        void recordCampaignEvent({
          campaignId: campaignCode,
          eventType: 'preorder',
          preorderRef: reference,
        });
      }

      const whatsappMessage = buildPreorderWhatsappMessage({
        reference,
        customerName: customerName.trim(),
        productName: activeProduct.name,
        quantity,
        totalPkr,
        discountPkr,
        paymentMethod,
        onlinePerk: effectivePerk,
        onlinePerkLabel: effectivePerkLabel,
        rewardVoucherCode,
        paymentReference: paymentMethod === 'raast' ? paymentReference.trim() : undefined,
        city: effectiveCity,
      });
      const whatsappUrl = buildWhatsappUrl(settings.whatsappNumber, whatsappMessage);

      setConfirmed({
        preorderId,
        reference,
        customerName: customerName.trim(),
        productId: activeProduct.id,
        productName: activeProduct.name,
        sku: activeProduct.sku,
        quantity,
        unitPricePkr: activeProduct.pricePkr,
        subtotalPkr,
        discountPkr,
        deliveryFeePkr,
        totalPkr,
        paymentMethod,
        onlinePerk: effectivePerk,
        onlinePerkLabel: effectivePerkLabel,
        rewardVoucherCode,
        paymentReference: paymentMethod === 'raast' ? paymentReference.trim() : undefined,
        paymentStatus: 'pending',
        city: effectiveCity,
        estimatedDispatch: activeProduct.estimatedDispatch,
        whatsappMessage,
        whatsappUrl,
      });
      setStep('fulfillment');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('missing or insufficient permissions')) {
        setStepError(
          'Pre-orders are not initialized yet in the database. The store owner should sign in to the Admin Dashboard and click "Initialize Storefront Catalog" first.',
        );
      } else {
        setStepError(msg || 'Could not submit your pre-order. Please try again.');
      }
      setStep('review');
    }
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  }

  const activeStepIndex =
    step === 'details'
      ? 0
      : step === 'bottle_reveal' || step === 'payment'
        ? 1
        : 2;
  const progressPercent =
    step === 'fulfillment' || step === 'processing'
      ? 100
      : (activeStepIndex / 2) * 100;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (step !== 'processing' && step !== 'bottle_reveal') onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.985 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[90vh] bg-white text-[#111111] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="RE:FORM Pre-Order Checkout"
          >
            {/* Header */}
            <div className="px-5 sm:px-7 pt-5 pb-4 bg-[#111111] text-white shrink-0">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <ReformLogo variant="light" size="sm" logoDataUrl={settings.logoDataUrl} />
                  <span className="text-xs text-[#A7A7A7]">
                    {step === 'fulfillment'
                      ? 'Order Packed & Ready'
                      : step === 'bottle_reveal'
                        ? 'Unlocking Payment Options'
                        : 'Pre-Order Reservation'}
                  </span>
                </div>
                {step !== 'processing' && step !== 'bottle_reveal' && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-2 -mr-2 rounded-full text-[#A7A7A7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Close pre-order modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              {(step === 'details' || step === 'payment' || step === 'review') && (
                <div className="mt-4 space-y-2.5">
                  <div className="h-[2px] w-full bg-white/15 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full"
                      style={{ backgroundColor: accent }}
                      initial={false}
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {STEP_META.map((s, idx) => {
                      const active = activeStepIndex === idx;
                      const done = activeStepIndex > idx;
                      return (
                        <div
                          key={s.id}
                          className={`flex items-center gap-1.5 ${
                            active
                              ? 'text-white font-semibold'
                              : done
                                ? 'text-[#D6D6D2]'
                                : 'text-[#6F6F6F]'
                          }`}
                        >
                          <span className="font-mono text-[10px]">
                            {done ? '✓' : `0${idx + 1}`}
                          </span>
                          <span className="truncate">{s.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6">
              <AnimatePresence mode="wait">
                {/* STEP 1 — PRODUCT, QUANTITY & CUSTOMER DETAILS */}
                {step === 'details' && activeProduct && (
                  <motion.div
                    key="step-details"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#111111]">
                        Enter Your Details
                      </h3>
                      <p className="mt-1 text-sm text-[#5C5C5C]">
                        Select your bottle, then enter your name, phone number, and delivery address
                        to unlock RAAST QR rewards or Cash on Delivery.
                      </p>
                    </div>

                    {/* Compact Product Picker */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#111111]">Selected Product</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {products.map((product) => {
                          const selected = product.id === activeProduct.id;
                          const soldOut = product.availability === 'sold_out';
                          return (
                            <button
                              key={product.id}
                              type="button"
                              disabled={soldOut}
                              onClick={() => setProductId(product.id)}
                              className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer disabled:opacity-50 ${
                                selected
                                  ? 'border-[#111111] bg-[#F7F7F5] ring-1 ring-[#111111]'
                                  : 'border-[#E2E2DD] bg-white hover:border-[#A7A7A7]'
                              }`}
                            >
                              <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#EFEFEC] shrink-0">
                                <BrandImage
                                  src={product.primaryImageUrl}
                                  alt={product.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="font-display text-xs font-bold text-[#111111] truncate">
                                  {product.name.replace(/^RE:FORM\s+/i, '')}
                                </p>
                                <p className="font-mono text-[11px] text-[#5C5C5C] tabular-nums">
                                  {formatPkr(product.pricePkr)} · {product.sizeLabel}
                                </p>
                              </div>
                              {selected && <Check className="w-4 h-4 text-[#111111] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-xl bg-[#F7F7F5]">
                        <div className="text-xs">
                          <span className="font-semibold text-[#111111]">Quantity</span>
                          <span className="text-[#5C5C5C] ml-2 font-mono tabular-nums">
                            {formatPkr(subtotalPkr)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                            className="w-8 h-8 rounded-full border border-[#D6D6D2] bg-white flex items-center justify-center hover:border-[#111111] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono text-sm font-bold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                            className="w-8 h-8 rounded-full border border-[#D6D6D2] bg-white flex items-center justify-center hover:border-[#111111] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Honeypot */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="website-trap">Website</label>
                      <input
                        id="website-trap"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={websiteTrap}
                        onChange={(e) => setWebsiteTrap(e.target.value)}
                      />
                    </div>

                    {/* Required Details Form */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label htmlFor="cust-name" className="block text-xs font-semibold text-[#111111]">
                          Full Name *
                        </label>
                        <input
                          id="cust-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="e.g. Bilal Ahmed"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="cust-phone" className="block text-xs font-semibold text-[#111111]">
                          WhatsApp / Phone Number *
                        </label>
                        <input
                          id="cust-phone"
                          type="tel"
                          required
                          autoComplete="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0300 1234567"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm focus:outline-none focus:border-[#111111]"
                        />
                        {phone.trim().length > 4 && (
                          <p
                            className={`text-[11px] ${
                              normalizedPhone ? 'text-[#15803D]' : 'text-[#5C5C5C]'
                            }`}
                          >
                            {normalizedPhone
                              ? `Formatted: ${formatPakistanPhoneDisplay(phone)}`
                              : 'Use a Pakistani number starting with 03 or +92 3.'}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="cust-city" className="block text-xs font-semibold text-[#111111]">
                          City *
                        </label>
                        <select
                          id="cust-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] bg-white text-sm focus:outline-none focus:border-[#111111]"
                        >
                          {PAKISTAN_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                          <option value="__other__">Other city in Pakistan</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="cust-email" className="block text-xs font-semibold text-[#111111]">
                          Email (Optional)
                        </label>
                        <input
                          id="cust-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    </div>

                    {city === '__other__' && (
                      <div className="space-y-1">
                        <label htmlFor="cust-city-custom" className="block text-xs font-semibold text-[#111111]">
                          Enter City Name *
                        </label>
                        <input
                          id="cust-city-custom"
                          type="text"
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          placeholder="e.g. Gujrat, Mardan, Rahim Yar Khan"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label htmlFor="cust-address" className="block text-xs font-semibold text-[#111111]">
                        Complete Delivery Address *
                      </label>
                      <textarea
                        id="cust-address"
                        rows={2}
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House / Flat no., Street, Sector / Block, Nearest landmark"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111] resize-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="preorder-referral" className="block text-[11px] font-medium text-[#5C5C5C]">
                        Referral Code (Optional)
                      </label>
                      <input
                        id="preorder-referral"
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.slice(0, 64))}
                        placeholder="Enter partner code if you have one"
                        className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                  </motion.div>
                )}

                {/* TRANSIENT BOTTLE REVEAL ANIMATION BETWEEN DETAILS & PAYMENT */}
                {step === 'bottle_reveal' && (
                  <motion.div
                    key="step-bottle-reveal"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.28 }}
                    className="py-10 flex flex-col items-center justify-center text-center gap-4"
                  >
                    <div className="w-40 h-44 flex items-center justify-center">
                      <svg viewBox="0 0 180 200" className="w-36 h-auto overflow-visible">
                        {/* Bottle body */}
                        <rect x="64" y="62" width="52" height="18" rx="3" fill="#2A2A2A" />
                        <rect x="52" y="74" width="76" height="8" rx="3" fill={accent} />
                        <path
                          d="M52 80 C40 82 36 92 36 106 L36 178 C36 189 44 196 56 196 L124 196 C136 196 144 189 144 178 L144 106 C144 92 140 82 128 80 Z"
                          fill="#151515"
                        />
                        <text
                          x="90"
                          y="142"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="12"
                          fontWeight="800"
                          letterSpacing="2"
                        >
                          RE:FORM
                        </text>
                        {/* Emerging QR badge glow */}
                        <motion.rect
                          x="70"
                          y="40"
                          width="40"
                          height="34"
                          rx="6"
                          fill={accent}
                          initial={{ y: 36, opacity: 0, scale: 0.7 }}
                          animate={{ y: -12, opacity: 1, scale: 1 }}
                          transition={{ delay: 0.3, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        />
                        <motion.text
                          x="90"
                          y="61"
                          textAnchor="middle"
                          fill={accentText}
                          fontSize="8"
                          fontWeight="800"
                          initial={{ y: 36, opacity: 0 }}
                          animate={{ y: -12, opacity: 1 }}
                          transition={{ delay: 0.3, duration: 0.5 }}
                        >
                          QR · COD
                        </motion.text>
                        {/* Cap popping off */}
                        <motion.g
                          initial={{ y: 0, x: 0, rotate: 0 }}
                          animate={{ y: -56, x: 48, rotate: 32 }}
                          transition={{ type: 'spring', stiffness: 180, damping: 16 }}
                          style={{ transformOrigin: '90px 52px' }}
                        >
                          <rect x="58" y="24" width="64" height="52" rx="10" fill="#232323" />
                          <rect x="60" y="70" width="60" height="3.5" rx="2" fill={accent} />
                        </motion.g>
                      </svg>
                    </div>
                    <div className="space-y-1">
                      <p className="font-display text-lg font-bold text-[#111111]">
                        Unlocking RAAST QR &amp; COD Options
                      </p>
                      <p className="text-xs text-[#5C5C5C]">
                        Choose your free perfume tester or 10% next-order voucher on RAAST.
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* STEP 2 — PAYMENT (RAAST QR + REWARDS OR COD) */}
                {step === 'payment' && (
                  <motion.div
                    key="step-payment"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#111111]">
                        Choose Payment Method
                      </h3>
                      <p className="mt-1 text-sm text-[#5C5C5C]">
                        Pay online via RAAST QR to receive a free perfume tester or a 10% off
                        next-order voucher.
                      </p>
                    </div>

                    {/* OPTION A: RAAST QR */}
                    <button
                      type="button"
                      disabled={!raastAvailable}
                      onClick={() => handleSelectPaymentMethod('raast')}
                      className={`w-full p-4 rounded-2xl border text-left transition-all ${
                        !raastAvailable
                          ? 'border-[#E2E2DD] bg-[#F7F7F5] opacity-70 cursor-not-allowed'
                          : paymentMethod === 'raast'
                            ? 'border-[#111111] bg-[#111111] text-white ring-1 ring-[#111111] cursor-pointer'
                            : 'border-[#D6D6D2] bg-white hover:border-[#111111] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <QrCode className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-medium tracking-[0.14em]" style={{ color: paymentMethod === 'raast' ? accent : '#5C5C5C' }}>
                              OPTION A · FREE GIFT OR 10% VOUCHER
                            </p>
                            <p className="font-display text-base font-bold">
                              Pay Online via RAAST QR
                            </p>
                            <p className="text-xs opacity-80 leading-relaxed">
                              Scan our official RAAST QR from any bank app, JazzCash, or Easypaisa.
                            </p>
                          </div>
                        </div>
                        {paymentMethod === 'raast' && <Check className="w-5 h-5 shrink-0" />}
                      </div>
                    </button>

                    {/* RAAST Reward Choices & QR Code */}
                    {raastAvailable && paymentMethod === 'raast' && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F7F5] border border-[#D6D6D2] space-y-4">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-[#111111]">
                            Pick Your Online Payment Reward (Choose 1)
                          </p>
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              onClick={() => setOnlinePerk('free_perfume')}
                              className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                effectivePerk === 'free_perfume'
                                  ? 'border-[#111111] bg-white ring-1 ring-[#111111]'
                                  : 'border-[#D6D6D2] bg-white/70 hover:border-[#111111]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <Gift className="w-4 h-4 mt-0.5 text-[#111111] shrink-0" />
                                <div>
                                  <p className="text-sm font-semibold text-[#111111]">
                                    {perfumeLabel}
                                  </p>
                                  <p className="text-xs text-[#5C5C5C]">{perfumeNote}</p>
                                </div>
                              </div>
                              {effectivePerk === 'free_perfume' && (
                                <Check className="w-4 h-4 text-[#111111] shrink-0" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setOnlinePerk('voucher_10')}
                              className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                effectivePerk === 'voucher_10'
                                  ? 'border-[#111111] bg-white ring-1 ring-[#111111]'
                                  : 'border-[#D6D6D2] bg-white/70 hover:border-[#111111]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <Ticket className="w-4 h-4 mt-0.5 text-[#111111] shrink-0" />
                                <div>
                                  <p className="text-sm font-semibold text-[#111111]">
                                    {voucherLabel}
                                  </p>
                                  <p className="text-xs text-[#5C5C5C]">{voucherNote}</p>
                                </div>
                              </div>
                              {effectivePerk === 'voucher_10' && (
                                <Check className="w-4 h-4 text-[#111111] shrink-0" />
                              )}
                            </button>

                            {discountEnabled && potentialDiscountPkr > 0 && (
                              <button
                                type="button"
                                onClick={() => setOnlinePerk('discount_10')}
                                className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                  effectivePerk === 'discount_10'
                                    ? 'border-[#111111] bg-white ring-1 ring-[#111111]'
                                    : 'border-[#D6D6D2] bg-white/70 hover:border-[#111111]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <Percent className="w-4 h-4 mt-0.5 text-[#111111] shrink-0" />
                                  <div>
                                    <p className="text-sm font-semibold text-[#111111]">
                                      {discountPercent}% Instant Discount
                                    </p>
                                    <p className="text-xs text-[#15803D] font-medium tabular-nums">
                                      Save {formatPkr(potentialDiscountPkr)} immediately on this order
                                    </p>
                                  </div>
                                </div>
                                {effectivePerk === 'discount_10' && (
                                  <Check className="w-4 h-4 text-[#111111] shrink-0" />
                                )}
                              </button>
                            )}

                            {bonusLabel && (
                              <button
                                type="button"
                                onClick={() => setOnlinePerk('free_gift')}
                                className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                  effectivePerk === 'free_gift'
                                    ? 'border-[#111111] bg-white ring-1 ring-[#111111]'
                                    : 'border-[#D6D6D2] bg-white/70 hover:border-[#111111]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <Gift className="w-4 h-4 mt-0.5 text-[#111111] shrink-0" />
                                  <div>
                                    <p className="text-sm font-semibold text-[#111111]">
                                      {bonusLabel}
                                    </p>
                                    <p className="text-xs text-[#5C5C5C]">{bonusNote}</p>
                                  </div>
                                </div>
                                {effectivePerk === 'free_gift' && (
                                  <Check className="w-4 h-4 text-[#111111] shrink-0" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Uploaded RAAST QR + Details */}
                        <div className="pt-3 border-t border-[#D6D6D2] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                          <div className="sm:col-span-5 flex flex-col items-center">
                            {settings.raastQrDataUrl ? (
                              <div className="p-2.5 bg-white rounded-2xl border border-[#D6D6D2] shadow-sm">
                                <img
                                  src={settings.raastQrDataUrl}
                                  alt="Official RE:FORM RAAST QR Code"
                                  className="w-40 h-40 object-contain"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            ) : (
                              <div className="w-full min-h-[144px] p-4 rounded-2xl bg-white border border-dashed border-[#A7A7A7] flex flex-col items-center justify-center text-center gap-1.5">
                                <QrCode className="w-6 h-6 text-[#5C5C5C]" />
                                <p className="text-xs font-semibold text-[#111111]">
                                  RAAST QR pending upload
                                </p>
                                <p className="text-[11px] text-[#5C5C5C]">
                                  Upload your RAAST QR in Admin Settings.
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="sm:col-span-7 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E2DD]">
                              <span className="text-[#5C5C5C]">Amount to Pay</span>
                              <button
                                type="button"
                                onClick={() => void copyText(String(totalPkr), 'amount')}
                                className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#111111] cursor-pointer"
                              >
                                <span className="tabular-nums">{formatPkr(totalPkr)}</span>
                                {copiedKey === 'amount' ? (
                                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#5C5C5C]" />
                                )}
                              </button>
                            </div>

                            {settings.raastAccountTitle && (
                              <div className="flex justify-between gap-2">
                                <span className="text-[#5C5C5C]">Title</span>
                                <span className="font-semibold text-[#111111] text-right">
                                  {settings.raastAccountTitle}
                                </span>
                              </div>
                            )}

                            {settings.raastBankName && (
                              <div className="flex justify-between gap-2">
                                <span className="text-[#5C5C5C]">Bank / Wallet</span>
                                <span className="font-medium text-[#111111] text-right">
                                  {settings.raastBankName}
                                </span>
                              </div>
                            )}

                            {settings.raastId && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#5C5C5C]">RAAST ID</span>
                                <button
                                  type="button"
                                  onClick={() => void copyText(settings.raastId || '', 'raastid')}
                                  className="inline-flex items-center gap-1 font-mono font-medium text-[#111111] cursor-pointer"
                                >
                                  <span>{settings.raastId}</span>
                                  {copiedKey === 'raastid' ? (
                                    <Check className="w-3 h-3 text-[#15803D]" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-[#5C5C5C]" />
                                  )}
                                </button>
                              </div>
                            )}

                            {settings.raastIban && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#5C5C5C]">IBAN</span>
                                <button
                                  type="button"
                                  onClick={() => void copyText(settings.raastIban || '', 'iban')}
                                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#111111] cursor-pointer max-w-[190px]"
                                >
                                  <span className="truncate">{settings.raastIban}</span>
                                  {copiedKey === 'iban' ? (
                                    <Check className="w-3 h-3 text-[#15803D] shrink-0" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-[#5C5C5C] shrink-0" />
                                  )}
                                </button>
                              </div>
                            )}

                            <div className="pt-1.5 space-y-1">
                              <label htmlFor="raast-tid" className="block font-medium text-[#111111]">
                                RAAST TID / Reference (Optional)
                              </label>
                              <input
                                id="raast-tid"
                                type="text"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value.slice(0, 120))}
                                placeholder="Enter TID or share screenshot on WhatsApp"
                                className="w-full px-3 py-2 rounded-lg border border-[#D6D6D2] bg-white font-mono text-xs focus:outline-none focus:border-[#111111]"
                              />
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-[#5C5C5C] leading-relaxed">
                          Payment remains <strong>Pending</strong> until our team checks your RAAST
                          screenshot on WhatsApp.
                        </p>
                      </div>
                    )}

                    {/* OPTION B: CASH ON DELIVERY */}
                    <button
                      type="button"
                      onClick={() => handleSelectPaymentMethod('cod')}
                      className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                        paymentMethod === 'cod'
                          ? 'border-[#111111] bg-[#111111] text-white ring-1 ring-[#111111]'
                          : 'border-[#D6D6D2] bg-white hover:border-[#111111]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Truck className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-medium tracking-[0.14em] opacity-75">
                              OPTION B · PAY AT DOORSTEP
                            </p>
                            <p className="font-display text-base font-bold">
                              Cash on Delivery (COD)
                            </p>
                            <p className="text-xs opacity-80 leading-relaxed">
                              Pay in cash when your parcel arrives. Online gifts and vouchers apply
                              to RAAST QR payments only.
                            </p>
                          </div>
                        </div>
                        {paymentMethod === 'cod' && <Check className="w-5 h-5 shrink-0" />}
                      </div>
                    </button>
                  </motion.div>
                )}

                {/* STEP 3 — REVIEW & CONFIRM */}
                {step === 'review' && activeProduct && (
                  <motion.div
                    key="step-review"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#111111]">
                        Review &amp; Confirm
                      </h3>
                      <p className="mt-1 text-sm text-[#5C5C5C]">
                        Once submitted, we&apos;ll pack your bottle into your courier bag ready for
                        WhatsApp confirmation.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#E2E2DD] space-y-2 text-xs">
                      <div className="flex justify-between gap-3">
                        <span className="text-[#5C5C5C]">Product</span>
                        <span className="font-semibold text-[#111111] text-right">
                          {activeProduct.name} × {quantity}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#5C5C5C]">Customer</span>
                        <span className="font-medium text-[#111111] text-right">
                          {customerName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#5C5C5C]">Phone</span>
                        <span className="font-mono text-[#111111]">
                          {formatPakistanPhoneDisplay(phone)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#5C5C5C]">Delivery</span>
                        <span className="text-[#111111] text-right max-w-[260px]">
                          {address}, {effectiveCity}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#5C5C5C]">Payment</span>
                        <span className="font-semibold text-[#111111]">
                          {paymentMethod === 'raast' ? 'RAAST QR (Pending Verification)' : 'Cash on Delivery'}
                        </span>
                      </div>
                      {paymentMethod === 'raast' && effectivePerkLabel && (
                        <div className="flex justify-between gap-3 text-[#15803D] font-semibold">
                          <span>Online Reward</span>
                          <span className="text-right">{effectivePerkLabel}</span>
                        </div>
                      )}
                      {paymentMethod === 'raast' && paymentReference.trim() && (
                        <div className="flex justify-between gap-3">
                          <span className="text-[#5C5C5C]">TID / Ref</span>
                          <span className="font-mono text-[#111111]">{paymentReference.trim()}</span>
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#D6D6D2] space-y-1 tabular-nums">
                        <div className="flex justify-between text-[#5C5C5C]">
                          <span>Subtotal</span>
                          <span className="font-mono">{formatPkr(subtotalPkr)}</span>
                        </div>
                        {discountPkr > 0 && (
                          <div className="flex justify-between text-[#15803D] font-medium">
                            <span>Online Discount</span>
                            <span className="font-mono">-{formatPkr(discountPkr)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-[#5C5C5C]">
                          <span>Delivery</span>
                          <span className="font-mono">
                            {deliveryFeePkr === 0 ? 'Free' : formatPkr(deliveryFeePkr)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-bold text-[#111111] pt-1">
                          <span>Total Payable</span>
                          <span className="font-mono">{formatPkr(totalPkr)}</span>
                        </div>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[#3F3F3D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#111111] shrink-0"
                      />
                      <span>
                        I confirm these delivery details are accurate and agree to the{' '}
                        <button
                          type="button"
                          onClick={() => setShowPolicy(showPolicy === 'terms' ? null : 'terms')}
                          className="underline font-medium text-[#111111] cursor-pointer"
                        >
                          Pre-Order Terms
                        </button>{' '}
                        and{' '}
                        <button
                          type="button"
                          onClick={() => setShowPolicy(showPolicy === 'privacy' ? null : 'privacy')}
                          className="underline font-medium text-[#111111] cursor-pointer"
                        >
                          Privacy Policy
                        </button>
                        .
                      </span>
                    </label>

                    {showPolicy && (
                      <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#D6D6D2] text-[11px] text-[#5C5C5C] leading-relaxed">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-semibold text-[#111111]">
                            {showPolicy === 'terms' ? 'Pre-Order Terms' : 'Privacy Policy'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowPolicy(null)}
                            className="underline cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        {showPolicy === 'terms'
                          ? settings.preorderTerms
                          : settings.privacyPolicy}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* PROCESSING */}
                {step === 'processing' && (
                  <motion.div
                    key="step-processing"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="py-16 flex flex-col items-center justify-center text-center gap-4"
                  >
                    <div
                      className="w-10 h-10 rounded-full border-2 border-[#E2E2DD] animate-spin"
                      style={{ borderTopColor: '#111111' }}
                    />
                    <p className="font-display font-bold text-base text-[#111111]">
                      Reserving your pre-order...
                    </p>
                    <p className="text-xs text-[#5C5C5C]">
                      Securing your reference number and preparing your parcel animation.
                    </p>
                  </motion.div>
                )}

                {/* FULFILLMENT CEREMONY (Filling → Capping → Boxing → Courier Shopper → WhatsApp) */}
                {step === 'fulfillment' && confirmed && (
                  <FulfillmentExperience
                    order={confirmed}
                    settings={settings}
                    onClose={onClose}
                  />
                )}
              </AnimatePresence>

              {stepError && (
                <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{stepError}</span>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            {(step === 'details' || step === 'payment' || step === 'review') && (
              <div className="px-5 sm:px-7 py-4 bg-[#FAFAF8] border-t border-[#E2E2DD] flex items-center justify-between gap-3 shrink-0">
                {step === 'details' ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 text-xs font-medium text-[#5C5C5C] hover:text-[#111111] cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={goBack}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#D6D6D2] text-xs font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                )}

                {step !== 'review' ? (
                  <button
                    type="button"
                    onClick={goNext}
                    style={{
                      backgroundColor: '#111111',
                      color: '#FFFFFF',
                    }}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold hover:bg-[#242424] transition-colors cursor-pointer"
                  >
                    <span>
                      {step === 'details' ? 'Continue to Payment' : 'Review Order'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSubmitOrder()}
                    style={{ backgroundColor: accent, color: accentText }}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-bold hover:brightness-95 transition-all cursor-pointer shadow-sm"
                  >
                    <span>Pack &amp; Place Pre-Order</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
