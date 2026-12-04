'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Baby,
  Calendar,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Minus,
  AlertCircle,
  Phone,
  FileText,
  Users,
  Sparkles,
  Award,
  Languages,
  Repeat,
  Home,
  Building2,
  MapPin,
  Camera,
  Zap,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface BabysittingBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
  externalDate?: string;
  externalAgeFilter?: string;
  externalBookingMode?: 'ALL' | 'ONE_TIME' | 'RECURRING';
}

type AgeBracket = 'INFANT' | 'TODDLER' | 'PRESCHOOL' | 'SCHOOL_AGE';

const AGE_LABELS: Record<AgeBracket, string> = {
  INFANT: 'Infant (0–1 yr)',
  TODDLER: 'Toddler (1–3 yrs)',
  PRESCHOOL: 'Preschool (4–5 yrs)',
  SCHOOL_AGE: 'School-age (6+ yrs)',
};

const DEFAULT_FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?w=800&auto=format&fit=crop&q=80';

const DEFAULT_START_SLOTS = [
  '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM',
  '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM', '07:00 PM',
];

function parseTimeToMins(t: string): number {
  const s = (t || '').trim().toUpperCase();
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    let h = Number(m12[1]);
    const mins = Number(m12[2]);
    if (m12[3] === 'PM' && h < 12) h += 12;
    if (m12[3] === 'AM' && h === 12) h = 0;
    return h * 60 + mins;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m24) {
    const h = Number(m24[1]);
    const mins = Number(m24[2]);
    if (h >= 0 && h <= 23 && mins >= 0 && mins <= 59) {
      return h * 60 + mins;
    }
  }
  return 8 * 60;
}

function formatWindowTime(t: string, fallback: string): string {
  if (!t) return fallback;
  return minsToTimeStr(parseTimeToMins(t));
}

function minsToTimeStr(totalMins: number): string {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const mins = norm % 60;
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ap}`;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CARE_NOTE_PRESETS = [
  'Food / Milk Allergies',
  'Bedtime / Nap Routine',
  'Bottle & Meal Warming',
  'Homework & Reading Help',
  'No Screen Time',
];

export function BabysittingBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
  externalDate,
  externalAgeFilter,
  externalBookingMode,
}: BabysittingBookingFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeBookings = useBookingFlowStore((s) => s.bookings);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const resolvedPackages = useMemo(() => {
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

  const [filterChip, setFilterChip] = useState<string>('ALL');
  const [selectedPkg, setSelectedPkg] = useState<any | null>(null);
  const [previewPkg, setPreviewPkg] = useState<any | null>(null);
  const [previewPhotoIdx, setPreviewPhotoIdx] = useState<number>(0);
  const [verifyModalPkg, setVerifyModalPkg] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Booking modal state
  const [bookingMode, setBookingMode] = useState<'ONE_TIME' | 'RECURRING'>('ONE_TIME');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [bookingDate, setBookingDate] = useState<string>(externalDate || searchParams?.get('date') || todayStr);
  const [isCalOpen, setIsCalOpen] = useState<boolean>(false);
  const calRef = useRef<HTMLDivElement>(null);
  const [calMonth, setCalMonth] = useState<Date>(() => new Date());
  const [selectedTime, setSelectedTime] = useState<string>('09:00 AM');
  const [durationHours, setDurationHours] = useState<number>(4);
  const [isMonthlySelected, setIsMonthlySelected] = useState<boolean>(false);
  const [selectedLocation, setSelectedLocation] = useState<'HOME_VISIT' | 'CARE_CENTER'>('HOME_VISIT');
  const [homeAddress, setHomeAddress] = useState<string>('');
  const [childrenCount, setChildrenCount] = useState<number>(1);
  const [selectedAgeBrackets, setSelectedAgeBrackets] = useState<string[]>(['TODDLER']);
  const [selectedNoteTags, setSelectedNoteTags] = useState<string[]>([]);
  const [careNotes, setCareNotes] = useState<string>('');
  const [emergencyPhone, setEmergencyPhone] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (externalDate) setBookingDate(externalDate);
  }, [externalDate]);

  useEffect(() => {
    if (externalAgeFilter && ['INFANT', 'TODDLER', 'PRESCHOOL', 'SCHOOL_AGE'].includes(externalAgeFilter)) {
      setFilterChip(externalAgeFilter as AgeBracket);
      setSelectedAgeBrackets([externalAgeFilter as AgeBracket]);
    }
  }, [externalAgeFilter]);

  useEffect(() => {
    if (externalBookingMode === 'RECURRING') setBookingMode('RECURRING');
    else if (externalBookingMode === 'ONE_TIME') setBookingMode('ONE_TIME');
  }, [externalBookingMode]);

  useEffect(() => {
    if (!isCalOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) {
        setIsCalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isCalOpen]);

  useEffect(() => {
    const hasModal = Boolean(previewPkg || verifyModalPkg || isModalOpen);
    if (!hasModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewPkg, verifyModalPkg, isModalOpen]);

  const filteredPackages = useMemo(() => {
    return resolvedPackages.filter((pkg) => {
      const m = pkg.metadata || {};
      const groups: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
        ? m.ageGroups
        : ['INFANT', 'TODDLER', 'PRESCHOOL'];
      if (filterChip === 'CPR') return Boolean(m.cprFirstAidCertified);
      if (filterChip === 'POLICE') return m.policeVerified !== false;
      if (filterChip !== 'ALL') return groups.includes(filterChip);
      return true;
    });
  }, [resolvedPackages, filterChip]);

  const openBookingModal = (pkg: any) => {
    const m = pkg.metadata || {};
    const pkgAges: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
      ? m.ageGroups
      : ['INFANT', 'TODDLER', 'PRESCHOOL'];
    const fromStr = m.availableFrom;
    const toStr = m.availableTo;
    let firstSlot = '09:00 AM';
    if (fromStr && toStr) {
      const startMins = parseTimeToMins(fromStr);
      let endMins = parseTimeToMins(toStr);
      if (endMins <= startMins) endMins += 1440;
      if (startMins <= endMins - 60) {
        firstSlot = minsToTimeStr(startMins);
      }
    }
    setSelectedPkg(pkg);
    setDurationHours(Number(m.shiftDurationHours || 4));
    setIsMonthlySelected(false);
    setSelectedTime(firstSlot);
    setSelectedLocation(m.careLocation === 'CARE_CENTER' ? 'CARE_CENTER' : 'HOME_VISIT');
    setChildrenCount(1);
    setSelectedAgeBrackets(
      externalAgeFilter && pkgAges.includes(externalAgeFilter) ? [externalAgeFilter] : [pkgAges[0]]
    );
    setSelectedAddons({});
    setFormError('');
    setIsModalOpen(true);
  };

  const dynamicStartSlots = useMemo(() => {
    if (!selectedPkg) return DEFAULT_START_SLOTS;
    const fromStr = selectedPkg.metadata?.availableFrom;
    const toStr = selectedPkg.metadata?.availableTo;
    if (!fromStr || !toStr) return DEFAULT_START_SLOTS;
    const startMins = parseTimeToMins(fromStr);
    let endMins = parseTimeToMins(toStr);
    if (endMins <= startMins) endMins += 1440;
    const slots: string[] = [];
    for (let m = startMins; m <= endMins - 60; m += 60) {
      slots.push(minsToTimeStr(m));
    }
    return slots.length > 0 ? slots : DEFAULT_START_SLOTS;
  }, [selectedPkg]);

  const isSelectedDateAvailable = useMemo(() => {
    if (!selectedPkg) return true;
    const availDays: string[] = Array.isArray(selectedPkg.metadata?.availableDays) && selectedPkg.metadata.availableDays.length > 0
      ? selectedPkg.metadata.availableDays
      : WEEKDAYS;
    const d = new Date(`${bookingDate}T00:00:00`);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = dayNames[d.getDay()];
    return availDays.includes(dayName);
  }, [selectedPkg, bookingDate]);

  // Check if slot is already booked in store for same merchant + date + time
  const isSlotBooked = (timeStr: string) => {
    return storeBookings.some(
      (b: any) =>
        b.merchantId === merchantId &&
        b.date === bookingDate &&
        b.slot === timeStr &&
        b.status !== 'CANCELLED'
    );
  };

  const pricing = useMemo(() => {
    if (!selectedPkg) {
      return { baseHourly: 0, baseTotal: 0, extraChildTotal: 0, homeVisitTotal: 0, addonsTotal: 0, grandTotal: 0, isBundle: false, tierLabel: '' };
    }
    const m = selectedPkg.metadata || {};
    const rawBase = Number(selectedPkg.price || 350);
    const offerRate = Number(m.offerRate || 0);
    const effectiveRate = offerRate > 0 && offerRate < rawBase ? offerRate : rawBase;
    const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
    const monthlyTier = customTiers.find((t) => Boolean(t.isMonthly) && Number(t.price || 0) > 0);
    const isMonthly = isMonthlySelected && Boolean(monthlyTier);

    let baseTotal = isMonthly ? Number(monthlyTier.price) : effectiveRate * durationHours;
    let isBundle = isMonthly;
    let tierLabel = isMonthly ? (monthlyTier.label || 'Monthly Plan') : '';

    if (!isMonthly) {
      const matchedTier = customTiers.find((t) => !t.isMonthly && Number(t.hours) === durationHours && Number(t.price || 0) > 0);
      if (matchedTier) {
        baseTotal = Number(matchedTier.price);
        isBundle = true;
        tierLabel = matchedTier.label || `${durationHours}h Package`;
      } else if (durationHours === 4 && Number(m.halfDayRate || 0) > 0) {
        baseTotal = Number(m.halfDayRate);
        isBundle = true;
        tierLabel = '4h Half-Day';
      } else if (durationHours === 8 && Number(m.fullDayRate || 0) > 0) {
        baseTotal = Number(m.fullDayRate);
        isBundle = true;
        tierLabel = '8h Full-Day';
      }
    }

    const extraFee = Number(m.extraChildFee || 0);
    const extraChildTotal = childrenCount > 1
      ? (isMonthly ? (childrenCount - 1) * extraFee : (childrenCount - 1) * extraFee * durationHours)
      : 0;
    const homeVisitTotal = selectedLocation === 'HOME_VISIT' ? Number(m.homeVisitFee || 0) : 0;
    const addonsList: any[] = Array.isArray(selectedPkg.addons) && selectedPkg.addons.length > 0
      ? selectedPkg.addons
      : Array.isArray(m.addons)
      ? m.addons
      : [];
    const addonsTotal = addonsList.reduce((sum, a) => {
      return selectedAddons[a.name] ? sum + Number(a.price || 0) : sum;
    }, 0);
    const grandTotal = baseTotal + extraChildTotal + homeVisitTotal + addonsTotal;
    return { baseHourly: effectiveRate, baseTotal, extraChildTotal, homeVisitTotal, addonsTotal, grandTotal, isBundle, tierLabel };
  }, [selectedPkg, durationHours, isMonthlySelected, selectedLocation, childrenCount, selectedAddons]);

  const handleConfirmBooking = () => {
    if (!selectedPkg) return;
    if (!isSelectedDateAvailable) {
      setFormError('Caregiver is unavailable on this day. Please select an available date.');
      return;
    }
    if (bookingMode === 'RECURRING' && selectedDays.length === 0) {
      setFormError('Please select at least 1 recurring day of the week.');
      return;
    }
    if (selectedLocation === 'HOME_VISIT' && !homeAddress.trim()) {
      setFormError('Please enter your home address for the doorstep babysitting visit.');
      return;
    }
    if (!/^\d{10}$/.test(emergencyPhone)) {
      setFormError('Please enter a valid 10-digit parent emergency contact number.');
      return;
    }

    const compiledNotes = [
      ...selectedNoteTags,
      careNotes.trim(),
    ].filter(Boolean).join(' • ');

    const ageLabels = selectedAgeBrackets
      .slice(0, childrenCount)
      .map((a, idx) =>
        childrenCount > 1
          ? `Child ${idx + 1}: ${AGE_LABELS[a as AgeBracket] || a}`
          : AGE_LABELS[a as AgeBracket] || a
      )
      .join(', ');
    const customTiers: any[] = Array.isArray(selectedPkg.metadata?.customRateTiers) ? selectedPkg.metadata.customRateTiers : [];
    const monthlyTier = customTiers.find((t) => Boolean(t.isMonthly) && Number(t.price || 0) > 0);
    const monthlyWindow = `${formatWindowTime(monthlyTier?.monthlyFrom || selectedPkg.metadata?.availableFrom, '09:00 AM')} – ${formatWindowTime(monthlyTier?.monthlyTo || selectedPkg.metadata?.availableTo, '06:00 PM')}`;
    const durTag = isMonthlySelected ? `Monthly Plan (${monthlyWindow} Daily)` : `${durationHours}h Shift`;
    const locTag = selectedLocation === 'HOME_VISIT' ? 'Home Visit' : 'At Care Center';
    const slotLabel = isMonthlySelected
      ? `${durTag} • ${locTag}`
      : bookingMode === 'RECURRING'
      ? `Recurring (${selectedDays.join(', ')}) at ${selectedTime} • ${durTag} • ${locTag}`
      : `${selectedTime} • ${durTag} • ${locTag}`;

    const serviceObj = {
      id: selectedPkg.id || `babysit-${Date.now()}`,
      name: selectedPkg.name || 'Babysitting Service',
      price: pricing.grandTotal,
      duration: isMonthlySelected ? 240 : durationHours * 60,
      category,
      merchant: venueName,
      merchantId,
      city,
      imageUrl: selectedPkg.imageUrl || DEFAULT_FALLBACK_PHOTO,
      metadata: {
        ...(selectedPkg.metadata || {}),
        bookingMode,
        careLocation: selectedLocation,
        homeAddress: selectedLocation === 'HOME_VISIT' ? homeAddress.trim() : '',
        homeVisitFee: pricing.homeVisitTotal,
        recurringDays: bookingMode === 'RECURRING' ? selectedDays : [],
        childrenCount,
        ageBrackets: ageLabels,
        careNotes: compiledNotes || 'Standard childcare routine',
        emergencyPhone: emergencyPhone.trim(),
      },
    };

    const slotObj = {
      id: `slot-${selectedTime}`,
      time: slotLabel,
      date: bookingDate,
      price: pricing.grandTotal,
    };

    setSelectedService(serviceObj);
    setSelectedSlot(slotObj);

    useBookingFlowStore.setState({
      selectedService: serviceObj,
      selectedSlot: slotObj,
    });

    setIsModalOpen(false);
    router.push('/booking/checkout');
  };

  // Calendar grid helpers
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calMonth]);

  return (
    <section id="babysitting-booking-section" className="space-y-6">
      {/* Header & Trust Filter Bar */}
      {/* Header & Dynamic Trust/Age Filter Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff6325]" />
              <span className="text-[11px] font-black uppercase tracking-widest text-[#0A3161] dark:text-blue-400">
                Verified Childcare Packages
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              Select Caregiver &amp; Shift Plan
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-400">
            {filteredPackages.length} {filteredPackages.length === 1 ? 'Caregiver Plan' : 'Caregiver Plans'} Available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const baseChips = [
              { id: 'ALL', label: 'All Plans' },
              { id: 'INFANT', label: 'Infant (0–1y)' },
              { id: 'TODDLER', label: 'Toddler (1–3y)' },
              { id: 'PRESCHOOL', label: 'Preschool (4–5y)' },
              { id: 'SCHOOL_AGE', label: 'School-age (6+y)' },
            ];
            const customAgeSet = new Set<string>();
            resolvedPackages.forEach((p) => {
              const arr: string[] = Array.isArray(p.metadata?.ageGroups) ? p.metadata.ageGroups : [];
              arr.forEach((g) => {
                if (!baseChips.some((c) => c.id === g)) customAgeSet.add(g);
              });
            });
            const allChips = [
              ...baseChips,
              ...Array.from(customAgeSet).map((g) => ({ id: g, label: g })),
              { id: 'POLICE', label: 'Police Verified' },
              { id: 'CPR', label: 'CPR / First Aid' },
            ];
            return allChips.map((chip) => {
              const active = filterChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterChip(chip.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#033266] text-white border-[#033266] shadow-xs'
                      : 'bg-white dark:bg-[#131b2c] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#033266]/40'
                  }`}
                >
                  {chip.label}
                </button>
              );
            });
          })()}
        </div>
      </div>

      {/* Caregiver / Package Horizontal Cards (BokSpot 12-Col Pet-Grooming Style) */}
      {filteredPackages.length === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-slate-300 dark:border-white/15 text-center space-y-2 bg-slate-50/50 dark:bg-white/[0.02]">
          <Baby size={28} className="mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No babysitting plans match this filter</p>
          <button
            type="button"
            onClick={() => setFilterChip('ALL')}
            className="text-xs font-bold text-[#ff6325] hover:underline cursor-pointer"
          >
            Show all available plans
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPackages.map((pkg, idx) => {
            const m = pkg.metadata || {};
            const photo = pkg.imageUrl || (Array.isArray(pkg.images) && pkg.images[0]) || DEFAULT_FALLBACK_PHOTO;
            const rawPrice = Number(pkg.price || 350);
            const offerRate = Number(m.offerRate || 0);
            const hasOffer = offerRate > 0 && offerRate < rawPrice;
            const displayPrice = hasOffer ? offerRate : rawPrice;
            const pctOff = hasOffer ? Math.round(((rawPrice - offerRate) / rawPrice) * 100) : 0;
            const groups: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
              ? m.ageGroups
              : ['INFANT', 'TODDLER', 'PRESCHOOL'];
            const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
            const perks = String(pkg.equipmentAddons || m.equipmentAddons || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);

            return (
              <div
                key={pkg.id || idx}
                onClick={() => {
                  setPreviewPkg(pkg);
                  setPreviewPhotoIdx(0);
                }}
                className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1624] p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-[#033266]/30 transition-all grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch cursor-pointer"
              >
                {/* Left (4 cols): Photo + Title + Rating + Desc */}
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div className="relative h-44 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 cursor-pointer group">
                    <img
                      src={photo}
                      alt={pkg.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25" />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#033266]/90 text-white text-[10px] font-black uppercase tracking-wider">
                      {m.policeVerified !== false ? 'POLICE VERIFIED' : 'ID VERIFIED'}
                    </span>
                    <span className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1.5">
                      <Camera size={11} /> Safety &amp; Verification
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                      {pkg.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">★ 4.8</span>
                      <span className="text-[11px] font-semibold text-slate-400">(120 Reviews)</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                      {pkg.description || 'Background-verified caregiver trained in infant & toddler routines, safety, and interactive play.'}
                    </p>
                  </div>
                </div>

                {/* Middle (5 cols): Trust Pills, Perks, 2x2 Specs, Age Groups & Tiers */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/10 pt-3 lg:pt-0 lg:pl-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        <CheckCircle2 size={12} /> Instant Confirmation
                      </span>
                      {m.cprFirstAidCertified && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVerifyModalPkg(pkg);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer hover:bg-sky-500/20"
                        >
                          <ShieldCheck size={12} /> CPR &amp; First Aid
                        </button>
                      )}
                    </div>

                    {perks.length > 0 && (
                      <div className="space-y-1">
                        {perks.slice(0, 3).map((pk: string, pIdx: number) => (
                          <div key={pIdx} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>{pk}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Baby size={13} className="text-[#FF5201] shrink-0" />
                        <span>Max {m.maxChildren || 3} Kids • {Number(m.yearsExperience || 3)}+ Yrs</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        {m.careLocation === 'CARE_CENTER' ? (
                          <Building2 size={13} className="text-[#033266] dark:text-sky-400 shrink-0" />
                        ) : (
                          <Home size={13} className="text-[#033266] dark:text-sky-400 shrink-0" />
                        )}
                        <span>
                          {m.careLocation === 'CARE_CENTER'
                            ? 'Care Center'
                            : m.careLocation === 'BOTH'
                            ? 'Home & Center'
                            : "Parent's Home"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Clock size={13} className="text-slate-500 shrink-0" />
                        <span>Min {Number(m.shiftDurationHours || 4)}h Shift</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 truncate">
                        <Languages size={13} className="text-slate-500 shrink-0" />
                        <span className="truncate">{m.languages || 'English, Tamil'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {groups.map((g) => (
                        <span
                          key={g}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-bold"
                        >
                          ✓ {(AGE_LABELS as Record<string, string>)[g] || g}
                        </span>
                      ))}
                      {customTiers.map((t: any, i: number) => (
                        <span
                          key={`tier-${i}`}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                        >
                          {t.isMonthly
                            ? `${t.label || 'Monthly'}: ₹${Number(t.price).toLocaleString()}`
                            : `${t.hours}h ${t.label ? `${t.label} ` : ''}₹${Number(t.price).toLocaleString()}`}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setVerifyModalPkg(pkg);
                    }}
                    className="w-fit text-[11px] font-black text-[#033266] dark:text-[#FF5201] hover:underline cursor-pointer"
                  >
                    View Safety Report, ID &amp; Police Verification →
                  </button>
                </div>

                {/* Right (3 cols): Price & CTA */}
                <div className="lg:col-span-3 flex flex-col justify-between space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/10 pt-3 lg:pt-0 lg:pl-5">
                  <div>
                    {hasOffer && (
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs text-slate-400 line-through font-bold">
                          ₹{rawPrice.toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black">
                          -{pctOff}%
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[#033266] dark:text-white">
                        ₹{displayPrice.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">/ hr</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      1 Child Base
                      {Number(m.extraChildFee || 0) > 0 ? ` • Extra +₹${m.extraChildFee}/hr` : ''}
                      {m.careLocation !== 'CARE_CENTER' && Number(m.homeVisitFee || 0) > 0 ? ` • Home +₹${m.homeVisitFee}` : ''}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBookingModal(pkg);
                      }}
                      className="mt-3 w-full py-3 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider shadow-md active:scale-[0.98] transition-all cursor-pointer"
                    >
                      BOOK SITTER →
                    </button>
                    <p className="text-[10px] font-bold text-emerald-600 text-center mt-1.5">
                      FREE Cancellation • Instant Slot Lock
                    </p>
                  </div>

                  {(pkg.offerBadge || m.offerBadge) && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-[11px] font-bold text-[#033266] dark:text-amber-300 flex items-center gap-1.5">
                      <Zap size={12} className="shrink-0" />
                      <span>{pkg.offerBadge || m.offerBadge}</span>
                    </div>
                  )}

                  <div
                    className="h-16 rounded-xl overflow-hidden relative bg-cover bg-center border border-slate-200 dark:border-white/10"
                    style={{ backgroundImage: `url("${photo}")` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-end p-2">
                      <span className="font-serif italic text-white text-[10px] font-bold line-clamp-1">
                        {pkg.bannerTagline || m.bannerTagline || 'Verified Pediatric-Trained Caregivers'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Caregiver & Package Details Preview Modal (Card Click) */}
      {previewPkg && (() => {
        const m = previewPkg.metadata || {};
        const gallery: string[] =
          Array.isArray(m.gallery) && m.gallery.length > 0
            ? m.gallery
            : Array.isArray(previewPkg.images) && previewPkg.images.length > 0
              ? previewPkg.images
              : previewPkg.imageUrl
                ? [previewPkg.imageUrl]
                : [DEFAULT_FALLBACK_PHOTO];
        const safeIdx = Math.min(previewPhotoIdx, gallery.length - 1);
        const rawPrice = Number(previewPkg.price || 350);
        const offerRate = Number(m.offerRate || 0);
        const hasOffer = offerRate > 0 && offerRate < rawPrice;
        const displayPrice = hasOffer ? offerRate : rawPrice;
        const groups: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
          ? m.ageGroups
          : ['INFANT', 'TODDLER', 'PRESCHOOL'];
        const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
        const perks = String(previewPkg.equipmentAddons || m.equipmentAddons || '')
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
        const availDays: string[] = Array.isArray(m.availableDays) && m.availableDays.length > 0
          ? m.availableDays
          : WEEKDAYS;

        return (
          <div className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
            <div className="w-full max-w-2xl max-h-[90vh] rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">{previewPkg.name}</h3>
                  <p className="text-xs text-slate-500">{venueName} • {city}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Details */}
              <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
                {/* Photo Carousel */}
                <div className="relative h-56 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img src={gallery[safeIdx]} alt={previewPkg.name} className="w-full h-full object-cover" />
                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoIdx((safeIdx - 1 + gallery.length) % gallery.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoIdx((safeIdx + 1) % gallery.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight size={16} />
                      </button>
                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold">
                        {safeIdx + 1} / {gallery.length}
                      </span>
                    </>
                  )}
                </div>

                {/* Rating & Description */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-xs font-black">★ 4.8</span>
                    <span className="text-xs font-semibold text-slate-500">(120 Verified Parent Reviews)</span>
                    {m.policeVerified !== false && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                        <ShieldCheck size={12} /> Police Verified
                      </span>
                    )}
                    {m.cprFirstAidCertified && (
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold flex items-center gap-1">
                        <Award size={12} /> CPR &amp; First Aid
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {previewPkg.description || 'Background-verified caregiver trained in infant & toddler routines, safety, and interactive play.'}
                  </p>
                </div>

                {/* Key Specs Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Care Location</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {m.careLocation === 'CARE_CENTER' ? 'Care Center' : m.careLocation === 'BOTH' ? 'Home & Center' : "Parent's Home"}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Min Shift</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{Number(m.shiftDurationHours || 4)} Hours</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Capacity</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">Max {m.maxChildren || 3} Kids</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Experience</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{Number(m.yearsExperience || 3)}+ Years</span>
                  </div>
                </div>

                {/* Availability & Languages */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Available Days: <span className="text-[#033266] dark:text-blue-300">{availDays.join(', ')}</span>
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Hours: <span className="text-[#ff6325]">{formatWindowTime(m.availableFrom, '08:00 AM')} – {formatWindowTime(m.availableTo, '09:00 PM')}</span>
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 font-semibold">
                    Languages Spoken: {m.languages || 'English, Tamil'}
                  </div>
                </div>

                {/* Age Groups & Package Tiers */}
                <div className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Age Groups &amp; Package Rates
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {groups.map((g) => (
                      <span key={g} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold">
                        ✓ {(AGE_LABELS as Record<string, string>)[g] || g}
                      </span>
                    ))}
                    {customTiers.map((t: any, i: number) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        {t.isMonthly
                          ? `${t.label || 'Monthly Plan'}: ₹${Number(t.price).toLocaleString()}`
                          : `${t.hours}h ${t.label ? `(${t.label})` : ''}: ₹${Number(t.price).toLocaleString()}`}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Complimentary Perks */}
                {perks.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Complimentary Childcare Perks
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {perks.map((pk: string, i: number) => (
                        <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 size={14} className="shrink-0" />
                          <span>{pk}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optional Add-ons */}
                {(() => {
                  const previewAddons = Array.isArray(previewPkg.addons) && previewPkg.addons.length > 0
                    ? previewPkg.addons
                    : Array.isArray(m.addons)
                    ? m.addons
                    : [];
                  if (previewAddons.length === 0) return null;
                  return (
                  <div className="space-y-1.5">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Optional Add-ons Available
                    </span>
                    <div className="space-y-1.5">
                      {previewAddons.map((a: any, i: number) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 text-xs font-bold">
                          <span>{a.name}</span>
                          <span className="text-[#ff6325]">+₹{Number(a.price || 0)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  );
                })()}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-black text-[#033266] dark:text-white">
                      ₹{displayPrice.toLocaleString()}
                    </span>
                    {hasOffer && (
                      <span className="text-xs font-bold text-slate-400 line-through">
                        ₹{rawPrice.toLocaleString()}
                      </span>
                    )}
                    <span className="text-xs text-slate-500 font-semibold">/ hr</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {Number(m.extraChildFee || 0) > 0 ? `+₹${m.extraChildFee}/hr extra child` : 'Flat 1-child base'}
                    {m.careLocation !== 'CARE_CENTER' && Number(m.homeVisitFee || 0) > 0 ? ` • +₹${m.homeVisitFee} Home Visit` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewPkg;
                    setPreviewPkg(null);
                    openBookingModal(target);
                  }}
                  className="px-6 py-3 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider shadow-md cursor-pointer"
                >
                  Book Sitter →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Verification Details Modal */}
      {verifyModalPkg && (
        <div className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-emerald-600" size={20} />
                <h3 className="font-black text-base text-slate-900 dark:text-white">Safety &amp; Verification Report</h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalPkg(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified credentials for <strong className="text-slate-800 dark:text-white">{verifyModalPkg.name}</strong>:
            </p>
            <div className="space-y-2.5">
              {[
                { ok: verifyModalPkg.metadata?.idVerified !== false, title: 'Government ID / Aadhaar Verified', desc: 'Photo identity and permanent address matched.' },
                { ok: verifyModalPkg.metadata?.policeVerified !== false, title: 'Police & Background Cleared', desc: 'No criminal record found in verification database.' },
                { ok: Boolean(verifyModalPkg.metadata?.cprFirstAidCertified), title: 'Pediatric First Aid / CPR Certified', desc: 'Trained in infant & child emergency response.' },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                  <CheckCircle2 size={16} className={item.ok ? 'text-emerald-600 shrink-0 mt-0.5' : 'text-slate-300 shrink-0 mt-0.5'} />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-500">{item.ok ? item.desc : 'Not listed for this package'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Booking & Child Safety Modal */}
      {isModalOpen && selectedPkg && (
        <div className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-2xl max-h-[90vh] rounded-3xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">{selectedPkg.name}</h3>
                <p className="text-xs text-slate-500">{venueName} • {city}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
              {/* Care Location & Home Address */}
              <div className="space-y-2.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                  Care Location
                </label>
                {(selectedPkg.metadata?.careLocation || 'HOME_VISIT') === 'BOTH' ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedLocation('HOME_VISIT')}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        selectedLocation === 'HOME_VISIT'
                          ? 'bg-[#ff6325] text-white border-[#ff6325]'
                          : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Home size={13} />
                      <span>
                        At Parent&apos;s Home{' '}
                        {Number(selectedPkg.metadata?.homeVisitFee || 0) > 0
                          ? `(+₹${selectedPkg.metadata.homeVisitFee})`
                          : '(Free)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedLocation('CARE_CENTER')}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                        selectedLocation === 'CARE_CENTER'
                          ? 'bg-[#ff6325] text-white border-[#ff6325]'
                          : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Building2 size={13} />
                      <span>At Care Center (₹0)</span>
                    </button>
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      {selectedLocation === 'CARE_CENTER' ? <Building2 size={14} className="text-[#ff6325]" /> : <Home size={14} className="text-[#ff6325]" />}
                      <span>{selectedLocation === 'CARE_CENTER' ? 'At Care Center / Creche' : "At Parent's Home (Doorstep Care)"}</span>
                    </span>
                    {selectedLocation === 'HOME_VISIT' && (
                      <span className="text-[11px] font-black text-emerald-600">
                        {Number(selectedPkg.metadata?.homeVisitFee || 0) > 0
                          ? `+₹${selectedPkg.metadata.homeVisitFee} Visit Fee`
                          : 'Free Home Visit'}
                      </span>
                    )}
                  </div>
                )}

                {selectedLocation === 'HOME_VISIT' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin size={12} className="text-[#ff6325]" />
                      <span>Home Address / Apartment &amp; Landmark *</span>
                    </label>
                    <input
                      type="text"
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      placeholder={`e.g. Flat 4B, Green Park Apartments, Anna Nagar, ${city}`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-semibold outline-none focus:border-[#ff6325]"
                    />
                  </div>
                )}
              </div>

              {/* 1. One-Time vs Recurring (hidden when Monthly Plan is selected) */}
              {!isMonthlySelected ? (
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Booking Frequency
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'ONE_TIME', label: 'One-Time Sit', icon: Calendar },
                      { id: 'RECURRING', label: 'Recurring Weekly', icon: Repeat },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      const active = bookingMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setBookingMode(mode.id as any)}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0A3161] text-white border-[#0A3161]'
                              : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          <Icon size={13} />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {bookingMode === 'RECURRING' && (
                    <div className="space-y-1.5 pt-2">
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAYS.map((day) => {
                          const active = selectedDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() =>
                                setSelectedDays((prev) =>
                                  prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                                )
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Repeats weekly on {selectedDays.length > 0 ? selectedDays.join(', ') : 'selected days'} • Price below is per shift
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Repeat size={14} className="shrink-0" />
                  <span>Monthly Full-Time Plan active — covers recurring monthly care starting from your selected Start Date.</span>
                </div>
              )}

              {/* 2. Date & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div ref={calRef} className="relative space-y-1.5">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    {bookingMode === 'RECURRING' || isMonthlySelected ? 'Start Date' : 'Care Date'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCalOpen(!isCalOpen)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Calendar size={14} className="text-[#ff6325]" />
                      {bookingDate}
                    </span>
                  </button>

                  {isCalOpen && (
                      <div className="absolute left-0 bottom-full mb-1.5 w-64 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/15 shadow-2xl p-3 z-50">
                        <div className="flex items-center justify-between mb-2">
                          <button
                            type="button"
                            onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <span className="text-xs font-bold">
                            {calMonth.toLocaleString('en-US', { month: 'short', year: 'numeric' })}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                            <span key={i}>{d}</span>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {calendarDays.map((day, idx) => {
                            if (!day) return <div key={idx} />;
                            const cellStr = `${calMonth.getFullYear()}-${String(calMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                            const isPast = cellStr < todayStr;
                            const availDays: string[] = Array.isArray(selectedPkg.metadata?.availableDays) && selectedPkg.metadata.availableDays.length > 0
                              ? selectedPkg.metadata.availableDays
                              : WEEKDAYS;
                            const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${cellStr}T00:00:00`).getDay()];
                            const isOffDay = !availDays.includes(dayName);
                            const isDisabled = isPast || isOffDay;
                            const isSelected = cellStr === bookingDate;
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isDisabled}
                                title={isOffDay ? 'Caregiver unavailable on this day' : undefined}
                                onClick={() => {
                                  setBookingDate(cellStr);
                                  setIsCalOpen(false);
                                }}
                                className={`h-7 rounded-lg text-xs font-bold transition-colors ${
                                  isDisabled
                                    ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                                    : isSelected
                                    ? 'bg-[#ff6325] text-white cursor-pointer'
                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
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

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Shift Duration
                    </label>
                    <span className="text-[10px] font-bold text-slate-400">
                      Min {Number(selectedPkg.metadata?.shiftDurationHours || 2)}h booking
                    </span>
                  </div>
                  {(() => {
                    const m = selectedPkg.metadata || {};
                    const minHrs = Math.max(1, Number(m.shiftDurationHours || 2));
                    const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
                    const customHourNums = customTiers
                      .filter((t) => !t.isMonthly && Number(t.hours) > 0 && Number(t.price) > 0)
                      .map((t) => Number(t.hours));
                    const hourOptions = Array.from(new Set([minHrs, 2, 4, 6, 8, ...customHourNums]))
                      .filter((h) => h >= minHrs)
                      .sort((a, b) => a - b);
                    const monthlyTier = customTiers.find((t) => Boolean(t.isMonthly) && Number(t.price) > 0);
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {hourOptions.map((hrs) => {
                          const tier = customTiers.find((t) => !t.isMonthly && Number(t.hours) === hrs && Number(t.price) > 0);
                          const chipAmt = tier ? Number(tier.price) : pricing.baseHourly * hrs;
                          const active = !isMonthlySelected && durationHours === hrs;
                          return (
                            <button
                              key={hrs}
                              type="button"
                              onClick={() => {
                                setIsMonthlySelected(false);
                                setDurationHours(hrs);
                              }}
                              className={`min-w-[52px] flex-1 py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer transition-all flex flex-col items-center justify-center ${
                                active
                                  ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                              }`}
                            >
                              <span>{hrs}h</span>
                              <span className={`text-[9px] font-bold ${active ? 'text-white/90' : 'text-emerald-600'}`}>
                                ₹{chipAmt.toLocaleString()}
                              </span>
                            </button>
                          );
                        })}
                        {monthlyTier && (
                          <button
                            type="button"
                            onClick={() => setIsMonthlySelected(true)}
                            className={`min-w-[74px] flex-1 py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer transition-all flex flex-col items-center justify-center ${
                              isMonthlySelected
                                ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                            }`}
                          >
                            <span>Monthly</span>
                            <span className={`text-[9px] font-bold ${isMonthlySelected ? 'text-white/90' : 'text-emerald-600'}`}>
                              ₹{Number(monthlyTier.price).toLocaleString()}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* 3. Start Time Slots (or Monthly Daily Care Schedule) */}
              {isMonthlySelected ? (
                (() => {
                  const customTiers: any[] = Array.isArray(selectedPkg.metadata?.customRateTiers) ? selectedPkg.metadata.customRateTiers : [];
                  const monthlyTier = customTiers.find((t) => Boolean(t.isMonthly) && Number(t.price || 0) > 0);
                  const mFrom = formatWindowTime(monthlyTier?.monthlyFrom || selectedPkg.metadata?.availableFrom, '09:00 AM');
                  const mTo = formatWindowTime(monthlyTier?.monthlyTo || selectedPkg.metadata?.availableTo, '06:00 PM');
                  const availDays: string[] = Array.isArray(selectedPkg.metadata?.availableDays) && selectedPkg.metadata.availableDays.length > 0
                    ? selectedPkg.metadata.availableDays
                    : WEEKDAYS;
                  return (
                    <div className="p-4 rounded-2xl bg-[#0A3161]/5 dark:bg-white/[0.04] border border-[#0A3161]/15 dark:border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-[#0A3161] dark:text-white flex items-center gap-1.5">
                          <Clock size={14} className="text-[#ff6325]" />
                          <span>Monthly Daily Care Schedule</span>
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600">Full-Month Care</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <span>Daily Timing: <span className="text-[#ff6325]">{mFrom} – {mTo}</span></span>
                        <span>Days: <span className="text-[#0A3161] dark:text-blue-300">{availDays.join(', ')}</span></span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-500">
                        Caregiver follows this daily schedule starting {bookingDate}.
                      </p>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Select Start Time
                    </label>
                    {selectedPkg.metadata?.availableFrom && selectedPkg.metadata?.availableTo && (
                      <span className="text-[10px] font-bold text-slate-400">
                        Window: {formatWindowTime(selectedPkg.metadata.availableFrom, '08:00 AM')} – {formatWindowTime(selectedPkg.metadata.availableTo, '09:00 PM')}
                      </span>
                    )}
                  </div>
                  {!isSelectedDateAvailable ? (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
                      <AlertCircle size={14} className="shrink-0" />
                      <span>Caregiver is off on this day. Please choose another date.</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-2">
                        {dynamicStartSlots.map((t) => {
                          const booked = isSlotBooked(t);
                          const active = selectedTime === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              disabled={booked}
                              onClick={() => setSelectedTime(t)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                                booked
                                  ? 'bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-white/5 line-through cursor-not-allowed'
                                  : active
                                  ? 'bg-[#0A3161] text-white border-[#0A3161] cursor-pointer'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#0A3161]/40 cursor-pointer'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Selected Shift: {selectedTime} → {minsToTimeStr(parseTimeToMins(selectedTime) + durationHours * 60)} ({durationHours}h)
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Children Count & Per-Child Age Brackets */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-slate-900 dark:text-white block">Number of Children</span>
                    <span className="text-[11px] text-slate-500">
                      Max {selectedPkg.metadata?.maxChildren || 3} children per caregiver
                      {Number(selectedPkg.metadata?.extraChildFee || 0) > 0
                        ? ` • +₹${Number(selectedPkg.metadata.extraChildFee)}/hr per extra child`
                        : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(1, childrenCount - 1);
                        setChildrenCount(next);
                        setSelectedAgeBrackets((prev) => prev.slice(0, next));
                      }}
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-black w-5 text-center">{childrenCount}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const maxC = Number(selectedPkg.metadata?.maxChildren || 3);
                        const next = Math.min(maxC, childrenCount + 1);
                        if (next > childrenCount) {
                          const pkgAges: string[] = Array.isArray(selectedPkg.metadata?.ageGroups) && selectedPkg.metadata.ageGroups.length > 0
                            ? selectedPkg.metadata.ageGroups
                            : ['INFANT', 'TODDLER', 'PRESCHOOL'];
                          setChildrenCount(next);
                          setSelectedAgeBrackets((prev) => [...prev, prev[0] || pkgAges[0]]);
                        }
                      }}
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {(() => {
                  const pkgAges: string[] = Array.isArray(selectedPkg.metadata?.ageGroups) && selectedPkg.metadata.ageGroups.length > 0
                    ? selectedPkg.metadata.ageGroups
                    : ['INFANT', 'TODDLER', 'PRESCHOOL'];
                  return (
                    <div className="space-y-2.5">
                      {Array.from({ length: childrenCount }).map((_, childIdx) => {
                        const currentAge = selectedAgeBrackets[childIdx] || pkgAges[0];
                        return (
                          <div key={childIdx} className="space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                              {childrenCount > 1 ? `Child ${childIdx + 1} Age Group` : 'Child Age Group'}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {pkgAges.map((age) => {
                                const active = currentAge === age;
                                return (
                                  <button
                                    key={age}
                                    type="button"
                                    onClick={() =>
                                      setSelectedAgeBrackets((prev) => {
                                        const next = [...prev];
                                        next[childIdx] = age;
                                        return next;
                                      })
                                    }
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                                      active
                                        ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                    }`}
                                  >
                                    {(AGE_LABELS as Record<string, string>)[age] || age}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* 5. Care Notes & Emergency Contact */}
              <div className="space-y-3">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText size={13} className="text-[#ff6325]" />
                  <span>Child Care Notes &amp; Safety Instructions</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CARE_NOTE_PRESETS.map((tag) => {
                    const active = selectedNoteTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setSelectedNoteTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#0A3161] text-white border-[#0A3161]'
                            : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={2}
                  value={careNotes}
                  onChange={(e) => setCareNotes(e.target.value)}
                  placeholder="Share allergies, bedtime schedule, favorite snacks, or special instructions..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-medium outline-none focus:border-[#ff6325]"
                />
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone size={12} className="text-[#ff6325]" />
                    <span>Parent Emergency Contact Number *</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold outline-none focus:border-[#ff6325]"
                  />
                </div>
              </div>

              {/* 6. Optional Add-ons */}
              {(() => {
                const modalAddons = Array.isArray(selectedPkg.addons) && selectedPkg.addons.length > 0
                  ? selectedPkg.addons
                  : Array.isArray(selectedPkg.metadata?.addons)
                  ? selectedPkg.metadata.addons
                  : [];
                if (modalAddons.length === 0) return null;
                return (
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Optional Care Add-ons
                  </label>
                  <div className="space-y-1.5">
                    {modalAddons.map((addon: any) => {
                      const checked = Boolean(selectedAddons[addon.name]);
                      return (
                        <button
                          key={addon.name}
                          type="button"
                          onClick={() =>
                            setSelectedAddons((prev) => ({ ...prev, [addon.name]: !prev[addon.name] }))
                          }
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                            checked
                              ? 'border-[#ff6325] bg-[#ff6325]/5 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span>{addon.name}</span>
                          <span className="text-[#ff6325]">+₹{Number(addon.price || 0)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                );
              })()}

            </div>

            {formError && (
              <div className="mx-6 mb-3 flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-xs font-bold">
                <AlertCircle size={14} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Estimated Total</span>
                <span className="text-lg font-black text-slate-900 dark:text-white">
                  ₹{pricing.grandTotal.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                onClick={handleConfirmBooking}
                className="px-6 py-3 rounded-xl bg-[#ff6325] hover:brightness-110 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-[#ff6325]/25 cursor-pointer"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
