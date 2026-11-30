'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Camera,
  Music,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  X,
  FileText,
  Phone,
  Maximize2,
  PackageCheck,
} from 'lucide-react';

interface StudioBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
}

const STUDIO_SLOTS = [
  { time: '08:00 AM', shift: 'MORNING' },
  { time: '09:00 AM', shift: 'MORNING' },
  { time: '10:00 AM', shift: 'MORNING' },
  { time: '11:00 AM', shift: 'MORNING' },
  { time: '12:00 PM', shift: 'AFTERNOON' },
  { time: '01:00 PM', shift: 'AFTERNOON' },
  { time: '02:00 PM', shift: 'AFTERNOON' },
  { time: '03:00 PM', shift: 'AFTERNOON' },
  { time: '04:00 PM', shift: 'AFTERNOON' },
  { time: '05:00 PM', shift: 'EVENING' },
  { time: '06:00 PM', shift: 'EVENING' },
  { time: '07:00 PM', shift: 'EVENING' },
  { time: '08:00 PM', shift: 'EVENING' },
  { time: '09:00 PM', shift: 'EVENING' },
];

function toMinutes(timeStr: string): number {
  const m = (timeStr || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 600;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && h !== 12) h += 12;
  if (mer === 'AM' && h === 12) h = 0;
  return h * 60 + min;
}

export function StudioBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
}: StudioBookingFlowProps) {
  const router = useRouter();
  const todayStr = new Date().toISOString().split('T')[0];

  const resolvedFloors = useMemo(() => {
    const flat: any[] = [];
    liveServices.forEach((svc) => {
      if (Array.isArray(svc.listings) && svc.listings.length > 0) {
        flat.push(...svc.listings);
      } else {
        flat.push(svc);
      }
    });
    return flat;
  }, [liveServices]);

  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedShift, setSelectedShift] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>('MORNING');
  const [selectedStartTime, setSelectedStartTime] = useState<string>('10:00 AM');
  const [hours, setHours] = useState<number>(2);
  const [selectedAddonNames, setSelectedAddonNames] = useState<string[]>([]);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [crewSize, setCrewSize] = useState<number>(4);
  const [contactPhone, setContactPhone] = useState<string>('');
  const [shootPurpose, setShootPurpose] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [bookedSlotKeys, setBookedSlotKeys] = useState<Set<string>>(new Set());
  const [merchantBookings, setMerchantBookings] = useState<any[]>([]);

  const activeFloor = useMemo(
    () => resolvedFloors.find((s) => s.id === selectedFloorId) || null,
    [resolvedFloors, selectedFloorId]
  );

  const minHours = Number(activeFloor?.metadata?.minHours || 1);
  const maxCapacity = Number(activeFloor?.metadata?.maxCapacity || 12);
  const hourlyRate = Number(activeFloor?.price || 1200);
  const cleaningFee = Number(activeFloor?.metadata?.cleaningFee || 0);
  const availableAddons: Array<{ name: string; price: number; billingMode: 'FLAT' | 'PER_HOUR' | 'PER_PERSON'; stockType: string; maxStock: number; currentStock: number; refilledAt?: number }> = useMemo(() => {
    const rawList = activeFloor?.metadata?.addons;
    const baseList = Array.isArray(rawList) && rawList.length > 0
      ? rawList.filter((a: any) => a?.name).map((a: any) => ({
          name: a.name,
          price: Number(a.price) || 0,
          billingMode: a.billingMode || 'FLAT',
          stockType: a.stockType || 'REUSABLE',
          maxStock: a.maxStock ?? 5,
          currentStock: a.currentStock ?? a.maxStock ?? 5,
          refilledAt: Number(a.refilledAt || 0),
        }))
      : (activeFloor?.metadata?.addonGearName && Number(activeFloor?.metadata?.addonGearPrice) > 0)
        ? [{ name: activeFloor.metadata.addonGearName, price: Number(activeFloor.metadata.addonGearPrice), billingMode: 'FLAT' as const, stockType: 'REUSABLE', maxStock: 5, currentStock: 5, refilledAt: 0 }]
        : [];

    const selStart = toMinutes(selectedStartTime);
    const selEnd = selStart + hours * 60;

    return baseList.map((ad) => {
      if (ad.stockType === 'UNLIMITED') return ad;

      let usedCount = 0;
      merchantBookings.forEach((b) => {
        const st = b.metadata?.studioBooking;
        if (!st) return;
        const bookedNames: string[] = Array.isArray(st.addons)
          ? st.addons.map((x: any) => x?.name).filter(Boolean)
          : (st.addonGear?.name ? String(st.addonGear.name).split(',').map((s: string) => s.trim()) : []);
        if (!bookedNames.includes(ad.name)) return;

        if (ad.stockType === 'REUSABLE') {
          const bDate = st.date || b.date;
          if (bDate !== selectedDate || !st.startTime) return;
          const bStart = toMinutes(st.startTime);
          const bEnd = bStart + (Number(st.hours) || 1) * 60;
          if (bStart < selEnd && selStart < bEnd) {
            usedCount += 1;
          }
        } else if (ad.stockType === 'CONSUMABLE') {
          const bookedAtMs = b.bookedAt ? new Date(b.bookedAt).getTime() : 0;
          if (!ad.refilledAt || bookedAtMs >= ad.refilledAt) {
            usedCount += 1;
          }
        }
      });

      const baseCap = ad.stockType === 'REUSABLE' ? ad.maxStock : ad.currentStock;
      return { ...ad, currentStock: Math.max(0, baseCap - usedCount) };
    });
  }, [activeFloor, merchantBookings, selectedDate, selectedStartTime, hours]);

  useEffect(() => {
    if (activeFloor) {
      setHours((prev) => Math.max(prev, minHours));
      setSelectedAddonNames([]);
    }
  }, [activeFloor?.id, minHours]);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/bookings/sync')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data) ? data : data.bookings || [];
        const keys = new Set<string>();
        const matchedBookings: any[] = [];
        const mId = String(merchantId || '').trim();
        const mName = (venueName || '').toLowerCase().trim();
        list.forEach((b: any) => {
          if (b.status === 'CANCELLED') return;
          const bId = String(b.merchantId || '').trim();
          const bName = (b.merchantName || '').toLowerCase().trim();
          if (mId && bId && bId !== mId && mName && bName && bName !== mName) return;
          matchedBookings.push(b);
          const st = b.metadata?.studioBooking;
          if (st?.floorId && st?.startTime && (st?.date || b.date)) {
            keys.add(`${st.floorId}|${st.date || b.date}|${st.startTime.trim()}`);
          }
        });
        setBookedSlotKeys(keys);
        setMerchantBookings(matchedBookings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [merchantId, venueName]);

  const addonsTotal = useMemo(() => {
    return selectedAddonNames.reduce((sum, name) => {
      const ad = availableAddons.find((a) => a.name === name);
      if (!ad) return sum;
      if (ad.billingMode === 'PER_HOUR') return sum + ad.price * hours;
      if (ad.billingMode === 'PER_PERSON') return sum + ad.price * crewSize;
      return sum + ad.price;
    }, 0);
  }, [selectedAddonNames, availableAddons, hours, crewSize]);

  const totalPrice = hourlyRate * hours + cleaningFee + addonsTotal;

  const durationOptions = useMemo(() => {
    const base = [1, 2, 3, 4, 6, 8];
    return base.filter((h) => h >= minHours);
  }, [minHours]);

  const shiftSlots = STUDIO_SLOTS.filter((s) => s.shift === selectedShift);

  const handleConfirmStudioBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactPhone.trim()) {
      setFormError('Please enter your mobile number for studio access & check-in.');
      return;
    }
    if (crewSize > maxCapacity) {
      setFormError(`Maximum crew / group size allowed for this floor is ${maxCapacity}.`);
      return;
    }
    if (!activeFloor) return;

    setFormError('');
    const floorTitle = activeFloor.title || activeFloor.name || 'Creative Studio Floor';

    setSelectedService({
      id: activeFloor.id,
      name: `${floorTitle} (${hours}h)`,
      title: `${floorTitle} (${hours}h)`,
      price: totalPrice,
      merchant: venueName,
      merchantId,
      category,
      city,
      metadata: {
        studioBooking: {
          floorId: activeFloor.id,
          floorName: floorTitle,
          studioType: activeFloor.metadata?.studioType || 'PHOTOGRAPHY',
          date: selectedDate,
          startTime: selectedStartTime,
          hours,
          hourlyRate,
          cleaningFee,
          crewSize,
          contactPhone: contactPhone.trim(),
          shootPurpose: shootPurpose.trim(),
          addonGear: selectedAddonNames.length > 0 ? { name: selectedAddonNames.join(', '), price: addonsTotal } : null,
          addons: selectedAddonNames.map((n) => availableAddons.find((a) => a.name === n)).filter(Boolean),
          floorSize: activeFloor.metadata?.floorSize || '',
          studioRules: activeFloor.metadata?.studioRules || '',
        },
      },
    });

    setSelectedSlot({
      id: `slot-studio-${Date.now()}`,
      timeStr: `${selectedDate} • ${selectedStartTime} (${hours} hrs)`,
      date: selectedDate,
      time: `${selectedStartTime} (${hours} hrs)`,
    });

    setIsDetailsModalOpen(false);
    router.push('/booking/checkout');
  };

  if (resolvedFloors.length === 0) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-center">
        <p className="text-sm font-bold text-slate-500">
          No studio floors listed yet for this studio.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-[#FF5201]/10 flex items-center justify-center text-[#FF5201]">
            <Camera size={18} />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Creative Studio Floors (Hourly Lease)
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Book photography cycloramas &amp; dance rehearsal floors by the hour with instant slot lock.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[11px] font-bold">
          Hourly Studio Lease
        </span>
      </div>

      {/* Step 1: Studio Floors */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#0A3161] text-white text-[10px] font-black uppercase tracking-wider">
            Step 1
          </span>
          <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Choose Studio Floor
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {resolvedFloors.map((fl) => {
            const isSelected = fl.id === activeFloor?.id;
            const m = fl.metadata || {};
            const sType = m.studioType || 'PHOTOGRAPHY';
            const typeLabel =
              sType === 'DANCE' ? 'Dance / Rehearsal Floor' : sType === 'MULTIPURPOSE' ? 'Multipurpose Floor' : 'Photography Floor';

            return (
              <button
                key={fl.id}
                type="button"
                onClick={() => setSelectedFloorId((prev) => (prev === fl.id ? '' : fl.id))}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                  isSelected
                    ? 'border-[#0A3161] bg-[#0A3161]/[0.03] dark:bg-white/[0.04] ring-1 ring-[#0A3161]'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[10px] font-bold flex items-center gap-1">
                      {sType === 'DANCE' ? <Music size={11} /> : <Camera size={11} />}
                      {typeLabel}
                    </span>
                    {m.floorSize && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold flex items-center gap-1">
                        <Maximize2 size={10} /> {m.floorSize}
                      </span>
                    )}
                    {m.maxCapacity && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                        Max {m.maxCapacity} Crew
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5 truncate">
                    {fl.title || fl.name}
                  </h3>
                  {fl.description && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{fl.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <p className="text-base font-black text-[#0A3161] dark:text-[#FF5201]">
                      ₹{Number(fl.price || 1200).toLocaleString()}
                      <span className="text-[11px] font-bold text-slate-500 ml-1">/ hour</span>
                    </p>
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      • Min {Number(m.minHours || 1)} hr{Number(m.minHours || 1) > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-3.5 py-2 rounded-xl text-xs font-black shrink-0 transition-all ${
                    isSelected
                      ? 'bg-[#0A3161] text-white shadow-md shadow-[#0A3161]/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {isSelected ? '✓ Selected' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floor Inclusions & Rules */}
      {activeFloor && (activeFloor.metadata?.includedGear || activeFloor.metadata?.studioRules) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {activeFloor.metadata?.includedGear && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40">
              <p className="font-black text-emerald-700 dark:text-emerald-400 uppercase text-[10px] tracking-wider mb-1.5">
                ✓ Included Gear &amp; Floor Features
              </p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeFloor.metadata.includedGear}
              </p>
            </div>
          )}
          {activeFloor.metadata?.studioRules && (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/40">
              <p className="font-black text-amber-700 dark:text-amber-400 uppercase text-[10px] tracking-wider mb-1.5">
                ⚠️ Studio Rules &amp; Footwear Policy
              </p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeFloor.metadata.studioRules}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Date, Start Time & Duration */}
      {activeFloor && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FF5201] text-white text-[10px] font-black uppercase tracking-wider">
                Step 2
              </span>
              <Clock size={15} className="text-[#FF5201]" />
              <span>Pick Date, Start Time &amp; Hours — {activeFloor.title || activeFloor.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">Date:</span>
              <div className="relative flex items-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 gap-2">
                <Calendar size={14} className="text-[#0A3161] dark:text-[#FF5201] shrink-0 pointer-events-none" />
                <input
                  type="date"
                  min={todayStr}
                  value={selectedDate}
                  onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
                />
              </div>
            </div>
          </div>

          {/* Duration Pills */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Booking Duration (Min {minHours} hr{minHours > 1 ? 's' : ''})
            </span>
            <div className="flex flex-wrap gap-2">
              {durationOptions.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHours(h)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    hours === h
                      ? 'bg-[#0A3161] text-white border-[#0A3161]'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {h === 4 ? '4 hrs (Half-Day)' : h === 8 ? '8 hrs (Full Day)' : `${h} hr${h > 1 ? 's' : ''}`}
                </button>
              ))}
            </div>
          </div>

          {/* Shift Filter */}
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'MORNING', label: '🌅 Morning' },
              { id: 'AFTERNOON', label: '☀️ Afternoon' },
              { id: 'EVENING', label: '🌆 Evening' },
            ] as const).map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => setSelectedShift(sh.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  selectedShift === sh.id
                    ? 'bg-[#0A3161] text-white border-[#0A3161]'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {sh.label}
              </button>
            ))}
          </div>

          {/* Start Time Slots */}
          <div className="flex flex-wrap gap-2">
            {shiftSlots.map(({ time }) => {
              const slotKey = `${activeFloor.id}|${selectedDate}|${time}`;
              const isBooked = bookedSlotKeys.has(slotKey);
              const isSelected = !isBooked && selectedStartTime === time;
              return (
                <button
                  key={time}
                  type="button"
                  disabled={isBooked}
                  onClick={() => !isBooked && setSelectedStartTime(time)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                    isBooked
                      ? 'bg-slate-100 dark:bg-slate-800/40 border-slate-200 dark:border-white/5 text-slate-400 line-through cursor-not-allowed opacity-60'
                      : isSelected
                        ? 'bg-[#FF5201] text-white border-[#FF5201] shadow-xs cursor-pointer'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-slate-300 cursor-pointer'
                  }`}
                >
                  {time}
                  {isBooked ? ' (Booked)' : ''}
                </button>
              );
            })}
          </div>

          {/* Optional Studio Add-ons (Multiple with Flat / Per Hour / Per Person) */}
          {availableAddons.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Optional Studio Add-ons
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {availableAddons.map((ad) => {
                  const isAdded = selectedAddonNames.includes(ad.name);
                  const isUnlimited = ad.stockType === 'UNLIMITED';
                  const isOutOfStock = !isUnlimited && ad.currentStock <= 0;
                  const modeLabel = ad.billingMode === 'PER_HOUR' ? '/ hr' : ad.billingMode === 'PER_PERSON' ? '/ person' : 'flat';
                  const computed = ad.billingMode === 'PER_HOUR' ? ad.price * hours : ad.billingMode === 'PER_PERSON' ? ad.price * crewSize : ad.price;
                  return (
                    <button
                      key={ad.name}
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() =>
                        !isOutOfStock && setSelectedAddonNames((prev) =>
                          prev.includes(ad.name) ? prev.filter((x) => x !== ad.name) : [...prev, ad.name]
                        )
                      }
                      className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
                        isOutOfStock
                          ? 'bg-slate-100 dark:bg-slate-800/30 border-slate-200 dark:border-white/5 opacity-60 cursor-not-allowed'
                          : isAdded
                            ? 'bg-[#FF5201]/10 border-[#FF5201] ring-1 ring-[#FF5201] cursor-pointer'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-white/10 hover:border-[#FF5201]/50 cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                            {ad.name}
                          </span>
                          {!isUnlimited && (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isOutOfStock ? 'bg-red-500/15 text-red-500' : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'}`}>
                              {isOutOfStock ? 'Out of Stock' : `${ad.currentStock} left`}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          ₹{ad.price} {modeLabel} {ad.billingMode !== 'FLAT' ? `(₹${computed} est.)` : ''}
                        </span>
                      </div>
                      <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black shrink-0 ${
                        isOutOfStock ? 'bg-slate-200 text-slate-400' : isAdded ? 'bg-[#FF5201] text-white' : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-white/10'
                      }`}>
                        {isOutOfStock ? 'Sold Out' : isAdded ? '✓ Added' : `+₹${ad.price}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer CTA */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-white/10">
            <div className="text-xs text-slate-500 font-semibold">
              {selectedDate} • {selectedStartTime} ({hours} hr{hours > 1 ? 's' : ''}) •{' '}
              <strong className="text-[#0A3161] dark:text-[#FF5201] font-black">
                ₹{totalPrice.toLocaleString()}
              </strong>
              {cleaningFee > 0 && <span className="text-[11px] text-slate-400 ml-1">(incl. ₹{cleaningFee} cleaning)</span>}
            </div>
            <button
              type="button"
              onClick={() => setIsDetailsModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-[#0A3161] hover:bg-[#072448] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Enter Crew &amp; Shoot Details</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Crew & Shoot Details Modal */}
      {isDetailsModalOpen && activeFloor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A3161] text-white text-[10px] font-black uppercase">
                  Studio Booking Details
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white mt-1">
                  {activeFloor.title || activeFloor.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedDate} • {selectedStartTime} • {hours} hr{hours > 1 ? 's' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmStudioBooking} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                    <Users size={13} /> Crew / Group Size *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxCapacity}
                    value={crewSize}
                    onChange={(e) => setCrewSize(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:border-[#0A3161]"
                  />
                  <span className="text-[10px] text-slate-400">Max {maxCapacity} people</span>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                    <Phone size={13} /> Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:border-[#0A3161]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                  <FileText size={13} /> Shoot / Rehearsal Purpose (Optional)
                </label>
                <textarea
                  rows={2}
                  value={shootPurpose}
                  onChange={(e) => setShootPurpose(e.target.value)}
                  placeholder="e.g. Fashion lookbook shoot / Contemporary dance rehearsal"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:border-[#0A3161]"
                />
              </div>

              {formError && <p className="text-xs font-bold text-red-500">{formError}</p>}

              <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-white/10">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Total ({hours} hr{hours > 1 ? 's' : ''})
                  </span>
                  <span className="text-lg font-black text-[#0A3161] dark:text-white">
                    ₹{totalPrice.toLocaleString()}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    ₹{hourlyRate} × {hours}h{cleaningFee > 0 ? ` + ₹${cleaningFee} clean` : ''}{addonsTotal > 0 ? ` + ₹${addonsTotal} add-ons` : ''}
                  </span>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FF5201] hover:bg-[#e54800] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 size={15} />
                  <span>Proceed to Checkout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

