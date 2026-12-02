'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useBookingFlowStore } from '../../lib/store';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Camera,
  Music,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  X,
  FileText,
  Phone,
  Maximize2,
  PackageCheck,
  Minus,
  Plus,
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
  const s = (timeStr || '').trim();
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  const m = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 600;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && h !== 12) h += 12;
  if (mer === 'AM' && h === 12) h = 0;
  return h * 60 + min;
}

function formatMinsToTime(mins: number): string {
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ap}`;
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
  const searchParams = useSearchParams();
  const crewParam = Number(searchParams?.get('crew') || 0);
  const dateParam = searchParams?.get('date') || '';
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
  const [selectedDate, setSelectedDate] = useState<string>(() => dateParam || todayStr);
  const [selectedShift, setSelectedShift] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>('MORNING');
  const [selectedStartTime, setSelectedStartTime] = useState<string>('10:00 AM');
  const [hours, setHours] = useState<number>(2);
  const [selectedAddonNames, setSelectedAddonNames] = useState<string[]>([]);
  const [pricingMode, setPricingMode] = useState<'HOURLY' | 'FULL_DAY' | 'PER_PHOTO' | 'UNLIMITED_PHOTOS'>('HOURLY');
  const [photoCount, setPhotoCount] = useState<number>(10);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [modalStep, setModalStep] = useState<'ADDONS' | 'DETAILS'>('DETAILS');
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const base = dateParam ? new Date(`${dateParam}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [crewSize, setCrewSize] = useState<number>(() => (crewParam > 0 ? crewParam : 4));
  const [contactPhone, setContactPhone] = useState<string>('');
  const [shootPurpose, setShootPurpose] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [bookedSlotKeys, setBookedSlotKeys] = useState<Set<string>>(new Set());
  const [syncedBookings, setSyncedBookings] = useState<any[]>([]);
  const storeBookings = useBookingFlowStore((s) => s.bookings);

  const merchantBookings = useMemo(() => {
    const mId = String(merchantId || '').trim();
    const mName = (venueName || '').toLowerCase().trim();
    const seen = new Set<string>();
    const out: any[] = [];
    const addIfMatch = (b: any) => {
      if (!b || b.status === 'CANCELLED') return;
      const key = String(b.ref || b.id || '');
      if (key && seen.has(key)) return;
      const bId = String(b.merchantId || '').trim();
      const bName = (b.merchantName || '').toLowerCase().trim();
      const idMatch = Boolean(mId && bId && bId === mId);
      const nameMatch = Boolean(mName && bName && (bName === mName || bName.includes(mName) || mName.includes(bName)));
      if ((mId || mName) && !idMatch && !nameMatch && (bId || bName)) return;
      if (key) seen.add(key);
      out.push(b);
    };
    syncedBookings.forEach(addIfMatch);
    (storeBookings || []).forEach(addIfMatch);
    return out;
  }, [syncedBookings, storeBookings, merchantId, venueName]);

  const activeFloor = useMemo(
    () => resolvedFloors.find((s) => s.id === selectedFloorId) || null,
    [resolvedFloors, selectedFloorId]
  );

  useEffect(() => {
    if (dateParam) setSelectedDate(dateParam);
  }, [dateParam]);

  useEffect(() => {
    if (crewParam > 0) {
      setCrewSize(crewParam);
      if (activeFloor && crewParam > Number(activeFloor?.metadata?.maxCapacity || 12)) {
        setSelectedFloorId('');
      }
    }
  }, [crewParam, activeFloor]);

  const minHours = Number(activeFloor?.metadata?.minHours || 1);
  const maxCapacity = Number(activeFloor?.metadata?.maxCapacity || 12);
  const hourlyRate = Number(activeFloor?.price || 1200);
  const cleaningFee = Number(activeFloor?.metadata?.cleaningFee || 0);
  const fullDayRate = Number(activeFloor?.metadata?.fullDayRate || 0);
  const perPhotoRate = Number(activeFloor?.metadata?.perPhotoRate || 0);
  const minPhotos = Math.max(1, Number(activeFloor?.metadata?.minPhotos || 10));
  const unlimitedPhotoPrice = Number(activeFloor?.metadata?.unlimitedPhotoPrice || 0);
  const unlimitedPhotoHours = Math.max(1, Number(activeFloor?.metadata?.unlimitedPhotoHours || 2));
  const baseIncludedCrew = Number(activeFloor?.metadata?.baseIncludedCrew || 0);
  const extraCrewFeePerHr = Number(activeFloor?.metadata?.extraCrewFeePerHr || 0);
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
      setPricingMode('HOURLY');
      setPhotoCount(minPhotos);
    }
  }, [activeFloor?.id, minHours, minPhotos]);

  useEffect(() => {
    if (pricingMode === 'FULL_DAY') setHours(8);
    else if (pricingMode === 'UNLIMITED_PHOTOS') setHours(unlimitedPhotoHours);
  }, [pricingMode, unlimitedPhotoHours]);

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
        setSyncedBookings(matchedBookings);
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

  const extraCrewFee =
    pricingMode === 'HOURLY' && baseIncludedCrew > 0 && extraCrewFeePerHr > 0 && crewSize > baseIncludedCrew
      ? (crewSize - baseIncludedCrew) * extraCrewFeePerHr * hours
      : 0;

  const basePackagePrice =
    pricingMode === 'FULL_DAY'
      ? fullDayRate
      : pricingMode === 'PER_PHOTO'
        ? perPhotoRate * photoCount
        : pricingMode === 'UNLIMITED_PHOTOS'
          ? unlimitedPhotoPrice
          : hourlyRate * hours + extraCrewFee;

  const totalPrice = Math.round(basePackagePrice + cleaningFee + addonsTotal);

  const schedule = useMemo(() => {
    const floorSched = activeFloor?.metadata?.salonSchedule || activeFloor?.rawConfig?.metadata?.salonSchedule;
    if (floorSched) return floorSched;
    const found = liveServices.find(
      (s) => s.metadata?.salonSchedule || s.rawConfig?.metadata?.salonSchedule
    );
    return found?.metadata?.salonSchedule || found?.rawConfig?.metadata?.salonSchedule || null;
  }, [liveServices, activeFloor]);

  const dynamicSlots = useMemo(() => {
    if (!schedule) return STUDIO_SLOTS;
    const openM = toMinutes(schedule.openTime || '09:00');
    const closeM = toMinutes(schedule.closeTime || '21:00');
    const step = Number(schedule.slotInterval) || 60;
    const out: { time: string; shift: 'MORNING' | 'AFTERNOON' | 'EVENING' }[] = [];
    for (let m = openM; m <= closeM - step; m += step) {
      const shift: 'MORNING' | 'AFTERNOON' | 'EVENING' =
        m < 12 * 60 ? 'MORNING' : m < 17 * 60 ? 'AFTERNOON' : 'EVENING';
      out.push({ time: formatMinsToTime(m), shift });
    }
    return out.length > 0 ? out : STUDIO_SLOTS;
  }, [schedule]);

  const getRangeConflictReason = (sStart: number, sEnd: number): 'Break' | 'Blocked' | 'Booked' | 'Closed' | null => {
    if (schedule) {
      const closeM = toMinutes(schedule.closeTime || '21:00');
      if (sEnd > closeM) return 'Closed';
      if (schedule.breakfastBreak?.enabled) {
        const bS = toMinutes(schedule.breakfastBreak.start);
        const bE = toMinutes(schedule.breakfastBreak.end);
        if (sStart < bE && bS < sEnd) return 'Break';
      }
      if (schedule.lunchBreak?.enabled) {
        const lS = toMinutes(schedule.lunchBreak.start);
        const lE = toMinutes(schedule.lunchBreak.end);
        if (sStart < lE && lS < sEnd) return 'Break';
      }
      const blockedList: string[] = schedule.blockedSlotsByDate?.[selectedDate] || [];
      const interval = Number(schedule.slotInterval) || 60;
      for (const blk of blockedList) {
        const blkS = toMinutes(blk);
        const blkE = blkS + interval;
        if (sStart < blkE && blkS < sEnd) return 'Blocked';
      }
    } else if (sEnd > 22 * 60) {
      return 'Closed';
    }

    if (activeFloor) {
      const floorTitleLower = (activeFloor.title || activeFloor.name || '').toLowerCase().trim();
      const hasBooking = merchantBookings.some((b) => {
        let meta = b.metadata;
        if (typeof meta === 'string') {
          try { meta = JSON.parse(meta); } catch { meta = {}; }
        }
        const st = meta?.studioBooking;
        const floorMatch = st
          ? (st.floorId === activeFloor.id || (st.floorName && floorTitleLower && st.floorName.toLowerCase().trim() === floorTitleLower))
          : (b.serviceId === activeFloor.id);
        if (!floorMatch) return false;
        const bDate = st?.date || b.date;
        if (bDate !== selectedDate) return false;
        const rawTime = st?.startTime || (typeof b.time === 'string' ? b.time.split('(')[0].trim() : '');
        if (!rawTime) return false;
        const bStart = toMinutes(rawTime);
        const bEnd = bStart + (Number(st?.hours) || 1) * 60;
        return sStart < bEnd && bStart < sEnd;
      });
      if (hasBooking) return 'Booked';
    }
    return null;
  };

  const isSlotConflict = (slotTime: string, durHours: number) => {
    if (!activeFloor) return false;
    const sStart = toMinutes(slotTime);
    return getRangeConflictReason(sStart, sStart + durHours * 60) !== null;
  };

  const stepMins = Number(schedule?.slotInterval) || 60;
  const minDurationMins = Math.max(stepMins, Math.round(minHours * 60));
  const minEffectiveHours = minDurationMins / 60;

  const formatDurationLabel = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} mins`;
    if (m === 0) return `${h} hr${h > 1 ? 's' : ''}`;
    return `${h} hr ${m}m`;
  };

  const endTimeOptions = useMemo(() => {
    const startM = toMinutes(selectedStartTime);
    const out: { mins: number; hours: number; endTime: string }[] = [];
    for (let dMins = minDurationMins; dMins <= 12 * 60; dMins += stepMins) {
      const endM = startM + dMins;
      if (getRangeConflictReason(startM, endM) !== null) break;
      out.push({ mins: dMins, hours: dMins / 60, endTime: formatMinsToTime(endM) });
    }
    return out;
  }, [selectedStartTime, minDurationMins, stepMins, selectedDate, merchantBookings, schedule, activeFloor?.id]);

  const maxContiguousMins = endTimeOptions.length > 0 ? endTimeOptions[endTimeOptions.length - 1].mins : minDurationMins;
  const maxContiguousHours = maxContiguousMins / 60;
  const nextConflictReason = useMemo(() => {
    if (endTimeOptions.length === 0) return null;
    const startM = toMinutes(selectedStartTime);
    return getRangeConflictReason(startM, startM + maxContiguousMins + stepMins);
  }, [endTimeOptions.length, selectedStartTime, maxContiguousMins, stepMins, selectedDate, merchantBookings, schedule, activeFloor?.id]);

  useEffect(() => {
    if (activeFloor && endTimeOptions.length > 0 && !endTimeOptions.some((o) => Math.abs(o.hours - hours) < 0.01)) {
      setHours(endTimeOptions[0].hours);
    }
  }, [endTimeOptions, hours, activeFloor?.id]);

  useEffect(() => {
    if (!activeFloor) return;
    const inList = dynamicSlots.some((s) => s.time === selectedStartTime);
    if (!inList || isSlotConflict(selectedStartTime, minEffectiveHours)) {
      const firstFree = dynamicSlots.find((s) => !isSlotConflict(s.time, minEffectiveHours));
      if (firstFree) {
        setSelectedStartTime(firstFree.time);
        setSelectedShift(firstFree.shift as 'MORNING' | 'AFTERNOON' | 'EVENING');
      }
    }
  }, [activeFloor?.id, selectedDate, minEffectiveHours, merchantBookings, schedule, dynamicSlots]);

  const shiftSlots = dynamicSlots.filter((s) => s.shift === selectedShift);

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
    const modeLabel =
      pricingMode === 'FULL_DAY'
        ? `Full Day (${hours}h)`
        : pricingMode === 'PER_PHOTO'
          ? `${photoCount} Photos`
          : pricingMode === 'UNLIMITED_PHOTOS'
            ? `Unlimited Photos (${hours}h)`
            : `${hours}h`;

    setSelectedService({
      id: activeFloor.id,
      name: `${floorTitle} (${modeLabel})`,
      title: `${floorTitle} (${modeLabel})`,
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
          bookingMode: pricingMode,
          photoCount: pricingMode === 'PER_PHOTO' ? photoCount : undefined,
          extraCrewFee,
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
      timeStr: `${selectedDate} • ${selectedStartTime} (${modeLabel})`,
      date: selectedDate,
      time: `${selectedStartTime} (${modeLabel})`,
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

  const dynamicHeader = useMemo(() => {
    const firstType = activeFloor?.metadata?.studioType || resolvedFloors[0]?.metadata?.studioType || '';
    const catLower = (category || '').toLowerCase();
    if (firstType === 'DANCE' || catLower.includes('dance')) {
      return {
        title: `${venueName || 'Dance'} — Rehearsal & Dance Floors`,
        subtitle: 'Book sprung wooden floors, mirrored halls & sound-equipped rehearsal spaces by the hour.',
        badge: 'Dance Studio Lease',
      };
    }
    if (catLower.includes('podcast')) {
      return {
        title: `${venueName || 'Podcast'} — Recording Suites`,
        subtitle: 'Book acoustically treated podcast & audio recording suites by the hour.',
        badge: 'Recording Suite',
      };
    }
    return {
      title: `${venueName || 'Studio'} — Creative Studio Floors`,
      subtitle: 'Book photography cycloramas & creative studio floors by the hour with instant slot lock.',
      badge: 'Hourly Studio Lease',
    };
  }, [activeFloor, resolvedFloors, category, venueName]);

  return (
    <div id="studio-booking-section" className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-[#FF5201]/10 flex items-center justify-center text-[#FF5201]">
            <Camera size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {dynamicHeader.title}
            </h2>
            <p className="text-xs text-slate-500 font-normal">
              {dynamicHeader.subtitle}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[11px] font-semibold">
          {dynamicHeader.badge}
        </span>
      </div>

      {/* Studio Floors */}
      <div className="space-y-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
          {(category || '').toLowerCase().includes('podcast') ? 'Choose Soundproof Recording Room' : 'Choose Studio Floor'}
        </span>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {resolvedFloors.map((fl) => {
            const isSelected = fl.id === activeFloor?.id;
            const m = fl.metadata || {};
            const sType = m.studioType || 'PHOTOGRAPHY';
            const isPod = (category || '').toLowerCase().includes('podcast');
            const typeLabel = isPod
              ? (sType === 'DANCE' ? 'Video Podcast Suite' : 'Soundproof Audio Room')
              : (sType === 'DANCE' ? 'Dance / Rehearsal Floor' : sType === 'MULTIPURPOSE' ? 'Multipurpose Floor' : 'Photography Floor');
            const floorMaxCap = Number(m.maxCapacity || 12);
            const exceedsCrew = crewParam > 0 && crewParam > floorMaxCap;

            return (
              <button
                key={fl.id}
                type="button"
                disabled={exceedsCrew}
                onClick={() => !exceedsCrew && setSelectedFloorId((prev) => (prev === fl.id ? '' : fl.id))}
                className={`text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                  exceedsCrew
                    ? 'border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-900/40 opacity-55 cursor-not-allowed'
                    : isSelected
                      ? 'border-[#0A3161] bg-[#0A3161]/[0.03] dark:bg-white/[0.04] ring-1 ring-[#0A3161] cursor-pointer'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 cursor-pointer'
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
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        exceedsCrew
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      }`}>
                        {exceedsCrew ? `Max ${m.maxCapacity} (Need ${crewParam})` : `Max ${m.maxCapacity} Crew`}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                    {fl.title || fl.name}
                  </h3>
                  {fl.description && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{fl.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <p className="text-base font-bold text-[#0A3161] dark:text-[#FF5201]">
                      ₹{Number(fl.price || 1200).toLocaleString()}
                      <span className="text-[11px] font-medium text-slate-500 ml-1">/ hour</span>
                    </p>
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      • Min {Number(m.minHours || 1)} hr{Number(m.minHours || 1) > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                    exceedsCrew
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      : isSelected
                        ? 'bg-[#0A3161] text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {exceedsCrew ? 'Too Small' : isSelected ? '✓ Selected' : 'Select'}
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

      {/* Optional Rate / Package Cards (shown right after selecting a floor if extra packages exist) */}
      {activeFloor && (fullDayRate > 0 || perPhotoRate > 0 || unlimitedPhotoPrice > 0) && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#FF5201]" />
              Choose Booking Package
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {activeFloor.title || activeFloor.name}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                id: 'HOURLY' as const,
                title: 'Hourly Lease',
                price: `₹${hourlyRate.toLocaleString()}`,
                unit: '/ hr',
                desc: `Flexible hours • Min ${formatDurationLabel(minDurationMins)}`,
                show: true,
              },
              {
                id: 'FULL_DAY' as const,
                title: 'Full-Day Buyout',
                price: `₹${fullDayRate.toLocaleString()}`,
                unit: '/ 8 hrs',
                desc: 'Full-day studio access • Best for long shoots',
                show: fullDayRate > 0,
              },
              {
                id: 'PER_PHOTO' as const,
                title: 'Per-Photo Shoot',
                price: `₹${perPhotoRate.toLocaleString()}`,
                unit: '/ photo',
                desc: `Pay per shot • Min ${minPhotos} photos`,
                show: perPhotoRate > 0,
              },
              {
                id: 'UNLIMITED_PHOTOS' as const,
                title: 'Unlimited Photos',
                price: `₹${unlimitedPhotoPrice.toLocaleString()}`,
                unit: `/ ${unlimitedPhotoHours} hrs`,
                desc: 'All raw & edited photos included',
                show: unlimitedPhotoPrice > 0,
              },
            ]
              .filter((pkg) => pkg.show)
              .map((pkg) => {
                const isActive = pricingMode === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setPricingMode(pkg.id)}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isActive
                        ? 'border-[#0A3161] bg-[#0A3161]/[0.04] dark:bg-white/[0.05] ring-1 ring-[#0A3161] shadow-xs'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {pkg.title}
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${
                          isActive
                            ? 'bg-[#0A3161] border-[#0A3161] text-white'
                            : 'border-slate-300 dark:border-white/20'
                        }`}
                      >
                        {isActive ? '✓' : ''}
                      </span>
                    </div>
                    <div>
                      <p className="text-base font-extrabold text-[#0A3161] dark:text-[#FF5201]">
                        {pkg.price}
                        <span className="text-[11px] font-medium text-slate-500 ml-1">{pkg.unit}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {pkg.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Step 2: Date, Start Time & Duration */}
      {activeFloor && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Clock size={15} className="text-[#FF5201]" />
              <span>Select Date, Start &amp; End Time</span>
            </div>
            <div className="flex items-center gap-2 relative">
              <span className="text-xs font-medium text-slate-500">Date:</span>
              <button
                type="button"
                onClick={() => {
                  const d = selectedDate ? new Date(`${selectedDate}T00:00:00`) : new Date();
                  setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setShowCalendar((v) => !v);
                }}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 hover:border-[#FF5201] text-xs font-bold text-slate-900 dark:text-white cursor-pointer transition-colors"
              >
                <Calendar size={14} className="text-[#FF5201] shrink-0" />
                <span>
                  {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <ChevronDown size={13} className={`text-slate-400 transition-transform ${showCalendar ? 'rotate-180' : ''}`} />
              </button>

              {showCalendar && (() => {
                const yr = calendarMonth.getFullYear();
                const mo = calendarMonth.getMonth();
                const firstDay = new Date(yr, mo, 1).getDay();
                const daysInMo = new Date(yr, mo + 1, 0).getDate();
                const cells: (number | null)[] = [
                  ...Array.from({ length: firstDay }, () => null),
                  ...Array.from({ length: daysInMo }, (_, idx) => idx + 1),
                ];
                return (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowCalendar(false)} />
                    <div className="absolute right-0 top-full mt-2 z-50 w-[268px] p-2.5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl space-y-2">
                      <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900 px-2 py-1.5 flex items-center justify-between shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setCalendarMonth(new Date(yr, mo - 1, 1))}
                          className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCalendarMonth(new Date(yr, mo + 1, 1))}
                          className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900 p-2.5 shadow-2xs">
                        <div className="grid grid-cols-7 gap-0.5 text-center mb-1.5">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                            <span key={d} className="text-[10px] font-bold text-slate-500 py-0.5">{d}</span>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-y-1 text-center">
                          {cells.map((dayNum, idx) => {
                            if (!dayNum) return <span key={`stf-empty-${idx}`} />;
                            const iso = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                            const isPast = iso < todayStr;
                            const isSelectedDay = iso === selectedDate;
                            return (
                              <button
                                key={iso}
                                type="button"
                                disabled={isPast}
                                onClick={() => {
                                  setSelectedDate(iso);
                                  setShowCalendar(false);
                                }}
                                className={`w-8 h-8 mx-auto rounded-full text-[11px] flex items-center justify-center transition-all ${
                                  isSelectedDay
                                    ? 'bg-[#FF5201] text-white font-bold shadow-md shadow-[#FF5201]/35 cursor-pointer'
                                    : isPast
                                      ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                                      : 'text-slate-800 dark:text-slate-200 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                                }`}
                              >
                                {dayNum}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Shift Filter + Start Time Slots */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Start Time (Min {formatDurationLabel(minDurationMins)})
            </span>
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

            <div className="flex flex-wrap gap-2 pt-0.5">
              {shiftSlots.map(({ time }) => {
                const startM = toMinutes(time);
                const reason = getRangeConflictReason(startM, startM + minDurationMins);
                const isUnavailable = reason !== null;
                const selStartM = toMinutes(selectedStartTime);
                const selEndM = selStartM + Math.round(hours * 60);
                const isStart = !isUnavailable && selectedStartTime === time;
                const isInRange =
                  !isUnavailable &&
                  !isStart &&
                  endTimeOptions.length > 0 &&
                  startM > selStartM &&
                  startM < selEndM;
                return (
                  <button
                    key={time}
                    type="button"
                    disabled={isUnavailable}
                    onClick={() => !isUnavailable && setSelectedStartTime(time)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      isUnavailable
                        ? 'bg-slate-100 dark:bg-slate-800/40 border-slate-200 dark:border-white/5 text-slate-400 line-through cursor-not-allowed opacity-60'
                        : isStart
                          ? 'bg-[#FF5201] text-white border-[#FF5201] shadow-xs cursor-pointer'
                          : isInRange
                            ? 'bg-[#FF5201]/12 dark:bg-[#FF5201]/20 text-[#FF5201] border-[#FF5201]/50 cursor-pointer'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    {time}
                    {reason && reason !== 'Closed' ? ` (${reason})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interval-Locked Duration / Photo Count Stepper */}
          <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                {pricingMode === 'PER_PHOTO' ? 'Photo Count' : pricingMode === 'FULL_DAY' ? 'Full-Day Lease (8 hrs)' : pricingMode === 'UNLIMITED_PHOTOS' ? 'Package Duration' : 'Duration'}
              </span>
              {endTimeOptions.length > 0 ? (
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                  {selectedStartTime} → {formatMinsToTime(toMinutes(selectedStartTime) + Math.round(hours * 60))}
                  {pricingMode === 'HOURLY' && Math.round(hours * 60) >= maxContiguousMins && nextConflictReason && (
                    <span className="ml-2 text-[11px] font-medium text-slate-400">
                      • Max {formatDurationLabel(maxContiguousMins)} ({nextConflictReason === 'Closed' ? 'Closing time' : `${nextConflictReason} next`})
                    </span>
                  )}
                  {pricingMode === 'HOURLY' && extraCrewFee > 0 && (
                    <span className="ml-2 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      • Incl. +₹{extraCrewFee.toLocaleString()} ({crewSize - baseIncludedCrew} extra crew)
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-xs font-semibold text-rose-500 mt-0.5">
                  No contiguous {formatDurationLabel(minDurationMins)} slot available from {selectedStartTime}.
                </p>
              )}
            </div>

            {pricingMode === 'PER_PHOTO' ? (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                <button
                  type="button"
                  aria-label="Decrease photos"
                  disabled={photoCount <= minPhotos}
                  onClick={() => setPhotoCount((c) => Math.max(minPhotos, c - 1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#0A3161] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-[82px] text-center text-xs font-black text-[#0A3161] dark:text-white px-2">
                  {photoCount} Photos
                </span>
                <button
                  type="button"
                  aria-label="Increase photos"
                  onClick={() => setPhotoCount((c) => c + 1)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0A3161] hover:bg-[#072448] text-white cursor-pointer transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            ) : pricingMode === 'FULL_DAY' || pricingMode === 'UNLIMITED_PHOTOS' ? (
              <span className="px-3.5 py-2 rounded-xl bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-xs font-bold">
                {pricingMode === 'FULL_DAY' ? '8 hrs Full-Day Package' : `${unlimitedPhotoHours} hrs Unlimited Photos`}
              </span>
            ) : (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                <button
                  type="button"
                  aria-label="Decrease duration"
                  disabled={endTimeOptions.length === 0 || Math.round(hours * 60) <= minDurationMins}
                  onClick={() => setHours((h) => Math.max(minDurationMins, Math.round(h * 60) - stepMins) / 60)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#0A3161] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-[74px] text-center text-xs font-black text-[#0A3161] dark:text-white px-2">
                  {formatDurationLabel(Math.round(hours * 60))}
                </span>
                <button
                  type="button"
                  aria-label="Increase duration"
                  disabled={endTimeOptions.length === 0 || Math.round(hours * 60) >= maxContiguousMins}
                  onClick={() => setHours((h) => Math.min(maxContiguousMins, Math.round(h * 60) + stepMins) / 60)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0A3161] hover:bg-[#072448] text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Footer CTA */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-white/10">
            <div className="text-xs text-slate-500 font-semibold">
              {selectedDate} • {selectedStartTime} → {formatMinsToTime(toMinutes(selectedStartTime) + Math.round(hours * 60))} ({formatDurationLabel(Math.round(hours * 60))}) •{' '}
              <strong className="text-[#0A3161] dark:text-[#FF5201] font-black">
                ₹{totalPrice.toLocaleString()}
              </strong>
              {cleaningFee > 0 && <span className="text-[11px] text-slate-400 ml-1">(incl. ₹{cleaningFee} cleaning)</span>}
            </div>
            <button
              type="button"
              disabled={endTimeOptions.length === 0 || isSlotConflict(selectedStartTime, hours)}
              onClick={() => {
                setModalStep(availableAddons.length > 0 ? 'ADDONS' : 'DETAILS');
                setIsDetailsModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#0A3161] hover:bg-[#072448] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>{availableAddons.length > 0 ? 'Continue to Book' : 'Enter Booking Details'}</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Modal: Optional Add-ons -> Crew & Shoot Details */}
      {isDetailsModalOpen && activeFloor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A3161] text-white text-[10px] font-black uppercase">
                  {modalStep === 'ADDONS' ? 'Customize Studio Gear' : 'Studio Booking Details'}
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

            {modalStep === 'ADDONS' ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-500 font-medium">
                  Enhance your session with optional studio equipment or crew passes, or skip directly to crew details.
                </p>
                <div className="space-y-2.5">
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
                        className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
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
                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAddonNames([]);
                      setModalStep('DETAILS');
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Skip Add-ons
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalStep('DETAILS')}
                    className="px-5 py-2.5 rounded-xl bg-[#FF5201] hover:bg-[#e54800] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Next: Crew Details</span>
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            ) : (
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
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}

