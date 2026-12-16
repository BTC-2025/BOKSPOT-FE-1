'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  QrCode,
  PartyPopper,
  Sparkles,
  X,
  Plus,
  Minus,
  ShieldCheck,
  Users,
  ExternalLink,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface EventPassTier {
  id: string;
  name: string;
  price: number;
  description?: string;
  maxPerBooking?: number;
}

interface EventAddon {
  id: string;
  name: string;
  price: number;
}

export interface EventFestivalListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  source?: 'bokspot' | 'api';
  externalBookingUrl?: string;
  eventMeta?: {
    eventType?: string;
    customEventType?: string;
    lineup?: string[];
    ageLimit?: string;
    dressCode?: string;
    facilities?: string[];
    tiers?: EventPassTier[];
    addons?: EventAddon[];
    scheduleMode?: 'single_day' | 'multi_day';
    eventDate?: string;
    endDate?: string;
    gatesOpenTime?: string;
    startTime?: string;
    endTime?: string;
    totalCapacity?: number;
    reEntryAllowed?: boolean;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    instantQrEnabled?: boolean;
    gstPercent?: number;
    gstInclusive?: boolean;
  };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function BokspotCalendarInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const initialDate = value ? new Date(value + 'T00:00:00') : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const selectDay = (day: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm text-slate-900 hover:border-[#ff6325]"
      >
        <span>{value || 'Select date'}</span>
        <CalendarIcon className="h-4 w-4 text-[#ff6325]" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-2 py-1.5">
            <button
              type="button"
              onClick={() =>
                viewMonth === 0 ? (setViewMonth(11), setViewYear((y) => y - 1)) : setViewMonth((m) => m - 1)
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm hover:text-[#ff6325]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() =>
                viewMonth === 11 ? (setViewMonth(0), setViewYear((y) => y + 1)) : setViewMonth((m) => m + 1)
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm hover:text-[#ff6325]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const mm = String(viewMonth + 1).padStart(2, '0');
              const dd = String(day).padStart(2, '0');
              const dateStr = `${viewYear}-${mm}-${dd}`;
              const isSelected = value === dateStr;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full font-medium transition ${
                    isSelected
                      ? 'bg-[#ff6325] font-bold text-white shadow-sm'
                      : 'text-slate-700 hover:bg-orange-50 hover:text-[#ff6325]'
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

export default function EventFestivalBookingFlow({
  listings = [],
  selectedDate,
  merchantId,
  venueName,
  onBookSuccess,
}: {
  listings: EventFestivalListingItem[];
  selectedDate?: string;
  merchantId?: string;
  venueName?: string;
  onBookSuccess?: (bookingSummary: any) => void;
}) {
  const router = useRouter();
  const { setSelectedService } = useBookingFlowStore();
  const [activeFilter, setActiveFilter] = useState<string>('All Events');
  const [bookingItem, setBookingItem] = useState<EventFestivalListingItem | null>(null);
  const [visitDate, setVisitDate] = useState<string>(
    selectedDate || new Date().toISOString().slice(0, 10)
  );
  const [tierQty, setTierQty] = useState<Record<string, number>>({});
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedDate) setVisitDate(selectedDate);
  }, [selectedDate]);

  const filterPills = ['All Events', 'All Ages', 'Instant QR', 'Multi-Day'];

  const filtered = useMemo(() => {
    const hasRich = listings.some((l) => Boolean(l.eventMeta));
    const base = hasRich
      ? listings.filter((l) => Boolean(l.eventMeta))
      : listings.filter((l) => (l.basePrice ?? l.price ?? 0) > 0);
    if (activeFilter === 'All Events') return base;
    if (activeFilter === 'All Ages') return base.filter((l) => l.eventMeta?.ageLimit === 'All Ages');
    if (activeFilter === 'Instant QR') return base.filter((l) => l.eventMeta?.instantQrEnabled !== false);
    if (activeFilter === 'Multi-Day') return base.filter((l) => l.eventMeta?.scheduleMode === 'multi_day');
    return base;
  }, [listings, activeFilter]);

  const openBookingModal = (item: EventFestivalListingItem) => {
    if (item.source === 'api' && item.externalBookingUrl) {
      window.open(item.externalBookingUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setBookingItem(item);
    const meta = item.eventMeta || {};
    if (meta.eventDate) setVisitDate(meta.eventDate);
    const initialTiers: Record<string, number> = {};
    if (meta.tiers && meta.tiers.length > 0) {
      initialTiers[meta.tiers[0].id] = 1;
    }
    setTierQty(initialTiers);
    setAddonQty({});
  };

  const subtotal = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.eventMeta || {};
    const tiersSum = (meta.tiers || []).reduce((acc, t) => acc + t.price * (tierQty[t.id] || 0), 0);
    const addonsSum = (meta.addons || []).reduce((acc, a) => acc + a.price * (addonQty[a.id] || 0), 0);
    return tiersSum + addonsSum;
  }, [bookingItem, tierQty, addonQty]);

  const gstAmount = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.eventMeta || {};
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
            Verified Events &amp; Festivals
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Select Passes &amp; Zones</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'Event' : 'Events'} Available
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {filterPills.map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setActiveFilter(pill)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeFilter === pill
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.map((item) => {
          const meta = item.eventMeta || {};
          const typeLabel =
            meta.eventType === 'Custom'
              ? meta.customEventType || 'Event'
              : meta.eventType || 'Event';
          const minPrice =
            meta.tiers && meta.tiers.length > 0
              ? Math.min(...meta.tiers.map((t) => t.price))
              : item.basePrice ?? item.price ?? 0;

          return (
            <div
              key={item.id}
              className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-orange-200 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <div className="relative h-40 w-full overflow-hidden rounded-xl bg-gradient-to-br from-purple-700 via-pink-600 to-orange-500">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/80">
                      <PartyPopper className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {typeLabel}
                  </span>
                  {item.source === 'api' && (
                    <span className="absolute right-2.5 top-2.5 rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      Partner Event
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {item.description || 'Book passes with instant QR entry.'}
                </p>
              </div>

              <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                <div className="flex flex-wrap gap-2">
                  {meta.instantQrEnabled !== false && item.source !== 'api' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <QrCode className="h-3 w-3" /> Instant QR Pass
                    </span>
                  )}
                  {meta.ageLimit && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700">
                      <Users className="h-3 w-3" /> {meta.ageLimit}
                    </span>
                  )}
                  {meta.dressCode && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                      {meta.dressCode}
                    </span>
                  )}
                  {meta.reEntryAllowed !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {meta.reEntryAllowed ? 'Re-entry Allowed' : 'Single Entry'}
                    </span>
                  )}
                  {meta.cancellationPolicy && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                      {meta.cancellationPolicy === 'flexible'
                        ? 'Flexible Cancellation'
                        : meta.cancellationPolicy === 'moderate'
                        ? 'Moderate Cancellation'
                        : 'Non-Refundable'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <CalendarIcon className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>
                      {meta.eventDate
                        ? meta.scheduleMode === 'multi_day' && meta.endDate
                          ? `${meta.eventDate} → ${meta.endDate}`
                          : meta.eventDate
                        : 'Upcoming'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>Gates {meta.gatesOpenTime || '16:00'} • {meta.startTime || '17:00'}</span>
                  </div>
                </div>

                {meta.lineup && meta.lineup.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.lineup.slice(0, 4).map((l) => (
                      <span key={l} className="rounded-lg bg-purple-50/70 px-2.5 py-1 text-[11px] font-semibold text-purple-800">
                        {l}
                      </span>
                    ))}
                  </div>
                )}

                {meta.tiers && meta.tiers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.tiers.map((t) => (
                      <span key={t.id} className="rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        {t.name}: ₹{t.price}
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
                    onClick={() => openBookingModal(item)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#ff6325]"
                  >
                    {item.source === 'api' && item.externalBookingUrl ? (
                      <>Get Partner Ticket <ExternalLink className="h-3.5 w-3.5" /></>
                    ) : (
                      <>Get Pass →</>
                    )}
                  </button>
                  <div className="text-center text-[11px] font-medium text-emerald-700">
                    {item.source === 'api' ? 'Verified Partner Ticketing' : 'Instant QR Entry Pass'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Booking Modal */}
      {bookingItem && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{bookingItem.name}</h3>
                <p className="text-xs text-slate-500">
                  Gates {bookingItem.eventMeta?.gatesOpenTime || '16:00'} • {bookingItem.eventMeta?.startTime || '17:00'} – {bookingItem.eventMeta?.endTime || '23:00'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Event Date</label>
                <BokspotCalendarInput value={visitDate} onChange={setVisitDate} />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Select Pass Tiers</label>
                <div className="space-y-2">
                  {(bookingItem.eventMeta?.tiers || []).map((t) => {
                    const qty = tierQty[t.id] || 0;
                    return (
                      <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                        <div>
                          <div className="text-sm font-semibold text-slate-800">{t.name}</div>
                          {t.description && <div className="text-[11px] text-slate-500">{t.description}</div>}
                          <div className="text-xs font-medium text-slate-600">₹{t.price}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setTierQty((p) => ({ ...p, [t.id]: Math.max(0, (p[t.id] || 0) - 1) }))}
                            className="rounded-lg border border-slate-200 p-1 text-slate-600"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold">{qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setTierQty((p) => {
                                const maxLimit = t.maxPerBooking && t.maxPerBooking > 0 ? t.maxPerBooking : 20;
                                return { ...p, [t.id]: Math.min(maxLimit, (p[t.id] || 0) + 1) };
                              })
                            }
                            className="rounded-lg border border-slate-200 p-1 text-slate-600"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(bookingItem.eventMeta?.addons || []).length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Add-ons
                  </label>
                  <div className="space-y-2">
                    {(bookingItem.eventMeta?.addons || []).map((a) => {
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
                  const selectedTiersList = (bookingItem.eventMeta?.tiers || [])
                    .filter((t) => (tierQty[t.id] || 0) > 0)
                    .map((t) => ({ id: t.id, name: t.name, price: t.price, qty: tierQty[t.id] }));
                  const selectedAddonsList = (bookingItem.eventMeta?.addons || [])
                    .filter((a) => (addonQty[a.id] || 0) > 0)
                    .map((a) => ({ id: a.id, name: a.name, price: a.price, qty: addonQty[a.id] }));
                  const totalPasses = selectedTiersList.reduce((acc, t) => acc + t.qty, 0);
                  const slotLabel = `Gates ${bookingItem.eventMeta?.gatesOpenTime || '16:00'} • ${bookingItem.eventMeta?.startTime || '17:00'}`;
                  setSelectedService({
                    id: bookingItem.id,
                    merchantId,
                    venueName,
                    name: bookingItem.name,
                    category: 'Events & Festivals',
                    price: subtotal,
                    basePrice: subtotal,
                    imageUrl: bookingItem.imageUrl,
                    metadata: {
                      ...bookingItem.eventMeta,
                      visitDate,
                      date: visitDate,
                      guestCount: totalPasses,
                      selectedSlot: slotLabel,
                      tiers: selectedTiersList,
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
                  onBookSuccess?.({
                    listingId: bookingItem.id,
                    visitDate,
                    slotLabel,
                    tierQty,
                    addonQty,
                    totalAmount: subtotal + gstAmount,
                  });
                  setBookingItem(null);
                  router.push('/booking/checkout');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6325] py-3 text-sm font-bold text-white hover:bg-[#e5531a] disabled:opacity-40"
              >
                <ShieldCheck className="h-4 w-4" /> Proceed to Checkout{subtotal > 0 ? ` • ₹${subtotal.toLocaleString()}` : ''} →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

