'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  HeartHandshake,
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
  Stethoscope,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface ElderCareBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
  externalDate?: string;
  externalSpecFilter?: string;
  externalBookingMode?: 'ALL' | 'ONE_TIME' | 'RECURRING';
}

const SPEC_LABELS: Record<string, string> = {
  COMPANION: 'Companion & Daily Aid',
  POST_SURGERY: 'Bedridden / Post-Surgery',
  DEMENTIA: "Dementia / Alzheimer's",
  PHYSIO: 'Physiotherapy & Rehab',
  VITALS: 'Vitals & Meds Management',
};

const DEFAULT_FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=800&auto=format&fit=crop&q=80';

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

function minsToTimeStr(totalMins: number): string {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const mins = norm % 60;
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ap}`;
}

function formatWindowTime(t: string, fallback: string): string {
  if (!t) return fallback;
  return minsToTimeStr(parseTimeToMins(t));
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CARE_NOTE_PRESETS = [
  'Medication Reminders',
  'BP & Sugar Check',
  'Diabetic / Soft Diet',
  'Dementia / Memory Care',
  'Post-Surgery Dressing',
  'Fall-Risk Watch',
];

export function ElderCareBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
  externalDate,
  externalSpecFilter,
  externalBookingMode,
}: ElderCareBookingFlowProps) {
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

  // Senior / Patient state
  const [seniorsCount, setSeniorsCount] = useState<number>(1);
  const [careForList, setCareForList] = useState<string[]>(['Mother']);
  const [seniorAgeRanges, setSeniorAgeRanges] = useState<string[]>(['70–80 yrs']);
  const [mobilityLevels, setMobilityLevels] = useState<string[]>(['Walking Support']);
  const [selectedSpecsPerSenior, setSelectedSpecsPerSenior] = useState<string[][]>([['COMPANION']]);
  const [preferredGenders, setPreferredGenders] = useState<string[]>(['Any']);
  const [selectedNoteTags, setSelectedNoteTags] = useState<string[]>([]);
  const [careNotes, setCareNotes] = useState<string>('');
  const [emergencyPhone, setEmergencyPhone] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (externalDate) setBookingDate(externalDate);
  }, [externalDate]);

  useEffect(() => {
    if (externalSpecFilter && externalSpecFilter !== 'ALL') {
      setFilterChip(externalSpecFilter);
      setSelectedSpecsPerSenior([[externalSpecFilter]]);
    } else if (externalSpecFilter === 'ALL') {
      setFilterChip('ALL');
    }
  }, [externalSpecFilter]);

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
      const specs: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
        ? m.ageGroups
        : ['COMPANION', 'VITALS'];
      if (filterChip === 'CPR') return Boolean(m.cprFirstAidCertified);
      if (filterChip === 'POLICE') return m.policeVerified !== false;
      if (filterChip !== 'ALL') return specs.includes(filterChip);
      return true;
    });
  }, [resolvedPackages, filterChip]);

  const openBookingModal = (pkg: any) => {
    const m = pkg.metadata || {};
    const pkgSpecs: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
      ? m.ageGroups
      : ['COMPANION', 'VITALS'];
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
    const pkgAgeGroups: string[] = Array.isArray(m.seniorAgeGroups) && m.seniorAgeGroups.length > 0
      ? m.seniorAgeGroups
      : ['60–70 yrs', '70–80 yrs', '80+ yrs'];
    setSeniorsCount(1);
    setCareForList(['Mother']);
    setSeniorAgeRanges([pkgAgeGroups[0]]);
    setMobilityLevels(['Walking Support']);
    const defaultSpec = externalSpecFilter && pkgSpecs.includes(externalSpecFilter) ? externalSpecFilter : pkgSpecs[0];
    const defaultGender = m.caregiverGender === 'Female Only' ? 'Female' : m.caregiverGender === 'Male Only' ? 'Male' : 'Any';
    setSelectedSpecsPerSenior([[defaultSpec]]);
    setPreferredGenders([defaultGender]);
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
    return availDays.includes(dayNames[d.getDay()]);
  }, [selectedPkg, bookingDate]);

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
      return { baseHourly: 0, baseTotal: 0, extraPersonTotal: 0, homeVisitTotal: 0, addonsTotal: 0, grandTotal: 0, isBundle: false, tierLabel: '' };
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
    let tierLabel = isMonthly ? (monthlyTier.label || 'Monthly Care Plan') : '';

    if (!isMonthly) {
      const matchedTier = customTiers.find((t) => !t.isMonthly && Number(t.hours) === durationHours && Number(t.price || 0) > 0);
      if (matchedTier) {
        baseTotal = Number(matchedTier.price);
        isBundle = true;
        tierLabel = matchedTier.label || `${durationHours}h Shift`;
      }
    }

    const extraFee = Number(m.extraChildFee || 0);
    const extraPersonTotal = seniorsCount > 1
      ? (isMonthly ? (seniorsCount - 1) * extraFee : (seniorsCount - 1) * extraFee * durationHours)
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
    const grandTotal = baseTotal + extraPersonTotal + homeVisitTotal + addonsTotal;
    return { baseHourly: effectiveRate, baseTotal, extraPersonTotal, homeVisitTotal, addonsTotal, grandTotal, isBundle, tierLabel };
  }, [selectedPkg, durationHours, isMonthlySelected, selectedLocation, seniorsCount, selectedAddons]);

  const handleConfirmBooking = () => {
    if (!selectedPkg) return;
    if (!isSelectedDateAvailable) {
      setFormError('Caregiver is unavailable on this day. Please select an available date.');
      return;
    }
    if (!isMonthlySelected && bookingMode === 'RECURRING' && selectedDays.length === 0) {
      setFormError('Please select at least 1 recurring day of the week.');
      return;
    }
    if (selectedLocation === 'HOME_VISIT' && !homeAddress.trim()) {
      setFormError("Please enter the senior's home address for the doorstep care visit.");
      return;
    }
    if (!/^\d{10}$/.test(emergencyPhone)) {
      setFormError('Please enter a valid 10-digit family emergency contact number.');
      return;
    }

    const compiledNotes = [
      ...selectedNoteTags,
      careNotes.trim(),
    ].filter(Boolean).join(' • ');

    const specLabels = selectedSpecsPerSenior
      .slice(0, seniorsCount)
      .map((arr, idx) => {
        const txt = arr.map((s) => SPEC_LABELS[s] || s).join(', ');
        return seniorsCount > 1 ? `Senior ${idx + 1}: ${txt}` : txt;
      })
      .join(' | ');
    const genderLabels = preferredGenders
      .slice(0, seniorsCount)
      .map((g, idx) => (seniorsCount > 1 ? `Senior ${idx + 1}: ${g}` : g))
      .join(', ');
    const customTiers: any[] = Array.isArray(selectedPkg.metadata?.customRateTiers) ? selectedPkg.metadata.customRateTiers : [];
    const monthlyTier = customTiers.find((t) => Boolean(t.isMonthly) && Number(t.price || 0) > 0);
    const monthlyWindow = `${formatWindowTime(monthlyTier?.monthlyFrom || selectedPkg.metadata?.availableFrom, '09:00 AM')} – ${formatWindowTime(monthlyTier?.monthlyTo || selectedPkg.metadata?.availableTo, '06:00 PM')}`;
    const durTag = isMonthlySelected ? `Monthly Plan (${monthlyWindow} Daily)` : `${durationHours}h Shift`;
    const locTag = selectedLocation === 'HOME_VISIT' ? 'Home Visit' : 'Assisted Care Center';
    const slotLabel = isMonthlySelected
      ? `${durTag} • ${locTag}`
      : bookingMode === 'RECURRING'
      ? `Recurring (${selectedDays.join(', ')}) at ${selectedTime} • ${durTag} • ${locTag}`
      : `${selectedTime} • ${durTag} • ${locTag}`;

    const addonsList: any[] = Array.isArray(selectedPkg.addons) && selectedPkg.addons.length > 0
      ? selectedPkg.addons
      : Array.isArray(selectedPkg.metadata?.addons)
      ? selectedPkg.metadata.addons
      : [];
    const chosenAddons = addonsList
      .filter((a) => selectedAddons[a.name])
      .map((a) => ({ id: a.id || a.name, name: a.name, price: Number(a.price || 0) }));

    const serviceObj = {
      id: selectedPkg.id || `elder-${Date.now()}`,
      name: selectedPkg.name || 'Elder Care Service',
      price: pricing.grandTotal,
      duration: isMonthlySelected ? 240 : durationHours * 60,
      category,
      merchant: venueName,
      merchantId,
      city,
      imageUrl: selectedPkg.imageUrl || DEFAULT_FALLBACK_PHOTO,
      addons: chosenAddons,
      metadata: {
        ...(selectedPkg.metadata || {}),
        selectedAddons: chosenAddons,
        bookingMode: isMonthlySelected ? 'MONTHLY' : bookingMode,
        careLocation: selectedLocation,
        homeAddress: selectedLocation === 'HOME_VISIT' ? homeAddress.trim() : '',
        homeVisitFee: pricing.homeVisitTotal,
        recurringDays: !isMonthlySelected && bookingMode === 'RECURRING' ? selectedDays : [],
        seniorsCount,
        careFor: careForList
          .slice(0, seniorsCount)
          .map((rel, idx) => (seniorsCount > 1 ? `Senior ${idx + 1}: ${rel}` : rel))
          .join(', '),
        seniorAgeRange: seniorAgeRanges
          .slice(0, seniorsCount)
          .map((a, idx) => (seniorsCount > 1 ? `Senior ${idx + 1}: ${a}` : a))
          .join(', '),
        mobilityLevel: mobilityLevels
          .slice(0, seniorsCount)
          .map((m, idx) => (seniorsCount > 1 ? `Senior ${idx + 1}: ${m}` : m))
          .join(', '),
        careSpecializations: specLabels,
        preferredGender: genderLabels,
        careNotes: compiledNotes || 'Standard senior care support',
        emergencyPhone,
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

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calMonth]);

  if (resolvedPackages.length === 0) {
    return null;
  }

  return (
    <section className="space-y-6">
      {/* Header & Dynamic Specialization/Trust Filter Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff6325]" />
              <span className="text-[11px] font-black uppercase tracking-widest text-[#0A3161] dark:text-blue-400">
                Verified Senior Care Packages
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              Select Caregiver &amp; Care Plan
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-400">
            {filteredPackages.length} {filteredPackages.length === 1 ? 'Care Plan' : 'Care Plans'} Available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const dynamicSpecs = new Set<string>();
            resolvedPackages.forEach((p) => {
              const grps = p.metadata?.ageGroups;
              if (Array.isArray(grps)) grps.forEach((g: string) => dynamicSpecs.add(g));
            });
            const chips = [
              { id: 'ALL', label: 'All Plans' },
              ...Array.from(dynamicSpecs).map((g) => ({
                id: g,
                label: SPEC_LABELS[g] || g,
              })),
              { id: 'POLICE', label: 'Police Verified' },
              { id: 'CPR', label: 'Geriatric / First Aid' },
            ];
            return chips.map((chip) => {
              const active = filterChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterChip(chip.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0A3161] text-white border-[#0A3161] shadow-xs'
                      : 'bg-white dark:bg-[#131b2c] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0A3161]/40'
                  }`}
                >
                  {chip.label}
                </button>
              );
            });
          })()}
        </div>
      </div>

      {/* Horizontal 12-Col BokSpot Caregiver Cards */}
      <div className="space-y-5">
        {filteredPackages.map((pkg, idx) => {
          const m = pkg.metadata || {};
          const rawPrice = Number(pkg.price || 350);
          const offerRate = Number(m.offerRate || 0);
          const effectiveRate = offerRate > 0 && offerRate < rawPrice ? offerRate : rawPrice;
          const hasOffer = offerRate > 0 && offerRate < rawPrice;
          const discountPct = hasOffer ? Math.round(((rawPrice - offerRate) / rawPrice) * 100) : 0;
          const specs: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
            ? m.ageGroups
            : ['COMPANION', 'VITALS'];
          const perks: string[] = Array.isArray(pkg.perks) && pkg.perks.length > 0
            ? pkg.perks
            : Array.isArray(m.perks)
            ? m.perks
            : [];
          const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
          const minHours = Number(m.shiftDurationHours || 4);
          const maxSeniors = Number(m.maxChildren || 2);
          const yearsExp = Number(m.yearsExperience || 3);
          const homeVisitFee = Number(m.homeVisitFee || 0);
          const careLoc = m.careLocation || 'HOME_VISIT';
          const qualification = m.caregiverQualification || 'Trained Attendant';
          const genderAvail = m.caregiverGender || 'Both (Male & Female)';
          const photo =
            pkg.imageUrl ||
            (Array.isArray(pkg.gallery) && pkg.gallery[0]) ||
            DEFAULT_FALLBACK_PHOTO;

          return (
            <div
              key={pkg.id || idx}
              onClick={() => {
                setPreviewPkg(pkg);
                setPreviewPhotoIdx(0);
              }}
              className="group rounded-3xl bg-white dark:bg-[#131b2c] border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-xl hover:border-[#033266]/30 transition-all duration-300 overflow-hidden cursor-pointer"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 items-stretch">
                {/* LEFT COLUMN: Photo + Title + Rating + Description */}
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div className="relative h-44 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900">
                    <img
                      src={photo}
                      alt={pkg.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {m.policeVerified !== false && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#033266] text-white text-[10px] font-black uppercase tracking-wider shadow">
                          Police Verified
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setVerifyModalPkg(pkg);
                      }}
                      className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-black/85 backdrop-blur-md text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Camera size={11} />
                      <span>Safety &amp; Medical</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                      {pkg.name || 'Senior Care Specialist'}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">
                        ★ 4.8
                      </span>
                      <span className="text-[11px] font-bold text-slate-400">(120 Reviews) • {qualification}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {pkg.description ||
                        'Experienced geriatric caregiver for seniors. Handles vitals monitoring, medication reminders, mobility support, and post-surgery recovery.'}
                    </p>
                  </div>
                </div>

                {/* MIDDLE COLUMN: Trust Chips, Perks, 2x2 Specs, Specializations & Tiers */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-3 border-y lg:border-y-0 lg:border-x border-slate-100 dark:border-white/10 py-4 lg:py-0 lg:px-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
                        <CheckCircle2 size={12} />
                        <span>Instant Confirmation</span>
                      </span>
                      {m.cprFirstAidCertified && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVerifyModalPkg(pkg);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold hover:bg-sky-500/20 cursor-pointer"
                        >
                          <Stethoscope size={12} />
                          <span>Geriatric / First Aid</span>
                        </button>
                      )}
                    </div>

                    {perks.length > 0 && (
                      <div className="space-y-1">
                        {perks.slice(0, 3).map((pk: string, i: number) => (
                          <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span className="truncate">{pk}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 2x2 Specs Grid */}
                    <div className="grid grid-cols-2 gap-y-2 gap-x-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-100 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <div className="flex items-center gap-1.5 truncate">
                        <Users size={13} className="text-[#ff6325] shrink-0" />
                        <span className="truncate">Max {maxSeniors} {maxSeniors === 1 ? 'Senior' : 'Seniors'} • {yearsExp}+ Yrs</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Home size={13} className="text-[#033266] dark:text-blue-400 shrink-0" />
                        <span className="truncate">
                          {careLoc === 'CARE_CENTER' ? 'Care Center' : careLoc === 'BOTH' ? 'Home & Center' : "Senior's Home"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Clock size={13} className="text-slate-500 shrink-0" />
                        <span className="truncate">Min {minHours}h Shift • {genderAvail === 'Both (Male & Female)' ? 'M/F' : genderAvail}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Languages size={13} className="text-slate-500 shrink-0" />
                        <span className="truncate">{m.languages || 'English, Tamil'}</span>
                      </div>
                    </div>

                    {/* Specializations + Package Rate Pills */}
                    <div className="flex flex-wrap gap-1.5">
                      {specs.map((g) => (
                        <span
                          key={g}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold"
                        >
                          ✓ {SPEC_LABELS[g] || g}
                        </span>
                      ))}
                      {customTiers.map((t: any, i: number) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                        >
                          {t.isMonthly
                            ? `${t.label || 'Monthly'}: ₹${Number(t.price).toLocaleString()}`
                            : `${t.hours}h ${t.label || ''}: ₹${Number(t.price).toLocaleString()}`}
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
                    className="text-left text-[11px] font-black text-[#033266] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    View Medical Credentials, ID &amp; Police Verification →
                  </button>
                </div>

                {/* RIGHT COLUMN: Price, CTA, Deal Badge & Atmospheric Tagline */}
                <div className="lg:col-span-3 flex flex-col justify-between space-y-3">
                  <div>
                    {hasOffer && (
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-slate-400 line-through">₹{rawPrice}</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-black">
                          -{discountPct}%
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[#033266] dark:text-white">
                        ₹{effectiveRate.toLocaleString()}
                      </span>
                      <span className="text-xs font-bold text-slate-400">/ hr</span>
                    </div>
                    <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                      1 Senior Base
                      {Number(m.extraChildFee || 0) > 0 ? ` • Extra +₹${m.extraChildFee}/hr` : ''}
                      {careLoc !== 'CARE_CENTER'
                        ? homeVisitFee > 0
                          ? ` • Home +₹${homeVisitFee}`
                          : ' • Free Home Visit'
                        : ''}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBookingModal(pkg);
                      }}
                      className="w-full py-3 px-4 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer transition-all"
                    >
                      BOOK CAREGIVER →
                    </button>
                    <p className="text-[10px] font-bold text-emerald-600 text-center">
                      FREE Cancellation • Instant Slot Lock
                    </p>
                  </div>

                  {pkg.offerBadge && (
                    <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-center gap-1.5 text-xs font-bold text-[#033266] dark:text-blue-300">
                      <Zap size={12} className="text-[#ff6325] shrink-0" />
                      <span className="truncate">{pkg.offerBadge}</span>
                    </div>
                  )}

                  <div
                    className="relative h-14 rounded-xl overflow-hidden bg-cover bg-center flex items-end p-2.5"
                    style={{
                      backgroundImage: `linear-gradient(to top, rgba(3, 22, 50, 0.85), rgba(3, 22, 50, 0.25)), url("${photo}")`,
                    }}
                  >
                    <span className="text-[10px] font-bold italic text-white/95 line-clamp-2 leading-tight">
                      {pkg.bannerTagline || m.bannerTagline || 'Verified Senior Care & Nursing Support'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Caregiver & Package Details Preview Modal (Card Click) */}
      {previewPkg && typeof document !== 'undefined' && createPortal((() => {
        const m = previewPkg.metadata || {};
        const photos: string[] = Array.isArray(previewPkg.gallery) && previewPkg.gallery.length > 0
          ? previewPkg.gallery
          : [previewPkg.imageUrl || DEFAULT_FALLBACK_PHOTO];
        const safeIdx = previewPhotoIdx % photos.length;
        const rawPrice = Number(previewPkg.price || 350);
        const offerRate = Number(m.offerRate || 0);
        const effectiveRate = offerRate > 0 && offerRate < rawPrice ? offerRate : rawPrice;
        const specs: string[] = Array.isArray(m.ageGroups) && m.ageGroups.length > 0
          ? m.ageGroups
          : ['COMPANION', 'VITALS'];
        const perks: string[] = Array.isArray(previewPkg.perks) && previewPkg.perks.length > 0
          ? previewPkg.perks
          : Array.isArray(m.perks)
          ? m.perks
          : [];
        const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
        const availDays: string[] = Array.isArray(m.availableDays) && m.availableDays.length > 0
          ? m.availableDays
          : WEEKDAYS;
        const previewAddons = Array.isArray(previewPkg.addons) && previewPkg.addons.length > 0
          ? previewPkg.addons
          : Array.isArray(m.addons)
          ? m.addons
          : [];

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#0f172a] w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Photo Carousel */}
              <div className="relative h-56 sm:h-64 bg-slate-900 shrink-0">
                <img
                  src={photos[safeIdx] || DEFAULT_FALLBACK_PHOTO}
                  alt={previewPkg.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPhotoIdx((i) => (i + 1) % photos.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {m.policeVerified !== false && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-black uppercase">
                          Police Verified
                        </span>
                      )}
                      {m.cprFirstAidCertified && (
                        <span className="px-2 py-0.5 rounded-md bg-[#033266] text-white text-[10px] font-black uppercase">
                          Geriatric / First Aid
                        </span>
                      )}
                    </div>
                    <h3 className="text-xl font-black text-white leading-tight">{previewPkg.name}</h3>
                    <p className="text-xs text-white/80 font-medium">{venueName} • {city}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-black text-white">₹{effectiveRate.toLocaleString()}</span>
                    <span className="text-xs text-white/80 font-bold"> / hr</span>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">★ 4.8</span>
                    <span className="text-xs font-bold text-slate-500">120 Verified Family Reviews • {m.caregiverQualification || 'Trained Attendant'}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {previewPkg.description ||
                      'Experienced geriatric caregiver for seniors. Handles vitals monitoring, medication reminders, mobility support, and post-surgery recovery.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Care Location</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {m.careLocation === 'CARE_CENTER' ? 'Care Center' : m.careLocation === 'BOTH' ? 'Home & Center' : "Senior's Home"}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Min Shift</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{Number(m.shiftDurationHours || 4)} Hours</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Capacity</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">Max {m.maxChildren || 2} Seniors</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Experience</span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{Number(m.yearsExperience || 3)}+ Years</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Available Days: <span className="text-[#033266] dark:text-blue-300">{availDays.join(', ')}</span>
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Hours: <span className="text-[#ff6325]">{formatWindowTime(m.availableFrom, '08:00 AM')} – {formatWindowTime(m.availableTo, '09:00 PM')}</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300 font-semibold">
                    <span>Languages: {m.languages || 'English, Tamil'}</span>
                    <span>Gender: {m.caregiverGender || 'Both (Male & Female)'}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Specializations &amp; Package Rates
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {specs.map((g) => (
                      <span key={g} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold">
                        ✓ {SPEC_LABELS[g] || g}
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

                {perks.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Complimentary Senior Care Perks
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

                {previewAddons.length > 0 && (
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
                )}
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Starting Rate</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    ₹{effectiveRate.toLocaleString()} <span className="text-xs font-bold text-slate-400">/ hr</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewPkg;
                    setPreviewPkg(null);
                    openBookingModal(target);
                  }}
                  className="px-6 py-3 rounded-xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                >
                  Book Caregiver →
                </button>
              </div>
            </div>
          </div>
        );
      })(), document.body)}

      {/* Safety & Medical Credentials Modal */}
      {verifyModalPkg && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#0f172a] w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/15 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-600" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">Safety &amp; Medical Credentials</h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalPkg(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">Aadhaar / Govt ID Verified</span>
                <span className="font-black text-emerald-600">
                  {verifyModalPkg.metadata?.aadhaarVerified !== false ? 'Verified' : 'Pending'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">Police Background Check</span>
                <span className="font-black text-emerald-600">
                  {verifyModalPkg.metadata?.policeVerified !== false ? 'Cleared' : 'Pending'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">Geriatric / First-Aid Certified</span>
                <span className="font-black text-sky-600">
                  {verifyModalPkg.metadata?.cprFirstAidCertified ? 'Certified' : 'Standard'}
                </span>
              </div>
              {Array.isArray(verifyModalPkg.metadata?.customCertCards) &&
                verifyModalPkg.metadata.customCertCards
                  .filter((c: any) => c.label?.trim() && c.checked !== false)
                  .map((c: any, i: number) => (
                    <div key={i} className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200 block">{c.label}</span>
                        {c.subtitle && <span className="text-[10px] text-slate-400">{c.subtitle}</span>}
                      </div>
                      <span className="font-black text-emerald-600">Verified</span>
                    </div>
                  ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const pkg = verifyModalPkg;
                setVerifyModalPkg(null);
                openBookingModal(pkg);
              }}
              className="w-full py-3 rounded-xl bg-[#ff6325] text-white font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Book This Caregiver
            </button>
          </div>
        </div>
      , document.body)}

      {/* Booking Configuration Modal */}
      {isModalOpen && selectedPkg && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#0f172a] w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{selectedPkg.name}</h3>
                <p className="text-xs text-slate-500">{venueName} • {city}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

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
                        At Senior&apos;s Home{' '}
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
                      <span>Assisted Care Center (₹0)</span>
                    </button>
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      {selectedLocation === 'CARE_CENTER' ? <Building2 size={14} className="text-[#ff6325]" /> : <Home size={14} className="text-[#ff6325]" />}
                      <span>{selectedLocation === 'CARE_CENTER' ? 'Assisted Care Center' : "At Senior's Home (Doorstep Care)"}</span>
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
                      <span>Senior&apos;s Home Address / Apartment &amp; Landmark *</span>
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
                      { id: 'ONE_TIME', label: 'One-Time Care', icon: Calendar },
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
                  <span>Monthly Full-Time Care Plan active — covers recurring monthly care starting from your selected Start Date.</span>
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
                      Min {Number(selectedPkg.metadata?.shiftDurationHours || 4)}h booking
                    </span>
                  </div>
                  {(() => {
                    const m = selectedPkg.metadata || {};
                    const minHrs = Math.max(1, Number(m.shiftDurationHours || 4));
                    const customTiers: any[] = Array.isArray(m.customRateTiers) ? m.customRateTiers : [];
                    const customHourNums = customTiers
                      .filter((t) => !t.isMonthly && Number(t.hours) > 0 && Number(t.price) > 0)
                      .map((t) => Number(t.hours));
                    const hourOptions = Array.from(new Set([minHrs, 4, 8, 12, ...customHourNums]))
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

              {/* 4. Senior / Patient Details */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-slate-900 dark:text-white block">Number of Seniors</span>
                    <span className="text-[11px] text-slate-500">
                      Max {selectedPkg.metadata?.maxChildren || 2} seniors per caregiver
                      {Number(selectedPkg.metadata?.extraChildFee || 0) > 0
                        ? ` • +₹${Number(selectedPkg.metadata.extraChildFee)}/hr per extra person`
                        : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(1, seniorsCount - 1);
                        setSeniorsCount(next);
                        setCareForList((prev) => prev.slice(0, next));
                        setSeniorAgeRanges((prev) => prev.slice(0, next));
                        setMobilityLevels((prev) => prev.slice(0, next));
                        setSelectedSpecsPerSenior((prev) => prev.slice(0, next));
                        setPreferredGenders((prev) => prev.slice(0, next));
                      }}
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-black w-5 text-center">{seniorsCount}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const maxS = Number(selectedPkg.metadata?.maxChildren || 2);
                        const next = Math.min(maxS, seniorsCount + 1);
                        if (next > seniorsCount) {
                          const pkgAges: string[] = Array.isArray(selectedPkg.metadata?.seniorAgeGroups) && selectedPkg.metadata.seniorAgeGroups.length > 0
                            ? selectedPkg.metadata.seniorAgeGroups
                            : ['60–70 yrs', '70–80 yrs', '80+ yrs'];
                          setSeniorsCount(next);
                          setCareForList((prev) => [...prev, prev[0] === 'Mother' ? 'Father' : 'Mother']);
                          setSeniorAgeRanges((prev) => [...prev, prev[0] || pkgAges[0]]);
                          setMobilityLevels((prev) => [...prev, prev[0] || 'Walking Support']);
                          setSelectedSpecsPerSenior((prev) => [...prev, prev[0] || ['COMPANION']]);
                          setPreferredGenders((prev) => [...prev, prev[0] || 'Any']);
                        }
                      }}
                      className="w-8 h-8 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Care For, Age & Mobility (Per-Senior when count > 1) */}
                <div className="space-y-3">
                  {(() => {
                    const pkgAges: string[] = Array.isArray(selectedPkg.metadata?.seniorAgeGroups) && selectedPkg.metadata.seniorAgeGroups.length > 0
                      ? selectedPkg.metadata.seniorAgeGroups
                      : ['60–70 yrs', '70–80 yrs', '80+ yrs'];
                    return Array.from({ length: seniorsCount }).map((_, sIdx) => {
                      const curRel = careForList[sIdx] || 'Mother';
                      const curAge = seniorAgeRanges[sIdx] || pkgAges[0];
                      const curMob = mobilityLevels[sIdx] || 'Walking Support';
                      const pkgSpecs: string[] = Array.isArray(selectedPkg.metadata?.ageGroups) && selectedPkg.metadata.ageGroups.length > 0
                        ? selectedPkg.metadata.ageGroups
                        : ['COMPANION', 'VITALS'];
                      const curSpecs = selectedSpecsPerSenior[sIdx] || [pkgSpecs[0]];
                      const curGender = preferredGenders[sIdx] || 'Any';
                      return (
                        <div key={sIdx} className={`space-y-2.5 ${seniorsCount > 1 ? 'p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10' : ''}`}>
                          {seniorsCount > 1 && (
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#0A3161] dark:text-blue-300 block">
                              Senior {sIdx + 1} Details
                            </span>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Care For</span>
                              <div className="flex flex-wrap gap-1.5">
                                {['Mother', 'Father', 'Grandparent', 'Spouse / Self'].map((rel) => (
                                  <button
                                    key={rel}
                                    type="button"
                                    onClick={() =>
                                      setCareForList((prev) => {
                                        const next = [...prev];
                                        next[sIdx] = rel;
                                        return next;
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                      curRel === rel
                                        ? 'bg-[#0A3161] text-white border-[#0A3161]'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                    }`}
                                  >
                                    {rel}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Senior Age</span>
                              <div className="flex flex-wrap gap-1.5">
                                {pkgAges.map((age) => (
                                  <button
                                    key={age}
                                    type="button"
                                    onClick={() =>
                                      setSeniorAgeRanges((prev) => {
                                        const next = [...prev];
                                        next[sIdx] = age;
                                        return next;
                                      })
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                      curAge === age
                                        ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                    }`}
                                  >
                                    {age}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Mobility Level</span>
                            <div className="flex flex-wrap gap-1.5">
                              {['Independent', 'Walking Support', 'Bedridden / Wheelchair'].map((mob) => (
                                <button
                                  key={mob}
                                  type="button"
                                  onClick={() =>
                                    setMobilityLevels((prev) => {
                                      const next = [...prev];
                                      next[sIdx] = mob;
                                      return next;
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                                    curMob === mob
                                      ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                  }`}
                                >
                                  {mob}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Care Need / Specialization</span>
                            <div className="flex flex-wrap gap-1.5">
                              {pkgSpecs.map((spec) => {
                                const active = curSpecs.includes(spec);
                                return (
                                  <button
                                    key={spec}
                                    type="button"
                                    onClick={() =>
                                      setSelectedSpecsPerSenior((prev) => {
                                        const next = [...prev];
                                        const existing = next[sIdx] || [pkgSpecs[0]];
                                        const updated = existing.includes(spec) ? existing.filter((x) => x !== spec) : [...existing, spec];
                                        next[sIdx] = updated.length > 0 ? updated : existing;
                                        return next;
                                      })
                                    }
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                                      active
                                        ? 'bg-[#ff6325] text-white border-[#ff6325]'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                    }`}
                                  >
                                    {SPEC_LABELS[spec] || spec}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Preferred Caregiver Gender</span>
                            <div className="flex flex-wrap gap-1.5">
                              {['Any', 'Female', 'Male'].map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() =>
                                    setPreferredGenders((prev) => {
                                      const next = [...prev];
                                      next[sIdx] = g;
                                      return next;
                                    })
                                  }
                                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                    curGender === g
                                      ? 'bg-[#0A3161] text-white border-[#0A3161]'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                                  }`}
                                >
                                  {g}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* 5. Medical / Care Notes & Emergency Contact */}
              <div className="space-y-3">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText size={13} className="text-[#ff6325]" />
                  <span>Medical &amp; Care Instructions</span>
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
                  placeholder="Share medication timings, allergies, doctor instructions, or mobility notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-medium outline-none focus:border-[#ff6325]"
                />
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone size={12} className="text-[#ff6325]" />
                    <span>Family Emergency Contact Number *</span>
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
                      Optional Senior Care Add-ons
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
      , document.body)}
    </section>
  );
}

