'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Briefcase,
  Building2,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  X,
  FileText,
  Phone,
  Maximize2,
  Minus,
  Plus,
  LayoutGrid,
} from 'lucide-react';
import { useBookingFlowStore } from '../../lib/store';

interface WorkspaceBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
}

const DEFAULT_SLOTS: { time: string; shift: 'MORNING' | 'AFTERNOON' | 'EVENING' }[] = [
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
];

const WORKSPACE_TYPE_LABELS: Record<string, string> = {
  HOT_DESK: 'Hot Desk',
  DEDICATED_DESK: 'Dedicated Desk',
  PRIVATE_CABIN: 'Private Cabin',
  MEETING_ROOM: 'Meeting Room',
  CONFERENCE_HALL: 'Conference Hall',
  TRAINING_ROOM: 'Training Room',
};

function toMinutes(timeStr: string): number {
  const s = (timeStr || '').trim();
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  const m = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 540;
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

function doBookingRangesOverlap(
  startAStr: string,
  modeA: string | undefined,
  startBStr: string,
  modeB: string | undefined
): boolean {
  if (!startAStr || !startBStr) return false;
  if (startAStr === startBStr) return true;
  const spanA = modeA === 'MONTHLY' ? 30 : modeA === 'WEEKLY' ? 5 : 1;
  const spanB = modeB === 'MONTHLY' ? 30 : modeB === 'WEEKLY' ? 5 : 1;
  if (spanA === 1 && spanB === 1) return false;
  const startA = new Date(`${startAStr}T00:00:00`).getTime();
  const startB = new Date(`${startBStr}T00:00:00`).getTime();
  if (isNaN(startA) || isNaN(startB)) return false;
  const dayMs = 86400000;
  const endA = startA + spanA * dayMs;
  const endB = startB + spanB * dayMs;
  return startA < endB && startB < endA;
}

export function WorkspaceBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
}: WorkspaceBookingFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const seatsParam = Number(searchParams?.get('seats') || searchParams?.get('crew') || 0);
  const dateParam = searchParams?.get('date') || '';
  const todayStr = new Date().toISOString().split('T')[0];

  const resolvedUnits = useMemo(() => {
    const flat: any[] = [];
    liveServices.forEach((svc) => {
      if (Array.isArray(svc.listings) && svc.listings.length > 0) {
        flat.push(...svc.listings);
      } else if (svc.name !== '__BOKSPOT_GROUP__') {
        flat.push(svc);
      }
    });
    return flat;
  }, [liveServices]);

  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() => dateParam || todayStr);
  const [selectedShift, setSelectedShift] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>('MORNING');
  const [selectedStartTime, setSelectedStartTime] = useState<string>('10:00 AM');
  const [hours, setHours] = useState<number>(2);
  const [seatsCount, setSeatsCount] = useState<number>(() => (seatsParam > 0 ? seatsParam : 1));
  const [passPlan, setPassPlan] = useState<'DAY_PASS' | 'WEEKLY' | 'MONTHLY'>('DAY_PASS');
  const [roomPackage, setRoomPackage] = useState<'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'WEEKLY' | 'MONTHLY'>('HOURLY');
  const [selectedLayout, setSelectedLayout] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<{ name: string; price: number }[]>([]);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [contactPhone, setContactPhone] = useState<string>('');
  const [companyNotes, setCompanyNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [syncedBookings, setSyncedBookings] = useState<any[]>([]);
  const storeBookings = useBookingFlowStore((s) => s.bookings);

  const activeUnit = useMemo(
    () => resolvedUnits.find((s) => s.id === selectedUnitId) || null,
    [resolvedUnits, selectedUnitId]
  );

  useEffect(() => {
    if (dateParam) setSelectedDate(dateParam);
  }, [dateParam]);

  useEffect(() => {
    if (seatsParam > 0) {
      setSeatsCount(seatsParam);
      if (activeUnit && seatsParam > Number(activeUnit?.metadata?.maxCapacity || 25)) {
        setSelectedUnitId('');
      }
    }
  }, [seatsParam, activeUnit]);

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

  useEffect(() => {
    let active = true;
    fetch('/api/v1/bookings/sync')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data) ? data : data.bookings || [];
        if (active) setSyncedBookings(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [merchantId, venueName]);

  const unitMeta = activeUnit?.metadata || {};
  const workspaceType = unitMeta.workspaceType || 'HOT_DESK';
  const isCabinLease = unitMeta.workspaceMode === 'CABIN_LEASE';
  const isSeatPass =
    !isCabinLease &&
    (unitMeta.workspaceMode === 'SEAT_PASS' ||
      (!unitMeta.workspaceMode && (workspaceType === 'HOT_DESK' || workspaceType === 'DEDICATED_DESK')));

  const minHours = Number(unitMeta.minHours || 1);
  const maxCapacity = Number(unitMeta.maxCapacity || (isSeatPass ? 25 : isCabinLease ? 6 : 10));
  const basePrice = Number(activeUnit?.price || (isSeatPass ? 599 : isCabinLease ? 2999 : 800));
  const hourlyRate = unitMeta.hourlyRate !== undefined ? Number(unitMeta.hourlyRate) : (isCabinLease ? 0 : basePrice);
  const halfDayRate = Number(unitMeta.halfDayRate || 0);
  const fullDayRate = Number(unitMeta.fullDayRate || 0);
  const weeklyRate = Number(unitMeta.weeklyRate || 0);
  const monthlyRate = Number(unitMeta.monthlyRate || 0);
  const isLongTermRoomLease = !isSeatPass && (isCabinLease || roomPackage === 'WEEKLY' || roomPackage === 'MONTHLY');
  const layoutOptions = useMemo(() => {
    const raw = String(unitMeta.layouts || '').trim();
    if (!raw || isSeatPass) return [];
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
  }, [unitMeta.layouts, isSeatPass]);

  useEffect(() => {
    if (activeUnit) {
      setPassPlan('DAY_PASS');
      const uMeta = activeUnit.metadata || {};
      const uHourly = uMeta.hourlyRate !== undefined ? Number(uMeta.hourlyRate) : Number(activeUnit.price || 0);
      const defaultPkg: 'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'WEEKLY' | 'MONTHLY' =
        uMeta.workspaceMode === 'CABIN_LEASE'
          ? 'FULL_DAY'
          : uHourly > 0
            ? 'HOURLY'
            : Number(uMeta.halfDayRate || 0) > 0
              ? 'HALF_DAY'
              : Number(uMeta.fullDayRate || 0) > 0
                ? 'FULL_DAY'
                : Number(uMeta.weeklyRate || 0) > 0
                  ? 'WEEKLY'
                  : 'MONTHLY';
      setRoomPackage(defaultPkg);
      setHours(Math.max(1, Number(uMeta.minHours || 1)));
      setSelectedLayout(layoutOptions[0] || '');
      setSelectedAddons([]);
    }
  }, [activeUnit?.id]);

  useEffect(() => {
    if (roomPackage === 'HALF_DAY') setHours(4);
    else if (roomPackage === 'FULL_DAY') setHours(8);
  }, [roomPackage]);

  const activePricingMode = (isSeatPass || isCabinLease) ? passPlan : roomPackage;

  const { bookedSeatsForUnitDate, conflictingDate } = useMemo(() => {
    if (!activeUnit || (!isSeatPass && !isLongTermRoomLease)) return { bookedSeatsForUnitDate: 0, conflictingDate: '' };
    const uTitleLower = (activeUnit.title || activeUnit.name || '').toLowerCase().trim();
    let firstConflict = '';
    const total = merchantBookings.reduce((sum, b) => {
      let meta = b.metadata;
      if (typeof meta === 'string') {
        try { meta = JSON.parse(meta); } catch { meta = {}; }
      }
      const ws = meta?.workspaceBooking;
      if (!ws) return sum;
      const unitMatch =
        ws.unitId === activeUnit.id ||
        (ws.unitName && uTitleLower && ws.unitName.toLowerCase().trim() === uTitleLower);
      if (!unitMatch || !doBookingRangesOverlap(ws.date, ws.pricingMode, selectedDate, activePricingMode)) return sum;
      if (!firstConflict && ws.date) firstConflict = ws.date;
      return sum + (Number(ws.seatsCount) || 1);
    }, 0);
    return { bookedSeatsForUnitDate: total, conflictingDate: firstConflict };
  }, [activeUnit, isSeatPass, isLongTermRoomLease, merchantBookings, selectedDate, activePricingMode]);

  const isCabinBookedOnDate = isLongTermRoomLease && bookedSeatsForUnitDate > 0;
  const remainingSeats = isLongTermRoomLease ? (isCabinBookedOnDate ? 0 : maxCapacity) : Math.max(0, maxCapacity - bookedSeatsForUnitDate);

  const schedule = useMemo(() => {
    const found = liveServices.find((s) => s.metadata?.salonSchedule || s.rawConfig?.metadata?.salonSchedule);
    return found?.metadata?.salonSchedule || found?.rawConfig?.metadata?.salonSchedule || unitMeta.salonSchedule || null;
  }, [liveServices, unitMeta.salonSchedule]);

  const dynamicSlots = useMemo(() => {
    if (!schedule) return DEFAULT_SLOTS;
    const openM = toMinutes(schedule.openTime || '09:00');
    const closeM = toMinutes(schedule.closeTime || '21:00');
    const step = Math.max(60, Number(schedule.slotInterval) || 60);
    const out: { time: string; shift: 'MORNING' | 'AFTERNOON' | 'EVENING' }[] = [];
    for (let m = openM; m <= closeM - step; m += step) {
      const shift: 'MORNING' | 'AFTERNOON' | 'EVENING' =
        m < 12 * 60 ? 'MORNING' : m < 17 * 60 ? 'AFTERNOON' : 'EVENING';
      out.push({ time: formatMinsToTime(m), shift });
    }
    return out.length > 0 ? out : DEFAULT_SLOTS;
  }, [schedule]);

  const getRangeConflictReason = (sStart: number, sEnd: number): 'Break' | 'Blocked' | 'Booked' | 'Closed' | null => {
    if (schedule) {
      const closeM = toMinutes(schedule.closeTime || '21:00');
      if (sEnd > closeM) return 'Closed';
      if (roomPackage === 'HOURLY') {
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
      }
      const blockedList: string[] = schedule.blockedSlotsByDate?.[selectedDate] || [];
      const interval = Number(schedule.slotInterval) || 60;
      for (const blk of blockedList) {
        const blkS = toMinutes(blk);
        if (sStart < blkS + interval && blkS < sEnd) return 'Blocked';
      }
    } else if (sEnd > 22 * 60) {
      return 'Closed';
    }

    if (activeUnit && !isSeatPass) {
      const uTitleLower = (activeUnit.title || activeUnit.name || '').toLowerCase().trim();
      const hasBooking = merchantBookings.some((b) => {
        let meta = b.metadata;
        if (typeof meta === 'string') {
          try { meta = JSON.parse(meta); } catch { meta = {}; }
        }
        const ws = meta?.workspaceBooking;
        const unitMatch = ws
          ? (ws.unitId === activeUnit.id || (ws.unitName && uTitleLower && ws.unitName.toLowerCase().trim() === uTitleLower))
          : (b.serviceId === activeUnit.id);
        if (!unitMatch) return false;
        const bDate = ws?.date || b.date;
        if (!doBookingRangesOverlap(bDate, ws?.pricingMode, selectedDate, 'DAY_PASS')) return false;
        if (ws?.pricingMode === 'WEEKLY' || ws?.pricingMode === 'MONTHLY') return true;
        const rawTime = ws?.startTime || (typeof b.time === 'string' ? b.time.split('(')[0].trim() : '');
        if (!rawTime) return false;
        const bStart = toMinutes(rawTime);
        const bEnd = bStart + (Number(ws?.hours) || 1) * 60;
        return sStart < bEnd && bStart < sEnd;
      });
      if (hasBooking) return 'Booked';
    }
    return null;
  };

  const stepMins = Math.max(60, Number(schedule?.slotInterval) || 60);
  const minDurationMins = Math.max(stepMins, Math.round(minHours * 60));

  const endTimeOptions = useMemo(() => {
    const startM = toMinutes(selectedStartTime);
    const out: { mins: number; hours: number }[] = [];
    for (let dMins = minDurationMins; dMins <= 12 * 60; dMins += stepMins) {
      if (getRangeConflictReason(startM, startM + dMins) !== null) break;
      out.push({ mins: dMins, hours: dMins / 60 });
    }
    return out;
  }, [selectedStartTime, minDurationMins, stepMins, selectedDate, merchantBookings, schedule, activeUnit?.id, isSeatPass]);

  const maxContiguousMins = endTimeOptions.length > 0 ? endTimeOptions[endTimeOptions.length - 1].mins : minDurationMins;
  const maxContiguousHours = maxContiguousMins / 60;

  useEffect(() => {
    if (activeUnit && !isSeatPass && roomPackage === 'HOURLY' && endTimeOptions.length > 0) {
      if (!endTimeOptions.some((o) => Math.abs(o.hours - hours) < 0.01)) {
        setHours(endTimeOptions[0].hours);
      }
    }
  }, [endTimeOptions, hours, activeUnit?.id, isSeatPass, roomPackage]);

  useEffect(() => {
    if (!activeUnit || isSeatPass || isLongTermRoomLease) return;
    const reqDurMins = roomPackage === 'FULL_DAY' ? 8 * 60 : roomPackage === 'HALF_DAY' ? 4 * 60 : minDurationMins;
    const inList = dynamicSlots.some((s) => s.time === selectedStartTime);
    if (!inList || getRangeConflictReason(toMinutes(selectedStartTime), toMinutes(selectedStartTime) + reqDurMins) !== null) {
      const firstFree = dynamicSlots.find((s) => getRangeConflictReason(toMinutes(s.time), toMinutes(s.time) + reqDurMins) === null);
      if (firstFree) {
        setSelectedStartTime(firstFree.time);
        setSelectedShift(firstFree.shift);
      }
    }
  }, [activeUnit?.id, isSeatPass, isLongTermRoomLease, roomPackage, selectedDate, minDurationMins, merchantBookings, schedule, dynamicSlots]);

  const availableAddons: { name: string; price: number }[] = useMemo(() => {
    const raw = Array.isArray(unitMeta.addons) ? unitMeta.addons : Array.isArray(activeUnit?.addons) ? activeUnit.addons : [];
    return raw.filter((a: any) => a && a.name && Number(a.price) >= 0).map((a: any) => ({ name: String(a.name), price: Number(a.price) || 0 }));
  }, [unitMeta.addons, activeUnit?.addons]);

  const addonsTotal = useMemo(
    () => selectedAddons.reduce((sum, a) => sum + (Number(a.price) || 0), 0),
    [selectedAddons]
  );

  const totalPrice = useMemo(() => {
    let base = 0;
    if (isSeatPass) {
      const unitRate =
        passPlan === 'MONTHLY' && monthlyRate > 0
          ? monthlyRate
          : passPlan === 'WEEKLY' && weeklyRate > 0
            ? weeklyRate
            : basePrice;
      base = Math.round(unitRate * seatsCount);
    } else if (isCabinLease) {
      if (passPlan === 'MONTHLY' && monthlyRate > 0) base = Math.round(monthlyRate);
      else if (passPlan === 'WEEKLY' && weeklyRate > 0) base = Math.round(weeklyRate);
      else base = Math.round(basePrice);
    } else if (roomPackage === 'MONTHLY' && monthlyRate > 0) {
      base = Math.round(monthlyRate);
    } else if (roomPackage === 'WEEKLY' && weeklyRate > 0) {
      base = Math.round(weeklyRate);
    } else if (roomPackage === 'HALF_DAY' && halfDayRate > 0) {
      base = Math.round(halfDayRate);
    } else if (roomPackage === 'FULL_DAY' && fullDayRate > 0) {
      base = Math.round(fullDayRate);
    } else {
      base = Math.round((hourlyRate || basePrice) * hours);
    }
    return base + addonsTotal;
  }, [isSeatPass, isCabinLease, passPlan, weeklyRate, monthlyRate, basePrice, hourlyRate, seatsCount, roomPackage, halfDayRate, fullDayRate, hours, addonsTotal]);

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactPhone.trim()) {
      setFormError('Please enter your mobile number for reception check-in & pass.');
      return;
    }
    if (!activeUnit) return;
    if (isSeatPass && seatsCount > remainingSeats) {
      setFormError(`Only ${remainingSeats} seat(s) available on ${selectedDate}.`);
      return;
    }
    if (isCabinLease && isCabinBookedOnDate) {
      setFormError(`This cabin is already reserved on ${selectedDate}. Please pick another date.`);
      return;
    }
    if (!isSeatPass && seatsCount > maxCapacity) {
      setFormError(`Maximum capacity for this space is ${maxCapacity} people.`);
      return;
    }

    setFormError('');
    const unitTitle = activeUnit.title || activeUnit.name || 'Workspace';
    const passName = passPlan === 'MONTHLY' ? 'Monthly' : passPlan === 'WEEKLY' ? 'Weekly' : 'Daily';
    const modeLabel = isSeatPass
      ? `${passPlan === 'MONTHLY' ? 'Monthly Pass' : passPlan === 'WEEKLY' ? 'Weekly Pass' : 'Day Pass'} (${seatsCount} Seat${seatsCount > 1 ? 's' : ''})`
      : isCabinLease
        ? `${passName} Cabin Lease (${seatsCount} Seat${seatsCount > 1 ? 's' : ''})`
      : roomPackage === 'MONTHLY'
        ? 'Monthly Lease'
        : roomPackage === 'WEEKLY'
          ? 'Weekly Lease'
      : roomPackage === 'HALF_DAY'
        ? 'Half-Day (4h)'
        : roomPackage === 'FULL_DAY'
          ? 'Full-Day (8h)'
          : `${hours}h`;

    setSelectedService({
      id: activeUnit.id,
      name: `${unitTitle} (${modeLabel})`,
      title: `${unitTitle} (${modeLabel})`,
      price: totalPrice,
      merchant: venueName,
      merchantId,
      category,
      city,
      gstEnabled: Boolean(activeUnit.gstEnabled ?? unitMeta.gstEnabled),
      gstPercentage: Number(activeUnit.gstPercentage ?? unitMeta.gstPercentage ?? 0),
      metadata: {
        addons: selectedAddons,
        gstEnabled: Boolean(activeUnit.gstEnabled ?? unitMeta.gstEnabled),
        gstPercentage: Number(activeUnit.gstPercentage ?? unitMeta.gstPercentage ?? 0),
        workspaceBooking: {
          unitId: activeUnit.id,
          unitName: unitTitle,
          workspaceType,
          workspaceMode: isCabinLease ? 'CABIN_LEASE' : isSeatPass ? 'SEAT_PASS' : 'ROOM_LEASE',
          pricingMode: (isSeatPass || isCabinLease) ? passPlan : roomPackage,
          date: selectedDate,
          startTime: (isSeatPass || isLongTermRoomLease) ? '09:00 AM' : selectedStartTime,
          hours: (isSeatPass || isLongTermRoomLease) ? 10 : hours,
          seatsCount,
          selectedLayout: selectedLayout || undefined,
          addons: selectedAddons.length > 0 ? selectedAddons : undefined,
          unitRate: basePrice,
          contactPhone: contactPhone.trim(),
          companyNotes: companyNotes.trim(),
          floorSize: unitMeta.floorSize || '',
          workspaceRules: unitMeta.studioRules || '',
        },
      },
    });

    setSelectedSlot({
      id: `slot-ws-${Date.now()}`,
      timeStr: isSeatPass
        ? `${selectedDate} • ${passPlan === 'MONTHLY' ? 'Monthly Flexi Pass' : passPlan === 'WEEKLY' ? 'Weekly (5-Day) Pass' : 'Day Pass (09:00 AM – 08:00 PM)'}`
        : isLongTermRoomLease
          ? `${selectedDate} • ${modeLabel}`
          : `${selectedDate} • ${selectedStartTime} (${modeLabel})`,
      date: selectedDate,
      time: (isSeatPass || isLongTermRoomLease) ? (modeLabel || '09:00 AM – 08:00 PM') : `${selectedStartTime} (${modeLabel})`,
    });

    setIsDetailsModalOpen(false);
    router.push('/booking/checkout');
  };

  if (resolvedUnits.length === 0) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-center">
        <p className="text-sm font-bold text-slate-500">
          No desks, cabins, or meeting rooms listed yet for this workspace.
        </p>
      </div>
    );
  }

  const catLower = (category || '').toLowerCase();
  const headerTitle = catLower.includes('conference')
    ? 'Conference & Townhall Spaces'
    : catLower.includes('training')
      ? 'Training Rooms & Classrooms'
      : catLower.includes('meeting')
        ? 'Meeting Rooms & Boardrooms'
        : 'Co-working Desks & Meeting Rooms';

  return (
    <div id="workspace-booking-section" className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-[#FF5201]/10 flex items-center justify-center text-[#FF5201]">
            <Briefcase size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{headerTitle}</h2>
            <p className="text-xs text-slate-500">
              Instant QR reception pass • High-speed Wi-Fi &amp; verified workspace amenities.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[11px] font-semibold">
          Instant Desk &amp; Room Lock
        </span>
      </div>

      {/* Step 1: Select Desk / Room */}
      <div className="space-y-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
          Choose Desk Pass or Room
        </span>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {resolvedUnits.map((u) => {
            const m = u.metadata || {};
            const wType = m.workspaceType || 'HOT_DESK';
            const uIsSeat = m.workspaceMode === 'SEAT_PASS' || (!m.workspaceMode && (wType === 'HOT_DESK' || wType === 'DEDICATED_DESK'));
            const cap = Number(m.maxCapacity || (uIsSeat ? 25 : 10));
            const exceedsCap = seatsParam > 0 && seatsParam > cap;
            const isSelected = u.id === activeUnit?.id;
            const galleryList: string[] = Array.isArray(m.gallery) && m.gallery.length > 0
              ? m.gallery
              : Array.isArray(u.images) && u.images.length > 0
                ? u.images
                : (u.imageUrl ? [u.imageUrl] : []);
            const primaryImg = galleryList[0] || '';

            return (
              <button
                key={u.id}
                type="button"
                disabled={exceedsCap}
                onClick={() => !exceedsCap && setSelectedUnitId((prev) => (prev === u.id ? '' : u.id))}
                className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row items-stretch gap-3.5 ${
                  exceedsCap
                    ? 'border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-900/40 opacity-55 cursor-not-allowed'
                    : isSelected
                      ? 'border-[#0A3161] bg-[#0A3161]/[0.03] dark:bg-white/[0.04] ring-1 ring-[#0A3161] shadow-sm cursor-pointer'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 cursor-pointer'
                }`}
              >
                {primaryImg && (
                  <div className="relative w-full sm:w-28 h-32 sm:h-auto rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                    <img src={primaryImg} alt={u.title || u.name} className="w-full h-full object-cover" />
                    {galleryList.length > 1 && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                        {galleryList.length} photos
                      </span>
                    )}
                  </div>
                )}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[10px] font-bold flex items-center gap-1">
                      <Building2 size={10} />
                      {WORKSPACE_TYPE_LABELS[wType] || (wType && wType !== 'CUSTOM' ? wType : m.customWorkspaceType) || 'Workspace'}
                    </span>
                    {m.floorSize && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-semibold flex items-center gap-1">
                        <Maximize2 size={10} /> {m.floorSize}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 ${
                      exceedsCap ? 'bg-rose-500/10 text-rose-600' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    }`}>
                      <Users size={10} />
                      {exceedsCap ? `Max ${cap} (Need ${seatsParam})` : uIsSeat ? `${cap} Seats / Day` : `Up to ${cap} Seats`}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {u.title || u.name}
                  </h3>
                  {u.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{u.description}</p>
                  )}
                  {(m.includedGear || m.equipmentAddons) && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {String(m.includedGear || m.equipmentAddons)
                        .split(',')
                        .map((item: string) => item.trim())
                        .filter(Boolean)
                        .slice(0, 4)
                        .map((item: string, idx: number) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 text-[10px] font-medium">
                            {item}
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-extrabold text-[#0A3161] dark:text-[#FF5201]">
                      ₹{Number(u.price || 599).toLocaleString()}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 ml-1">
                      {uIsSeat
                        ? '/ seat / day'
                        : (m.hourlyRate === 0 || (m.hourlyRate === undefined && Number(m.fullDayRate || 0) > 0 && Number(u.price) === Number(m.fullDayRate)))
                          ? '/ day'
                          : Number(m.hourlyRate ?? u.price) > 0
                            ? '/ hr'
                            : Number(m.weeklyRate || 0) > 0
                              ? '/ wk'
                              : Number(m.monthlyRate || 0) > 0
                                ? '/ mo'
                                : '/ day'}
                    </span>
                  </div>
                  <span className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    exceedsCap
                      ? 'bg-slate-200 text-slate-500'
                      : isSelected
                        ? 'bg-[#0A3161] text-white'
                        : 'bg-[#FF5201]/10 text-[#FF5201]'
                  }`}>
                    {exceedsCap ? 'Too Small' : isSelected ? '✓ Selected' : 'Select'}
                  </span>
                </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Amenities & Rules */}
      {activeUnit && (unitMeta.includedGear || unitMeta.studioRules) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {unitMeta.includedGear && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40">
              <p className="font-black text-emerald-700 dark:text-emerald-400 uppercase text-[10px] tracking-wider mb-1">
                ✓ Included Amenities &amp; AV Tech
              </p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{unitMeta.includedGear}</p>
            </div>
          )}
          {unitMeta.studioRules && (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/40">
              <p className="font-black text-amber-700 dark:text-amber-400 uppercase text-[10px] tracking-wider mb-1">
                ⚠️ Workspace Rules &amp; Check-in
              </p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{unitMeta.studioRules}</p>
            </div>
          )}
        </div>
      )}

      {/* Package Cards (for Room Lease with Half/Full-Day OR Seat Pass with Monthly Pass) */}
      {activeUnit && (((isSeatPass || isCabinLease) && (weeklyRate > 0 || monthlyRate > 0)) || (!isSeatPass && !isCabinLease && (halfDayRate > 0 || fullDayRate > 0 || weeklyRate > 0 || monthlyRate > 0))) && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#FF5201]" />
            Choose Pass / Booking Package
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(isSeatPass || isCabinLease) ? (
              [
                { id: 'DAY_PASS' as const, title: isCabinLease ? 'Daily Cabin Lease' : 'Day Pass', price: basePrice, unit: isCabinLease ? '/ cabin / day' : '/ seat / day', desc: unitMeta.layouts || '09:00 AM – 08:00 PM access', show: true },
                { id: 'WEEKLY' as const, title: isCabinLease ? 'Weekly Cabin Lease' : 'Weekly (5-Day) Pass', price: weeklyRate, unit: isCabinLease ? '/ cabin / wk' : '/ seat / wk', desc: '5 consecutive business days', show: weeklyRate > 0 },
                { id: 'MONTHLY' as const, title: isCabinLease ? 'Monthly Cabin Lease' : 'Monthly Flexi Pass', price: monthlyRate, unit: isCabinLease ? '/ cabin / mo' : '/ seat / mo', desc: 'Unlimited business-day access for 30 days', show: monthlyRate > 0 },
              ]
                .filter((p) => p.show)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPassPlan(p.id)}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      passPlan === p.id ? 'border-[#0A3161] ring-1 ring-[#0A3161] bg-[#0A3161]/[0.04]' : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{p.title}</p>
                    <p className="text-base font-extrabold text-[#0A3161] dark:text-[#FF5201] mt-1">
                      ₹{p.price.toLocaleString()} <span className="text-[11px] font-medium text-slate-500">{p.unit}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.desc}</p>
                  </button>
                ))
            ) : (
              [
                { id: 'HOURLY' as const, title: 'Hourly Room Lease', price: hourlyRate, unit: '/ hr', desc: `Min ${minHours} hr`, show: hourlyRate > 0 },
                { id: 'HALF_DAY' as const, title: 'Half-Day Block', price: halfDayRate, unit: '/ 4 hrs', desc: '4-hour uninterrupted session', show: halfDayRate > 0 },
                { id: 'FULL_DAY' as const, title: 'Full-Day Block', price: fullDayRate, unit: '/ 8 hrs', desc: 'Full business-day exclusive room', show: fullDayRate > 0 },
                { id: 'WEEKLY' as const, title: 'Weekly Lease', price: weeklyRate, unit: '/ wk', desc: '5 consecutive business days', show: weeklyRate > 0 },
                { id: 'MONTHLY' as const, title: 'Monthly Lease', price: monthlyRate, unit: '/ mo', desc: 'Dedicated monthly room access', show: monthlyRate > 0 },
              ]
                .filter((p) => p.show)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRoomPackage(p.id)}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      roomPackage === p.id ? 'border-[#0A3161] ring-1 ring-[#0A3161] bg-[#0A3161]/[0.04]' : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{p.title}</p>
                    <p className="text-base font-extrabold text-[#0A3161] dark:text-[#FF5201] mt-1">
                      ₹{p.price.toLocaleString()} <span className="text-[11px] font-medium text-slate-500">{p.unit}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.desc}</p>
                  </button>
                ))
            )}
          </div>
        </div>
      )}

      {/* Step 2: Date + Seat Count (SEAT_PASS) OR Date + Time Slots (ROOM_LEASE) */}
      {activeUnit && (
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Clock size={15} className="text-[#FF5201]" />
              <span>{isSeatPass ? 'Select Date & Number of Seats' : isLongTermRoomLease ? 'Select Start Date & Team Size' : 'Select Date, Start Time & Duration'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Date:</span>
              <div className="relative flex items-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 gap-2">
                <Calendar size={14} className="text-[#0A3161] dark:text-[#FF5201] shrink-0 pointer-events-none" />
                <input
                  type="date"
                  min={todayStr}
                  value={selectedDate}
                  onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white outline-none cursor-pointer [color-scheme:light] dark:[color-scheme:dark] [&::-webkit-calendar-picker-indicator]:hidden"
                />
              </div>
            </div>
          </div>

          {(isSeatPass || isLongTermRoomLease) ? (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-white/10">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isLongTermRoomLease
                    ? (isCabinBookedOnDate
                        ? `Conflicts with existing booking on ${conflictingDate || selectedDate} (choose another start date)`
                        : `Exclusive Space • Up to ${maxCapacity} Team Seats`)
                    : `Seats Needed (${remainingSeats} of ${maxCapacity} available on ${selectedDate})`}
                </span>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                  {unitMeta.layouts || 'Full Business Day Access (09:00 AM – 08:00 PM)'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                <button
                  type="button"
                  disabled={seatsCount <= 1}
                  onClick={() => setSeatsCount((c) => Math.max(1, c - 1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-[78px] text-center text-xs font-black text-[#0A3161] dark:text-white px-2">
                  {seatsCount} {isLongTermRoomLease ? 'Member' : 'Seat'}{seatsCount > 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  disabled={seatsCount >= remainingSeats}
                  onClick={() => setSeatsCount((c) => Math.min(remainingSeats, c + 1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0A3161] text-white disabled:opacity-40 cursor-pointer"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ) : (
            <>
              {layoutOptions.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <LayoutGrid size={11} /> Preferred Seating Layout
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {layoutOptions.map((lay) => (
                      <button
                        key={lay}
                        type="button"
                        onClick={() => setSelectedLayout(lay)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          selectedLayout === lay
                            ? 'bg-[#0A3161] text-white border-[#0A3161]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {lay}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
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
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                        selectedShift === sh.id
                          ? 'bg-[#0A3161] text-white border-[#0A3161]'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sh.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  {dynamicSlots.filter((s) => s.shift === selectedShift).map(({ time }) => {
                    const startM = toMinutes(time);
                    const reqMins = roomPackage === 'HALF_DAY' ? 240 : roomPackage === 'FULL_DAY' ? 480 : minDurationMins;
                    const reason = getRangeConflictReason(startM, startM + reqMins);
                    const isUnavailable = reason !== null;
                    const selStartM = toMinutes(selectedStartTime);
                    const selEndM = selStartM + Math.round(hours * 60);
                    const isStart = !isUnavailable && selectedStartTime === time;
                    const isInRange = !isUnavailable && !isStart && startM > selStartM && startM < selEndM;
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
                                ? 'bg-[#FF5201]/12 text-[#FF5201] border-[#FF5201]/50 cursor-pointer'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 cursor-pointer'
                        }`}
                      >
                        {time}
                        {reason && reason !== 'Closed' ? ` (${reason})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {roomPackage === 'HOURLY' && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Duration</span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                      {selectedStartTime} → {formatMinsToTime(toMinutes(selectedStartTime) + Math.round(hours * 60))}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                    <button
                      type="button"
                      disabled={endTimeOptions.length === 0 || Math.round(hours * 60) <= minDurationMins}
                      onClick={() => setHours((h) => Math.max(minDurationMins, Math.round(h * 60) - stepMins) / 60)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="min-w-[74px] text-center text-xs font-black text-[#0A3161] dark:text-white px-2">
                      {hours} hr{hours > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      disabled={endTimeOptions.length === 0 || Math.round(hours * 60) >= maxContiguousMins}
                      onClick={() => setHours((h) => Math.min(maxContiguousMins, Math.round(h * 60) + stepMins) / 60)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0A3161] text-white disabled:opacity-40 cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Optional Workspace Add-ons */}
          {availableAddons.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-white/10 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Optional Workspace Add-ons
              </span>
              <div className="flex flex-wrap gap-2">
                {availableAddons.map((addon) => {
                  const isChecked = selectedAddons.some((a) => a.name === addon.name);
                  return (
                    <button
                      key={addon.name}
                      type="button"
                      onClick={() =>
                        setSelectedAddons((prev) =>
                          isChecked ? prev.filter((a) => a.name !== addon.name) : [...prev, addon]
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-[#0A3161] text-white border-[#0A3161]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {isChecked ? '✓ ' : '+ '}
                      {addon.name} (₹{addon.price.toLocaleString()})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer CTA */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-white/10">
            <div className="text-xs text-slate-500 font-semibold">
              {selectedDate} • {(isSeatPass || isLongTermRoomLease) ? `${seatsCount} ${isLongTermRoomLease ? 'Team Member' : 'Seat'}${seatsCount > 1 ? 's' : ''} (${isSeatPass ? (passPlan === 'MONTHLY' ? 'Monthly' : passPlan === 'WEEKLY' ? 'Weekly' : 'Day Pass') : (roomPackage === 'MONTHLY' ? 'Monthly Lease' : roomPackage === 'WEEKLY' ? 'Weekly Lease' : 'Daily Cabin')})` : `${selectedStartTime} (${hours} hr${hours > 1 ? 's' : ''})`} •{' '}
              <strong className="text-[#0A3161] dark:text-[#FF5201] font-black">
                ₹{totalPrice.toLocaleString()}
              </strong>
            </div>
            <button
              type="button"
              disabled={(isSeatPass || isLongTermRoomLease) ? remainingSeats <= 0 : endTimeOptions.length === 0}
              onClick={() => setIsDetailsModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-[#0A3161] hover:bg-[#072448] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span>Continue to Book</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {isDetailsModalOpen && activeUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A3161] text-white text-[10px] font-black uppercase">
                  Workspace Check-in Details
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white mt-1">
                  {activeUnit.title || activeUnit.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedDate} • {isSeatPass ? `${seatsCount} Seat(s)` : `${selectedStartTime} (${hours}h)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-bold text-rose-600">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                    <Users size={13} /> {isSeatPass ? 'Seats Reserved' : 'Attendees *'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={isSeatPass ? remainingSeats : maxCapacity}
                    value={seatsCount}
                    onChange={(e) => setSeatsCount(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                    <Phone size={13} /> Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9876543210"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                  <FileText size={13} /> Company Name / GSTIN / Setup Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Acme Tech Pvt Ltd • Need whiteboard markers & visitor gate pass"
                  value={companyNotes}
                  onChange={(e) => setCompanyNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Total</span>
                  <span className="text-lg font-black text-[#0A3161] dark:text-white">
                    ₹{totalPrice.toLocaleString()}
                  </span>
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#FF5201] hover:bg-[#e54900] text-white text-xs font-black flex items-center gap-2 cursor-pointer"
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
