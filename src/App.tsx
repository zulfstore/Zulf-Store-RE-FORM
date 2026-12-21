import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { ProductRecord, StorefrontSettings } from './types';
import { DEFAULT_PRODUCTS, DEFAULT_STOREFRONT_SETTINGS } from './lib/defaults';
import { fetchPublicCatalog, recordCampaignEvent } from './lib/firestoreService';
import { formatPkr, sanitizeSlug } from './lib/validation';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroSection } from './components/HeroSection';
import { PreorderModal } from './components/PreorderModal';
import { ProductShowcase } from './components/ProductShowcase';
import { ReformLogo } from './components/ReformLogo';
import { TrustAndPolicySections } from './components/TrustAndPolicySections';

function MainApp() {
  const [view, setView] = useState<'storefront' | 'admin'>(() => {
    if (typeof window === 'undefined') return 'storefront';
    return window.location.pathname === '/admin' || window.location.hash === '#admin'
      ? 'admin'
      : 'storefront';
  });

  const [products, setProducts] = useState<ProductRecord[]>(DEFAULT_PRODUCTS);
  const [settings, setSettings] = useState<StorefrontSettings>(DEFAULT_STOREFRONT_SETTINGS);
  const [selectedProductId, setSelectedProductId] = useState<string>(DEFAULT_PRODUCTS[0].id);
  const [preorderOpen, setPreorderOpen] = useState(false);

  const [campaignCode, setCampaignCode] = useState<string | undefined>(undefined);
  const [referralCode, setReferralCode] = useState<string | undefined>(undefined);

  const loadCatalog = useCallback(async () => {
    try {
      const snapshot = await fetchPublicCatalog();
      setProducts(snapshot.products);
      setSettings(snapshot.settings);
      setSelectedProductId((prev) =>
        snapshot.products.some((p) => p.id === prev) ? prev : snapshot.products[0]?.id || '',
      );
    } catch {
      // Keep clean default catalog display on transient network errors
    }
  }, []);

  useEffect(() => {
    void loadCatalog();

    // Capture QR campaign & referral query parameters cleanly
    const params = new URLSearchParams(window.location.search);
    const camp = params.get('campaign') || params.get('qr') || '';
    if (camp) {
      const cleanCamp = sanitizeSlug(camp);
      if (cleanCamp.length >= 2) {
        setCampaignCode(cleanCamp);
        void recordCampaignEvent({ campaignId: cleanCamp, eventType: 'visit' });
      }
    }
    const refCode = params.get('ref') || params.get('aff') || '';
    if (refCode) {
      setReferralCode(refCode.slice(0, 64));
    }

    const onPopState = () => {
      setView(
        window.location.pathname === '/admin' || window.location.hash === '#admin'
          ? 'admin'
          : 'storefront',
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [loadCatalog]);

  function openAdminView() {
    setView('admin');
    window.history.pushState({}, '', '#admin');
    window.scrollTo({ top: 0 });
  }

  function backToStorefront() {
    setView('storefront');
    window.history.pushState({}, '', window.location.pathname.replace(/\/admin$/, '') || '/');
    window.scrollTo({ top: 0 });
  }

  function handleReserve(prodId?: string) {
    if (prodId) setSelectedProductId(prodId);
    setPreorderOpen(true);
  }

  function scrollToFormula() {
    document.getElementById('formula')?.scrollIntoView({ behavior: 'smooth' });
  }

  const featuredProduct = useMemo(
    () => products.find((p) => p.isHeroFeatured) || products[0],
    [products],
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || featuredProduct,
    [products, selectedProductId, featuredProduct],
  );

  const brandAccent = useMemo(() => {
    const raw = settings.brandAccentHex;
    return raw && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#C4C4C0';
  }, [settings.brandAccentHex]);

  const brandAccentContrast = useMemo(() => {
    const r = parseInt(brandAccent.slice(1, 3), 16);
    const g = parseInt(brandAccent.slice(3, 5), 16);
    const b = parseInt(brandAccent.slice(5, 7), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 >= 145 ? '#111111' : '#FFFFFF';
  }, [brandAccent]);

  useEffect(() => {
    document.documentElement.style.setProperty('--brand-accent', brandAccent);
    document.documentElement.style.setProperty('--brand-accent-contrast', brandAccentContrast);
  }, [brandAccent, brandAccentContrast]);

  if (view === 'admin') {
    return (
      <AdminDashboard
        onBackToStorefront={backToStorefront}
        onCatalogUpdated={loadCatalog}
      />
    );
  }

  return (
    <div
      className="min-h-screen bg-[#F7F7F5] text-[#111111]"
      style={
        {
          '--brand-accent': brandAccent,
          '--brand-accent-contrast': brandAccentContrast,
        } as React.CSSProperties
      }
    >
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#111111]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#hero"
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded"
            aria-label="RE:FORM Home"
          >
            <ReformLogo variant="light" size="sm" logoDataUrl={settings.logoDataUrl} />
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D6D6D2]"
          >
            <a href="#formula" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Formula
            </a>
            <a href="#routine" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Routine
            </a>
            <a href="#track" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Track Order
            </a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleReserve(selectedProduct?.id)}
              style={{
                backgroundColor: 'var(--brand-accent, #FFFFFF)',
                color: 'var(--brand-accent-contrast, #111111)',
              }}
              className="px-4 sm:px-5 py-2.5 text-xs font-semibold rounded-full hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reserve Now
            </button>
          </div>
        </div>
      </header>

      <main>
        {selectedProduct && (
          <HeroSection
            products={products}
            selectedProduct={selectedProduct}
            settings={settings}
            onSelectProduct={setSelectedProductId}
            onReserveClick={handleReserve}
            onDiscoverClick={scrollToFormula}
          />
        )}

        <ProductShowcase
          products={products}
          selectedProductId={selectedProductId}
          onSelectProduct={setSelectedProductId}
          onReserveClick={handleReserve}
        />

        <TrustAndPolicySections
          settings={settings}
          onReserveClick={() => handleReserve(selectedProduct?.id)}
          onOpenAdmin={openAdminView}
        />
      </main>

      {/* Compact Mobile Sticky Bottom Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-[#111111]/95 backdrop-blur-md border-t border-white/12 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#A7A7A7] truncate">
              {selectedProduct?.name.replace(/^RE:FORM\s+/i, '') || 'Pre-Order'}
            </p>
            <p className="font-mono text-sm font-semibold text-white tabular-nums">
              {selectedProduct ? formatPkr(selectedProduct.pricePkr) : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleReserve(selectedProduct?.id)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-white text-[#111111] text-xs font-bold rounded-full hover:bg-[#EFEFEC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>RESERVE NOW</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Animated Multi-Step Pre-Order Modal */}
      <PreorderModal
        open={preorderOpen}
        onClose={() => setPreorderOpen(false)}
        products={products}
        initialProductId={selectedProductId}
        settings={settings}
        campaignCode={campaignCode}
        initialReferralCode={referralCode}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <MainApp />
      </MotionConfig>
    </ErrorBoundary>
  );
}
