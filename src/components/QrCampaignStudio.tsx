import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  ExternalLink,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  CampaignChannel,
  CampaignEventRecord,
  PreorderRecord,
  QrCampaignRecord,
  StorefrontSettings,
} from '../types';
import {
  adminCreateQrCampaign,
  adminDeleteQrCampaign,
  adminToggleQrCampaign,
} from '../lib/firestoreService';
import { sanitizeSlug } from '../lib/validation';

interface QrCampaignStudioProps {
  campaigns: QrCampaignRecord[];
  events: CampaignEventRecord[];
  preorders: PreorderRecord[];
  settings: StorefrontSettings;
  onRefresh: () => Promise<void>;
}

const CHANNEL_OPTIONS: { value: CampaignChannel; label: string }[] = [
  { value: 'general', label: 'General Landing' },
  { value: 'gym', label: 'Gym Partner' },
  { value: 'barbershop', label: 'Barbershop' },
  { value: 'university', label: 'University' },
  { value: 'retail', label: 'Retail Counter' },
  { value: 'event', label: 'Event / Pop-Up' },
];

export const QrCampaignStudio: React.FC<QrCampaignStudioProps> = ({
  campaigns,
  events,
  preorders,
  settings,
  onRefresh,
}) => {
  const [selectedSlug, setSelectedSlug] = useState<string>(campaigns[0]?.slug || 'main-landing');
  const [includeCenterLogo, setIncludeCenterLogo] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newChannel, setNewChannel] = useState<CampaignChannel>('gym');
  const [newLocation, setNewLocation] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!campaigns.find((c) => c.slug === selectedSlug) && campaigns[0]) {
      setSelectedSlug(campaigns[0].slug);
    }
  }, [campaigns, selectedSlug]);

  const activeCampaign = campaigns.find((c) => c.slug === selectedSlug) || null;

  // Always point QR codes to the configured deployed landing URL (never dev preview unless manually set)
  const officialBase = (settings.officialLandingUrl || window.location.origin).replace(/\/$/, '');
  const targetUrl = activeCampaign
    ? `${officialBase}/?campaign=${encodeURIComponent(activeCampaign.slug)}`
    : officialBase;

  // Compute visits and submitted preorders per campaign
  const metricsBySlug = useMemo(() => {
    const map = new Map<string, { visits: number; orders: number }>();
    for (const c of campaigns) {
      map.set(c.slug, { visits: 0, orders: 0 });
    }
    for (const ev of events) {
      const current = map.get(ev.campaignId) || { visits: 0, orders: 0 };
      if (ev.eventType === 'visit') current.visits += 1;
      map.set(ev.campaignId, current);
    }
    for (const order of preorders) {
      if (order.campaignCode) {
        const current = map.get(order.campaignCode) || { visits: 0, orders: 0 };
        current.orders += 1;
        map.set(order.campaignCode, current);
      }
    }
    return map;
  }, [campaigns, events, preorders]);

  // Render high-resolution QR on canvas (with optional centered RE:FORM mark using Error Correction H)
  useEffect(() => {
    let cancelled = false;
    async function renderQr() {
      if (!canvasRef.current) return;
      try {
        await QRCode.toCanvas(canvasRef.current, targetUrl, {
          width: 720,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#111111',
            light: '#FFFFFF',
          },
        });

        if (includeCenterLogo && canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) {
            const size = canvasRef.current.width;
            const badgeW = Math.round(size * 0.24);
            const badgeH = Math.round(size * 0.11);
            const x = Math.round((size - badgeW) / 2);
            const y = Math.round((size - badgeH) / 2);

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(x - 10, y - 10, badgeW + 20, badgeH + 20, 14);
            ctx.fill();

            ctx.fillStyle = '#111111';
            ctx.beginPath();
            ctx.roundRect(x, y, badgeW, badgeH, 10);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 ${Math.round(size * 0.045)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('RE:FORM', size / 2, size / 2 + 1);
          }
        }

        const svgStr = await QRCode.toString(targetUrl, {
          type: 'svg',
          width: 720,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#111111',
            light: '#FFFFFF',
          },
        });
        if (!cancelled) {
          setSvgMarkup(svgStr);
        }
      } catch (err) {
        console.error('QR generation failed:', err);
      }
    }
    void renderQr();
    return () => {
      cancelled = true;
    };
  }, [targetUrl, includeCenterLogo]);

  function handleDownloadPng() {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `reform-qr-${selectedSlug || 'landing'}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  }

  function handleDownloadSvg() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `reform-qr-${selectedSlug || 'landing'}.svg`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage('');
    if (newName.trim().length < 2) {
      setStatusMessage('Enter a campaign name.');
      return;
    }
    setCreating(true);
    try {
      const slug = sanitizeSlug(newSlug || newName);
      const created = await adminCreateQrCampaign({
        name: newName,
        slug,
        channel: newChannel,
        location: newLocation,
      });
      setNewName('');
      setNewSlug('');
      setNewLocation('');
      await onRefresh();
      setSelectedSlug(created.slug);
      setStatusMessage(`Campaign "${created.name}" created.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to create campaign.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live QR Preview + Export */}
        <div className="lg:col-span-5 space-y-4">
          <div
            id="qr-print-area"
            className="bg-white border border-[#E2E2DD] rounded-2xl p-6 flex flex-col items-center gap-4 text-center"
          >
            <div className="space-y-0.5">
              <p className="font-display text-lg font-bold tracking-[0.14em] text-[#111111]">
                RE:FORM
              </p>
              <p className="text-[11px] tracking-[0.22em] text-[#5C5C5C]">
                SCAN TO PRE-ORDER
              </p>
            </div>
            <canvas
              ref={canvasRef}
              className="w-full max-w-[280px] h-auto rounded-xl border border-[#EFEFEC]"
              aria-label={`QR code for ${activeCampaign?.name || 'RE:FORM landing page'}`}
            />
            <div className="space-y-1 max-w-full">
              <p className="text-sm font-semibold text-[#111111]">
                {activeCampaign?.name || 'Main Pre-Order Landing'}
              </p>
              <p className="text-[11px] font-mono text-[#5C5C5C] break-all">{targetUrl}</p>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#3A3A3A] cursor-pointer px-1">
            <input
              type="checkbox"
              checked={includeCenterLogo}
              onChange={(e) => setIncludeCenterLogo(e.target.checked)}
              className="w-4 h-4 accent-[#111111]"
            />
            <span>Include centered RE:FORM logo (uses high error correction level H)</span>
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-[#262626] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white border border-[#D6D6D2] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white border border-[#D6D6D2] text-[#111111] text-xs font-semibold rounded-xl hover:border-[#111111] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
          <p className="text-[11px] text-[#5C5C5C] leading-relaxed">
            QR destination uses the Official Deployed Landing URL from Settings. Avoid printing
            codes pointing to temporary preview links.
          </p>
        </div>

        {/* Right: Campaign Directory + New Campaign Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E2E2DD] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E2DD] flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#111111]">
                QR Campaigns ({campaigns.length})
              </h3>
            </div>
            <div className="divide-y divide-[#EFEFEC]">
              {campaigns.length === 0 ? (
                <p className="p-6 text-sm text-[#5C5C5C]">
                  No campaigns yet. Initialize the default catalog or create a campaign below.
                </p>
              ) : (
                campaigns.map((camp) => {
                  const m = metricsBySlug.get(camp.slug) || { visits: 0, orders: 0 };
                  const isSelected = camp.slug === selectedSlug;
                  return (
                    <div
                      key={camp.slug}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#F7F7F5]' : 'hover:bg-[#FAFAF8]'
                      }`}
                      onClick={() => setSelectedSlug(camp.slug)}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#111111] truncate">
                            {camp.name}
                          </span>
                          <span className="text-[11px] text-[#5C5C5C] capitalize">
                            · {camp.channel}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#5C5C5C] mt-0.5 truncate">
                          ?campaign={camp.slug}
                          {camp.location ? ` · ${camp.location}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right font-mono text-xs tabular-nums">
                          <p className="text-[#111111] font-medium">{m.orders} orders</p>
                          <p className="text-[#5C5C5C]">{m.visits} visits</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void adminToggleQrCampaign(camp.id, !camp.isActive).then(onRefresh);
                          }}
                          className="text-xs underline text-[#5C5C5C] hover:text-[#111111] cursor-pointer"
                        >
                          {camp.isActive ? 'Active' : 'Paused'}
                        </button>
                        <a
                          href={`${officialBase}/?campaign=${encodeURIComponent(camp.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 text-[#5C5C5C] hover:text-[#111111]"
                          aria-label={`Open ${camp.name}`}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void adminDeleteQrCampaign(camp.id).then(onRefresh);
                          }}
                          className="p-1.5 text-[#5C5C5C] hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${camp.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Create Campaign Form */}
          <form
            onSubmit={handleCreateCampaign}
            className="bg-white border border-[#E2E2DD] rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-[#111111]">
              Create Campaign QR Code
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C5C5C]">Campaign Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Iron House Gym Lahore"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C5C5C]">Campaign Identifier</label>
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="auto-generated if empty"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] font-mono text-sm focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C5C5C]">Channel</label>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as CampaignChannel)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] bg-white text-sm focus:outline-none focus:border-[#111111]"
                >
                  {CHANNEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#5C5C5C]">Location / Placement</label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g. Reception standee, Gulberg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6D6D2] text-sm focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#5C5C5C]">{statusMessage}</span>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white text-xs font-semibold rounded-full hover:bg-[#262626] cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{creating ? 'Creating...' : 'Add Campaign'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
