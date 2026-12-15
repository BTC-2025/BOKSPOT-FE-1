'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  QrCode,
  Gamepad2,
  Sparkles,
  X,
  Plus,
  Minus,
  ShieldCheck,
  Users,
  Cpu,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface GamingPackage {
  id: string;
  name: string;
  hours: number;
  price: number;
  description?: string;
}

interface GamingAddon {
  id: string;
  name: string;
  price: number;
  stockLimit?: number;
  stockMode?: 'reusable' | 'consumable' | 'unlimited';
}

export interface GamingListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  gamingMeta?: {
    gamingType?: string;
    customGamingType?: string;
    hardwareSpecs?: string;
    popularGames?: string[];
    facilities?: string[];
    hourlyRate?: number;
    weekendHourlyRate?: number;
    weekendPricingEnabled?: boolean;
    includedPlayers?: number;
    maxPlayersPerStation?: number;
    extraPlayerFee?: number;
    packages?: GamingPackage[];
    addons?: GamingAddon[];
    openTime?: string;
    closeTime?: string;
    totalStations?: number;
    slotIntervalMins?: number;
    minBookingHours?: number;
    maxBookingHours?: number;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    instantQrEnabled?: boolean;
    gstPercent?: number;
    gstInclusive?: boolean;
    rulesText?: string;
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
                viewMonth === 0
                  ? (setViewMonth(11), setViewYear((y) => y - 1))
                  : setViewMonth((m) => m - 1)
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
                viewMonth === 11
                  ? (setViewMonth(0), setViewYear((y) => y + 1))
                  : setViewMonth((m) => m + 1)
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

function generateStartTimes(openTime = '10:00', closeTime = '23:00', intervalMins = 60): string[] {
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
  for (let cur = start; cur + 60 <= end; cur += intervalMins) {
    slots.push(fmt(cur));
  }
  return slots.length > 0 ? slots : [fmt(start)];
}

export default function GamingArenaBookingFlow({
  listings = [],
  selectedDate,
  merchantId,
  venueName,
  onBookSuccess,
}: {
  listings: GamingListingItem[];
  selectedDate?: string;
  merchantId?: string;
  venueName?: string;
  onBookSuccess?: (bookingSummary: any) => void;
}) {
  const router = useRouter();
  const { setSelectedService } = useBookingFlowStore();
  const [activeFilter, setActiveFilter] = useState<string>('All Stations');
  const [bookingItem, setBookingItem] = useState<GamingListingItem | null>(null);
  const [visitDate, setVisitDate] = useState<string>(
    selectedDate || new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState<string>('10:00 AM');
  const [durationHours, setDurationHours] = useState<number>(1);
  const [selectedPkgId, setSelectedPkgId] = useState<string | null>(null);
  const [stationsCount, setStationsCount] = useState<number>(1);
  const [playersCount, setPlayersCount] = useState<number>(2);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedDate) setVisitDate(selectedDate);
  }, [selectedDate]);

  const filterPills = ['All Stations', 'PS5 Pod', 'PC Gaming Rig', 'VR Arena', 'Instant QR'];

  const filtered = useMemo(() => {
    const hasRich = listings.some((l) => Boolean(l.gamingMeta));
    const base = hasRich
      ? listings.filter((l) => Boolean(l.gamingMeta))
      : listings.filter((l) => (l.basePrice ?? l.price ?? 0) > 0);
    if (activeFilter === 'All Stations') return base;
    if (activeFilter === 'Instant QR') {
      return base.filter((l) => l.gamingMeta?.instantQrEnabled !== false);
    }
    return base.filter((l) => l.gamingMeta?.gamingType === activeFilter);
  }, [listings, activeFilter]);

  const openBookingModal = (item: GamingListingItem) => {
    setBookingItem(item);
    const meta = item.gamingMeta || {};
    const times = generateStartTimes(meta.openTime, meta.closeTime, meta.slotIntervalMins || 60);
    setStartTime(times[0] || '10:00 AM');
    setDurationHours(meta.minBookingHours || 1);
    setSelectedPkgId(null);
    setStationsCount(1);
    setPlayersCount(meta.includedPlayers || 2);
    setAddonQty({});
  };

  const isWeekendVisit = useMemo(() => {
    if (!visitDate) return false;
    const d = new Date(visitDate + 'T00:00:00').getDay();
    return d === 0 || d === 6;
  }, [visitDate]);

  const pricing = useMemo(() => {
    if (!bookingItem) return { stationTotal: 0, extraPlayerTotal: 0, addonsTotal: 0, subtotal: 0, gstAmount: 0, total: 0, effectiveHours: 1 };
    const meta = bookingItem.gamingMeta || {};
    const rate =
      meta.weekendPricingEnabled && isWeekendVisit && typeof meta.weekendHourlyRate === 'number'
        ? meta.weekendHourlyRate
        : meta.hourlyRate ?? bookingItem.basePrice ?? bookingItem.price ?? 150;
    const pkg = selectedPkgId ? (meta.packages || []).find((p) => p.id === selectedPkgId) : null;
    const effectiveHours = pkg ? pkg.hours : durationHours;
    const stationTotal = (pkg ? pkg.price : rate * durationHours) * stationsCount;

    const includedTotal = (meta.includedPlayers || 2) * stationsCount;
    const extraPlayers = Math.max(0, playersCount - includedTotal);
    const extraPlayerTotal = extraPlayers * (meta.extraPlayerFee || 0) * effectiveHours;

    const addonsTotal = (meta.addons || []).reduce(
      (acc, a) => acc + a.price * (addonQty[a.id] || 0),
      0
    );
    const subtotal = stationTotal + extraPlayerTotal + addonsTotal;
    const gstRate = meta.gstPercent ?? 0;
    const gstAmount = gstRate > 0 && !meta.gstInclusive ? Math.round((subtotal * gstRate) / 100) : 0;
    return { stationTotal, extraPlayerTotal, addonsTotal, subtotal, gstAmount, total: subtotal + gstAmount, effectiveHours };
  }, [bookingItem, isWeekendVisit, selectedPkgId, durationHours, stationsCount, playersCount, addonQty]);

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff6325]">
            <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
            Verified Gaming Zones
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Select Console, PC Rig &amp; Slot</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'Zone' : 'Zones'} Available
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

      {/* Listing Cards */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const meta = item.gamingMeta || {};
          const typeLabel =
            meta.gamingType === 'Custom'
              ? meta.customGamingType || 'Gaming Zone'
              : meta.gamingType || 'Gaming Zone';
          const rate = meta.hourlyRate ?? item.basePrice ?? item.price ?? 150;

          return (
            <div
              key={item.id}
              className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-orange-200 lg:grid-cols-12"
            >
              {/* Left */}
              <div className="lg:col-span-4">
                <div className="relative h-40 w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-indigo-950 to-orange-600">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/80">
                      <Gamepad2 className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {typeLabel}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {item.description || 'Book hourly gaming slots with instant QR check-in.'}
                </p>
              </div>

              {/* Center */}
              <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                <div className="flex flex-wrap gap-2">
                  {meta.instantQrEnabled !== false && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <QrCode className="h-3 w-3" /> Instant QR
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                    <Users className="h-3 w-3" /> {meta.totalStations || 4} Stations • Up to {meta.maxPlayersPerStation || 4} Players
                  </span>
                </div>

                {meta.hardwareSpecs && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Cpu className="h-3.5 w-3.5 text-[#ff6325]" />
                    <span>{meta.hardwareSpecs}</span>
                  </div>
                )}

                {meta.popularGames && meta.popularGames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.popularGames.slice(0, 5).map((g) => (
                      <span key={g} className="rounded-lg bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                        {g}
                      </span>
                    ))}
                  </div>
                )}

                {meta.facilities && meta.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.facilities.slice(0, 4).map((f) => (
                      <span key={f} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        ✓ {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Right */}
              <div className="flex flex-col justify-between border-t border-slate-100 pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Hourly Rate</div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900">₹{rate}</span>
                    <span className="text-xs text-slate-500">/ hr</span>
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
                    Book Slot →
                  </button>
                  <div className="text-center text-[11px] font-medium text-emerald-700">
                    {meta.openTime || '10:00'} – {meta.closeTime || '23:00'} • Instant QR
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
                <p className="text-xs text-slate-500">Pick date, start time, duration &amp; stations</p>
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
                <label className="mb-1 block text-xs font-semibold text-slate-700">Visit Date</label>
                <BokspotCalendarInput value={visitDate} onChange={setVisitDate} />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Start Time</label>
                <div className="grid grid-cols-3 gap-2">
                  {generateStartTimes(
                    bookingItem.gamingMeta?.openTime,
                    bookingItem.gamingMeta?.closeTime,
                    bookingItem.gamingMeta?.slotIntervalMins || 60
                  )
                    .slice(0, 9)
                    .map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setStartTime(t)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                          startTime === t
                            ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                </div>
              </div>

              {/* Duration or Pack */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Duration / Pack</label>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => {
                        setSelectedPkgId(null);
                        setDurationHours(hrs);
                      }}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        !selectedPkgId && durationHours === hrs
                          ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {hrs} {hrs === 1 ? 'Hour' : 'Hours'}
                    </button>
                  ))}
                  {(bookingItem.gamingMeta?.packages || []).map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        selectedPkgId === pkg.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {pkg.name} (₹{pkg.price})
                    </button>
                  ))}
                </div>
              </div>

              {/* Stations & Players */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Stations</div>
                    <div className="text-[11px] text-slate-500">Max {bookingItem.gamingMeta?.totalStations || 6}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStationsCount((c) => Math.max(1, c - 1))}
                      className="rounded-lg border border-slate-200 p-1 text-slate-600"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{stationsCount}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setStationsCount((c) => Math.min(bookingItem.gamingMeta?.totalStations || 6, c + 1))
                      }
                      className="rounded-lg border border-slate-200 p-1 text-slate-600"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Players</div>
                    <div className="text-[11px] text-slate-500">
                      +₹{bookingItem.gamingMeta?.extraPlayerFee || 0}/extra
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPlayersCount((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-200 p-1 text-slate-600"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{playersCount}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlayersCount((p) =>
                          Math.min((bookingItem.gamingMeta?.maxPlayersPerStation || 4) * stationsCount, p + 1)
                        )
                      }
                      className="rounded-lg border border-slate-200 p-1 text-slate-600"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Add-ons */}
              {(bookingItem.gamingMeta?.addons || []).length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Add-ons
                  </label>
                  <div className="space-y-2">
                    {(bookingItem.gamingMeta?.addons || []).map((a) => {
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
                disabled={pricing.subtotal <= 0}
                onClick={() => {
                  const selectedAddonsList = (bookingItem.gamingMeta?.addons || [])
                    .filter((a) => (addonQty[a.id] || 0) > 0)
                    .map((a) => ({ id: a.id, name: a.name, price: a.price, qty: addonQty[a.id] }));
                  const tiersList = [
                    {
                      name: `${stationsCount} Station(s) × ${pricing.effectiveHours} hr(s)`,
                      price: pricing.stationTotal,
                      qty: 1,
                    },
                    ...(pricing.extraPlayerTotal > 0
                      ? [{ name: 'Extra Players Fee', price: pricing.extraPlayerTotal, qty: 1 }]
                      : []),
                  ];
                  const slotLabel = `${startTime} (${pricing.effectiveHours} hr${pricing.effectiveHours > 1 ? 's' : ''})`;
                  setSelectedService({
                    id: bookingItem.id,
                    merchantId,
                    venueName,
                    name: bookingItem.name,
                    category: 'Gaming Arena Booking',
                    price: pricing.subtotal,
                    basePrice: pricing.subtotal,
                    imageUrl: bookingItem.imageUrl,
                    metadata: {
                      ...bookingItem.gamingMeta,
                      visitDate,
                      date: visitDate,
                      selectedSlot: slotLabel,
                      stationsCount,
                      durationHours: pricing.effectiveHours,
                      playersCount,
                      tiers: tiersList,
                      addons: selectedAddonsList,
                      studioBooking: {
                        addons: selectedAddonsList.map((a) => ({
                          name: a.name,
                          price: a.price * a.qty,
                          qty: a.qty,
                        })),
                      },
                      gstAmount: pricing.gstAmount,
                      totalAmount: pricing.total,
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
                    stationsCount,
                    playersCount,
                    totalAmount: pricing.total,
                  });
                  setBookingItem(null);
                  router.push('/booking/checkout');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6325] py-3 text-sm font-bold text-white hover:bg-[#e5531a] disabled:opacity-40"
              >
                <ShieldCheck className="h-4 w-4" /> Proceed to Checkout →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

