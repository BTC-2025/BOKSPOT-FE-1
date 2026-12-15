'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useBookingFlowStore } from '@/lib/store';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  QrCode,
  Ticket,
  Sparkles,
  CheckCircle2,
  X,
  Plus,
  Minus,
  ShieldCheck,
} from 'lucide-react';

interface ExhibitionTier {
  id: string;
  name: string;
  price: number;
  weekendPrice?: number;
  description?: string;
  idRequired?: boolean;
  maxPerBooking?: number;
}

interface ExhibitionAddon {
  id: string;
  name: string;
  price: number;
  stockLimit?: number;
  stockMode?: 'reusable' | 'consumable' | 'unlimited';
}

export interface ExhibitionListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  exhibitionMeta?: {
    exhibitionType?: string;
    customExhibitionType?: string;
    isOngoing?: boolean;
    startDate?: string;
    endDate?: string;
    facilities?: string[];
    tiers?: ExhibitionTier[];
    weekendPricingEnabled?: boolean;
    addons?: ExhibitionAddon[];
    entryMode?: 'time_slot' | 'all_day';
    openTime?: string;
    closeTime?: string;
    slotDurationMins?: number;
    maxCapacity?: number;
    weeklyOff?: string[];
    reEntryAllowed?: boolean;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    instantQrEnabled?: boolean;
    gstPercent?: number;
    gstInclusive?: boolean;
    rulesText?: string;
  };
}

function generateTimeSlots(openTime = '10:00', closeTime = '19:00', durationMins = 120): string[] {
  const toM = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const fmt = (mins: number) => {
    const h24 = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  };
  const start = toM(openTime);
  const end = toM(closeTime);
  const slots: string[] = [];
  for (let cur = start; cur + durationMins <= end; cur += durationMins) {
    slots.push(`${fmt(cur)} – ${fmt(cur + durationMins)}`);
  }
  return slots.length > 0 ? slots : [`${fmt(start)} – ${fmt(end)}`];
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

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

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
              onClick={prevMonth}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm hover:text-[#ff6325]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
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

export default function ExhibitionBookingFlow({
  listings = [],
  selectedDate,
  merchantId,
  venueName,
  onBookSuccess,
}: {
  listings: ExhibitionListingItem[];
  selectedDate?: string;
  merchantId?: string;
  venueName?: string;
  onBookSuccess?: (bookingSummary: any) => void;
}) {
  const router = useRouter();
  const { setSelectedService, setSelectedSlot: setStoreSlot } = useBookingFlowStore();
  const [activeFilter, setActiveFilter] = useState<string>('All Passes');
  const [bookingItem, setBookingItem] = useState<ExhibitionListingItem | null>(null);
  const [visitDate, setVisitDate] = useState<string>(
    selectedDate || new Date().toISOString().slice(0, 10)
  );

  useEffect(() => {
    if (selectedDate) setVisitDate(selectedDate);
  }, [selectedDate]);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [tierQty, setTierQty] = useState<Record<string, number>>({});
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [confirmed, setConfirmed] = useState(false);

  const filterPills = ['All Passes', 'Time-Slot Entry', 'All-Day Pass', 'Instant QR'];

  const filtered = useMemo(() => {
    if (activeFilter === 'All Passes') return listings;
    if (activeFilter === 'Time-Slot Entry') {
      return listings.filter((l) => l.exhibitionMeta?.entryMode !== 'all_day');
    }
    if (activeFilter === 'All-Day Pass') {
      return listings.filter((l) => l.exhibitionMeta?.entryMode === 'all_day');
    }
    if (activeFilter === 'Instant QR') {
      return listings.filter((l) => l.exhibitionMeta?.instantQrEnabled !== false);
    }
    return listings;
  }, [listings, activeFilter]);

  const openBookingModal = (item: ExhibitionListingItem) => {
    setBookingItem(item);
    setConfirmed(false);
    const meta = item.exhibitionMeta || {};
    const slots = generateTimeSlots(meta.openTime, meta.closeTime, meta.slotDurationMins || 120);
    setSelectedSlot(meta.entryMode === 'all_day' ? 'All-Day Entry' : slots[0] || '');
    const initialTiers: Record<string, number> = {};
    if (meta.tiers && meta.tiers.length > 0) {
      initialTiers[meta.tiers[0].id] = 1;
    }
    setTierQty(initialTiers);
    setAddonQty({});
  };

  const isWeekendVisit = useMemo(() => {
    if (!visitDate) return false;
    const d = new Date(visitDate + 'T00:00:00').getDay();
    return d === 0 || d === 6;
  }, [visitDate]);

  const getTierPrice = (t: ExhibitionTier) => {
    if (bookingItem?.exhibitionMeta?.weekendPricingEnabled && isWeekendVisit && typeof t.weekendPrice === 'number') {
      return t.weekendPrice;
    }
    return t.price;
  };

  const subtotal = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.exhibitionMeta || {};
    const tiersSum = (meta.tiers || []).reduce(
      (acc, t) => acc + getTierPrice(t) * (tierQty[t.id] || 0),
      0
    );
    const addonsSum = (meta.addons || []).reduce(
      (acc, a) => acc + a.price * (addonQty[a.id] || 0),
      0
    );
    return tiersSum + addonsSum;
  }, [bookingItem, tierQty, addonQty, isWeekendVisit]);

  const gstAmount = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.exhibitionMeta || {};
    const rate = meta.gstPercent ?? 0;
    if (rate <= 0 || meta.gstInclusive) return 0;
    return Math.round((subtotal * rate) / 100);
  }, [bookingItem, subtotal]);

  const totalAmount = subtotal + gstAmount;

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff6325]">
            <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
            Verified Exhibition Passes
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Select Exhibition &amp; Tickets</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'Pass' : 'Passes'} Available
        </span>
      </div>

      {/* Filter Pills */}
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

      {/* Listing Cards (3-column pattern) */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const meta = item.exhibitionMeta || {};
          const typeLabel =
            meta.exhibitionType === 'Custom'
              ? meta.customExhibitionType || 'Exhibition'
              : meta.exhibitionType || 'Exhibition';
          const minPrice =
            meta.tiers && meta.tiers.length > 0
              ? Math.min(...meta.tiers.map((t) => t.price))
              : item.basePrice ?? item.price ?? 0;

          return (
            <div
              key={item.id}
              className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-orange-200 lg:grid-cols-12"
            >
              {/* Left: Image & Title */}
              <div className="lg:col-span-4">
                <div className="relative h-40 w-full overflow-hidden rounded-xl bg-gradient-to-br from-orange-500 to-amber-500">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/80">
                      <Ticket className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {typeLabel}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {item.description || 'Book instant entry tickets with QR gate pass.'}
                </p>
              </div>

              {/* Center: Specs, Tiers & Add-ons */}
              <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                <div className="flex flex-wrap gap-2">
                  {meta.instantQrEnabled !== false && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <QrCode className="h-3 w-3" /> Instant QR Pass
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                    <Clock className="h-3 w-3" />
                    {meta.entryMode === 'all_day' ? 'All-Day Entry' : 'Time-Slot Entry'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <CalendarIcon className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>
                      {meta.isOngoing
                        ? 'Open Daily'
                        : meta.startDate && meta.endDate
                        ? `${meta.startDate} → ${meta.endDate}`
                        : 'Flexible Dates'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>
                      {meta.openTime || '10:00'} – {meta.closeTime || '19:00'}
                    </span>
                  </div>
                </div>

                {/* Tiers */}
                {meta.tiers && meta.tiers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.tiers.map((t) => (
                      <span
                        key={t.id}
                        className="rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                      >
                        {t.name}: ₹{t.price}
                      </span>
                    ))}
                  </div>
                )}

                {/* Facilities */}
                {meta.facilities && meta.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.facilities.slice(0, 4).map((f) => (
                      <span
                        key={f}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                      >
                        ✓ {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Price & CTA */}
              <div className="flex flex-col justify-between border-t border-slate-100 pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Starting from
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900">₹{minPrice}</span>
                    <span className="text-xs text-slate-500">/ ticket</span>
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
                    className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#ff6325]"
                  >
                    Book Ticket →
                  </button>
                  <div className="text-center text-[11px] font-medium text-emerald-700">
                    {meta.cancellationPolicy === 'flexible'
                      ? 'Free Cancellation • Instant QR'
                      : meta.cancellationPolicy === 'moderate'
                      ? '50% Refund up to 12h • Instant QR'
                      : 'Instant QR Confirmation'}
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
                <p className="text-xs text-slate-500">Select date, slot &amp; visitor tickets</p>
              </div>
              <button
                type="button"
                onClick={() => setBookingItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {confirmed ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h4 className="mt-3 text-lg font-bold text-slate-900">Booking Confirmed!</h4>
                <p className="mt-1 text-xs text-slate-500">
                  {visitDate} • {selectedSlot} • Total ₹{totalAmount}
                </p>
                <button
                  type="button"
                  onClick={() => setBookingItem(null)}
                  className="mt-5 rounded-xl bg-slate-900 px-6 py-2.5 text-xs font-bold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Visit Date</label>
                  <BokspotCalendarInput value={visitDate} onChange={setVisitDate} />
                </div>

                {bookingItem.exhibitionMeta?.entryMode !== 'all_day' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Select Time Slot
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {generateTimeSlots(
                        bookingItem.exhibitionMeta?.openTime,
                        bookingItem.exhibitionMeta?.closeTime,
                        bookingItem.exhibitionMeta?.slotDurationMins || 120
                      ).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            selectedSlot === slot
                              ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Ticket Tiers
                  </label>
                  <div className="space-y-2">
                    {(bookingItem.exhibitionMeta?.tiers || []).map((t) => {
                      const qty = tierQty[t.id] || 0;
                      const unitPrice = getTierPrice(t);
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{t.name}</div>
                            {t.description && (
                              <div className="text-[11px] text-slate-500">{t.description}</div>
                            )}
                            <div className="text-xs font-medium text-slate-600">
                              ₹{unitPrice}
                              {bookingItem.exhibitionMeta?.weekendPricingEnabled && isWeekendVisit && (
                                <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                  Weekend
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setTierQty((p) => ({ ...p, [t.id]: Math.max(0, (p[t.id] || 0) - 1) }))
                              }
                              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setTierQty((p) => ({ ...p, [t.id]: (p[t.id] || 0) + 1 }))
                              }
                              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {(bookingItem.exhibitionMeta?.addons || []).length > 0 && (
                  <div>
                    <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Add-ons
                    </label>
                    <div className="space-y-2">
                      {(bookingItem.exhibitionMeta?.addons || []).map((a) => {
                        const qty = addonQty[a.id] || 0;
                        return (
                          <div
                            key={a.id}
                            className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                          >
                            <div>
                              <div className="text-xs font-semibold text-slate-800">{a.name}</div>
                              <div className="text-[11px] text-slate-500">₹{a.price}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setAddonQty((p) => ({ ...p, [a.id]: Math.max(0, (p[a.id] || 0) - 1) }))
                                }
                                className="rounded-lg border border-slate-200 p-1 text-slate-600"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold">{qty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddonQty((p) => ({ ...p, [a.id]: (p[a.id] || 0) + 1 }))
                                }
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
                  disabled={totalAmount <= 0}
                  onClick={() => {
                    const summary = {
                      listingId: bookingItem.id,
                      visitDate,
                      selectedSlot,
                      tierQty,
                      addonQty,
                      totalAmount,
                    };
                    const selectedTiersList = (bookingItem.exhibitionMeta?.tiers || [])
                      .filter((t) => (tierQty[t.id] || 0) > 0)
                      .map((t) => ({ id: t.id, name: t.name, price: getTierPrice(t), qty: tierQty[t.id] }));
                    const selectedAddonsList = (bookingItem.exhibitionMeta?.addons || [])
                      .filter((a) => (addonQty[a.id] || 0) > 0)
                      .map((a) => ({ id: a.id, name: a.name, price: a.price, qty: addonQty[a.id] }));
                    setSelectedService({
                      id: bookingItem.id,
                      merchantId,
                      venueName,
                      name: bookingItem.name,
                      category: 'Exhibition Entry',
                      price: subtotal,
                      basePrice: subtotal,
                      imageUrl: bookingItem.imageUrl,
                      metadata: {
                        ...bookingItem.exhibitionMeta,
                        visitDate,
                        date: visitDate,
                        selectedSlot,
                        tiers: selectedTiersList,
                        addons: selectedAddonsList,
                        studioBooking: {
                          addons: selectedAddonsList.map((a) => ({
                            name: a.name,
                            price: a.price * a.qty,
                            qty: a.qty,
                          })),
                        },
                        tierQty,
                        addonQty,
                        gstAmount,
                        totalAmount,
                      },
                    } as any);
                    useBookingFlowStore.setState({
                      selectedDate: visitDate,
                      selectedSlot: {
                        date: visitDate,
                        time: selectedSlot || 'All-Day Entry',
                      },
                      selectedAddons: selectedAddonsList,
                    } as any);
                    onBookSuccess?.(summary);
                    setBookingItem(null);
                    router.push('/booking/checkout');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6325] py-3 text-sm font-bold text-white hover:bg-[#e5531a] disabled:opacity-40"
                >
                  <ShieldCheck className="h-4 w-4" /> Proceed to Checkout →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

