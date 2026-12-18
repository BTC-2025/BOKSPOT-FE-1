'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Minus,
  Music,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Accessibility,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

export interface ConcertZoneItem {
  id: string;
  name: string;
  accessType: 'standing' | 'seated';
  phase: string;
  price: number;
  capacity?: number;
  proximityNote?: string;
  wheelchairAccessible?: boolean;
  maxPerBooking?: number;
}

export interface ConcertListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  source?: 'bokspot' | 'api';
  externalBookingUrl?: string;
  concertMeta?: {
    genre?: string;
    customGenre?: string;
    headliner?: string;
    supportingActs?: string[];
    ageLimit?: string;
    arenaName?: string;
    layoutPreset?: 'stadium' | 'amphitheatre' | 'indoor_club';
    zones?: ConcertZoneItem[];
    addons?: Array<{ id: string; name: string; price: number }>;
    concertDate?: string;
    gatesOpenTime?: string;
    openingActTime?: string;
    headlinerTime?: string;
    curfewTime?: string;
    facilities?: string[];
    entryMode?: 'qr_mticket' | 'rfid_wristband';
    reEntryAllowed?: boolean;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    gstPercent?: number;
    gstInclusive?: boolean;
  };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function BokspotCalendarInput({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const initialDate = value ? new Date(value + 'T00:00:00') : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-[#ff6325]"
      >
        <span>{value || 'Select Date'}</span>
        <CalendarIcon className="h-4 w-4 text-[#ff6325]" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else setViewMonth((m) => m - 1);
              }}
              className="rounded-lg p-1 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else setViewMonth((m) => m + 1);
              }}
              className="rounded-lg p-1 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full font-medium ${
                    value === iso ? 'bg-[#ff6325] font-bold text-white' : 'text-slate-700 hover:bg-orange-50'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConcertBookingFlow({
  listings = [],
  selectedDate,
  merchantId,
  venueName,
  autoOpenModal = false,
  onModalClose,
}: {
  listings: ConcertListingItem[];
  selectedDate?: string;
  merchantId?: string;
  venueName?: string;
  autoOpenModal?: boolean;
  onModalClose?: () => void;
}) {
  const router = useRouter();
  const { setSelectedService } = useBookingFlowStore();
  const [activeFilter, setActiveFilter] = useState('All Concerts');
  const [bookingItem, setBookingItem] = useState<ConcertListingItem | null>(null);
  const [visitDate, setVisitDate] = useState(selectedDate || new Date().toISOString().slice(0, 10));
  const [activeZoneId, setActiveZoneId] = useState<string>('');
  const [zoneQty, setZoneQty] = useState<Record<string, number>>({});
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedDate) setVisitDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (autoOpenModal && listings.length > 0 && !bookingItem) {
      openModal(listings[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenModal, listings]);

  const filtered = useMemo(() => {
    const hasRich = listings.some((l) => Boolean(l.concertMeta));
    const base = hasRich
      ? listings.filter((l) => Boolean(l.concertMeta))
      : listings.filter((l) => (l.basePrice ?? l.price ?? 0) > 0);
    if (activeFilter === 'All Concerts') return base;
    if (activeFilter === 'All Ages') return base.filter((l) => l.concertMeta?.ageLimit === 'All Ages');
    if (activeFilter === 'Standing Fan Pit')
      return base.filter((l) => (l.concertMeta?.zones || []).some((z) => z.accessType === 'standing'));
    return base;
  }, [listings, activeFilter]);

  const openModal = (item: ConcertListingItem) => {
    if (item.source === 'api' && item.externalBookingUrl) {
      window.open(item.externalBookingUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const meta = item.concertMeta || {};
    setBookingItem(item);
    if (meta.concertDate) setVisitDate(meta.concertDate);
    const firstZone = meta.zones?.[0];
    setActiveZoneId(firstZone?.id || '');
    setZoneQty(firstZone ? { [firstZone.id]: 1 } : {});
    setAddonQty({});
  };

  const totalPasses = useMemo(
    () => Object.values(zoneQty).reduce((acc, q) => acc + (q || 0), 0),
    [zoneQty]
  );

  const subtotal = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.concertMeta || {};
    const zonesSum = (meta.zones || []).reduce((acc, z) => acc + z.price * (zoneQty[z.id] || 0), 0);
    const addonsSum = (meta.addons || []).reduce((acc, a) => acc + a.price * (addonQty[a.id] || 0), 0);
    return zonesSum + addonsSum;
  }, [bookingItem, zoneQty, addonQty]);

  const gstAmount = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.concertMeta || {};
    const rate = meta.gstPercent ?? 0;
    if (rate <= 0 || meta.gstInclusive) return 0;
    return Math.round((subtotal * rate) / 100);
  }, [bookingItem, subtotal]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff6325]">
            <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
            Verified Live Concerts &amp; Tours
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Select Arena Zone &amp; Passes</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'Concert' : 'Concerts'} Available
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All Concerts', 'Standing Fan Pit', 'All Ages'].map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setActiveFilter(pill)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeFilter === pill ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>

      {!autoOpenModal && (
      <div className="space-y-4">
        {filtered.map((item) => {
          const meta = item.concertMeta || {};
          const genreLabel = meta.genre === 'Custom' ? meta.customGenre || 'Concert' : meta.genre || 'Live Concert';
          const minPrice =
            meta.zones && meta.zones.length > 0
              ? Math.min(...meta.zones.map((z) => z.price))
              : item.basePrice ?? item.price ?? 0;

          return (
            <div key={item.id} className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-12">
              <div className="lg:col-span-4">
                <div className="relative h-44 w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-indigo-900 to-[#ff6325]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/80">
                      <Music className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {genreLabel}
                  </span>
                  {item.source === 'api' && (
                    <span className="absolute right-2.5 top-2.5 rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      Partner Tour
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                {meta.headliner && <p className="text-[11px] font-bold text-[#ff6325]">🎸 {meta.headliner}</p>}
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description || 'Live concert experience.'}</p>
              </div>

              <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <QrCode className="h-3 w-3" /> {meta.entryMode === 'rfid_wristband' ? 'RFID Wristband' : 'Instant M-Ticket'}
                  </span>
                  {meta.ageLimit && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700">
                      <Users className="h-3 w-3" /> {meta.ageLimit}
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                    {meta.reEntryAllowed ? 'Re-entry Allowed' : 'Single Entry'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <CalendarIcon className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>{meta.concertDate || 'Upcoming'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>Gates {meta.gatesOpenTime || '17:00'} • {meta.headlinerTime || '20:00'}</span>
                  </div>
                </div>

                {meta.supportingActs && meta.supportingActs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.supportingActs.map((act) => (
                      <span key={act} className="rounded-lg bg-purple-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-purple-800">
                        + {act}
                      </span>
                    ))}
                  </div>
                )}

                {meta.zones && meta.zones.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.zones.map((z) => (
                      <span key={z.id} className="rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        {z.name}: ₹{z.price}
                      </span>
                    ))}
                  </div>
                )}

                {meta.facilities && meta.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.facilities.slice(0, 5).map((f) => (
                      <span key={f} className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between border-t border-slate-100 pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Starting from</div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900">₹{minPrice}</span>
                    <span className="text-xs text-slate-500">/ pass</span>
                  </div>
                  {(meta.gstPercent ?? 0) > 0 && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {meta.gstInclusive ? 'Inclusive of GST' : `+${meta.gstPercent}% GST applicable`}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => openModal(item)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#ff6325]"
                  >
                    {item.source === 'api' && item.externalBookingUrl ? (
                      <>Get Partner Ticket <ExternalLink className="h-3.5 w-3.5" /></>
                    ) : (
                      <>Select Zone →</>
                    )}
                  </button>
                  <div className="text-center text-[11px] font-medium text-emerald-700">
                    {item.source === 'api' ? 'Verified Partner Ticketing' : 'Interactive Arena Zone Map'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Interactive Arena Zone Map Modal */}
      {bookingItem && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{bookingItem.name}</h3>
                <p className="text-xs text-slate-500">
                  {bookingItem.concertMeta?.arenaName || 'Main Arena'} • Gates {bookingItem.concertMeta?.gatesOpenTime || '17:00'} • Headliner {bookingItem.concertMeta?.headlinerTime || '20:00'}
                </p>
              </div>
              <button type="button" onClick={() => { setBookingItem(null); onModalClose?.(); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Concert Date</label>
                <BokspotCalendarInput value={visitDate} onChange={setVisitDate} />
              </div>

              {/* BookMyShow Live / District Style Interactive Arena Zone Map (BOKSPOT Light Theme) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900">
                <div className="mb-4 text-center">
                  <div className="mx-auto w-3/4 rounded-b-2xl bg-gradient-to-r from-orange-200 via-[#ff6325] to-orange-200 py-1.5 text-[11px] font-black uppercase tracking-widest text-white shadow-xs">
                    🎸 MAIN STAGE ({(bookingItem.concertMeta?.layoutPreset || 'stadium').replace('_', ' ')})
                  </div>
                  <div className="mx-auto h-4 w-7 rounded-b-lg bg-[#ff6325]/30" />
                  <p className="mt-1 text-[10px] font-semibold text-slate-500">Tap any zone below to select passes</p>
                </div>

                <div className="space-y-2.5">
                  {(bookingItem.concertMeta?.zones || []).map((z) => {
                    const qty = zoneQty[z.id] || 0;
                    const isFocused = activeZoneId === z.id || qty > 0;
                    return (
                      <div
                        key={z.id}
                        onClick={() => setActiveZoneId(z.id)}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition cursor-pointer ${
                          isFocused
                            ? 'border-[#ff6325] bg-orange-50/80 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-orange-300'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{z.name}</span>
                            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#ff6325]">
                              {z.phase}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                              {z.accessType}
                            </span>
                            {z.wheelchairAccessible && <Accessibility className="h-3.5 w-3.5 text-sky-600" />}
                          </div>
                          {z.proximityNote && <p className="text-[11px] text-slate-500">{z.proximityNote}</p>}
                          <div className="text-xs font-extrabold text-[#ff6325]">₹{z.price.toLocaleString()}</div>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setZoneQty((p) => ({ ...p, [z.id]: Math.max(0, (p[z.id] || 0) - 1) }))}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#ff6325]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold text-slate-900">{qty}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const maxCap = z.maxPerBooking && z.maxPerBooking > 0 ? z.maxPerBooking : 10;
                              setZoneQty((p) => ({ ...p, [z.id]: Math.min(maxCap, (p[z.id] || 0) + 1) }));
                            }}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#ff6325]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(bookingItem.concertMeta?.addons || []).length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Merch &amp; F&amp;B Add-ons
                  </label>
                  <div className="space-y-2">
                    {(bookingItem.concertMeta?.addons || []).map((a) => {
                      const qty = addonQty[a.id] || 0;
                      return (
                        <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                          <div>
                            <div className="text-xs font-semibold text-slate-800">{a.name}</div>
                            <div className="text-[11px] text-slate-500">₹{a.price}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddonQty((p) => ({ ...p, [a.id]: Math.max(0, (p[a.id] || 0) - 1) }))}
                              className="rounded-lg border border-slate-200 p-1 text-slate-600"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() => setAddonQty((p) => ({ ...p, [a.id]: (p[a.id] || 0) + 1 }))}
                              className="rounded-lg border border-slate-200 p-1 text-slate-600"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={subtotal <= 0}
                onClick={() => {
                  const zoneBreakdown = (bookingItem.concertMeta?.zones || [])
                    .filter((z) => (zoneQty[z.id] || 0) > 0)
                    .map((z) => ({ id: z.id, name: z.name, price: z.price, qty: zoneQty[z.id] }));
                  const selectedAddonsList = (bookingItem.concertMeta?.addons || [])
                    .filter((a) => (addonQty[a.id] || 0) > 0)
                    .map((a) => ({ id: a.id, name: a.name, price: a.price, qty: addonQty[a.id] }));
                  const slotLabel = `Gates ${bookingItem.concertMeta?.gatesOpenTime || '17:00'} • ${bookingItem.concertMeta?.headlinerTime || '20:00'}`;

                  setSelectedService({
                    id: bookingItem.id,
                    merchantId,
                    merchant: bookingItem.concertMeta?.arenaName || venueName,
                    venueName,
                    name: bookingItem.name,
                    category: 'Concert Tickets',
                    price: subtotal,
                    basePrice: subtotal,
                    imageUrl: bookingItem.imageUrl,
                    metadata: {
                      ...bookingItem.concertMeta,
                      visitDate,
                      date: visitDate,
                      guestCount: totalPasses,
                      selectedSlot: slotLabel,
                      zoneBreakdown,
                      tiers: zoneBreakdown,
                      addons: selectedAddonsList,
                      studioBooking: {
                        addons: selectedAddonsList.map((a) => ({
                          name: a.name,
                          price: a.price * a.qty,
                          qty: a.qty,
                        })),
                      },
                      gstAmount,
                      totalAmount: subtotal + gstAmount,
                    },
                  } as any);
                  useBookingFlowStore.setState({
                    selectedDate: visitDate,
                    selectedSlot: { date: visitDate, time: slotLabel },
                    selectedAddons: selectedAddonsList,
                  } as any);
                  setBookingItem(null);
                  router.push('/booking/checkout');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6325] py-3 text-sm font-bold text-white hover:bg-[#e5531a] disabled:opacity-40"
              >
                <ShieldCheck className="h-4 w-4" /> Proceed to Checkout
                {totalPasses > 0 ? ` (${totalPasses} ${totalPasses === 1 ? 'Pass' : 'Passes'} • ₹${subtotal.toLocaleString()})` : ''} →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
