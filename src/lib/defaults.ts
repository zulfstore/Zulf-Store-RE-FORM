import type { ProductRecord, QrCampaignRecord, StorefrontSettings } from '../types';

export const HERO_BOTTLE_IMAGE = '/src/assets/images/hero_reform_bottle_1797833004659.jpg';
export const CLEANSER_IMAGE = '/src/assets/images/product_cleanser_light_1797833005919.jpg';
export const MOISTURIZER_IMAGE = '/src/assets/images/product_moisturizer_light_1797833004307.jpg';
export const DUO_IMAGE = '/src/assets/images/product_duo_flatlay_1797833004691.jpg';
export const TEXTURE_MACRO_IMAGE = '/src/assets/images/editorial_texture_macro_1797833007378.jpg';
export const BRAND_LOGO_URL = '/assets/aistudio/Gemini_Generated_Image_0981d3f830e72288_35a74e27.jpeg';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'zulfstore4@gmail.com';

export const PAKISTAN_CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Abbottabad',
  'Sargodha',
  'Sukkur',
];

export const DEFAULT_PRODUCTS: ProductRecord[] = [
  {
    id: 'reform-daily-cleanser',
    sku: 'RFM-CLN-100',
    name: 'RE:FORM Daily Face Cleanser',
    shortTagline: 'First-batch pre-order for a straightforward daily wash.',
    description:
      'Built for men who want a clean, consistent morning and night routine without clutter. Full final formulation details and INCI list are published by the RE:FORM team before dispatch.',
    sizeLabel: '100 mL',
    pricePkr: 2450,
    availability: 'preorder_open',
    allocationRemaining: 250,
    estimatedDispatch: 'To be confirmed prior to first-batch dispatch',
    primaryImageUrl: CLEANSER_IMAGE,
    galleryImages: [CLEANSER_IMAGE, HERO_BOTTLE_IMAGE, TEXTURE_MACRO_IMAGE],
    features: [
      'Designed as Step 1 of a minimal two-step daily routine',
      'Clean matte pump dispenser suited for gym bag or vanity',
      'Pre-order allocation reserved directly against first batch',
      'Cash on Delivery available nationwide across Pakistan',
    ],
    ingredientsStatus: 'pending_confirmation',
    ingredients: [
      'Verified full INCI ingredient list will be published here by the RE:FORM team from the Admin Dashboard before dispatch.',
    ],
    usageInstructions: [
      'Wet face with lukewarm water.',
      'Dispense a small amount onto clean palms and gently massage over face.',
      'Rinse thoroughly and pat dry with a clean towel.',
    ],
    suitability:
      'Intended for everyday adult men’s grooming. Specific skin-type notes should be confirmed in the Admin Dashboard once final formulation documentation is locked.',
    warnings:
      'For external use only. Avoid direct contact with eyes. Perform a small patch test before first use. Discontinue use if irritation occurs.',
    displayOrder: 1,
    isActive: true,
    isHeroFeatured: true,
  },
  {
    id: 'reform-daily-moisturizer',
    sku: 'RFM-MST-050',
    name: 'RE:FORM Daily Moisturizer',
    shortTagline: 'Everyday hydration in a clean airless pump bottle.',
    description:
      'Step 2 of the RE:FORM routine, designed to pair directly after cleansing. Exact active percentages and verified INCI disclosure are maintained in the RE:FORM Admin Dashboard.',
    sizeLabel: '50 mL',
    pricePkr: 2850,
    availability: 'limited_allocation',
    allocationRemaining: 180,
    estimatedDispatch: 'To be confirmed prior to first-batch dispatch',
    primaryImageUrl: MOISTURIZER_IMAGE,
    galleryImages: [MOISTURIZER_IMAGE, HERO_BOTTLE_IMAGE, TEXTURE_MACRO_IMAGE],
    features: [
      'Measured airless pump bottle for tidy everyday dispensing',
      'Minimal matte charcoal vessel with brushed silver collar',
      'Pairs with the RE:FORM Daily Face Cleanser',
      'Flexible COD or configured PayFast pre-order checkout',
    ],
    ingredientsStatus: 'pending_confirmation',
    ingredients: [
      'Verified full INCI ingredient list will be published here by the RE:FORM team from the Admin Dashboard before dispatch.',
    ],
    usageInstructions: [
      'Start with freshly cleansed, lightly damp or dry skin.',
      'Apply an even layer to face and neck.',
      'Use as part of your morning and evening routine.',
    ],
    suitability:
      'Formulated for everyday adult men’s grooming. Confirm final skin-type suitability guidance in the Admin Dashboard prior to release.',
    warnings:
      'For external use only. Avoid direct contact with eyes. Patch test prior to regular use. Store away from direct heat and sunlight.',
    displayOrder: 2,
    isActive: true,
    isHeroFeatured: false,
  },
  {
    id: 'reform-complete-duo',
    sku: 'RFM-DUO-150',
    name: 'RE:FORM Complete Routine Duo',
    shortTagline: 'Cleanser and Moisturizer paired as one first-batch reservation.',
    description:
      'The complete two-step RE:FORM starter set: 100 mL Daily Face Cleanser and 50 mL Daily Moisturizer reserved together in one parcel with transparent PKR pricing.',
    sizeLabel: '100 mL + 50 mL',
    pricePkr: 4850,
    availability: 'preorder_open',
    allocationRemaining: 120,
    estimatedDispatch: 'To be confirmed prior to first-batch dispatch',
    primaryImageUrl: DUO_IMAGE,
    galleryImages: [DUO_IMAGE, CLEANSER_IMAGE, MOISTURIZER_IMAGE],
    features: [
      'Includes both Step 1 Cleanser (100 mL) and Step 2 Moisturizer (50 mL)',
      'Single consolidated shipment across Pakistan',
      'Transparent bundle pricing saved against individual units',
      'WhatsApp order confirmation directly with the RE:FORM team',
    ],
    ingredientsStatus: 'pending_confirmation',
    ingredients: [
      'Verified INCI disclosures for both products are updated in the RE:FORM Admin Dashboard before batch dispatch.',
    ],
    usageInstructions: [
      'Step 1: Wash with the Daily Face Cleanser and pat dry.',
      'Step 2: Follow immediately with the Daily Moisturizer.',
      'Keep both bottles tightly closed at room temperature.',
    ],
    suitability:
      'Designed as a streamlined two-step daily routine. Specific suitability notes should be confirmed in Admin settings prior to dispatch.',
    warnings:
      'For external use only. Avoid contact with eyes. Conduct a patch test before full application. Keep out of reach of children.',
    displayOrder: 3,
    isActive: true,
    isHeroFeatured: false,
  },
];

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  brandName: 'RE:FORM',
  tagline: "MEN'S SKINCARE",
  whatsappNumber: '923000000000',
  supportEmail: 'zulfstore4@gmail.com',
  officialLandingUrl: 'https://ais-pre-em7kac6437bvwxepz3na3x-776195772284.asia-east1.run.app',
  instagramUrl: 'https://instagram.com/',
  tiktokUrl: 'https://tiktok.com/',
  deliveryFeePkr: 250,
  freeDeliveryThresholdPkr: 4500,
  deliveryNote:
    'Nationwide courier delivery across Pakistan. Delivery charges are automatically waived on orders meeting the free-delivery threshold.',
  returnsPolicy:
    'Pre-order reservations may be adjusted or cancelled prior to dispatch by contacting RE:FORM on WhatsApp with your reference number. For damaged or incorrect parcels delivered in Pakistan, notify our team within 48 hours of delivery with unboxing photos so we can arrange a replacement.',
  privacyPolicy:
    'We collect your name, phone number, city, delivery address, and optional email strictly to reserve, confirm, and deliver your RE:FORM pre-order. Order records are accessible only to authorized RE:FORM team members. We never store card details on this site.',
  preorderTerms:
    'Submitting a pre-order reserves your requested allocation pending team confirmation on WhatsApp. Cash on Delivery orders are paid upon parcel arrival. RAAST QR online orders remain marked as payment pending until verified by our team against your transaction reference or screenshot. Online payment rewards (10% discount or selected free gift) apply strictly to verified RAAST QR orders. Final dispatch timing is confirmed before shipment.',
  brandAccentHex: '#C4C4C0',
  courierName: 'RE:FORM EXPRESS',
  courierLogoDataUrl: '',
  raastEnabled: true,
  raastQrDataUrl: '',
  raastAccountTitle: 'RE:FORM Men\'s Skincare',
  raastBankName: 'Add bank / wallet name in Admin',
  raastId: '',
  raastIban: '',
  onlineDiscountEnabled: true,
  onlineDiscountPercent: 10,
  freePerfumeGiftLabel: 'Free Mini Perfume Tester',
  freePerfumeGiftNote: 'Complimentary travel perfume tester packed inside your parcel.',
  nextOrderVoucherLabel: '10% Off Next-Order Voucher',
  nextOrderVoucherNote: 'Unique voucher code generated immediately to save 10% on your next RE:FORM order.',
  freeBonusGiftLabel: 'Free Bonus Grooming Gift',
  freeBonusGiftNote: 'Complimentary RE:FORM launch gift included with your parcel.',
  faqs: [
    {
      id: 'faq-preorder',
      question: 'How does pre-order confirmation work?',
      answer:
        'After submitting your reservation, your unique RFM reference number is saved securely. Tap "Send on WhatsApp to Confirm" to message our team with your prefilled details, and we confirm dispatch timing with you directly.',
    },
    {
      id: 'faq-raast',
      question: 'How does the RAAST QR online payment offer work?',
      answer:
        'Choose Pay Online via RAAST QR during Step 3 to pick either 10% instant off your subtotal, a Free Mini Perfume Gift, or a Free Bonus Grooming Gift. Scan the official RE:FORM RAAST QR code, enter your TID reference if available, and share your screenshot on WhatsApp for quick verification.',
    },
    {
      id: 'faq-payment',
      question: 'Can I pay Cash on Delivery?',
      answer:
        'Yes. Select Cash on Delivery during Step 3 to reserve your order without any online payment. You pay the exact PKR total shown in your summary when the parcel reaches your doorstep.',
    },
    {
      id: 'faq-ingredients',
      question: 'Where can I check verified product ingredients?',
      answer:
        'We do not publish guessed ingredients or unverified claims. Each product card shows its current disclosure status, and the complete verified INCI list is published directly from the RE:FORM Admin Dashboard before batch dispatch.',
    },
    {
      id: 'faq-delivery',
      question: 'Which cities do you deliver to across Pakistan?',
      answer:
        'Pre-orders are open for delivery across major and secondary cities in Pakistan including Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, and more.',
    },
  ],
};

export const DEFAULT_QR_CAMPAIGNS: Omit<QrCampaignRecord, 'createdAt'>[] = [
  {
    id: 'main-landing',
    slug: 'main-landing',
    name: 'Main Pre-Order Landing',
    channel: 'general',
    location: 'Primary packaging & bio link',
    isActive: true,
  },
  {
    id: 'gym-partner',
    slug: 'gym-partner',
    name: 'Gym Partner Counter',
    channel: 'gym',
    location: 'Reception & locker standee',
    isActive: true,
  },
  {
    id: 'barber-studio',
    slug: 'barber-studio',
    name: 'Barbershop Chair Card',
    channel: 'barbershop',
    location: 'Mirror card placement',
    isActive: true,
  },
  {
    id: 'campus-drop',
    slug: 'campus-drop',
    name: 'University Pop-Up',
    channel: 'university',
    location: 'Campus activation flyer',
    isActive: true,
  },
];
