import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Download,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AvailabilityStatus,
  CampaignEventRecord,
  FaqItem,
  IngredientsStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PreorderRecord,
  ProductRecord,
  QrCampaignRecord,
  StorefrontSettings,
} from '../types';
import { auth, googleProvider } from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  BRAND_LOGO_URL,
  CLEANSER_IMAGE,
  DEFAULT_STOREFRONT_SETTINGS,
  DUO_IMAGE,
  HERO_BOTTLE_IMAGE,
  MOISTURIZER_IMAGE,
} from '../lib/defaults';
import {
  adminDeleteProduct,
  adminFetchCampaignEvents,
  adminFetchPreorders,
  adminFetchProducts,
  adminFetchQrCampaigns,
  adminFetchStorefrontSettings,
  adminSaveProduct,
  adminSaveStorefrontSettings,
  adminUpdatePreorder,
  formatTimestamp,
  initializeDefaultCatalogInFirestore,
} from '../lib/firestoreService';
import { extractLogoAccentHex } from '../lib/colorExtractor';
import firebaseConfig from '../../firebase-applet-config.json';
import { buildWhatsappUrl, formatPkr } from '../lib/validation';
import { QrCampaignStudio } from './QrCampaignStudio';
import { ReformLogo } from './ReformLogo';

interface AdminDashboardProps {
  onBackToStorefront: () => void;
  onCatalogUpdated: () => Promise<void>;
}

type AdminTab = 'orders' | 'products' | 'qr' | 'settings';

const ORDER_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'pending_confirmation', label: 'Pending Confirmation' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

const PAYMENT_STATUSES: { value: PaymentStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

const STUDIO_IMAGE_PRESETS = [
  { label: 'Cleanser Light', url: CLEANSER_IMAGE },
  { label: 'Moisturizer Light', url: MOISTURIZER_IMAGE },
  { label: 'Routine Duo', url: DUO_IMAGE },
  { label: 'Hero Charcoal', url: HERO_BOTTLE_IMAGE },
];

function escapeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  // Guard against CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBackToStorefront,
  onCatalogUpdated,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorCode, setAuthErrorCode] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(false);
  const [actionBanner, setActionBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [orders, setOrders] = useState<PreorderRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [campaigns, setCampaigns] = useState<QrCampaignRecord[]>([]);
  const [events, setEvents] = useState<CampaignEventRecord[]>([]);
  const [settings, setSettings] = useState<StorefrontSettings>(DEFAULT_STOREFRONT_SETTINGS);
  const [catalogEmpty, setCatalogEmpty] = useState(false);

  // Order filters & detail state
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [selectedOrder, setSelectedOrder] = useState<PreorderRecord | null>(null);
  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('pending_confirmation');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('pending');
  const [editWhatsappConfirmed, setEditWhatsappConfirmed] = useState(false);
  const [editPaymentRef, setEditPaymentRef] = useState('');
  const [editAdminNotes, setEditAdminNotes] = useState('');

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [featuresText, setFeaturesText] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [usageText, setUsageText] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAuthorizedAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  async function refreshAll() {
    if (!user || !isAuthorizedAdmin) return;
    setLoading(true);
    setActionBanner(null);
    try {
      const [fetchedOrders, fetchedProducts, fetchedSettings, fetchedCampaigns, fetchedEvents] =
        await Promise.all([
          adminFetchPreorders(paymentFilter),
          adminFetchProducts(),
          adminFetchStorefrontSettings(),
          adminFetchQrCampaigns(),
          adminFetchCampaignEvents(),
        ]);

      setOrders(fetchedOrders);
      setProducts(fetchedProducts);
      setCatalogEmpty(fetchedProducts.length === 0 || fetchedSettings === null);
      if (fetchedSettings) setSettings(fetchedSettings);
      setCampaigns(fetchedCampaigns);
      setEvents(fetchedEvents);
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load admin records.',
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authReady && isAuthorizedAdmin) {
      void refreshAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAuthorizedAdmin, paymentFilter]);

  async function handleGoogleSignIn() {
    setAuthError('');
    setAuthErrorCode('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setAuthErrorCode(code);
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not yet allowed in Firebase Authentication. Add it under Authorized domains in the Firebase Console, then try signing in again.',
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.',
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before finishing. Please try again.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.',
        );
      }
    }
  }

  async function copyCurrentDomain() {
    try {
      await navigator.clipboard.writeText(window.location.hostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  async function handleInitCatalog() {
    setLoading(true);
    setActionBanner(null);
    try {
      await initializeDefaultCatalogInFirestore();
      await refreshAll();
      await onCatalogUpdated();
      setActionBanner({
        type: 'ok',
        text: 'Default RE:FORM products, storefront settings, and QR campaigns initialized in Firestore.',
      });
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to initialize catalog.',
      });
    } finally {
      setLoading(false);
    }
  }

  function openOrderDetail(order: PreorderRecord) {
    setSelectedOrder(order);
    setEditOrderStatus(order.orderStatus);
    setEditPaymentStatus(order.paymentStatus);
    setEditWhatsappConfirmed(order.whatsappConfirmedByStaff);
    setEditPaymentRef(order.paymentReference || '');
    setEditAdminNotes(order.adminNotes || '');
  }

  async function handleSaveOrderUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    setLoading(true);
    setActionBanner(null);
    try {
      await adminUpdatePreorder({
        order: selectedOrder,
        orderStatus: editOrderStatus,
        paymentStatus: editPaymentStatus,
        whatsappConfirmedByStaff: editWhatsappConfirmed,
        adminNotes: editAdminNotes,
        paymentReference: editPaymentRef,
      });
      setSelectedOrder(null);
      await refreshAll();
      setActionBanner({
        type: 'ok',
        text: `Updated pre-order ${selectedOrder.reference}.`,
      });
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update order.',
      });
    } finally {
      setLoading(false);
    }
  }

  function openProductEditor(product?: ProductRecord) {
    const target: ProductRecord = product
      ? { ...product }
      : {
          id: `reform-item-${Date.now().toString(36)}`,
          sku: 'RFM-NEW-001',
          name: 'New RE:FORM Product',
          shortTagline: '',
          description: '',
          sizeLabel: '100 mL',
          pricePkr: 2500,
          availability: 'preorder_open',
          allocationRemaining: 100,
          estimatedDispatch: 'To be confirmed prior to dispatch',
          primaryImageUrl: CLEANSER_IMAGE,
          galleryImages: [CLEANSER_IMAGE],
          features: [],
          ingredientsStatus: 'pending_confirmation',
          ingredients: [],
          usageInstructions: [],
          suitability: '',
          warnings: 'For external use only. Patch test before first use.',
          displayOrder: products.length + 1,
          isActive: true,
          isHeroFeatured: false,
        };
    setEditingProduct(target);
    setFeaturesText((target.features || []).join('\n'));
    setIngredientsText((target.ingredients || []).join('\n'));
    setUsageText((target.usageInstructions || []).join('\n'));
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    setLoading(true);
    setActionBanner(null);
    try {
      await adminSaveProduct({
        ...editingProduct,
        features: featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        ingredients: ingredientsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        usageInstructions: usageText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setEditingProduct(null);
      await refreshAll();
      await onCatalogUpdated();
      setActionBanner({ type: 'ok', text: 'Product saved and published to storefront.' });
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save product.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setActionBanner(null);
    try {
      await adminSaveStorefrontSettings(settings);
      await onCatalogUpdated();
      setActionBanner({ type: 'ok', text: 'Storefront settings updated.' });
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setLoading(false);
    }
  }

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setActionBanner({ type: 'err', text: 'Please select a PNG, JPG, or SVG image.' });
      return;
    }
    if (file.size > 90 * 1024) {
      setActionBanner({
        type: 'err',
        text: 'Logo asset must be under 90 KB to keep page loading fast.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result as string;
        const extracted = await extractLogoAccentHex(dataUrl);
        setSettings((prev) => ({
          ...prev,
          logoDataUrl: dataUrl,
          brandAccentHex: extracted,
        }));
        setActionBanner({
          type: 'ok',
          text: `RE:FORM logo loaded and brand shade auto-matched (${extracted}). Click "Save Settings" to publish.`,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleCourierLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setActionBanner({ type: 'err', text: 'Please select a PNG, JPG, SVG, or WebP logo image.' });
      return;
    }
    if (file.size > 90 * 1024) {
      setActionBanner({
        type: 'err',
        text: 'Courier shopper logo must be under 90 KB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSettings((prev) => ({ ...prev, courierLogoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRaastQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setActionBanner({ type: 'err', text: 'Please select a PNG, JPG, or WebP QR code image.' });
      return;
    }
    if (file.size > 200 * 1024) {
      setActionBanner({
        type: 'err',
        text: 'RAAST QR image must be under 200 KB so checkout loads quickly on mobile.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSettings((prev) => ({ ...prev, raastQrDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  function handleExportCsv() {
    const headers = [
      'Reference',
      'Customer Name',
      'Phone',
      'Email',
      'City',
      'Address',
      'Product',
      'SKU',
      'Quantity',
      'Unit Price PKR',
      'Discount PKR',
      'Delivery PKR',
      'Total PKR',
      'Payment Method',
      'Online Offer',
      'Voucher Code',
      'Payment Status',
      'Payment Ref / TID',
      'Order Status',
      'WhatsApp Confirmed',
      'Campaign',
      'Referral',
      'Created At',
    ];
    const rows = filteredOrders.map((o) => [
      o.reference,
      o.customerName,
      o.phone,
      o.email || '',
      o.city,
      o.address,
      o.productName,
      o.sku,
      o.quantity,
      o.unitPricePkr,
      o.discountPkr || 0,
      o.deliveryFeePkr,
      o.totalPkr,
      o.paymentMethod.toUpperCase(),
      o.onlinePerkLabel || o.onlinePerk || 'none',
      o.rewardVoucherCode || '',
      o.paymentStatus,
      o.paymentReference || '',
      o.orderStatus,
      o.whatsappConfirmedByStaff ? 'Yes' : 'No',
      o.campaignCode || '',
      o.referralCode || '',
      formatTimestamp(o.createdAt),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reform-preorders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (!q) return true;
      return (
        order.reference.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.city.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery]);

  const kpis = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.orderStatus === 'pending_confirmation').length;
    const confirmedVal = orders
      .filter((o) => ['confirmed', 'dispatched', 'delivered'].includes(o.orderStatus))
      .reduce((sum, o) => sum + (o.totalPkr || 0), 0);
    const raastCount = orders.filter((o) => o.paymentMethod === 'raast').length;
    const codCount = orders.filter((o) => o.paymentMethod === 'cod').length;
    return { total, pending, confirmedVal, raastCount, codCount };
  }, [orders]);

  // Auth Gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
        <p className="text-sm text-[#5C5C5C]">Checking admin session...</p>
      </div>
    );
  }

  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#191919] border border-white/12 rounded-3xl p-8 space-y-6 text-center">
          <div className="flex justify-center">
            <ReformLogo variant="light" size="lg" showTagline />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-[#A7A7A7] leading-relaxed">
              Sign in with the authorized Google owner account to manage pre-orders, products,
              QR campaigns, and store settings.
            </p>
          </div>

          {user && !isAuthorizedAdmin && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/30 text-xs text-red-200">
              Signed in as <span className="font-mono">{user.email}</span>. Access is restricted to{' '}
              <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>.
            </div>
          )}

          {authError && (
            <div className="p-4 rounded-xl bg-red-950/60 border border-red-500/30 text-xs text-red-100 text-left space-y-2.5">
              <p className="leading-relaxed">{authError}</p>
              {authErrorCode === 'auth/unauthorized-domain' && typeof window !== 'undefined' && (
                <div className="space-y-2 pt-1 border-t border-red-400/20">
                  <div className="flex items-center justify-between gap-2 bg-black/40 rounded-lg px-2.5 py-2">
                    <span className="font-mono text-[11px] text-white truncate">
                      {window.location.hostname}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyCurrentDomain()}
                      className="text-[11px] font-semibold text-white underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedDomain ? 'Copied' : 'Copy domain'}
                    </button>
                  </div>
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-[11px] font-semibold text-white underline hover:text-red-200"
                  >
                    Open Firebase Console → Authentication → Settings
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            {!user ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full py-3.5 px-5 bg-white text-[#111111] font-semibold text-sm rounded-full hover:bg-[#EFEFEC] transition-colors cursor-pointer"
              >
                Sign In with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="w-full py-3.5 px-5 bg-white/10 text-white font-semibold text-sm rounded-full hover:bg-white/20 transition-colors cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStorefront}
              className="w-full py-3 text-xs text-[#A7A7A7] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Pre-Order Landing Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111111]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-[#111111] text-white border-b border-white/10">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <ReformLogo variant="light" size="sm" logoDataUrl={settings.logoDataUrl} />
            <span className="hidden sm:inline text-xs text-[#A7A7A7] whitespace-nowrap">
              Admin Operations
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#D6D6D2] hover:text-white border border-white/15 rounded-full whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="p-2 text-[#A7A7A7] hover:text-white rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Refresh admin data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#A7A7A7] hover:text-white cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-5 sm:px-8 py-8 space-y-6">
        {/* First-Run Firestore Initialization Prompt */}
        {catalogEmpty && (
          <div className="p-5 rounded-2xl bg-[#111111] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display font-semibold text-base">
                Initialize your Firestore catalog to enable live pre-orders
              </p>
              <p className="text-xs text-[#A7A7A7]">
                One click publishes the starter RE:FORM products, storefront settings, and QR
                campaigns so Firestore security rules can verify real prices on every submission.
              </p>
            </div>
            <button
              type="button"
              onClick={handleInitCatalog}
              disabled={loading}
              className="px-5 py-3 bg-white text-[#111111] text-xs font-semibold rounded-full hover:bg-[#EFEFEC] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Initialize Storefront Catalog
            </button>
          </div>
        )}

        {actionBanner && (
          <div
            className={`px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3 ${
              actionBanner.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-red-50 border border-red-200 text-red-900'
            }`}
          >
            <span>{actionBanner.text}</span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6D6D2] pb-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFEFEC] rounded-full">
            {(
              [
                { id: 'orders', label: 'Pre-Orders', icon: ShoppingBag },
                { id: 'products', label: 'Products', icon: Package },
                { id: 'qr', label: 'QR Campaigns', icon: QrCode },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white'
                      : 'text-[#5C5C5C] hover:text-[#111111]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-white border border-[#E2E2DD] rounded-2xl">
                <p className="text-xs text-[#5C5C5C]">Total Pre-Orders</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{kpis.total}</p>
              </div>
              <div className="p-5 bg-white border border-[#E2E2DD] rounded-2xl">
                <p className="text-xs text-[#5C5C5C]">Pending Confirmation</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{kpis.pending}</p>
              </div>
              <div className="p-5 bg-white border border-[#E2E2DD] rounded-2xl">
                <p className="text-xs text-[#5C5C5C]">Confirmed Value</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {formatPkr(kpis.confirmedVal)}
                </p>
              </div>
              <div className="p-5 bg-white border border-[#E2E2DD] rounded-2xl">
                <p className="text-xs text-[#5C5C5C]">COD / RAAST Split</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {kpis.codCount} / {kpis.raastCount}
                </p>
              </div>
            </div>

            {/* Search, Filter & Export Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-[#A7A7A7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, city, or RFM ref"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D6D6D2] rounded-xl text-sm focus:outline-none focus:border-[#111111]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#EFEFEC] rounded-xl">
                  {(['all', 'cod', 'raast'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentFilter(m)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                        paymentFilter === m
                          ? 'bg-white text-[#111111] shadow-sm'
                          : 'text-[#5C5C5C] hover:text-[#111111]'
                      }`}
                    >
                      {m === 'all' ? 'All' : m === 'cod' ? 'COD' : 'RAAST'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredOrders.length === 0}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#262626] whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Orders Table */}
            <div className="bg-white border border-[#E2E2DD] rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[820px]">
                <thead className="border-b border-[#E2E2DD] text-[11px] font-semibold tracking-wider text-[#5C5C5C] bg-[#FAFAF8]">
                  <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEC]">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#5C5C5C]">
                        No pre-orders match the current view.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => openOrderDetail(order)}
                        className="hover:bg-[#F7F7F5] cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#111111]">
                          {order.reference}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#111111]">{order.customerName}</p>
                          <p className="font-mono text-xs text-[#5C5C5C]">
                            {order.phone} · {order.city}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-[#111111] truncate max-w-[200px]">
                            {order.productName}
                          </p>
                          <p className="text-xs text-[#5C5C5C] tabular-nums">
                            Qty {order.quantity}
                            {order.campaignCode ? ` · QR: ${order.campaignCode}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-medium tabular-nums">
                          {formatPkr(order.totalPkr)}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[#111111]">
                            {order.paymentMethod === 'raast'
                              ? 'RAAST QR'
                              : order.paymentMethod === 'payfast'
                                ? 'Online'
                                : 'COD'}
                          </p>
                          <p className="text-[#5C5C5C] capitalize">
                            {order.paymentStatus}
                            {order.onlinePerk && order.onlinePerk !== 'none'
                              ? ` · ${
                                  order.onlinePerk === 'discount_10'
                                    ? order.discountPkr
                                      ? `-${formatPkr(order.discountPkr)}`
                                      : '10% off'
                                    : order.onlinePerk === 'voucher_10'
                                      ? order.rewardVoucherCode || '10% voucher'
                                      : order.onlinePerkLabel || order.onlinePerk
                                }`
                              : ''}
                          </p>
                          {order.rewardVoucherCode && (
                            <p className="font-mono text-[10px] font-semibold text-[#15803D]">
                              {order.rewardVoucherCode}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[#111111]">
                            {ORDER_STATUSES.find((s) => s.value === order.orderStatus)?.label ||
                              order.orderStatus}
                          </p>
                          <p className="text-[#5C5C5C]">
                            {order.whatsappConfirmedByStaff ? 'WA confirmed' : 'Awaiting WA'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#5C5C5C] whitespace-nowrap">
                          {formatTimestamp(order.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold">Product Catalog</h2>
                <p className="text-xs text-[#5C5C5C]">
                  Every detail shown on the public landing page is edited here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openProductEditor()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-full hover:bg-[#262626] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white border border-[#E2E2DD] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EFEFEC]">
                      <img
                        src={prod.primaryImageUrl}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div>
                      <p className="font-mono text-[11px] text-[#5C5C5C]">
                        {prod.sku} · {prod.sizeLabel} · {prod.isActive ? 'Active' : 'Hidden'}
                      </p>
                      <h3 className="font-display font-bold text-base mt-0.5">{prod.name}</h3>
                      <p className="font-mono text-sm font-semibold mt-1 tabular-nums">
                        {formatPkr(prod.pricePkr)}
                      </p>
                    </div>
                    <p className="text-xs text-[#5C5C5C]">
                      Ingredients:{' '}
                      <strong className="text-[#111111]">
                        {prod.ingredientsStatus === 'verified'
                          ? 'Verified'
                          : 'Pending confirmation'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t border-[#EFEFEC]">
                    <button
                      type="button"
                      onClick={() => openProductEditor(prod)}
                      className="flex-1 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#262626] cursor-pointer"
                    >
                      Edit Product
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void adminDeleteProduct(prod.id).then(async () => {
                          await refreshAll();
                          await onCatalogUpdated();
                        });
                      }}
                      className="p-2 border border-[#D6D6D2] rounded-xl text-[#5C5C5C] hover:text-red-700 cursor-pointer"
                      aria-label={`Delete ${prod.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* QR CAMPAIGNS TAB */}
        {activeTab === 'qr' && (
          <QrCampaignStudio
            campaigns={campaigns}
            events={events}
            preorders={orders}
            settings={settings}
            onRefresh={refreshAll}
          />
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E2E2DD] rounded-2xl p-6 space-y-6 max-w-3xl"
          >
            <div>
              <h2 className="font-display text-lg font-bold">Storefront & Brand Settings</h2>
              <p className="text-xs text-[#5C5C5C] mt-1">
                Configure your WhatsApp confirmation number, official deployed URL for QR codes,
                shipping charges, social links, and legal policies.
              </p>
            </div>

            {/* RAAST QR & Online Payment Offer Settings */}
            <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-[#E2E2DD] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#111111]">
                    RAAST QR Code & Online Payment Offer
                  </h3>
                  <p className="text-xs text-[#5C5C5C] mt-0.5">
                    Upload your genuine RAAST QR image and choose the discount & free gift options
                    shown to customers who pay online.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.raastEnabled !== false}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, raastEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#111111]"
                  />
                  <span>Enable RAAST QR</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                <div className="sm:col-span-4 space-y-2.5">
                  <div className="aspect-square max-w-[180px] rounded-2xl bg-white border border-[#D6D6D2] flex items-center justify-center overflow-hidden p-2">
                    {settings.raastQrDataUrl ? (
                      <img
                        src={settings.raastQrDataUrl}
                        alt="Uploaded RAAST QR"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center space-y-1 p-3">
                        <QrCode className="w-6 h-6 mx-auto text-[#5C5C5C]" />
                        <p className="text-[11px] text-[#5C5C5C]">No QR uploaded yet</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#111111]">
                      Upload RAAST QR (max 200 KB)
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleRaastQrUpload}
                      className="text-xs w-full"
                    />
                    {settings.raastQrDataUrl && (
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, raastQrDataUrl: '' }))}
                        className="text-[11px] underline text-red-700 cursor-pointer"
                      >
                        Remove QR image
                      </button>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Account Title</label>
                    <input
                      type="text"
                      value={settings.raastAccountTitle || ''}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, raastAccountTitle: e.target.value }))
                      }
                      placeholder="RE:FORM Men's Skincare"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Bank / Wallet Name</label>
                    <input
                      type="text"
                      value={settings.raastBankName || ''}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, raastBankName: e.target.value }))
                      }
                      placeholder="e.g. Meezan Bank / JazzCash"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">RAAST ID / Mobile Number</label>
                    <input
                      type="text"
                      value={settings.raastId || ''}
                      onChange={(e) => setSettings((s) => ({ ...s, raastId: e.target.value }))}
                      placeholder="0300-1234567"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">IBAN (Optional)</label>
                    <input
                      type="text"
                      value={settings.raastIban || ''}
                      onChange={(e) => setSettings((s) => ({ ...s, raastIban: e.target.value }))}
                      placeholder="PK00MEZN0000000000000000"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Online Payment Reward Options */}
              <div className="pt-4 border-t border-[#D6D6D2] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[#111111]">
                    Online Payment Reward Options (Customer Picks 1)
                  </p>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.onlineDiscountEnabled !== false}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, onlineDiscountEnabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#111111]"
                    />
                    <span>Enable % discount offer</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold">Discount Percent (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={settings.onlineDiscountPercent ?? 10}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          onlineDiscountPercent: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold">Perfume Gift Title</label>
                    <input
                      type="text"
                      value={settings.freePerfumeGiftLabel || ''}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, freePerfumeGiftLabel: e.target.value }))
                      }
                      placeholder="Free Mini Perfume Gift"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold">Bonus Gift Title</label>
                    <input
                      type="text"
                      value={settings.freeBonusGiftLabel || ''}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, freeBonusGiftLabel: e.target.value }))
                      }
                      placeholder="Free Bonus Grooming Gift"
                      className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#5C5C5C]">
                        Perfume Gift Description
                      </label>
                      <input
                        type="text"
                        value={settings.freePerfumeGiftNote || ''}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, freePerfumeGiftNote: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#5C5C5C]">
                        Bonus Gift Description
                      </label>
                      <input
                        type="text"
                        value={settings.freeBonusGiftNote || ''}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, freeBonusGiftNote: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E2DD]">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold">
                        10% Next-Order Voucher Title
                      </label>
                      <input
                        type="text"
                        value={settings.nextOrderVoucherLabel || ''}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, nextOrderVoucherLabel: e.target.value }))
                        }
                        placeholder="10% Off Next-Order Voucher"
                        className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#5C5C5C]">
                        Next-Order Voucher Description
                      </label>
                      <input
                        type="text"
                        value={settings.nextOrderVoucherNote || ''}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, nextOrderVoucherNote: e.target.value }))
                        }
                        placeholder="Unique RFM10-XXXX code generated on RAAST orders."
                        className="w-full px-3 py-2 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Official WhatsApp Number (digits only) *</label>
                <input
                  type="text"
                  required
                  value={settings.whatsappNumber}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      whatsappNumber: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  placeholder="923001234567"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Support Email</label>
                <input
                  type="email"
                  value={settings.supportEmail || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, supportEmail: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Official Deployed Landing URL (for QR codes) *</label>
                <input
                  type="url"
                  required
                  value={settings.officialLandingUrl}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, officialLandingUrl: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Delivery Fee (PKR)</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={settings.deliveryFeePkr}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, deliveryFeePkr: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Free Delivery Threshold (PKR)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={settings.freeDeliveryThresholdPkr}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      freeDeliveryThresholdPkr: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Instagram URL</label>
                <input
                  type="url"
                  value={settings.instagramUrl || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, instagramUrl: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">TikTok URL</label>
                <input
                  type="url"
                  value={settings.tiktokUrl || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, tiktokUrl: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
            </div>

            {/* Brand Logo, Auto-Matched Shade & Courier Shopper Bag Branding */}
            <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-[#E2E2DD] space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#111111]">
                  Logo Shade &amp; Courier Shopper Bag
                </h3>
                <p className="text-xs text-[#5C5C5C] mt-0.5">
                  Upload your RE:FORM logo to automatically match the landing page accent shade,
                  and upload your courier logo to print on the animated dispatch shopper bag.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold block">
                    RE:FORM Logo Asset (max 90 KB)
                  </label>
                  <div className="h-20 rounded-xl bg-[#111111] border border-[#D6D6D2] flex items-center justify-center p-2 overflow-hidden">
                    {settings.logoDataUrl ? (
                      <img
                        src={settings.logoDataUrl}
                        alt="Uploaded RE:FORM logo"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="relative inline-flex items-center justify-center overflow-hidden h-12 w-40">
                        <img
                          src={BRAND_LOGO_URL}
                          alt="Official RE:FORM logo"
                          className="w-full h-auto max-w-none scale-[1.34] mix-blend-screen brightness-110 contrast-125"
                        />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      onChange={handleLogoUpload}
                      className="text-xs w-full"
                    />
                    {settings.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, logoDataUrl: undefined }))}
                        className="text-[11px] underline text-red-700 cursor-pointer"
                      >
                        Remove custom logo
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <label className="text-[11px] font-semibold text-[#111111] whitespace-nowrap">
                      Brand Shade
                    </label>
                    <input
                      type="color"
                      value={
                        settings.brandAccentHex && /^#[0-9a-fA-F]{6}$/.test(settings.brandAccentHex)
                          ? settings.brandAccentHex
                          : '#C4C4C0'
                      }
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, brandAccentHex: e.target.value.toUpperCase() }))
                      }
                      className="w-9 h-7 rounded cursor-pointer border border-[#D6D6D2] bg-white p-0.5"
                    />
                    <span className="font-mono text-xs text-[#5C5C5C]">
                      {(settings.brandAccentHex || '#C4C4C0').toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="text-xs font-semibold block">
                    Courier Shopper Logo (max 90 KB)
                  </label>
                  <div className="h-20 rounded-xl bg-white border border-[#D6D6D2] flex items-center justify-center p-3 overflow-hidden">
                    {settings.courierLogoDataUrl ? (
                      <img
                        src={settings.courierLogoDataUrl}
                        alt="Uploaded courier logo"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs font-bold tracking-[0.14em] text-[#111111]">
                        {(settings.courierName || 'RE:FORM EXPRESS').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      onChange={handleCourierLogoUpload}
                      className="text-xs w-full"
                    />
                    {settings.courierLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, courierLogoDataUrl: '' }))}
                        className="text-[11px] underline text-red-700 cursor-pointer"
                      >
                        Remove courier logo
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 pt-1">
                    <label className="text-[11px] font-semibold text-[#111111]">
                      Courier / Shopper Name Fallback
                    </label>
                    <input
                      type="text"
                      value={settings.courierName || ''}
                      onChange={(e) => setSettings((s) => ({ ...s, courierName: e.target.value }))}
                      placeholder="e.g. TCS / Leopard / RE:FORM EXPRESS"
                      className="w-full px-3 py-1.5 rounded-xl border border-[#D6D6D2] bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Delivery Note</label>
                <textarea
                  rows={2}
                  value={settings.deliveryNote || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, deliveryNote: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Returns & Refund Policy</label>
                <textarea
                  rows={3}
                  value={settings.returnsPolicy || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, returnsPolicy: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Privacy Policy</label>
                <textarea
                  rows={3}
                  value={settings.privacyPolicy || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, privacyPolicy: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Pre-Order Terms</label>
                <textarea
                  rows={3}
                  value={settings.preorderTerms || ''}
                  onChange={(e) => setSettings((s) => ({ ...s, preorderTerms: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
            </div>

            {/* Editable FAQs */}
            <div className="space-y-3 pt-2 border-t border-[#EFEFEC]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Frequently Asked Questions</label>
                <button
                  type="button"
                  onClick={() => {
                    const next: FaqItem = {
                      id: `faq-${Date.now()}`,
                      question: 'New question',
                      answer: 'Answer text',
                    };
                    setSettings((s) => ({ ...s, faqs: [...(s.faqs || []), next] }));
                  }}
                  className="text-xs font-medium underline cursor-pointer"
                >
                  + Add FAQ
                </button>
              </div>
              {(settings.faqs || []).map((faq, idx) => (
                <div key={faq.id} className="p-3.5 rounded-xl bg-[#F7F7F5] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => {
                        const updated = [...(settings.faqs || [])];
                        updated[idx] = { ...faq, question: e.target.value };
                        setSettings((s) => ({ ...s, faqs: updated }));
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#D6D6D2] bg-white text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          faqs: (s.faqs || []).filter((f) => f.id !== faq.id),
                        }))
                      }
                      className="text-xs text-[#5C5C5C] hover:text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const updated = [...(settings.faqs || [])];
                      updated[idx] = { ...faq, answer: e.target.value };
                      setSettings((s) => ({ ...s, faqs: updated }));
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#D6D6D2] bg-white text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white text-sm font-semibold rounded-full hover:bg-[#262626] cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>Save Settings</span>
              </button>
            </div>
          </form>
        )}
      </main>

      {/* ORDER DETAIL DRAWER */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex justify-end"
          onClick={() => setSelectedOrder(null)}
        >
          <form
            onSubmit={handleSaveOrderUpdate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white h-full overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E2DD] pb-4">
              <div>
                <p className="font-mono text-xs text-[#5C5C5C]">{selectedOrder.reference}</p>
                <h3 className="font-display text-lg font-bold">{selectedOrder.customerName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-full hover:bg-[#EFEFEC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F7F5] space-y-1.5 text-xs">
              <p>
                <strong>Phone:</strong>{' '}
                <span className="font-mono">{selectedOrder.phone}</span>
              </p>
              {selectedOrder.email && (
                <p>
                  <strong>Email:</strong> {selectedOrder.email}
                </p>
              )}
              <p>
                <strong>City:</strong> {selectedOrder.city}
              </p>
              <p>
                <strong>Address:</strong> {selectedOrder.address}
              </p>
              <p>
                <strong>Item:</strong> {selectedOrder.productName} ({selectedOrder.sku}) ×{' '}
                {selectedOrder.quantity}
              </p>
              <p className="font-mono pt-1 font-semibold">
                Total: {formatPkr(selectedOrder.totalPkr)} (
                {selectedOrder.paymentMethod === 'raast'
                  ? 'RAAST QR'
                  : selectedOrder.paymentMethod.toUpperCase()}
                )
              </p>
              {selectedOrder.onlinePerkLabel && selectedOrder.onlinePerk !== 'none' && (
                <p className="text-[#15803D] font-semibold">
                  <strong>Online Offer:</strong> {selectedOrder.onlinePerkLabel}
                </p>
              )}
              {selectedOrder.rewardVoucherCode && (
                <p className="text-[#15803D] font-semibold">
                  <strong>10% Voucher Code:</strong>{' '}
                  <span className="font-mono">{selectedOrder.rewardVoucherCode}</span>
                </p>
              )}
              {selectedOrder.discountPkr && selectedOrder.discountPkr > 0 ? (
                <p>
                  <strong>Discount Applied:</strong> -{formatPkr(selectedOrder.discountPkr)}
                </p>
              ) : null}
              {selectedOrder.paymentReference && (
                <p>
                  <strong>RAAST TID / Ref:</strong>{' '}
                  <span className="font-mono">{selectedOrder.paymentReference}</span>
                </p>
              )}
              {selectedOrder.campaignCode && (
                <p>
                  <strong>QR Campaign:</strong> {selectedOrder.campaignCode}
                </p>
              )}
              {selectedOrder.referralCode && (
                <p>
                  <strong>Referral:</strong> {selectedOrder.referralCode}
                </p>
              )}
            </div>

            <a
              href={buildWhatsappUrl(
                selectedOrder.phone.replace(/\D/g, ''),
                `Hello ${selectedOrder.customerName}! Regarding your RE:FORM pre-order ${selectedOrder.reference} (${selectedOrder.productName} x${selectedOrder.quantity}, ${formatPkr(selectedOrder.totalPkr)}).`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contact Customer on WhatsApp</span>
            </a>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Pre-Order Status</label>
                <select
                  value={editOrderStatus}
                  onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] bg-white text-sm"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Payment Status</label>
                <select
                  value={editPaymentStatus}
                  onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] bg-white text-sm"
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Payment Reference</label>
                <input
                  type="text"
                  value={editPaymentRef}
                  onChange={(e) => setEditPaymentRef(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editWhatsappConfirmed}
                  onChange={(e) => setEditWhatsappConfirmed(e.target.checked)}
                  className="w-4 h-4 accent-[#111111]"
                />
                <span>WhatsApp confirmation verified by staff</span>
              </label>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Internal Notes</label>
                <textarea
                  rows={3}
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 bg-[#111111] text-white text-xs font-semibold rounded-full hover:bg-[#262626] cursor-pointer"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-3 border border-[#D6D6D2] text-xs font-semibold rounded-full cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setEditingProduct(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E2DD] pb-3">
              <h3 className="font-display text-lg font-bold">Edit Product</h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-full hover:bg-[#EFEFEC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Product Name *</label>
                <input
                  required
                  type="text"
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, name: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">SKU *</label>
                <input
                  required
                  type="text"
                  value={editingProduct.sku}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, sku: e.target.value.toUpperCase() } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Size *</label>
                <input
                  required
                  type="text"
                  value={editingProduct.sizeLabel}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, sizeLabel: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Price (PKR) *</label>
                <input
                  required
                  type="number"
                  min={100}
                  max={500000}
                  value={editingProduct.pricePkr}
                  onChange={(e) =>
                    setEditingProduct((p) =>
                      p ? { ...p, pricePkr: Number(e.target.value) || 0 } : p,
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Availability</label>
                <select
                  value={editingProduct.availability}
                  onChange={(e) =>
                    setEditingProduct((p) =>
                      p ? { ...p, availability: e.target.value as AvailabilityStatus } : p,
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] bg-white"
                >
                  <option value="preorder_open">Pre-Order Open</option>
                  <option value="limited_allocation">Limited Allocation</option>
                  <option value="sold_out">Sold Out</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Allocation Remaining</label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.allocationRemaining ?? 0}
                  onChange={(e) =>
                    setEditingProduct((p) =>
                      p ? { ...p, allocationRemaining: Number(e.target.value) || 0 } : p,
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] font-mono"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Estimated Dispatch Date / Note *</label>
                <input
                  required
                  type="text"
                  value={editingProduct.estimatedDispatch}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, estimatedDispatch: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Primary Studio Image</label>
                <div className="flex flex-wrap gap-2 pb-1">
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setEditingProduct((p) => (p ? { ...p, primaryImageUrl: preset.url } : p))
                      }
                      className="px-2.5 py-1 text-[11px] rounded-lg border border-[#D6D6D2] hover:border-[#111111] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={editingProduct.primaryImageUrl}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, primaryImageUrl: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Short Tagline</label>
                <input
                  type="text"
                  value={editingProduct.shortTagline || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, shortTagline: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Description</label>
                <textarea
                  rows={3}
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, description: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Ingredients Status</label>
                <select
                  value={editingProduct.ingredientsStatus}
                  onChange={(e) =>
                    setEditingProduct((p) =>
                      p ? { ...p, ingredientsStatus: e.target.value as IngredientsStatus } : p,
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] bg-white"
                >
                  <option value="pending_confirmation">Pending confirmation</option>
                  <option value="verified">Verified INCI</option>
                </select>
              </div>
              <div className="flex items-end gap-4 pb-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isActive}
                    onChange={(e) =>
                      setEditingProduct((p) => (p ? { ...p, isActive: e.target.checked } : p))
                    }
                    className="w-4 h-4 accent-[#111111]"
                  />
                  <span>Visible</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isHeroFeatured)}
                    onChange={(e) =>
                      setEditingProduct((p) =>
                        p ? { ...p, isHeroFeatured: e.target.checked } : p,
                      )
                    }
                    className="w-4 h-4 accent-[#111111]"
                  />
                  <span>Hero Featured</span>
                </label>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Key Features (one per line)</label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Verified Ingredients (one per line)</label>
                <textarea
                  rows={3}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold">Usage Instructions (one step per line)</label>
                <textarea
                  rows={3}
                  value={usageText}
                  onChange={(e) => setUsageText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Suitability</label>
                <textarea
                  rows={2}
                  value={editingProduct.suitability || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, suitability: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Warnings</label>
                <textarea
                  rows={2}
                  value={editingProduct.warnings || ''}
                  onChange={(e) =>
                    setEditingProduct((p) => (p ? { ...p, warnings: e.target.value } : p))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6D6D2] text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-5 py-2.5 border border-[#D6D6D2] text-xs font-semibold rounded-full cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-full hover:bg-[#262626] cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
