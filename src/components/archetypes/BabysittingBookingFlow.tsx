'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
  const m = (t || '').trim().toUpperCase().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (!m) return 8 * 60;
  let h = Number(m[1]);
  const mins = Number(m[2]);
  if (m[3] === 'PM' && h < 12) h += 12;
  if (m[3] === 'AM' && h === 12) h = 0;
  return h * 60 + mins;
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

  const [filterChip, setFilterChip] = useState<'ALL' | AgeBracket | 'CPR' | 'POLICE'>('ALL');
  const [selectedPkg, setSelectedPkg] = useState<any | null>(null);
  const [verifyModalPkg, setVerifyModalPkg] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Booking modal state
  const [bookingMode, setBookingMode] = useState<'ONE_TIME' | 'RECURRING'>('ONE_TIME');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [bookingDate, setBookingDate] = useState<string>(externalDate || searchParams?.get('date') || todayStr);
  const [isCalOpen, setIsCalOpen] = useState<boolean>(false);
  const [calMonth, setCalMonth] = useState<Date>(() => new Date());
  const [selectedTime, setSelectedTime] = useState<string>('09:00 AM');
  const [durationHours, setDurationHours] = useState<number>(4);
  const [isMonthlySelected, setIsMonthlySelected] = useState<boolean>(false);
  const [selectedLocation, setSelectedLocation] = useState<'HOME_VISIT' | 'CARE_CENTER'>('HOME_VISIT');
  const [homeAddress, setHomeAddress] = useState<string>('');
  const [childrenCount, setChildrenCount] = useState<number>(1);
  const [selectedAgeBrackets, setSelectedAgeBrackets] = useState<AgeBracket[]>(['TODDLER']);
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
    setSelectedPkg(pkg);
    setDurationHours(Number(m.shiftDurationHours || 4));
    setIsMonthlySelected(false);
    setSelectedLocation(m.careLocation === 'CARE_CENTER' ? 'CARE_CENTER' : 'HOME_VISIT');
    setChildrenCount(1);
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
      return { baseHourly: 0, baseTotal: 0, extraChildTotal: 0, homeVisitTotal: 0, addonsTotal: 0, safetyFee: 49, grandTotal: 49, isBundle: false, tierLabel: '' };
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
    const addonsList: any[] = Array.isArray(selectedPkg.addons) ? selectedPkg.addons : [];
    const addonsTotal = addonsList.reduce((sum, a) => {
      return selectedAddons[a.name] ? sum + Number(a.price || 0) : sum;
    }, 0);
    const safetyFee = 49;
    const grandTotal = baseTotal + extraChildTotal + homeVisitTotal + addonsTotal + safetyFee;
    return { baseHourly: effectiveRate, baseTotal, extraChildTotal, homeVisitTotal, addonsTotal, safetyFee, grandTotal, isBundle, tierLabel };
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
    if (!emergencyPhone.trim() || emergencyPhone.trim().length < 10) {
      setFormError('Please enter a valid 10-digit parent emergency contact number.');
      return;
    }

    const compiledNotes = [
      ...selectedNoteTags,
      careNotes.trim(),
    ].filter(Boolean).join(' • ');

    const ageLabels = selectedAgeBrackets.map((a) => AGE_LABELS[a]).join(', ');
    const durTag = isMonthlySelected ? 'Monthly Plan' : `${durationHours}h Shift`;
    const locTag = selectedLocation === 'HOME_VISIT' ? 'Home Visit' : 'At Care Center';
    const slotLabel = bookingMode === 'RECURRING'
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
    router.push('/checkout');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'All Plans' },
            { id: 'INFANT', label: 'Infant (0–1y)' },
            { id: 'TODDLER', label: 'Toddler (1–3y)' },
            { id: 'PRESCHOOL', label: 'Preschool (4–5y)' },
            { id: 'SCHOOL_AGE', label: 'School-age (6+y)' },
            { id: 'POLICE', label: 'Police Verified' },
            { id: 'CPR', label: 'CPR / First Aid' },
          ].map((chip) => {
            const active = filterChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterChip(chip.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0A3161] text-white border-[#0A3161] shadow-xs'
                    : 'bg-white dark:bg-[#131b2c] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0A3161]/40'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Caregiver / Package Grid */}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPackages.map((pkg, idx) => {
            const m = pkg.metadata || {};
            const photo = pkg.imageUrl || (Array.isArray(pkg.images) && pkg.images[0]) || DEFAULT_FALLBACK_PHOTO;
            const rawPrice = Number(pkg.price || 350);
            const offerRate = Number(m.offerRate || 0);
            const displayPrice = offerRate > 0 && offerRate < rawPrice ? offerRate : rawPrice;
            const groups: AgeBracket[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
              ? m.ageGroups
              : ['INFANT', 'TODDLER', 'PRESCHOOL'];

            return (
              <div
                key={pkg.id || idx}
                className="rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#111827] overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Cover */}
                  <div className="relative h-44 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={photo}
                      alt={pkg.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                    {/* Trust Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      {m.policeVerified !== false && (
                        <button
                          type="button"
                          onClick={() => setVerifyModalPkg(pkg)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/95 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm cursor-pointer hover:bg-emerald-500"
                        >
                          <ShieldCheck size={12} />
                          <span>Police Verified</span>
                        </button>
                      )}
                      {m.cprFirstAidCertified && (
                        <button
                          type="button"
                          onClick={() => setVerifyModalPkg(pkg)}
                          className="px-2.5 py-1 rounded-lg bg-[#0A3161]/90 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm cursor-pointer"
                        >
                          <Award size={12} />
                          <span>CPR Certified</span>
                        </button>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-[11px] font-bold bg-black/55 backdrop-blur-md px-2.5 py-1 rounded-lg flex items-center gap-1">
                        <Clock size={12} className="text-amber-400" />
                        {Number(m.shiftDurationHours || 4)}h Min Shift
                      </span>
                      <span className="text-[11px] font-bold bg-black/55 backdrop-blur-md px-2.5 py-1 rounded-lg">
                        {Number(m.yearsExperience || 3)}+ Yrs Exp
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-3">
                    <div>
                      <h3 className="font-black text-base text-slate-900 dark:text-white leading-snug">
                        {pkg.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                        {pkg.description || 'Verified, caring babysitter trained in infant & toddler routines, safety, and interactive play.'}
                      </p>
                    </div>

                    {/* Age Groups */}
                    <div className="flex flex-wrap gap-1.5">
                      {groups.map((g) => (
                        <span
                          key={g}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 text-[10px] font-bold"
                        >
                          {AGE_LABELS[g] || g}
                        </span>
                      ))}
                    </div>

                    {/* Meta row: Languages & Max Children */}
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-1">
                      <span className="flex items-center gap-1 truncate">
                        <Languages size={13} className="text-[#0A3161] dark:text-blue-400 shrink-0" />
                        <span className="truncate">{m.languages || 'English, Tamil'}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Users size={13} className="text-[#ff6325]" />
                        Max {m.maxChildren || 3} Kids
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Price & Book CTA */}
                <div className="px-5 py-4 bg-slate-50/80 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
                  <div>
                    {pkg.offerBadge && (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[9px] font-black uppercase tracking-wider mb-1">
                        {pkg.offerBadge}
                      </span>
                    )}
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-[#0A3161] dark:text-white">
                        ₹{displayPrice.toLocaleString()}
                      </span>
                      {offerRate > 0 && offerRate < rawPrice && (
                        <span className="text-xs font-bold text-slate-400 line-through">
                          ₹{rawPrice.toLocaleString()}
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-slate-400">
                        {m.careMode === 'MONTHLY' ? '/ mo' : m.careMode === 'FULL_DAY' ? '/ day' : '/ hr'}
                      </span>
                    </div>
                    {Number(m.extraChildFee || 0) > 0 && (
                      <span className="text-[10px] font-semibold text-slate-500 block">
                        +₹{m.extraChildFee}/hr per extra child
                      </span>
                    )}
                    <span className="text-[10px] font-semibold text-slate-500 block">
                      {m.careLocation === 'CARE_CENTER'
                        ? 'At Care Center / Creche'
                        : m.careLocation === 'BOTH'
                        ? (Number(m.homeVisitFee || 0) > 0 ? `Home (+₹${m.homeVisitFee}) & Center` : 'Free Home Visit & Center')
                        : Number(m.homeVisitFee || 0) > 0
                        ? `Home Visit (+₹${m.homeVisitFee})`
                        : 'Free Home Visit'}
                    </span>
                    {Array.isArray(m.customRateTiers) && m.customRateTiers.length > 0 && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                        {m.customRateTiers
                          .slice(0, 2)
                          .map((t: any) =>
                            t.isMonthly
                              ? `Monthly ₹${Number(t.price).toLocaleString()}`
                              : `${t.hours}h ₹${Number(t.price).toLocaleString()}`
                          )
                          .join(' • ')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openBookingModal(pkg)}
                    className="px-4 py-2.5 rounded-xl bg-[#ff6325] hover:brightness-110 active:scale-95 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#ff6325]/25 transition-all cursor-pointer"
                  >
                    Book Sitter
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLocation('HOME_VISIT')}
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        selectedLocation === 'HOME_VISIT'
                          ? 'bg-[#ff6325] text-white border-[#ff6325]'
                          : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Home size={14} />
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
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        selectedLocation === 'CARE_CENTER'
                          ? 'bg-[#ff6325] text-white border-[#ff6325]'
                          : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Building2 size={14} />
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

              {/* 1. One-Time vs Recurring */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                  Booking Frequency
                </label>
                <div className="grid grid-cols-2 gap-3">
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
                        className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0A3161] text-white border-[#0A3161]'
                            : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <Icon size={14} />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>

                {bookingMode === 'RECURRING' && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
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
                )}
              </div>

              {/* 2. Date & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="relative space-y-1.5">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Start Date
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
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setIsCalOpen(false)} />
                      <div className="absolute left-0 top-full mt-1.5 w-64 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/15 shadow-2xl p-3 z-50">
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
                            const isSelected = cellStr === bookingDate;
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isPast}
                                onClick={() => {
                                  setBookingDate(cellStr);
                                  setIsCalOpen(false);
                                }}
                                className={`h-7 rounded-lg text-xs font-bold transition-colors ${
                                  isPast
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
                    </>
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
                          const bundleAmt = tier ? Number(tier.price) : 0;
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
                              {bundleAmt > 0 && (
                                <span className={`text-[9px] font-bold ${active ? 'text-white/90' : 'text-emerald-600'}`}>
                                  ₹{bundleAmt}
                                </span>
                              )}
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

              {/* 3. Start Time Slots */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Select Start Time
                  </label>
                  {selectedPkg.metadata?.availableFrom && selectedPkg.metadata?.availableTo && (
                    <span className="text-[10px] font-bold text-slate-400">
                      Window: {selectedPkg.metadata.availableFrom} – {selectedPkg.metadata.availableTo}
                    </span>
                  )}
                </div>
                {!isSelectedDateAvailable ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>Caregiver is off on this day. Please choose another date.</span>
                  </div>
                ) : (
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
                )}
              </div>

              {/* 4. Children Count & Age Brackets */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-slate-900 dark:text-white block">Number of Children</span>
                    <span className="text-[11px] text-slate-500">
                      Max {selectedPkg.metadata?.maxChildren || 3} children per caregiver
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setChildrenCount((c) => Math.max(1, c - 1))}
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-black w-5 text-center">{childrenCount}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setChildrenCount((c) => Math.min(Number(selectedPkg.metadata?.maxChildren || 3), c + 1))
                      }
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                    Child Age Group(s)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['INFANT', 'TODDLER', 'PRESCHOOL', 'SCHOOL_AGE'] as AgeBracket[]).map((age) => {
                      const active = selectedAgeBrackets.includes(age);
                      return (
                        <button
                          key={age}
                          type="button"
                          onClick={() =>
                            setSelectedAgeBrackets((prev) => {
                              const next = prev.includes(age) ? prev.filter((x) => x !== age) : [...prev, age];
                              return next.length > 0 ? next : prev;
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#ff6325] text-white border-[#ff6325]'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {AGE_LABELS[age]}
                        </button>
                      );
                    })}
                  </div>
                </div>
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
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold outline-none focus:border-[#ff6325]"
                  />
                </div>
              </div>

              {/* 6. Optional Add-ons */}
              {Array.isArray(selectedPkg.addons) && selectedPkg.addons.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Optional Care Add-ons
                  </label>
                  <div className="space-y-1.5">
                    {selectedPkg.addons.map((addon: any) => {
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
              )}

              {/* 7. Live Pricing Breakdown */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    Base Care ({pricing.isBundle ? pricing.tierLabel : `₹${pricing.baseHourly}/hr × ${durationHours}h`})
                  </span>
                  <span className="font-bold">₹{pricing.baseTotal.toLocaleString()}</span>
                </div>
                {pricing.extraChildTotal > 0 && (
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Extra Child ({childrenCount - 1} additional)</span>
                    <span className="font-bold">₹{pricing.extraChildTotal.toLocaleString()}</span>
                  </div>
                )}
                {selectedLocation === 'HOME_VISIT' && (
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Home Visit / Travel Fee</span>
                    <span className="font-bold">
                      {pricing.homeVisitTotal > 0 ? `₹${pricing.homeVisitTotal.toLocaleString()}` : 'Free'}
                    </span>
                  </div>
                )}
                {pricing.addonsTotal > 0 && (
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Selected Add-ons</span>
                    <span className="font-bold">₹{pricing.addonsTotal.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>BokSpot Safety Assurance Fee</span>
                  <span className="font-bold">₹{pricing.safetyFee}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex justify-between text-sm font-black text-slate-900 dark:text-white">
                  <span>Total Payable</span>
                  <span className="text-[#ff6325]">₹{pricing.grandTotal.toLocaleString()}</span>
                </div>
              </div>

              {formError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-xs font-bold">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
            </div>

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
