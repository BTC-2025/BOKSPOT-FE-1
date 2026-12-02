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
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  X,
  FileText,
  Phone,
  Maximize2,
  Minus,
  Plus,
  LayoutGrid,
  Wifi,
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
  const catLower = (category || '').toLowerCase();
  const isPodcast = catLower.includes('podcast') || catLower.includes('recording');
  const seatsParam = Number(searchParams?.get('seats') || searchParams?.get('crew') || 0);
  const dateParam = searchParams?.get('date') || '';
  const spaceTypeParam = searchParams?.get('spaceType') || '';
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
    if (spaceTypeParam && spaceTypeParam !== 'ALL') {
      return [...flat].sort((a, b) => {
        const aMatch = (a.metadata?.workspaceType || 'HOT_DESK') === spaceTypeParam ? 0 : 1;
        const bMatch = (b.metadata?.workspaceType || 'HOT_DESK') === spaceTypeParam ? 0 : 1;
        return aMatch - bMatch;
      });
    }
    return flat;
  }, [liveServices, spaceTypeParam]);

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
  const [bookingModalStep, setBookingModalStep] = useState<'CONFIGURE' | 'ADDONS'>('CONFIGURE');
  const [showParticipantsPicker, setShowParticipantsPicker] = useState<boolean>(false);
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const base = dateParam ? new Date(`${dateParam}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [previewUnit, setPreviewUnit] = useState<any | null>(null);
  const [previewPhotoIdx, setPreviewPhotoIdx] = useState<number>(0);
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
    if (spaceTypeParam && spaceTypeParam !== 'ALL' && !selectedUnitId && resolvedUnits.length > 0) {
      const matched = resolvedUnits.find((u) => (u.metadata?.workspaceType || 'HOT_DESK') === spaceTypeParam);
      if (matched) setSelectedUnitId(matched.id);
    }
  }, [spaceTypeParam, resolvedUnits, selectedUnitId]);

  useEffect(() => {
    if (seatsParam > 0) {
      const includedCrew = Number(activeUnit?.metadata?.baseIncludedCrew || 0);
      const unitCap = Math.max(1, Number(activeUnit?.metadata?.maxCapacity || 25));
      const targetSeats = includedCrew > 0 ? Math.min(unitCap, Math.max(seatsParam, includedCrew)) : seatsParam;
      setSeatsCount(targetSeats);
      if (activeUnit && seatsParam > unitCap) {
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
  const isActivePodcast = isPodcast || ['AUDIO_PODCAST', 'VIDEO_PODCAST', 'RECORDING_BOOTH', 'MIXING_SUITE'].includes(unitMeta.studioType);
  const isCabinLease = !isActivePodcast && unitMeta.workspaceMode === 'CABIN_LEASE';
  const isSeatPass =
    !isActivePodcast &&
    !isCabinLease &&
    (unitMeta.workspaceMode === 'SEAT_PASS' ||
      (!unitMeta.workspaceMode && (workspaceType === 'HOT_DESK' || workspaceType === 'DEDICATED_DESK')));

  const minHours = Number(unitMeta.minHours || 1);
  const maxCapacity = Number(unitMeta.maxCapacity || (isSeatPass ? 25 : (isCabinLease || isActivePodcast) ? 6 : 10));
  const resolvePkgOffer = (stdRaw: any, offerRaw: any, origRaw: any) => {
    const std = Number(stdRaw || 0);
    const off = Number(offerRaw || 0);
    const orig = Number(origRaw || 0);
    if (off > 0 && off < std) return { price: off, orig: std };
    if (orig > std && std > 0) return { price: std, orig };
    return { price: std, orig: 0 };
  };
  const rawBasePrice = Number(activeUnit?.price || (isSeatPass ? 599 : isCabinLease ? 2999 : 800));
  const rawHourlyRate = unitMeta.hourlyRate !== undefined ? Number(unitMeta.hourlyRate) : (isCabinLease ? 0 : rawBasePrice);
  const basePkg = resolvePkgOffer(rawBasePrice, unitMeta.hourlyOfferRate ?? unitMeta.dayOfferRate, unitMeta.originalPrice || activeUnit?.originalPrice);
  const hourlyPkg = resolvePkgOffer(rawHourlyRate, unitMeta.hourlyOfferRate ?? unitMeta.dayOfferRate, unitMeta.originalPrice || activeUnit?.originalPrice);
  const basePrice = basePkg.price;
  const hourlyRate = hourlyPkg.price;
  const halfDayPkg = resolvePkgOffer(unitMeta.halfDayRate, unitMeta.halfDayOfferRate, unitMeta.halfDayOriginalRate);
  const fullDayPkg = resolvePkgOffer(unitMeta.fullDayRate, unitMeta.fullDayOfferRate, unitMeta.fullDayOriginalRate);
  const weeklyPkg = resolvePkgOffer(unitMeta.weeklyRate, unitMeta.weeklyOfferRate, unitMeta.weeklyOriginalRate);
  const monthlyPkg = resolvePkgOffer(unitMeta.monthlyRate, unitMeta.monthlyOfferRate, unitMeta.monthlyOriginalRate);
  const halfDayRate = halfDayPkg.price;
  const fullDayRate = fullDayPkg.price;
  const weeklyRate = weeklyPkg.price;
  const monthlyRate = monthlyPkg.price;
  const cleaningFee = Number(unitMeta.cleaningFee || 0);
  const baseIncludedCrew = unitMeta.baseIncludedCrew !== undefined && unitMeta.baseIncludedCrew !== ''
    ? Number(unitMeta.baseIncludedCrew || 0)
    : (isActivePodcast ? Math.min(maxCapacity, 4) : 0);
  const extraCrewFeePerHr = Number(unitMeta.extraCrewFeePerHr || 0);
  const effectiveHoursForGuestFee = roomPackage === 'FULL_DAY' ? 8 : roomPackage === 'HALF_DAY' ? 4 : hours;
  const extraGuestFee =
    !isSeatPass && baseIncludedCrew > 0 && extraCrewFeePerHr > 0 && seatsCount > baseIncludedCrew
      ? Math.round((seatsCount - baseIncludedCrew) * extraCrewFeePerHr * effectiveHoursForGuestFee)
      : 0;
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
      const includedCrew = Number(uMeta.baseIncludedCrew || 0);
      const unitCap = Math.max(1, Number(uMeta.maxCapacity || 25));
      if (seatsParam > 0) {
        setSeatsCount(includedCrew > 0 ? Math.min(unitCap, Math.max(seatsParam, includedCrew)) : seatsParam);
      } else {
        setSeatsCount(includedCrew > 0 ? Math.min(unitCap, includedCrew) : 1);
      }
      setSelectedLayout(layoutOptions[0] || '');
      setSelectedAddons([]);
    }
  }, [activeUnit?.id]);

  useEffect(() => {
    if (roomPackage === 'HALF_DAY') setHours(4);
    else if (roomPackage === 'FULL_DAY') setHours(8);
  }, [roomPackage]);

  useEffect(() => {
    const hasModal = Boolean(previewUnit || isDetailsModalOpen);
    if (!hasModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewUnit, isDetailsModalOpen]);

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
    const unitSched = unitMeta.salonSchedule || activeUnit?.rawConfig?.metadata?.salonSchedule;
    if (unitSched) return unitSched;
    const found = liveServices.find((s) => s.metadata?.salonSchedule || s.rawConfig?.metadata?.salonSchedule);
    return found?.metadata?.salonSchedule || found?.rawConfig?.metadata?.salonSchedule || null;
  }, [liveServices, unitMeta.salonSchedule, activeUnit]);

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
      const slotRoomCapacity = Math.max(1, Number(schedule?.capacity || 1));
      const overlappingCount = merchantBookings.filter((b) => {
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
      }).length;
      if (overlappingCount >= slotRoomCapacity) return 'Booked';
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
    return base + cleaningFee + extraGuestFee + addonsTotal;
  }, [isSeatPass, isCabinLease, passPlan, weeklyRate, monthlyRate, basePrice, hourlyRate, seatsCount, roomPackage, halfDayRate, fullDayRate, hours, cleaningFee, extraGuestFee, addonsTotal]);

  const validateStepOne = (): boolean => {
    if (!contactPhone.trim()) {
      setFormError('Please enter your mobile number for reception check-in & pass.');
      return false;
    }
    if (!activeUnit) return false;
    if (isSeatPass && seatsCount > remainingSeats) {
      setFormError(`Only ${remainingSeats} seat(s) available on ${selectedDate}.`);
      return false;
    }
    if ((isCabinLease || isLongTermRoomLease) && isCabinBookedOnDate) {
      setFormError(`This space conflicts with an existing booking on ${conflictingDate || selectedDate}. Please pick another date.`);
      return false;
    }
    if (!isSeatPass && seatsCount > maxCapacity) {
      setFormError(`Maximum capacity for this space is ${maxCapacity} people.`);
      return false;
    }
    setFormError('');
    return true;
  };

  const finalizeBooking = (overrideAddons?: { name: string; price: number }[]) => {
    if (!validateStepOne() || !activeUnit) return;
    const finalAddons = overrideAddons !== undefined ? overrideAddons : selectedAddons;
    const finalAddonsTotal = finalAddons.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const baseTotal = totalPrice - addonsTotal;
    const finalTotal = Math.max(0, baseTotal + finalAddonsTotal);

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
      price: baseTotal,
      selectedListing: {
        ...activeUnit,
        price: baseTotal,
        addons: availableAddons,
      },
      merchant: venueName,
      merchantId,
      category,
      city,
      gstEnabled: Boolean(activeUnit.gstEnabled ?? unitMeta.gstEnabled),
      gstPercentage: Number(activeUnit.gstPercentage ?? unitMeta.gstPercentage ?? 0),
      metadata: {
        addons: availableAddons,
        selectedAddons: finalAddons,
        addonsCost: finalAddonsTotal,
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
          extraGuestFee: extraGuestFee > 0 ? extraGuestFee : undefined,
          cleaningFee: cleaningFee > 0 ? cleaningFee : undefined,
          selectedLayout: selectedLayout || undefined,
          addons: finalAddons.length > 0 ? finalAddons : undefined,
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

    const setNotes = useBookingFlowStore.getState().setNotes;
    if (companyNotes.trim()) setNotes(companyNotes.trim());
    setIsDetailsModalOpen(false);
    router.push('/booking/checkout');
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStepOne()) return;
    if (bookingModalStep === 'CONFIGURE' && availableAddons.length > 0) {
      setBookingModalStep('ADDONS');
      return;
    }
    finalizeBooking();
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

  const headerTitle = isPodcast
    ? 'Soundproof Podcast & Recording Suites'
    : catLower.includes('conference')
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
              {isPodcast
                ? 'Acoustically treated recording rooms • Broadcast mics, 4K cameras & instant slot lock.'
                : 'Instant QR reception pass • High-speed Wi-Fi & verified workspace amenities.'}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#0A3161]/10 text-[#0A3161] dark:text-sky-400 text-[11px] font-semibold">
          {isPodcast ? 'Instant Studio Slot Lock' : 'Instant Desk & Room Lock'}
        </span>
      </div>

      {/* Step 1: Select Desk / Room (Full-Width 3-Column Agoda/Stay Style Cards) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white block">
              {isPodcast ? 'Select Your Recording Room' : 'Select Your Space or Room'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isPodcast
                ? 'Choose a soundproof audio booth or 4K video podcast suite and proceed to booking.'
                : 'Choose a desk pass, private cabin, or meeting room and proceed to booking.'}
            </span>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-white/10">
            {resolvedUnits.length} {resolvedUnits.length === 1 ? (isPodcast ? 'Room' : 'Space') : (isPodcast ? 'Rooms' : 'Spaces')} Available
          </span>
        </div>

        <div className="space-y-4">
          {resolvedUnits.map((u) => {
            const m = u.metadata || {};
            const wType = m.workspaceType || 'HOT_DESK';
            const uIsPodcast = isPodcast || ['AUDIO_PODCAST', 'VIDEO_PODCAST', 'RECORDING_BOOTH', 'MIXING_SUITE'].includes(m.studioType);
            const uIsSeat = !uIsPodcast && (m.workspaceMode === 'SEAT_PASS' || (!m.workspaceMode && (wType === 'HOT_DESK' || wType === 'DEDICATED_DESK')));
            const cap = Number(m.maxCapacity || (uIsSeat ? 25 : uIsPodcast ? 6 : 10));
            const exceedsCap = seatsParam > 0 && seatsParam > cap;
            const isSelected = u.id === activeUnit?.id;
            const galleryList: string[] = Array.isArray(m.gallery) && m.gallery.length > 0
              ? m.gallery
              : Array.isArray(u.images) && u.images.length > 0
                ? u.images
                : (u.imageUrl ? [u.imageUrl] : []);
            const defaultImg = uIsPodcast
              ? 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=800&auto=format&fit=crop&q=80'
              : uIsSeat
              ? 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80'
              : 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800&auto=format&fit=crop&q=80';
            const primaryImg = galleryList[0] || defaultImg;
            const thumbList = galleryList.length > 1 ? galleryList.slice(0, 5) : [primaryImg];
            const podTypeLabels: Record<string, string> = {
              AUDIO_PODCAST: 'Audio Podcast Room',
              VIDEO_PODCAST: 'Video Podcast Suite',
              RECORDING_BOOTH: 'Recording Booth',
              MIXING_SUITE: 'Mixing Suite',
            };
            const typeLabel = uIsPodcast
              ? (podTypeLabels[m.studioType] || (m.studioType === 'CUSTOM' ? m.customStudioType : '') || 'Podcast Suite')
              : (WORKSPACE_TYPE_LABELS[wType] || (wType && wType !== 'CUSTOM' ? wType : m.customWorkspaceType) || 'Workspace');
            const priceUnitLabel = uIsSeat
              ? '/ seat / day'
              : (m.hourlyRate === 0 || (m.hourlyRate === undefined && Number(m.fullDayRate || 0) > 0 && Number(u.price) === Number(m.fullDayRate)))
                ? '/ day'
                : Number(m.hourlyRate ?? u.price) > 0
                  ? '/ hr'
                  : Number(m.weeklyRate || 0) > 0
                    ? '/ wk'
                    : Number(m.monthlyRate || 0) > 0
                      ? '/ mo'
                      : '/ day';
            const amenityItems = String(m.includedGear || m.equipmentAddons || '1 Gbps Fiber Wi-Fi, Power Backup, Unlimited Tea & Coffee, Reception Support')
              .split(',')
              .map((item: string) => item.trim())
              .filter(Boolean)
              .slice(0, 4);
            const perkItems = String(m.equipmentAddons || 'Free Cancellation (up to 24h), High-Speed 1 Gbps Wi-Fi, Instant Reception QR Pass')
              .split(',')
              .map((item: string) => item.trim())
              .filter(Boolean)
              .slice(0, 3);
            const rawCardPrice = Number(u.price || 599);
            const dayOfferVal = Number(m.hourlyOfferRate || m.dayOfferRate || 0);
            const rawOrigVal = Number(m.originalPrice || u.originalPrice || 0);
            const curPrice = dayOfferVal > 0 && dayOfferVal < rawCardPrice ? dayOfferVal : rawCardPrice;
            const origPrice = dayOfferVal > 0 && dayOfferVal < rawCardPrice ? rawCardPrice : (rawOrigVal > rawCardPrice ? rawOrigVal : 0);
            const discountPct = origPrice > curPrice && curPrice > 0
              ? Math.round(((origPrice - curPrice) / origPrice) * 100)
              : Number(m.discountPercentage || u.discountPercentage || 0);
            const pkgBadge = (stdRaw: any, offRaw: any, origRaw: any, label: string) => {
              const std = Number(stdRaw || 0);
              const off = Number(offRaw || 0);
              const orig = Number(origRaw || 0);
              const sell = off > 0 && off < std ? off : std;
              const strike = off > 0 && off < std ? std : (orig > std ? orig : 0);
              if (sell <= 0) return '';
              const pct = strike > sell ? Math.round(((strike - sell) / strike) * 100) : 0;
              return `${label} ₹${sell.toLocaleString()}${pct > 0 ? ` (-${pct}%)` : ''}`;
            };
            const dealSummary = uIsSeat
              ? [
                  pkgBadge(m.weeklyRate, m.weeklyOfferRate, m.weeklyOriginalRate, 'Weekly'),
                  pkgBadge(m.monthlyRate, m.monthlyOfferRate, m.monthlyOriginalRate, 'Monthly'),
                ].filter(Boolean).join(' • ')
              : [
                  pkgBadge(m.halfDayRate, m.halfDayOfferRate, m.halfDayOriginalRate, 'Half-Day'),
                  pkgBadge(m.fullDayRate, m.fullDayOfferRate, m.fullDayOriginalRate, 'Full-Day'),
                  pkgBadge(m.weeklyRate, m.weeklyOfferRate, m.weeklyOriginalRate, 'Weekly'),
                  pkgBadge(m.monthlyRate, m.monthlyOfferRate, m.monthlyOriginalRate, 'Monthly'),
                ].filter(Boolean).join(' • ');

            return (
              <div
                key={u.id}
                onClick={() => {
                  if (!exceedsCap) {
                    setPreviewUnit(u);
                    setPreviewPhotoIdx(0);
                  }
                }}
                className={`rounded-3xl border bg-white dark:bg-slate-900 p-4 sm:p-5 transition-all grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch ${
                  exceedsCap
                    ? 'border-slate-200 dark:border-white/5 opacity-55 cursor-not-allowed'
                    : isSelected
                      ? 'border-[#033266] dark:border-[#ff6325] ring-2 ring-[#033266]/20 dark:ring-[#ff6325]/25 shadow-xl cursor-pointer'
                      : 'border-slate-200 dark:border-white/10 hover:border-slate-300 shadow-sm hover:shadow-md cursor-pointer'
                }`}
              >
                {/* LEFT COLUMN (~33%): Photo + Thumbnails + Title + Rating + Desc */}
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-2.5">
                    <div className="relative h-48 w-full rounded-2xl overflow-hidden bg-slate-800">
                      <img src={primaryImg} alt={u.title || u.name} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25 pointer-events-none" />
                      <div className={`absolute top-2.5 left-2.5 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1 shadow-md ${
                        exceedsCap ? 'bg-rose-600/90' : 'bg-[#033266]/90 dark:bg-[#ff6325]/90'
                      }`}>
                        <Users size={11} />
                        <span>{exceedsCap ? `Max ${cap} (Need ${seatsParam})` : uIsSeat ? `${cap} Seats Available` : uIsPodcast ? `Up to ${cap} Guests` : `Up to ${cap} Seats`}</span>
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-[10px] text-white font-semibold flex items-center gap-1.5">
                        <span>📷 {galleryList.length > 0 ? `See Photos (${galleryList.length})` : 'Verified Space'}</span>
                      </div>
                    </div>

                    {thumbList.length > 1 && (
                      <div className="grid grid-cols-5 gap-1.5">
                        {thumbList.map((img, i) => (
                          <div key={i} className="h-11 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10">
                            <img src={img} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                      {u.title || u.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">
                        ★ 4.8
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        (120 Reviews)
                      </span>
                    </div>
                    {u.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                        {u.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* MIDDLE COLUMN (~42%): Confirmation Pill, Perks, 2-Col Specs Box & Trust Strip */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-3 lg:border-x lg:border-slate-100 dark:lg:border-white/10 lg:px-5">
                  <div className="space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold text-xs border border-emerald-200 dark:border-emerald-800/50">
                      <CheckCircle2 size={13} />
                      <span>Instant Confirmation</span>
                    </div>

                    <div className="space-y-1">
                      {perkItems.map((pk, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 size={12} className="shrink-0" />
                          <span className="truncate">{pk}</span>
                        </div>
                      ))}
                    </div>

                    {/* 2-Column Soft Blue Specs & Amenities Box */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/30 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <div className="space-y-2">
                        {amenityItems.map((item, idx) => (
                          <div key={idx} className="flex items-start gap-1.5">
                            <Sparkles size={12} className="text-[#ff6325] shrink-0 mt-0.5" />
                            <span className="line-clamp-1">{item}</span>
                          </div>
                        ))}
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          <Users size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span>{uIsSeat ? `${cap} Seats / Day` : uIsPodcast ? `Max ${cap} Guests` : `Max ${cap} Seats`}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Building2 size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">{typeLabel}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Maximize2 size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">{m.floorSize || 'Main Floor'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Wifi size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">
                            {uIsPodcast
                              ? (m.technicianMode === 'SELF_SERVICE' ? 'Self-Operated' : m.technicianMode === 'ADDON' ? 'Tech Optional' : 'Tech Included')
                              : (uIsSeat ? 'Day / Wk / Mo Pass' : 'Hr / Day / Lease')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Trust Footer Strip */}
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1"><ShieldCheck size={13} className="text-[#033266] dark:text-[#ff6325]" /> 100% Verified Space</span>
                    <span className="flex items-center gap-1"><Clock size={13} className="text-[#033266] dark:text-[#ff6325]" /> Instant QR Pass</span>
                    <span>Best Rate Guarantee</span>
                  </div>
                </div>

                {/* RIGHT COLUMN (~25%): Price, CTA Button, Deal Box & Atmospheric Banner */}
                <div className="lg:col-span-3 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    {(origPrice > curPrice || discountPct > 0) && (
                      <div className="flex items-center gap-2">
                        {origPrice > curPrice && (
                          <span className="text-xs line-through text-slate-400 font-bold">
                            ₹{origPrice.toLocaleString()}
                          </span>
                        )}
                        {discountPct > 0 && (
                          <span className="px-2 py-0.5 rounded bg-rose-500 text-white text-[10px] font-black">
                            -{discountPct}%
                          </span>
                        )}
                      </div>
                    )}

                    <div>
                      <div className="text-2xl sm:text-3xl font-black text-[#033266] dark:text-white leading-none">
                        ₹{curPrice.toLocaleString()}
                      </div>
                      <span className="text-xs font-medium text-slate-500 mt-1 block">
                        {priceUnitLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={exceedsCap}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!exceedsCap) {
                          setSelectedUnitId(u.id);
                          setBookingModalStep('CONFIGURE');
                          setFormError('');
                          setIsDetailsModalOpen(true);
                        }
                      }}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        exceedsCap
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : 'bg-[#033266] hover:bg-[#02254d] text-white'
                      }`}
                    >
                      <span>{exceedsCap ? 'Exceeds Capacity' : uIsSeat ? 'Book Desk Pass →' : uIsPodcast ? 'Book Room →' : 'Book Space →'}</span>
                    </button>

                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 text-center">
                      FREE Cancellation • Instant Check-in
                    </p>
                  </div>

                  {(m.offerBadge || dealSummary) && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-[11px]">
                      <span className="font-black text-[#033266] dark:text-[#ff6325] flex items-center gap-1">
                        ⚡ {m.offerBadge || 'Flexible Packages Available'}
                      </span>
                      {dealSummary && (
                        <p className="text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                          {dealSummary}
                        </p>
                      )}
                    </div>
                  )}

                  <div
                    className="h-24 rounded-2xl overflow-hidden relative border border-slate-200 dark:border-white/10 bg-cover bg-center"
                    style={{ backgroundImage: `url("${primaryImg}")` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-end p-2.5">
                      <span className="font-serif italic text-white text-xs font-bold drop-shadow">
                        {m.bannerTagline || u.bannerTagline || (uIsSeat ? 'High-Speed Lounge & Focus Desks' : 'Executive Boardrooms & AV Suites')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inline configurator removed — now uses Space Details Modal & 2-Step Booking Modal */}
      {false && activeUnit && (unitMeta.includedGear || unitMeta.studioRules) && (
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
      {false && activeUnit && (((isSeatPass || isCabinLease) && (weeklyRate > 0 || monthlyRate > 0)) || (!isSeatPass && !isCabinLease && (halfDayRate > 0 || fullDayRate > 0 || weeklyRate > 0 || monthlyRate > 0))) && (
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
      {false && activeUnit && (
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

      {/* 1. Space Details & Photo Gallery Modal (Card Click) */}
      {previewUnit && (() => {
        const pm = previewUnit.metadata || {};
        const pType = pm.workspaceType || 'HOT_DESK';
        const pIsPodcast = isPodcast || ['AUDIO_PODCAST', 'VIDEO_PODCAST', 'RECORDING_BOOTH', 'MIXING_SUITE'].includes(pm.studioType);
        const pIsSeat = !pIsPodcast && (pm.workspaceMode === 'SEAT_PASS' || (!pm.workspaceMode && (pType === 'HOT_DESK' || pType === 'DEDICATED_DESK')));
        const pCap = Number(pm.maxCapacity || (pIsSeat ? 25 : pIsPodcast ? 6 : 10));
        const pGallery: string[] = Array.isArray(pm.gallery) && pm.gallery.length > 0
          ? pm.gallery
          : Array.isArray(previewUnit.images) && previewUnit.images.length > 0
            ? previewUnit.images
            : (previewUnit.imageUrl ? [previewUnit.imageUrl] : []);
        const pDefaultImg = pIsPodcast
          ? 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=800&auto=format&fit=crop&q=80'
          : pIsSeat
          ? 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80'
          : 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800&auto=format&fit=crop&q=80';
        const pPhotos = pGallery.length > 0 ? pGallery : [pDefaultImg];
        const activePhoto = pPhotos[previewPhotoIdx] || pPhotos[0];
        const pPodLabels: Record<string, string> = {
          AUDIO_PODCAST: 'Audio Podcast Room',
          VIDEO_PODCAST: 'Video Podcast Suite',
          RECORDING_BOOTH: 'Recording Booth',
          MIXING_SUITE: 'Mixing Suite',
        };
        const pTypeLabel = pIsPodcast
          ? (pPodLabels[pm.studioType] || (pm.studioType === 'CUSTOM' ? pm.customStudioType : '') || 'Podcast Suite')
          : (WORKSPACE_TYPE_LABELS[pType] || (pType && pType !== 'CUSTOM' ? pType : pm.customWorkspaceType) || 'Workspace');
        const pBasePkg = resolvePkgOffer(previewUnit.price || 599, pm.hourlyOfferRate ?? pm.dayOfferRate, pm.originalPrice || previewUnit.originalPrice);
        const pHalfPkg = resolvePkgOffer(pm.halfDayRate, pm.halfDayOfferRate, pm.halfDayOriginalRate);
        const pFullPkg = resolvePkgOffer(pm.fullDayRate, pm.fullDayOfferRate, pm.fullDayOriginalRate);
        const pWeekPkg = resolvePkgOffer(pm.weeklyRate, pm.weeklyOfferRate, pm.weeklyOriginalRate);
        const pMonthPkg = resolvePkgOffer(pm.monthlyRate, pm.monthlyOfferRate, pm.monthlyOriginalRate);

        const renderPreviewRateCard = (label: string, pkg: { price: number; orig: number }, highlight = false) => {
          const pct = pkg.orig > pkg.price && pkg.price > 0 ? Math.round(((pkg.orig - pkg.price) / pkg.orig) * 100) : 0;
          return (
            <div className={`p-3 rounded-2xl border ${highlight ? 'bg-[#033266]/[0.04] border-[#033266]/20 dark:border-[#ff6325]/30' : 'bg-slate-50 dark:bg-white/5 border-slate-200/80 dark:border-white/10'}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">{label}</span>
                {pct > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black">-{pct}%</span>
                )}
              </div>
              <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                {pkg.orig > pkg.price && (
                  <span className="text-[11px] line-through text-slate-400 font-bold">₹{pkg.orig.toLocaleString()}</span>
                )}
                <span className={`text-sm font-black ${highlight ? 'text-[#033266] dark:text-[#ff6325]' : 'text-slate-900 dark:text-white'}`}>
                  ₹{pkg.price.toLocaleString()}
                </span>
              </div>
            </div>
          );
        };

        return (
          <div
            className="fixed inset-0 z-[9999] flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs pt-28 sm:pt-28 pb-6 px-4"
            onClick={() => setPreviewUnit(null)}
          >
            <div
              className="w-full max-w-3xl max-h-[calc(100vh-8.5rem)] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#033266]/10 text-[#033266] dark:text-sky-400 text-[10px] font-black uppercase tracking-wider">
                    {pTypeLabel} • {pm.floorSize || 'Main Floor'}
                  </span>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1.5">
                    {previewUnit.title || previewUnit.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewUnit(null)}
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="relative h-64 sm:h-80 w-full rounded-2xl overflow-hidden bg-slate-800">
                  <img src={activePhoto} alt={previewUnit.title || previewUnit.name} className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/75 text-white text-xs font-bold">
                    Photo {previewPhotoIdx + 1} of {pPhotos.length}
                  </span>
                </div>
                {pPhotos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {pPhotos.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPreviewPhotoIdx(i)}
                        className={`h-16 w-24 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer transition-all ${
                          i === previewPhotoIdx ? 'border-[#ff6325] ring-2 ring-[#ff6325]/30' : 'border-slate-200 dark:border-white/10 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={img} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {previewUnit.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {previewUnit.description}
                </p>
              )}

              {(() => {
                const pAmenityItems = String(pm.includedGear || pm.equipmentAddons || '1 Gbps Fiber Wi-Fi, Power Backup, Unlimited Tea & Coffee, Reception Support')
                  .split(',')
                  .map((item: string) => item.trim())
                  .filter(Boolean)
                  .slice(0, 4);
                const pPerkItems = String(pm.equipmentAddons || 'Free Cancellation (up to 24h), High-Speed 1 Gbps Wi-Fi, Instant Reception QR Pass')
                  .split(',')
                  .map((item: string) => item.trim())
                  .filter(Boolean)
                  .slice(0, 3);
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        <CheckCircle2 size={12} /> Instant Confirmation
                      </span>
                      {pPerkItems.map((perk: string, idx: number) => (
                        <span key={idx} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 size={13} className="shrink-0" />
                          <span>{perk}</span>
                        </span>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <div className="space-y-1.5">
                        {pAmenityItems.map((item: string, idx: number) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <Sparkles size={13} className="text-[#ff6325] shrink-0" />
                            <span className="truncate">{item}</span>
                          </div>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <Users size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span>{pIsSeat ? `${pCap} Seats / Day` : pIsPodcast ? `Max ${pCap} Guests` : `Max ${pCap} Seats`}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Building2 size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">{pTypeLabel}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Maximize2 size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">{pm.floorSize || 'Main Floor'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Wifi size={13} className="text-[#033266] dark:text-[#ff6325] shrink-0" />
                          <span className="truncate">{pm.acousticSpecs || pm.layouts || (pIsSeat ? 'Day / Wk / Mo Pass' : 'Hr / Day / Lease')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Capacity</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5 block">{pIsSeat ? `${pCap} Seats / Day` : pIsPodcast ? `Up to ${pCap} Guests` : `Up to ${pCap} Seats`}</span>
                </div>
                {renderPreviewRateCard(pIsSeat ? 'Day Pass' : (pm.hourlyRate === 0 ? 'Starting Rate' : 'Hourly Rate'), pBasePkg, true)}
                {pHalfPkg.price > 0 && renderPreviewRateCard('Half-Day (4h)', pHalfPkg)}
                {pFullPkg.price > 0 && renderPreviewRateCard('Full-Day (8h)', pFullPkg)}
                {pWeekPkg.price > 0 && renderPreviewRateCard('Weekly', pWeekPkg)}
                {pMonthPkg.price > 0 && renderPreviewRateCard('Monthly', pMonthPkg)}
              </div>

              {(pm.includedGear || pm.equipmentAddons || pm.studioRules || pm.fileDeliveryPolicy) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {(pm.includedGear || pm.equipmentAddons) && (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40">
                      <p className="font-black text-emerald-700 dark:text-emerald-400 uppercase text-[10px] tracking-wider mb-1">
                        ✓ {pIsPodcast ? 'Included Mics, Mixers & Gear' : 'Included Amenities & AV Tech'}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{pm.includedGear || pm.equipmentAddons}</p>
                    </div>
                  )}
                  {(pm.studioRules || pm.fileDeliveryPolicy) && (
                    <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
                      {pm.fileDeliveryPolicy && (
                        <div>
                          <p className="font-black text-[#033266] dark:text-sky-400 uppercase text-[10px] tracking-wider mb-0.5">
                            💾 File Delivery &amp; Turnaround
                          </p>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{pm.fileDeliveryPolicy}</p>
                        </div>
                      )}
                      {pm.studioRules && (
                        <div>
                          <p className="font-black text-amber-700 dark:text-amber-400 uppercase text-[10px] tracking-wider mb-0.5">
                            ⚠️ {pIsPodcast ? 'Studio Rules & Overtime Policy' : 'Workspace Rules & Check-in'}
                          </p>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{pm.studioRules}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewUnit(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u = previewUnit;
                    setPreviewUnit(null);
                    setSelectedUnitId(u.id);
                    setBookingModalStep('CONFIGURE');
                    setFormError('');
                    setIsDetailsModalOpen(true);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#033266] hover:bg-[#02254d] text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer"
                >
                  {pIsSeat ? 'Book Desk Pass →' : pIsPodcast ? 'Book Room →' : 'Book Space →'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. 2-Step Hotel-Style Booking Modal (BOOK DESK PASS / BOOK SPACE Click) */}
      {isDetailsModalOpen && activeUnit && (
        <div className="fixed inset-0 z-[9999] flex items-start sm:items-center justify-center bg-black/55 backdrop-blur-xs pt-28 sm:pt-28 pb-6 px-4">
          <div className="w-full max-w-2xl max-h-[calc(100vh-8.5rem)] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {bookingModalStep === 'ADDONS' && (
                  <button
                    type="button"
                    onClick={() => setBookingModalStep('CONFIGURE')}
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 mt-1"
                    title="Back to Step 1"
                  >
                    ←
                  </button>
                )}
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#033266]/10 text-[#033266] dark:text-sky-400 text-[10px] font-black uppercase tracking-wider">
                    {bookingModalStep === 'CONFIGURE'
                      ? 'CONFIGURE WORKSPACE & CHECK-IN'
                      : 'CUSTOMIZE WORKSPACE (ADD-ONS)'}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1">
                    {activeUnit.title || activeUnit.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {bookingModalStep === 'CONFIGURE' ? (
              <form onSubmit={handleConfirmBooking} className="space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-bold text-rose-600">
                    {formError}
                  </div>
                )}

                {(((isSeatPass || isCabinLease) && (weeklyRate > 0 || monthlyRate > 0)) || (!isSeatPass && !isCabinLease && (halfDayRate > 0 || fullDayRate > 0 || weeklyRate > 0 || monthlyRate > 0))) && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-[#FF5201]" />
                      Choose Pass / Booking Package
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(isSeatPass || isCabinLease) ? (
                        [
                          { id: 'DAY_PASS' as const, title: isCabinLease ? 'Daily Cabin Lease' : 'Day Pass', price: basePrice, orig: basePkg.orig, unit: isCabinLease ? '/ cabin / day' : '/ seat / day', show: true },
                          { id: 'WEEKLY' as const, title: isCabinLease ? 'Weekly Cabin Lease' : 'Weekly (5-Day)', price: weeklyRate, orig: weeklyPkg.orig, unit: isCabinLease ? '/ cabin / wk' : '/ seat / wk', show: weeklyRate > 0 },
                          { id: 'MONTHLY' as const, title: isCabinLease ? 'Monthly Cabin Lease' : 'Monthly Flexi', price: monthlyRate, orig: monthlyPkg.orig, unit: isCabinLease ? '/ cabin / mo' : '/ seat / mo', show: monthlyRate > 0 },
                        ]
                          .filter((p) => p.show)
                          .map((p) => {
                            const pct = p.orig > p.price && p.price > 0 ? Math.round(((p.orig - p.price) / p.orig) * 100) : 0;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setPassPlan(p.id)}
                                className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                                  passPlan === p.id ? 'border-[#033266] ring-1 ring-[#033266] bg-[#033266]/[0.04]' : 'border-slate-200 dark:border-white/10'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">{p.title}</p>
                                  {pct > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black">-{pct}%</span>
                                  )}
                                </div>
                                <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                                  {p.orig > p.price && (
                                    <span className="text-[11px] line-through text-slate-400 font-bold">₹{p.orig.toLocaleString()}</span>
                                  )}
                                  <p className="text-sm font-extrabold text-[#033266] dark:text-[#FF5201]">
                                    ₹{p.price.toLocaleString()} <span className="text-[10px] font-medium text-slate-500">{p.unit}</span>
                                  </p>
                                </div>
                              </button>
                            );
                          })
                      ) : (
                        [
                          { id: 'HOURLY' as const, title: 'Hourly Lease', price: hourlyRate, orig: hourlyPkg.orig, unit: '/ hr', show: hourlyRate > 0 },
                          { id: 'HALF_DAY' as const, title: 'Half-Day (4h)', price: halfDayRate, orig: halfDayPkg.orig, unit: '/ 4 hrs', show: halfDayRate > 0 },
                          { id: 'FULL_DAY' as const, title: 'Full-Day (8h)', price: fullDayRate, orig: fullDayPkg.orig, unit: '/ 8 hrs', show: fullDayRate > 0 },
                          { id: 'WEEKLY' as const, title: 'Weekly Lease', price: weeklyRate, orig: weeklyPkg.orig, unit: '/ wk', show: weeklyRate > 0 },
                          { id: 'MONTHLY' as const, title: 'Monthly Lease', price: monthlyRate, orig: monthlyPkg.orig, unit: '/ mo', show: monthlyRate > 0 },
                        ]
                          .filter((p) => p.show)
                          .map((p) => {
                            const pct = p.orig > p.price && p.price > 0 ? Math.round(((p.orig - p.price) / p.orig) * 100) : 0;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setRoomPackage(p.id)}
                                className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                                  roomPackage === p.id ? 'border-[#033266] ring-1 ring-[#033266] bg-[#033266]/[0.04]' : 'border-slate-200 dark:border-white/10'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">{p.title}</p>
                                  {pct > 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black">-{pct}%</span>
                                  )}
                                </div>
                                <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                                  {p.orig > p.price && (
                                    <span className="text-[11px] line-through text-slate-400 font-bold">₹{p.orig.toLocaleString()}</span>
                                  )}
                                  <p className="text-sm font-extrabold text-[#033266] dark:text-[#FF5201]">
                                    ₹{p.price.toLocaleString()} <span className="text-[10px] font-medium text-slate-500">{p.unit}</span>
                                  </p>
                                </div>
                              </button>
                            );
                          })
                      )}
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Calendar size={14} className="text-[#FF5201]" />
                      {isSeatPass ? 'Date & Seats' : isLongTermRoomLease ? 'Start Date & Team Size' : 'Date, Start Time & Duration'}
                    </span>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          const d = selectedDate ? new Date(`${selectedDate}T00:00:00`) : new Date();
                          setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                          setShowCalendar((v) => !v);
                        }}
                        className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 hover:border-[#FF5201] text-xs font-bold text-slate-900 dark:text-white cursor-pointer shadow-2xs transition-colors"
                      >
                        <Calendar size={14} className="text-[#FF5201]" />
                        <span>
                          {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <ChevronDown size={14} className={`text-slate-400 transition-transform ${showCalendar ? 'rotate-180' : ''}`} />
                      </button>

                      {showCalendar && (() => {
                        const yr = calendarMonth.getFullYear();
                        const mo = calendarMonth.getMonth();
                        const firstDayOfWeek = new Date(yr, mo, 1).getDay();
                        const daysInMonth = new Date(yr, mo + 1, 0).getDate();
                        const monthLabel = calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                        const cells: (number | null)[] = [
                          ...Array.from({ length: firstDayOfWeek }, () => null),
                          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                        ];
                        return (
                          <div className="absolute right-0 top-full mt-2 z-30 w-[268px] p-2.5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl space-y-2">
                            {/* Top Month Pill */}
                            <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900 px-2 py-1.5 flex items-center justify-between shadow-2xs">
                              <button
                                type="button"
                                onClick={() => setCalendarMonth(new Date(yr, mo - 1, 1))}
                                className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                              >
                                <ChevronLeft size={14} />
                              </button>
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {monthLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCalendarMonth(new Date(yr, mo + 1, 1))}
                                className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                              >
                                <ChevronRight size={14} />
                              </button>
                            </div>

                            {/* Calendar Grid Card */}
                            <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900 p-2.5 shadow-2xs">
                              <div className="grid grid-cols-7 gap-0.5 text-center mb-1.5">
                                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                                  <span key={d} className="text-[10px] font-bold text-slate-500 dark:text-slate-400 py-0.5">
                                    {d}
                                  </span>
                                ))}
                              </div>
                              <div className="grid grid-cols-7 gap-y-1 text-center">
                                {cells.map((dayNum, idx) => {
                                  if (!dayNum) return <span key={`empty-${idx}`} />;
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
                        );
                      })()}
                    </div>
                  </div>

                  {(isSeatPass || isLongTermRoomLease) ? (
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {isLongTermRoomLease
                          ? (isCabinBookedOnDate ? `Conflicts with ${conflictingDate || selectedDate}` : `Up to ${maxCapacity} Team Seats`)
                          : `${remainingSeats} of ${maxCapacity} seats left on ${selectedDate}`}
                      </span>
                      <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                        <button type="button" disabled={seatsCount <= 1} onClick={() => setSeatsCount((c) => Math.max(1, c - 1))} className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 disabled:opacity-40 cursor-pointer"><Minus size={13} /></button>
                        <span className="min-w-[68px] text-center text-xs font-black">{seatsCount} {isLongTermRoomLease ? 'Member' : 'Seat'}{seatsCount > 1 ? 's' : ''}</span>
                        <button type="button" disabled={seatsCount >= remainingSeats} onClick={() => setSeatsCount((c) => Math.min(remainingSeats, c + 1))} className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"><Plus size={13} /></button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-white/10">
                      {layoutOptions.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Seating Layout
                            </span>
                            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                              • Choose room arrangement
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {layoutOptions.map((lay) => (
                              <button
                                key={lay}
                                type="button"
                                onClick={() => setSelectedLayout(lay)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                                  selectedLayout === lay ? 'bg-[#033266] text-white border-[#033266]' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#033266]/40'
                                }`}
                              >
                                {lay}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Start Time Window
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                        {(['MORNING', 'AFTERNOON', 'EVENING'] as const).map((sh) => (
                          <button
                            key={sh}
                            type="button"
                            onClick={() => setSelectedShift(sh)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                              selectedShift === sh ? 'bg-[#033266] text-white border-[#033266]' : 'bg-white dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {sh === 'MORNING' ? 'Morning' : sh === 'AFTERNOON' ? 'Afternoon' : 'Evening'}
                          </button>
                        ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {dynamicSlots.filter((s) => s.shift === selectedShift).map(({ time }) => {
                          const tM = toMinutes(time);
                          const reqDurMins = roomPackage === 'FULL_DAY' ? 8 * 60 : roomPackage === 'HALF_DAY' ? 4 * 60 : minDurationMins;
                          const reason = getRangeConflictReason(tM, tM + reqDurMins);
                          const isUnavailable = reason !== null;
                          const selStartM = toMinutes(selectedStartTime);
                          const selEndM = selStartM + Math.round(hours * 60);
                          const isStart = selectedStartTime === time && !isUnavailable;
                          const isInRange = !isUnavailable && tM > selStartM && tM < selEndM;
                          return (
                            <button
                              key={time}
                              type="button"
                              disabled={isUnavailable}
                              onClick={() => {
                                setSelectedStartTime(time);
                                if (roomPackage === 'HOURLY') setHours(Math.max(minDurationMins / 60, hours));
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border ${
                                isUnavailable
                                  ? 'bg-slate-100 text-slate-400 line-through cursor-not-allowed opacity-60'
                                  : isStart
                                    ? 'bg-[#FF5201] text-white border-[#FF5201] cursor-pointer'
                                    : isInRange
                                      ? 'bg-[#FF5201]/12 text-[#FF5201] border-[#FF5201]/50 cursor-pointer'
                                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 cursor-pointer'
                              }`}
                            >
                              {time}{reason && reason !== 'Closed' ? ` (${reason})` : ''}
                            </button>
                          );
                        })}
                      </div>
                      {roomPackage === 'HOURLY' && (
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/10">
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {selectedStartTime} → {formatMinsToTime(toMinutes(selectedStartTime) + Math.round(hours * 60))}
                          </span>
                          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 rounded-xl p-1">
                            <button type="button" disabled={endTimeOptions.length === 0 || Math.round(hours * 60) <= minDurationMins} onClick={() => setHours((h) => Math.max(minDurationMins, Math.round(h * 60) - stepMins) / 60)} className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 disabled:opacity-40 cursor-pointer"><Minus size={13} /></button>
                            <span className="min-w-[60px] text-center text-xs font-black">{hours} hr{hours > 1 ? 's' : ''}</span>
                            <button type="button" disabled={endTimeOptions.length === 0 || Math.round(hours * 60) >= maxContiguousMins} onClick={() => setHours((h) => Math.min(maxContiguousMins, Math.round(h * 60) + stepMins) / 60)} className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"><Plus size={13} /></button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isActivePodcast && !isSeatPass && !isLongTermRoomLease && (
                  <div className="space-y-2.5">
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => setShowParticipantsPicker((v) => !v)}
                        className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-white/10 hover:border-slate-300 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer transition-all"
                      >
                        <span>
                          {seatsCount > (baseIncludedCrew || 0) && extraGuestFee > 0
                            ? `Guests: ${seatsCount} People (+₹${extraGuestFee.toLocaleString()})`
                            : `Need Extra Guests? (${baseIncludedCrew > 0 ? `${baseIncludedCrew} Included` : `Max ${maxCapacity}`})`}
                        </span>
                        <span className="text-[#FF5201] font-extrabold">
                          {showParticipantsPicker ? 'Hide ›' : seatsCount > (baseIncludedCrew || 0) && extraGuestFee > 0 ? 'Edit ›' : '+ Add Guests ›'}
                        </span>
                      </button>
                    </div>

                    {showParticipantsPicker && (
                      <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                            <Users size={14} className="text-[#FF5201]" />
                            Total Guests &amp; Crew
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {baseIncludedCrew > 0 && extraCrewFeePerHr > 0
                              ? `${baseIncludedCrew} included • +₹${extraCrewFeePerHr}/hr per extra guest (Max ${maxCapacity})`
                              : `Up to ${maxCapacity} participants`}
                            {cleaningFee > 0 ? ` • +₹${cleaningFee} setup fee` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                          <button
                            type="button"
                            disabled={seatsCount <= 1}
                            onClick={() => setSeatsCount((c) => Math.max(1, c - 1))}
                            className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="min-w-[74px] text-center text-xs font-black text-[#033266] dark:text-white">
                            {seatsCount} {seatsCount === 1 ? 'Person' : 'People'}
                          </span>
                          <button
                            type="button"
                            disabled={seatsCount >= maxCapacity}
                            onClick={() => setSeatsCount((c) => Math.min(maxCapacity, c + 1))}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                      <Phone size={13} /> Reception Check-in Mobile *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      required
                      placeholder="e.g. 9876543210"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                      <FileText size={13} /> {isPodcast ? 'Show / Episode Notes (Optional)' : 'Company / Setup Notes (Optional)'}
                    </label>
                    <input
                      type="text"
                      placeholder={isPodcast ? 'e.g. Tech Talk Ep 12 • Need 4 mics & SSD offload' : 'e.g. Acme Tech • Need whiteboard markers'}
                      value={companyNotes}
                      onChange={(e) => setCompanyNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Base Total</span>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-xl font-black text-[#033266] dark:text-white">
                        ₹{(totalPrice - addonsTotal).toLocaleString()}
                      </span>
                      {(extraGuestFee > 0 || cleaningFee > 0) && (
                        <span className="text-[11px] font-bold text-[#FF5201]">
                          ({[
                            extraGuestFee > 0 ? `+₹${extraGuestFee.toLocaleString()} extra guest` : '',
                            cleaningFee > 0 ? `+₹${cleaningFee.toLocaleString()} setup` : '',
                          ].filter(Boolean).join(' • ')})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={(isSeatPass || isLongTermRoomLease) ? remainingSeats <= 0 : endTimeOptions.length === 0}
                    className="px-6 py-3 rounded-xl bg-[#033266] hover:bg-[#02254d] disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                  >
                    <span>{availableAddons.length > 0 ? 'Next: Add-ons & Upgrades →' : 'Proceed to Checkout →'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#033266]/5 dark:bg-[#ff6325]/10 border border-[#033266]/15 dark:border-[#ff6325]/20 flex items-center gap-3">
                  <span className="text-2xl">✨</span>
                  <div>
                    <h4 className="font-extrabold text-xs text-slate-900 dark:text-white">Enhance Your Workspace</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Choose optional upgrades below, or click <strong>Skip Add-ons</strong> to continue directly to checkout.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {availableAddons.map((addon) => {
                    const isChecked = selectedAddons.some((a) => a.name === addon.name);
                    return (
                      <div
                        key={addon.name}
                        onClick={() =>
                          setSelectedAddons((prev) =>
                            isChecked ? prev.filter((a) => a.name !== addon.name) : [...prev, addon]
                          )
                        }
                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isChecked
                            ? 'bg-[#033266]/5 dark:bg-[#ff6325]/10 border-[#033266] dark:border-[#ff6325]'
                            : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-white/10 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl shrink-0 p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
                            ✨
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h5 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{addon.name}</h5>
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-[#033266]/10 text-[#033266] dark:text-[#ff6325]">
                                WORKSPACE ADD-ON
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Optional enhancement offered directly by workspace host
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-black text-slate-900 dark:text-white">+₹{addon.price.toLocaleString()}</span>
                          <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                            isChecked ? 'bg-[#033266] border-[#033266] text-white' : 'border-slate-300 bg-white dark:bg-slate-700'
                          }`}>
                            {isChecked && <CheckCircle2 size={12} />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">
                      BASE + {selectedAddons.length} ADD-ON{selectedAddons.length === 1 ? '' : 'S'}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 font-bold">
                      ₹{(totalPrice - addonsTotal).toLocaleString()} + ₹{addonsTotal.toLocaleString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">FINAL TOTAL</span>
                    <span className="text-lg font-black text-[#033266] dark:text-[#ff6325]">
                      ₹{totalPrice.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => finalizeBooking([])}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Skip Add-ons →
                  </button>
                  <button
                    type="button"
                    onClick={() => finalizeBooking()}
                    className="px-6 py-3 rounded-xl bg-[#033266] hover:bg-[#02254d] text-white text-xs font-black cursor-pointer"
                  >
                    Proceed to Checkout →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
