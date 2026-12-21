import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, isPermissionDeniedError, OperationType } from './firestoreErrors';
import {
  DEFAULT_PRODUCTS,
  DEFAULT_QR_CAMPAIGNS,
  DEFAULT_STOREFRONT_SETTINGS,
} from './defaults';
import { sanitizeSlug } from './validation';
import type {
  CampaignChannel,
  CampaignEventRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PreorderRecord,
  PreorderRefRecord,
  ProductRecord,
  QrCampaignRecord,
  StorefrontSettings,
} from '../types';

export interface PublicCatalogSnapshot {
  products: ProductRecord[];
  settings: StorefrontSettings;
  isLiveInFirestore: boolean;
}

export async function fetchPublicCatalog(): Promise<PublicCatalogSnapshot> {
  let liveProducts: ProductRecord[] = [];
  let liveSettings: StorefrontSettings | null = null;

  try {
    const prodQ = query(
      collection(db, 'products'),
      where('isActive', '==', true),
      limit(25),
    );
    const snap = await getDocs(prodQ);
    liveProducts = snap.docs
      .map((d) => ({ ...(d.data() as Omit<ProductRecord, 'id'>), id: d.id }))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn('Could not load live products, using initial catalog defaults:', err);
    }
  }

  try {
    const settingsSnap = await getDoc(doc(db, 'publicSettings', 'storefront'));
    if (settingsSnap.exists()) {
      liveSettings = settingsSnap.data() as StorefrontSettings;
    }
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      console.warn('Could not load live settings, using defaults:', err);
    }
  }

  return {
    products: liveProducts.length > 0 ? liveProducts : DEFAULT_PRODUCTS,
    settings: liveSettings ?? DEFAULT_STOREFRONT_SETTINGS,
    isLiveInFirestore: liveProducts.length > 0 && liveSettings !== null,
  };
}

export async function initializeDefaultCatalogInFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const product of DEFAULT_PRODUCTS) {
    const { id, ...rest } = product;
    batch.set(doc(db, 'products', id), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'publicSettings', 'storefront'), {
    ...DEFAULT_STOREFRONT_SETTINGS,
    updatedAt: serverTimestamp(),
  });
  for (const campaign of DEFAULT_QR_CAMPAIGNS) {
    const { id, ...rest } = campaign;
    batch.set(doc(db, 'qrCampaigns', id), {
      ...rest,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/publicSettings/qrCampaigns');
  }
}

export async function createPreorderAtomic(params: {
  preorderId: string;
  reference: string;
  customerName: string;
  phone: string;
  email?: string;
  city: string;
  address: string;
  product: ProductRecord;
  quantity: number;
  unitPricePkr: number;
  subtotalPkr: number;
  discountPkr: number;
  deliveryFeePkr: number;
  totalPkr: number;
  paymentMethod: PaymentMethod;
  onlinePerk: 'none' | 'voucher_10' | 'discount_10' | 'free_perfume' | 'free_gift';
  onlinePerkLabel?: string;
  rewardVoucherCode?: string;
  paymentReference?: string;
  campaignCode?: string;
  referralCode?: string;
}): Promise<void> {
  const batch = writeBatch(db);
  const preorderRef = doc(db, 'preorders', params.preorderId);
  const statusMirrorRef = doc(db, 'preorderRefs', params.reference);

  const safePerk = params.paymentMethod === 'raast' ? params.onlinePerk : 'none';

  const preorderPayload: Record<string, unknown> = {
    reference: params.reference,
    customerName: params.customerName.trim().slice(0, 120),
    phone: params.phone,
    city: params.city.trim().slice(0, 80),
    address: params.address.trim().slice(0, 500),
    productId: params.product.id,
    productName: params.product.name.slice(0, 120),
    sku: params.product.sku.slice(0, 48),
    quantity: params.quantity,
    unitPricePkr: params.unitPricePkr,
    subtotalPkr: params.subtotalPkr,
    discountPkr: params.discountPkr,
    deliveryFeePkr: params.deliveryFeePkr,
    totalPkr: params.totalPkr,
    paymentMethod: params.paymentMethod,
    onlinePerk: safePerk,
    paymentStatus: 'pending',
    orderStatus: 'pending_confirmation',
    termsAccepted: true,
    termsAcceptedAt: serverTimestamp(),
    whatsappConfirmedByStaff: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.onlinePerkLabel?.trim()) {
    preorderPayload.onlinePerkLabel = params.onlinePerkLabel.trim().slice(0, 100);
  }
  if (
    params.paymentMethod === 'raast' &&
    safePerk === 'voucher_10' &&
    params.rewardVoucherCode?.trim()
  ) {
    preorderPayload.rewardVoucherCode = params.rewardVoucherCode.trim().slice(0, 24);
  }
  if (params.email?.trim()) {
    preorderPayload.email = params.email.trim().slice(0, 160);
  }
  if (params.paymentReference?.trim()) {
    preorderPayload.paymentReference = params.paymentReference.trim().slice(0, 120);
  }
  if (params.campaignCode?.trim()) {
    preorderPayload.campaignCode = sanitizeSlug(params.campaignCode);
  }
  if (params.referralCode?.trim()) {
    preorderPayload.referralCode = params.referralCode.trim().slice(0, 64);
  }

  batch.set(preorderRef, preorderPayload);

  batch.set(statusMirrorRef, {
    preorderId: params.preorderId,
    reference: params.reference,
    productName: params.product.name.slice(0, 120),
    quantity: params.quantity,
    totalPkr: params.totalPkr,
    paymentMethod: params.paymentMethod,
    onlinePerk: safePerk,
    paymentStatus: 'pending',
    orderStatus: 'pending_confirmation',
    estimatedDispatch: params.product.estimatedDispatch.slice(0, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `preorders/${params.preorderId}`);
  }
}

export async function lookupPreorderByRef(reference: string): Promise<PreorderRefRecord | null> {
  const cleanRef = reference.trim().toUpperCase();
  if (!/^RFM-[0-9]{6}-[A-Z0-9]{6}$/.test(cleanRef)) {
    return null;
  }
  try {
    const snap = await getDoc(doc(db, 'preorderRefs', cleanRef));
    if (!snap.exists()) return null;
    return snap.data() as PreorderRefRecord;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, `preorderRefs/${cleanRef}`);
  }
}

export async function recordCampaignEvent(params: {
  campaignId: string;
  eventType: 'visit' | 'preorder';
  preorderRef?: string;
}): Promise<void> {
  const slug = sanitizeSlug(params.campaignId);
  if (!slug || slug.length < 2) return;
  try {
    const campaignDoc = await getDoc(doc(db, 'qrCampaigns', slug));
    if (!campaignDoc.exists()) return;
    const eventDoc = doc(collection(db, 'campaignEvents'));
    const payload: Record<string, unknown> = {
      campaignId: slug,
      eventType: params.eventType,
      createdAt: serverTimestamp(),
    };
    if (params.preorderRef) {
      payload.preorderRef = params.preorderRef.slice(0, 32);
    }
    await setDoc(eventDoc, payload);
  } catch {
    // Non-blocking attribution event; never disrupt customer checkout UX
  }
}

// -----------------------------------------------------------------------------
// Admin Queries & Mutations (gated behind verified Google Sign-In)
// -----------------------------------------------------------------------------

export async function adminFetchProducts(): Promise<ProductRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'products'), limit(50)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<ProductRecord, 'id'>), id: d.id }))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function adminSaveProduct(product: ProductRecord): Promise<void> {
  const { id, ...rest } = product;
  const cleanId = id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 100);
  const payload: Record<string, unknown> = {
    sku: rest.sku.toUpperCase().replace(/[^A-Z0-9\-_]/g, '-').slice(0, 48),
    name: rest.name.trim().slice(0, 120),
    shortTagline: (rest.shortTagline ?? '').trim().slice(0, 140),
    description: (rest.description ?? '').trim().slice(0, 1500),
    sizeLabel: rest.sizeLabel.trim().slice(0, 40),
    pricePkr: Math.max(100, Math.min(500000, Math.round(rest.pricePkr))),
    availability: rest.availability,
    allocationRemaining: Math.max(0, Math.min(100000, Math.round(rest.allocationRemaining ?? 0))),
    estimatedDispatch: rest.estimatedDispatch.trim().slice(0, 120),
    primaryImageUrl: rest.primaryImageUrl.trim().slice(0, 500),
    galleryImages: (rest.galleryImages ?? []).filter(Boolean).slice(0, 6),
    features: (rest.features ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 10),
    ingredientsStatus: rest.ingredientsStatus,
    ingredients: (rest.ingredients ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 40),
    usageInstructions: (rest.usageInstructions ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 8),
    suitability: (rest.suitability ?? '').trim().slice(0, 600),
    warnings: (rest.warnings ?? '').trim().slice(0, 600),
    displayOrder: Math.max(0, Math.min(999, Math.round(rest.displayOrder))),
    isActive: Boolean(rest.isActive),
    isHeroFeatured: Boolean(rest.isHeroFeatured),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${cleanId}`);
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminFetchStorefrontSettings(): Promise<StorefrontSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'publicSettings', 'storefront'));
    if (!snap.exists()) return null;
    return snap.data() as StorefrontSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'publicSettings/storefront');
  }
}

export async function adminSaveStorefrontSettings(settings: StorefrontSettings): Promise<void> {
  const payload: Record<string, unknown> = {
    brandName: settings.brandName.trim().slice(0, 60),
    tagline: settings.tagline.trim().slice(0, 80),
    whatsappNumber: settings.whatsappNumber.replace(/\D/g, '').slice(0, 15),
    supportEmail: (settings.supportEmail ?? '').trim().slice(0, 120),
    officialLandingUrl: settings.officialLandingUrl.trim().slice(0, 300),
    instagramUrl: (settings.instagramUrl ?? '').trim().slice(0, 300),
    tiktokUrl: (settings.tiktokUrl ?? '').trim().slice(0, 300),
    deliveryFeePkr: Math.max(0, Math.min(10000, Math.round(settings.deliveryFeePkr))),
    freeDeliveryThresholdPkr: Math.max(0, Math.min(500000, Math.round(settings.freeDeliveryThresholdPkr))),
    deliveryNote: (settings.deliveryNote ?? '').trim().slice(0, 400),
    returnsPolicy: (settings.returnsPolicy ?? '').trim().slice(0, 1200),
    privacyPolicy: (settings.privacyPolicy ?? '').trim().slice(0, 1600),
    preorderTerms: (settings.preorderTerms ?? '').trim().slice(0, 1600),
    faqs: (settings.faqs ?? []).slice(0, 20),
    raastEnabled: settings.raastEnabled !== false,
    raastAccountTitle: (settings.raastAccountTitle ?? '').trim().slice(0, 120),
    raastBankName: (settings.raastBankName ?? '').trim().slice(0, 120),
    raastId: (settings.raastId ?? '').trim().slice(0, 60),
    raastIban: (settings.raastIban ?? '').trim().slice(0, 48),
    onlineDiscountEnabled: settings.onlineDiscountEnabled !== false,
    onlineDiscountPercent: Math.max(0, Math.min(30, Math.round(settings.onlineDiscountPercent ?? 10))),
    freePerfumeGiftLabel: (settings.freePerfumeGiftLabel ?? 'Free Perfume Tester Gift').trim().slice(0, 100),
    freePerfumeGiftNote: (settings.freePerfumeGiftNote ?? '').trim().slice(0, 200),
    nextOrderVoucherLabel: (settings.nextOrderVoucherLabel ?? '10% Off Next-Order Voucher').trim().slice(0, 100),
    nextOrderVoucherNote: (settings.nextOrderVoucherNote ?? '').trim().slice(0, 200),
    freeBonusGiftLabel: (settings.freeBonusGiftLabel ?? 'Free Bonus Grooming Gift').trim().slice(0, 100),
    freeBonusGiftNote: (settings.freeBonusGiftNote ?? '').trim().slice(0, 200),
    courierName: (settings.courierName ?? 'RE:FORM EXPRESS').trim().slice(0, 80),
    updatedAt: serverTimestamp(),
  };
  if (settings.brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(settings.brandAccentHex.trim())) {
    payload.brandAccentHex = settings.brandAccentHex.trim().toUpperCase();
  }
  if (settings.logoDataUrl) {
    payload.logoDataUrl = settings.logoDataUrl.slice(0, 120000);
  }
  if (settings.courierLogoDataUrl) {
    payload.courierLogoDataUrl = settings.courierLogoDataUrl.slice(0, 120000);
  }
  if (settings.raastQrDataUrl) {
    payload.raastQrDataUrl = settings.raastQrDataUrl.slice(0, 280000);
  }
  try {
    await setDoc(doc(db, 'publicSettings', 'storefront'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicSettings/storefront');
  }
}

export async function adminFetchPreorders(filterPayment?: 'all' | PaymentMethod): Promise<PreorderRecord[]> {
  try {
    const constraints: QueryConstraint[] = [];
    if (filterPayment && filterPayment !== 'all') {
      constraints.push(where('paymentMethod', '==', filterPayment));
    }
    constraints.push(orderBy('createdAt', 'desc'));
    constraints.push(limit(150));

    const snap = await getDocs(query(collection(db, 'preorders'), ...constraints));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<PreorderRecord, 'id'>), id: d.id }));
  } catch (error) {
    // Fallback without composite index requirement if paymentMethod + orderBy needs an index
    if (filterPayment && filterPayment !== 'all') {
      try {
        const snap = await getDocs(
          query(collection(db, 'preorders'), where('paymentMethod', '==', filterPayment), limit(150)),
        );
        return snap.docs
          .map((d) => ({ ...(d.data() as Omit<PreorderRecord, 'id'>), id: d.id }))
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
      } catch (innerError) {
        handleFirestoreError(innerError, OperationType.LIST, 'preorders');
      }
    }
    handleFirestoreError(error, OperationType.LIST, 'preorders');
  }
}

export async function adminUpdatePreorder(params: {
  order: PreorderRecord;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  whatsappConfirmedByStaff: boolean;
  adminNotes: string;
  paymentReference?: string;
}): Promise<void> {
  const batch = writeBatch(db);
  const preorderUpdates: Record<string, unknown> = {
    orderStatus: params.orderStatus,
    paymentStatus: params.paymentStatus,
    whatsappConfirmedByStaff: params.whatsappConfirmedByStaff,
    adminNotes: params.adminNotes.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };
  if (params.paymentReference !== undefined) {
    preorderUpdates.paymentReference = params.paymentReference.trim().slice(0, 120);
  }
  batch.update(doc(db, 'preorders', params.order.id), preorderUpdates);

  batch.update(doc(db, 'preorderRefs', params.order.reference), {
    orderStatus: params.orderStatus,
    paymentStatus: params.paymentStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `preorders/${params.order.id}`);
  }
}

export async function adminFetchQrCampaigns(): Promise<QrCampaignRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'qrCampaigns'), limit(100)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<QrCampaignRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'qrCampaigns');
  }
}

export async function adminCreateQrCampaign(params: {
  name: string;
  slug: string;
  channel: CampaignChannel;
  location: string;
}): Promise<QrCampaignRecord> {
  const cleanSlug = sanitizeSlug(params.slug || params.name);
  if (cleanSlug.length < 2) {
    throw new Error('Campaign slug must be at least 2 characters (letters, numbers, hyphens).');
  }
  const ref = doc(db, 'qrCampaigns', cleanSlug);
  const payload = {
    slug: cleanSlug,
    name: params.name.trim().slice(0, 120),
    channel: params.channel,
    location: params.location.trim().slice(0, 160),
    isActive: true,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(ref, payload);
    return { id: cleanSlug, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `qrCampaigns/${cleanSlug}`);
  }
}

export async function adminToggleQrCampaign(campaignId: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'qrCampaigns', campaignId), { isActive });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `qrCampaigns/${campaignId}`);
  }
}

export async function adminDeleteQrCampaign(campaignId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'qrCampaigns', campaignId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `qrCampaigns/${campaignId}`);
  }
}

export async function adminFetchCampaignEvents(): Promise<CampaignEventRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'campaignEvents'), orderBy('createdAt', 'desc'), limit(500)),
    );
    return snap.docs.map((d) => ({ ...(d.data() as Omit<CampaignEventRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'campaignEvents');
  }
}

export function getTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function formatTimestamp(val: unknown): string {
  const ms = getTimestampMs(val);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
