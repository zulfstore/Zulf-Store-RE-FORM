export type AvailabilityStatus = 'preorder_open' | 'limited_allocation' | 'sold_out';
export type IngredientsStatus = 'verified' | 'pending_confirmation';
export type PaymentMethod = 'cod' | 'raast';
export type OnlinePerk = 'none' | 'voucher_10' | 'discount_10' | 'free_perfume' | 'free_gift';
export type PaymentStatus = 'pending' | 'verified' | 'failed' | 'refunded';
export type OrderStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'dispatched'
  | 'delivered'
  | 'rejected'
  | 'cancelled';
export type CampaignChannel = 'gym' | 'barbershop' | 'university' | 'retail' | 'event' | 'general';

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  shortTagline?: string;
  description?: string;
  sizeLabel: string;
  pricePkr: number;
  availability: AvailabilityStatus;
  allocationRemaining?: number;
  estimatedDispatch: string;
  primaryImageUrl: string;
  galleryImages?: string[];
  features?: string[];
  ingredientsStatus: IngredientsStatus;
  ingredients?: string[];
  usageInstructions?: string[];
  suitability?: string;
  warnings?: string;
  displayOrder: number;
  isActive: boolean;
  isHeroFeatured?: boolean;
  updatedAt?: unknown;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface StorefrontSettings {
  brandName: string;
  tagline: string;
  brandAccentHex?: string;
  whatsappNumber: string;
  supportEmail?: string;
  officialLandingUrl: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  deliveryFeePkr: number;
  freeDeliveryThresholdPkr: number;
  deliveryNote?: string;
  returnsPolicy?: string;
  privacyPolicy?: string;
  preorderTerms?: string;
  logoDataUrl?: string;
  courierName?: string;
  courierLogoDataUrl?: string;
  raastEnabled?: boolean;
  raastQrDataUrl?: string;
  raastAccountTitle?: string;
  raastBankName?: string;
  raastId?: string;
  raastIban?: string;
  onlineDiscountEnabled?: boolean;
  onlineDiscountPercent?: number;
  freePerfumeGiftLabel?: string;
  freePerfumeGiftNote?: string;
  nextOrderVoucherLabel?: string;
  nextOrderVoucherNote?: string;
  freeBonusGiftLabel?: string;
  freeBonusGiftNote?: string;
  faqs?: FaqItem[];
  updatedAt?: unknown;
}

export interface PreorderRecord {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  email?: string;
  city: string;
  address: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPricePkr: number;
  subtotalPkr: number;
  discountPkr?: number;
  deliveryFeePkr: number;
  totalPkr: number;
  paymentMethod: PaymentMethod | 'payfast';
  onlinePerk?: OnlinePerk;
  onlinePerkLabel?: string;
  rewardVoucherCode?: string;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
  campaignCode?: string;
  referralCode?: string;
  termsAccepted: boolean;
  termsAcceptedAt?: unknown;
  whatsappConfirmedByStaff: boolean;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PreorderRefRecord {
  preorderId: string;
  reference: string;
  productName: string;
  quantity: number;
  totalPkr: number;
  paymentMethod: PaymentMethod | 'payfast';
  onlinePerk?: OnlinePerk;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  estimatedDispatch: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QrCampaignRecord {
  id: string;
  slug: string;
  name: string;
  channel: CampaignChannel;
  location?: string;
  isActive: boolean;
  createdAt?: unknown;
}

export interface CampaignEventRecord {
  id: string;
  campaignId: string;
  eventType: 'visit' | 'preorder';
  preorderRef?: string;
  createdAt?: unknown;
}

export interface ConfirmedOrderSummary {
  preorderId: string;
  reference: string;
  customerName: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPricePkr: number;
  subtotalPkr: number;
  discountPkr: number;
  deliveryFeePkr: number;
  totalPkr: number;
  paymentMethod: PaymentMethod;
  onlinePerk: OnlinePerk;
  onlinePerkLabel: string;
  rewardVoucherCode?: string;
  paymentReference?: string;
  paymentStatus: PaymentStatus;
  city: string;
  estimatedDispatch: string;
  whatsappMessage: string;
  whatsappUrl: string;
}
