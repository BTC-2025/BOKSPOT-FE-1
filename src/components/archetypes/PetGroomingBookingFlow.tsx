'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar,
  Clock,
  MapPin,
  Phone,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  FileText,
  Plus,
  Minus,
  Home,
  Building2,
  AlertCircle,
  PawPrint,
  Camera,
  Scissors,
  Zap,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface PetGroomingBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
  externalDate?: string;
  externalPetFilter?: 'ALL' | 'DOG' | 'CAT';
  externalVisitFilter?: 'ALL' | 'IN_SALON' | 'HOME_VISIT';
}

type PetType = 'DOG' | 'CAT' | 'BOTH';
type PetSize = 'SMALL' | 'MEDIUM' | 'LARGE' | 'GIANT';
type VisitMode = 'IN_SALON' | 'HOME_VISIT';

const DEFAULT_FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=800&auto=format&fit=crop&q=80';

const DEFAULT_SLOTS = [
  '09:00 AM', '10:00 AM', '11:00 AM',
  '12:00 PM', '02:00 PM', '03:00 PM',
  '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM',
];

function toMinutes(t: string): number {
  const raw = (t || '').trim().toUpperCase();
  const apMatch = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (apMatch) {
    let h = Number(apMatch[1]);
    const m = Number(apMatch[2]);
    const ap = apMatch[3];
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const h24 = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (h24) return Number(h24[1]) * 60 + Number(h24[2]);
  return 9 * 60;
}

function formatMinsToTime(mins: number): string {
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ap}`;
}

export function PetGroomingBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
  externalDate,
  externalPetFilter,
  externalVisitFilter,
}: PetGroomingBookingFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeBookings = useBookingFlowStore((s) => s.bookings);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const dateParam = searchParams?.get('date') || '';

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

  const [filterChip, setFilterChip] = useState<'ALL' | 'DOG' | 'CAT' | 'IN_SALON' | 'HOME_VISIT'>('ALL');
  const [selectedPkgId, setSelectedPkgId] = useState<string>('');
  const [previewPkg, setPreviewPkg] = useState<any | null>(null);
  const [previewPhotoIdx, setPreviewPhotoIdx] = useState<number>(0);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalStep, setModalStep] = useState<'CONFIGURE' | 'ADDONS'>('CONFIGURE');

  const [selectedDate, setSelectedDate] = useState<string>(() => dateParam || todayStr);
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const base = dateParam ? new Date(`${dateParam}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>('10:00 AM');
  const [selectedShift, setSelectedShift] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>('MORNING');

  const [petType, setPetType] = useState<PetType>('DOG');
  const [petSize, setPetSize] = useState<PetSize>('SMALL');
  const [petCount, setPetCount] = useState<number>(1);
  const [dogCount, setDogCount] = useState<number>(1);
  const [catCount, setCatCount] = useState<number>(1);
  const [catSize, setCatSize] = useState<PetSize>('SMALL');
  const [petNameBreed, setPetNameBreed] = useState<string>('');
  const [visitMode, setVisitMode] = useState<VisitMode>('IN_SALON');
  const [visitAddress, setVisitAddress] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [vaccinationConfirmed, setVaccinationConfirmed] = useState<boolean>(true);
  const [coatNotes, setCoatNotes] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<{ name: string; price: number }[]>([]);
  const [formError, setFormError] = useState<string>('');
  const [syncedBookings, setSyncedBookings] = useState<any[]>([]);

  useEffect(() => {
    if (dateParam) setSelectedDate(dateParam);
  }, [dateParam]);

  useEffect(() => {
    if (externalDate) setSelectedDate(externalDate);
  }, [externalDate]);

  useEffect(() => {
    if (externalPetFilter === 'DOG' || externalPetFilter === 'CAT') {
      setFilterChip(externalPetFilter);
      setPetType(externalPetFilter);
    } else if (externalVisitFilter === 'IN_SALON' || externalVisitFilter === 'HOME_VISIT') {
      setFilterChip(externalVisitFilter);
    } else if (externalPetFilter === 'ALL' && externalVisitFilter === 'ALL') {
      setFilterChip('ALL');
    }
    if (externalVisitFilter === 'IN_SALON' || externalVisitFilter === 'HOME_VISIT') {
      setVisitMode(externalVisitFilter);
    }
  }, [externalPetFilter, externalVisitFilter]);

  useEffect(() => {
    const hasModal = Boolean(previewPkg || isModalOpen);
    if (!hasModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewPkg, isModalOpen]);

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

  const activePkg = useMemo(
    () => resolvedPackages.find((p) => p.id === selectedPkgId) || null,
    [resolvedPackages, selectedPkgId]
  );

  const unitMeta = activePkg?.metadata || {};
  const allowedPetType = String(unitMeta.petType || 'DOG_AND_CAT').toUpperCase();
  const allowedVisitMode = String(unitMeta.visitMode || 'BOTH').toUpperCase();
  const sessionDuration = Number(activePkg?.duration || unitMeta.sessionDuration || 60);
  const vaccinationRequired = unitMeta.vaccinationRequired !== false;
  const maxPetsLimit = Math.max(1, Number(unitMeta.maxPetsPerBooking || 4));

  useEffect(() => {
    if (!activePkg) return;
    const m = activePkg.metadata || {};
    const pType = String(m.petType || 'DOG_AND_CAT').toUpperCase();
    const vMode = String(m.visitMode || 'BOTH').toUpperCase();
    const resolvedPet: PetType =
      (externalPetFilter === 'DOG' || externalPetFilter === 'CAT') &&
      (pType === 'DOG_AND_CAT' || pType === 'BOTH' || pType === externalPetFilter)
        ? externalPetFilter
        : pType === 'CAT'
          ? 'CAT'
          : 'DOG';
    const resolvedVisit: VisitMode =
      (externalVisitFilter === 'IN_SALON' || externalVisitFilter === 'HOME_VISIT') &&
      (vMode === 'BOTH' || vMode === externalVisitFilter)
        ? externalVisitFilter
        : vMode === 'HOME_VISIT'
          ? 'HOME_VISIT'
          : 'IN_SALON';
    setPetType(resolvedPet);
    setVisitMode(resolvedVisit);
    setPetSize('SMALL');
    setCatSize('SMALL');
    setPetCount(1);
    setDogCount(1);
    setCatCount(1);
    setSelectedAddons([]);
    setVaccinationConfirmed(true);
    setFormError('');
  }, [activePkg?.id]);

  const merchantBookings = useMemo(() => {
    const mId = String(merchantId || '').trim();
    const mName = (venueName || '').toLowerCase().trim();
    const all = [...syncedBookings, ...storeBookings];
    const seen = new Set<string>();
    return all.filter((b: any) => {
      if (!b || b.status === 'CANCELLED') return false;
      const key = `${b.id || ''}-${b.referenceId || ''}-${b.date || ''}-${b.time || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const bMId = String(b.merchantId || '').trim();
      const bMName = String(b.merchantName || '').toLowerCase().trim();
      return (mId && bMId && bMId === mId) || (mName && bMName && (bMName === mName || bMName.includes(mName) || mName.includes(bMName)));
    });
  }, [syncedBookings, storeBookings, merchantId, venueName]);

  const schedule = useMemo(() => {
    const pkgSched = unitMeta.salonSchedule || activePkg?.rawConfig?.metadata?.salonSchedule;
    if (pkgSched) return pkgSched;
    const found = liveServices.find((s) => s.metadata?.salonSchedule || s.rawConfig?.metadata?.salonSchedule);
    return found?.metadata?.salonSchedule || found?.rawConfig?.metadata?.salonSchedule || null;
  }, [liveServices, unitMeta.salonSchedule, activePkg]);

  const dynamicSlots = useMemo(() => {
    if (!schedule) {
      return DEFAULT_SLOTS.map((t) => {
        const m = toMinutes(t);
        const shift: 'MORNING' | 'AFTERNOON' | 'EVENING' =
          m < 12 * 60 ? 'MORNING' : m < 17 * 60 ? 'AFTERNOON' : 'EVENING';
        return { time: t, shift };
      });
    }
    const openM = toMinutes(schedule.openTime || '09:00');
    const closeM = toMinutes(schedule.closeTime || '21:00');
    const step = Math.max(15, Number(schedule.slotInterval) || 60);
    const out: { time: string; shift: 'MORNING' | 'AFTERNOON' | 'EVENING' }[] = [];
    for (let m = openM; m <= closeM - step; m += step) {
      const shift: 'MORNING' | 'AFTERNOON' | 'EVENING' =
        m < 12 * 60 ? 'MORNING' : m < 17 * 60 ? 'AFTERNOON' : 'EVENING';
      out.push({ time: formatMinsToTime(m), shift });
    }
    return out.length > 0 ? out : DEFAULT_SLOTS.map((t) => ({ time: t, shift: 'MORNING' as const }));
  }, [schedule]);

  const getSlotStatus = (slotTime: string): 'Available' | 'Break' | 'Blocked' | 'Booked' => {
    if (schedule) {
      const sM = toMinutes(slotTime);
      if (schedule.breakfastBreak?.enabled) {
        const bS = toMinutes(schedule.breakfastBreak.start);
        const bE = toMinutes(schedule.breakfastBreak.end);
        if (sM >= bS && sM < bE) return 'Break';
      }
      if (schedule.lunchBreak?.enabled) {
        const lS = toMinutes(schedule.lunchBreak.start);
        const lE = toMinutes(schedule.lunchBreak.end);
        if (sM >= lS && sM < lE) return 'Break';
      }
      const blockedList: string[] = schedule.blockedSlotsByDate?.[selectedDate] || [];
      if (blockedList.includes(slotTime)) return 'Blocked';
    }
    if (activePkg) {
      const cap = Math.max(1, Number(schedule?.capacity || 2));
      const pNameLower = (activePkg.name || activePkg.title || '').toLowerCase().trim();
      const count = merchantBookings.filter((b: any) => {
        let meta = b.metadata;
        if (typeof meta === 'string') {
          try { meta = JSON.parse(meta); } catch { meta = {}; }
        }
        const pg = meta?.petGrooming;
        const unitMatch = pg
          ? (pg.packageId === activePkg.id || (pg.packageName && pNameLower && pg.packageName.toLowerCase().trim() === pNameLower))
          : (b.serviceId === activePkg.id);
        if (!unitMatch) return false;
        const bDate = pg?.date || b.date;
        if (bDate !== selectedDate) return false;
        const bTime = pg?.time || (typeof b.time === 'string' ? b.time.split('(')[0].trim() : '');
        return bTime === slotTime;
      }).length;
      if (count >= cap) return 'Booked';
    }
    return 'Available';
  };

  useEffect(() => {
    if (!activePkg) return;
    if (getSlotStatus(selectedSlotTime) !== 'Available') {
      const firstFree = dynamicSlots.find((s) => getSlotStatus(s.time) === 'Available');
      if (firstFree) {
        setSelectedSlotTime(firstFree.time);
        setSelectedShift(firstFree.shift);
      }
    }
  }, [activePkg?.id, selectedDate, schedule, dynamicSlots]);

  const resolvePkgPricing = (pkg: any) => {
    const m = pkg?.metadata || {};
    const std = Number(pkg?.price || 0);
    const off = Number(m.offerRate || 0);
    const hasOffer = off > 0 && off < std;
    const effectiveBase = hasOffer ? off : std;
    const pct = hasOffer ? Math.round(((std - off) / std) * 100) : 0;
    return { std, effectiveBase, hasOffer, pct };
  };

  const getSizeFee = (sz: PetSize) =>
    sz === 'MEDIUM'
      ? Number(unitMeta.mediumFee || 0)
      : sz === 'LARGE'
        ? Number(unitMeta.largeFee || 0)
        : sz === 'GIANT'
          ? Number(unitMeta.giantFee || 0)
          : 0;

  const activePricing = resolvePkgPricing(activePkg);
  const sizeSurcharge = getSizeFee(petSize);
  const catSizeSurcharge = getSizeFee(catSize);
  const homeVisitFee = visitMode === 'HOME_VISIT' ? Number(unitMeta.homeVisitFee || 0) : 0;
  const perPetPrice = activePricing.effectiveBase + sizeSurcharge;
  const perCatPrice = activePricing.effectiveBase + catSizeSurcharge;
  const totalPetCount = petType === 'BOTH' ? dogCount + catCount : petCount;
  const addonsTotal = selectedAddons.reduce((s, a) => s + (Number(a.price) || 0), 0);
  const baseBookingTotal =
    petType === 'BOTH'
      ? perPetPrice * dogCount + perCatPrice * catCount + homeVisitFee
      : perPetPrice * petCount + homeVisitFee;
  const finalTotal = baseBookingTotal + addonsTotal;

  const availableAddons: { name: string; price: number }[] = useMemo(() => {
    const raw = Array.isArray(unitMeta.addons) ? unitMeta.addons : Array.isArray(activePkg?.addons) ? activePkg.addons : [];
    return raw.filter((a: any) => a && a.name && Number(a.price) >= 0).map((a: any) => ({ name: String(a.name), price: Number(a.price) || 0 }));
  }, [unitMeta.addons, activePkg?.addons]);

  const filteredPackages = useMemo(() => {
    return resolvedPackages.filter((pkg) => {
      const m = pkg.metadata || {};
      const pType = String(m.petType || 'DOG_AND_CAT').toUpperCase();
      const vMode = String(m.visitMode || 'BOTH').toUpperCase();
      if (filterChip === 'DOG') return pType === 'DOG' || pType === 'DOG_AND_CAT';
      if (filterChip === 'CAT') return pType === 'CAT' || pType === 'DOG_AND_CAT';
      if (filterChip === 'IN_SALON') return vMode === 'IN_SALON' || vMode === 'BOTH';
      if (filterChip === 'HOME_VISIT') return vMode === 'HOME_VISIT' || vMode === 'BOTH';
      return true;
    });
  }, [resolvedPackages, filterChip]);

  const openBookModal = (pkg: any) => {
    setSelectedPkgId(pkg.id);
    setModalStep('CONFIGURE');
    setIsModalOpen(true);
  };

  const handleProceedToCheckout = (overrideAddons?: { name: string; price: number }[]) => {
    if (!activePkg) return;
    if (!contactPhone.trim() || contactPhone.trim().length < 10) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (visitMode === 'HOME_VISIT' && !visitAddress.trim()) {
      setFormError('Please enter your doorstep home address for the groomer visit.');
      return;
    }
    if (vaccinationRequired && !vaccinationConfirmed) {
      setFormError('Please confirm that your pet has up-to-date anti-rabies vaccination.');
      return;
    }
    if (getSlotStatus(selectedSlotTime) !== 'Available') {
      setFormError('Selected time slot is no longer available. Please pick another slot.');
      return;
    }
    setFormError('');

    const finalAddons = overrideAddons !== undefined ? overrideAddons : selectedAddons;
    const finalAddonsTotal = finalAddons.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const pkgTitle = activePkg.name || activePkg.title || 'Pet Grooming Package';

    setSelectedService({
      id: activePkg.id,
      name: petType === 'BOTH'
        ? `${pkgTitle} (${dogCount} Dog • ${petSize} + ${catCount} Cat • ${catSize})`
        : `${pkgTitle} (${petType === 'CAT' ? 'Cat' : 'Dog'} • ${petSize})`,
      title: pkgTitle,
      price: baseBookingTotal,
      selectedListing: {
        ...activePkg,
        price: baseBookingTotal,
        addons: availableAddons,
      },
      merchant: venueName,
      merchantId,
      category,
      city,
      duration: sessionDuration,
      gstEnabled: Boolean(activePkg.gstEnabled ?? unitMeta.gstEnabled),
      gstPercentage: Number(activePkg.gstPercentage ?? unitMeta.gstPercentage ?? 0),
      metadata: {
        addons: availableAddons,
        selectedAddons: finalAddons,
        addonsCost: finalAddonsTotal,
        gstEnabled: Boolean(activePkg.gstEnabled ?? unitMeta.gstEnabled),
        gstPercentage: Number(activePkg.gstPercentage ?? unitMeta.gstPercentage ?? 0),
        petGrooming: {
          packageId: activePkg.id,
          packageName: pkgTitle,
          petType,
          petSize,
          petCount: totalPetCount,
          dogCount: petType === 'BOTH' ? dogCount : petType === 'DOG' ? petCount : 0,
          dogSize: petType !== 'CAT' ? petSize : undefined,
          catCount: petType === 'BOTH' ? catCount : petType === 'CAT' ? petCount : 0,
          catSize: petType === 'BOTH' ? catSize : petType === 'CAT' ? petSize : undefined,
          petName: petNameBreed.trim() || undefined,
          visitMode,
          visitAddress: visitMode === 'HOME_VISIT' ? visitAddress.trim() : undefined,
          homeVisitFee: homeVisitFee > 0 ? homeVisitFee : undefined,
          date: selectedDate,
          time: selectedSlotTime,
          duration: sessionDuration,
          contactPhone: contactPhone.trim(),
          vaccinationConfirmed,
          coatNotes: coatNotes.trim() || undefined,
          addons: finalAddons,
        },
      },
    });

    setSelectedSlot({
      date: selectedDate,
      time: `${selectedSlotTime} (${sessionDuration} mins)`,
    });

    setIsModalOpen(false);
    router.push('/booking/checkout');
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <div id="pet-grooming-booking-section" className="space-y-6">
      {/* Header + Filter Chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Select Your Pet Grooming Package
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Certified fear-free groomers • In-salon spa bays or doorstep home grooming.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'ALL', label: 'All Packages' },
            { id: 'DOG', label: 'Dogs' },
            { id: 'CAT', label: 'Cats' },
            { id: 'IN_SALON', label: 'In-Salon' },
            { id: 'HOME_VISIT', label: 'Home Visit' },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilterChip(chip.id as any)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                filterChip === chip.id
                  ? 'bg-[#033266] text-white border-[#033266] shadow-xs'
                  : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#033266]/40'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Package Cards */}
      {filteredPackages.length === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-slate-300 dark:border-white/15 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No grooming packages match this filter yet.
          </p>
          <button
            type="button"
            onClick={() => setFilterChip('ALL')}
            className="text-xs font-black text-[#FF5201] hover:underline cursor-pointer"
          >
            Show All Packages
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPackages.map((pkg) => {
            const m = pkg.metadata || {};
            const pricing = resolvePkgPricing(pkg);
            const pType = String(m.petType || 'DOG_AND_CAT').toUpperCase();
            const vMode = String(m.visitMode || 'BOTH').toUpperCase();
            const dur = Number(pkg.duration || m.sessionDuration || 60);
            const careSteps = String(m.careInclusions || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);
            const perks = String(pkg.equipmentAddons || m.equipmentAddons || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);
            const galleryList: string[] =
              Array.isArray(m.gallery) && m.gallery.length > 0
                ? m.gallery
                : Array.isArray(pkg.images) && pkg.images.length > 0
                  ? pkg.images
                  : pkg.imageUrl
                    ? [pkg.imageUrl]
                    : [DEFAULT_FALLBACK_PHOTO];
            const coverImg = galleryList[0] || DEFAULT_FALLBACK_PHOTO;

            return (
              <div
                key={pkg.id}
                onClick={() => {
                  setPreviewPkg(pkg);
                  setPreviewPhotoIdx(0);
                }}
                className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1624] p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-[#033266]/30 transition-all grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch cursor-pointer"
              >
                {/* Left: Photo + Title */}
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div
                    onClick={() => {
                      setPreviewPkg(pkg);
                      setPreviewPhotoIdx(0);
                    }}
                    className="relative h-44 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 cursor-pointer group"
                  >
                    <img
                      src={coverImg}
                      alt={pkg.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25" />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#033266]/90 text-white text-[10px] font-black uppercase tracking-wider">
                      {pType === 'DOG' ? 'DOGS ONLY' : pType === 'CAT' ? 'CATS ONLY' : 'DOGS & CATS'}
                    </span>
                    <span className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1.5">
                      <Camera size={11} /> View Details &amp; Photos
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
                    {pkg.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                        {pkg.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Middle: Perks, Specs & Care Steps */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/10 pt-3 lg:pt-0 lg:pl-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        <CheckCircle2 size={12} /> Instant Confirmation
                      </span>
                      {m.vaccinationRequired !== false && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                          <ShieldCheck size={12} /> Rabies Verified
                        </span>
                      )}
                    </div>

                    {perks.length > 0 && (
                      <div className="space-y-1">
                        {perks.slice(0, 3).map((pk: string, idx: number) => (
                          <div key={idx} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>{pk}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <PawPrint size={13} className="text-[#FF5201] shrink-0" />
                        <span>{pType === 'DOG' ? 'Dogs Only' : pType === 'CAT' ? 'Cats Only' : 'Dogs & Cats'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Building2 size={13} className="text-[#033266] dark:text-sky-400 shrink-0" />
                        <span>{vMode === 'HOME_VISIT' ? 'Home Visit' : vMode === 'BOTH' ? 'In-Salon & Home' : 'In-Salon Visit'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Clock size={13} className="text-slate-500 shrink-0" />
                        <span>{dur} Mins Session</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Scissors size={13} className="text-slate-500 shrink-0" />
                        <span>{Number(m.mediumFee || 0) > 0 ? 'Size Tiers Ready' : 'All Sizes'}</span>
                      </div>
                    </div>

                    {careSteps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {careSteps.slice(0, 5).map((step: string, i: number) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-bold"
                          >
                            ✓ {step}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewPkg(pkg);
                      setPreviewPhotoIdx(0);
                    }}
                    className="w-fit text-[11px] font-black text-[#033266] dark:text-[#FF5201] hover:underline cursor-pointer"
                  >
                    View Included Steps, Size Pricing &amp; Policy →
                  </button>
                </div>

                {/* Right: Price & CTA */}
                <div className="lg:col-span-3 flex flex-col justify-between space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/10 pt-3 lg:pt-0 lg:pl-5">
                  <div>
                    {pricing.hasOffer && (
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs text-slate-400 line-through font-bold">
                          ₹{pricing.std.toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black">
                          -{pricing.pct}%
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[#033266] dark:text-white">
                        ₹{pricing.effectiveBase.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">/ session</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Small / Base rate{Number(m.homeVisitFee || 0) > 0 ? ` • Home +₹${m.homeVisitFee}` : ''}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBookModal(pkg);
                      }}
                      className="mt-3 w-full py-3 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider shadow-md active:scale-[0.98] transition-all cursor-pointer"
                    >
                      BOOK GROOMING →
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
                    style={{ backgroundImage: `url("${coverImg}")` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-end p-2">
                      <span className="font-serif italic text-white text-[10px] font-bold leading-tight">
                        {pkg.bannerTagline || m.bannerTagline || 'Gentle Breed-Safe Pet Care & Spa'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Package Details Modal */}
      {previewPkg && (() => {
        const m = previewPkg.metadata || {};
        const pricing = resolvePkgPricing(previewPkg);
        const galleryList: string[] =
          Array.isArray(m.gallery) && m.gallery.length > 0
            ? m.gallery
            : Array.isArray(previewPkg.images) && previewPkg.images.length > 0
              ? previewPkg.images
              : previewPkg.imageUrl
                ? [previewPkg.imageUrl]
                : [DEFAULT_FALLBACK_PHOTO];
        const safeIdx = Math.min(previewPhotoIdx, galleryList.length - 1);
        const careSteps = String(m.careInclusions || '').split(',').map((s: string) => s.trim()).filter(Boolean);

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#0f1624] w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-white/10 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">{previewPkg.name}</h3>
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4">
                <div className="relative h-56 rounded-2xl overflow-hidden bg-slate-100">
                  <img src={galleryList[safeIdx]} alt={previewPkg.name} className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold">
                    Photo {safeIdx + 1} of {galleryList.length}
                  </span>
                </div>

                {previewPkg.description && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {previewPkg.description}
                  </p>
                )}

                {/* Size Pricing Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                  {[
                    { label: 'Small', amt: pricing.effectiveBase },
                    { label: 'Medium', amt: pricing.effectiveBase + Number(m.mediumFee || 0) },
                    { label: 'Large', amt: pricing.effectiveBase + Number(m.largeFee || 0) },
                    { label: 'Giant', amt: pricing.effectiveBase + Number(m.giantFee || 0) },
                    { label: 'Home Fee', amt: Number(m.homeVisitFee || 0), prefix: '+' },
                  ].map((tier) => (
                    <div key={tier.label} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">{tier.label}</span>
                      <span className="text-sm font-black text-[#033266] dark:text-white">
                        {tier.prefix || ''}₹{tier.amt.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-500/20 space-y-1">
                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase block">
                      ✓ Included Grooming Steps
                    </span>
                    <p className="text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                      {careSteps.length > 0 ? careSteps.join(', ') : 'Bath, blow-dry, nail trim, ear cleaning & coat brush.'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-500/20 space-y-1">
                    <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase flex items-center gap-1">
                      <AlertCircle size={11} /> Coat &amp; Safety Policy
                    </span>
                    <p className="text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                      {m.coatRules || 'Up-to-date anti-rabies vaccination required for salon and home visits.'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewPkg;
                    setPreviewPkg(null);
                    openBookModal(target);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#033266] hover:bg-[#02244a] text-white text-xs font-black uppercase cursor-pointer"
                >
                  BOOK GROOMING →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2-Step Booking Modal */}
      {isModalOpen && activePkg && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-[#0f1624] w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden max-h-[88vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 text-[#033266] dark:text-sky-300 text-[10px] font-black uppercase tracking-wider">
                  {modalStep === 'CONFIGURE' ? 'Configure Pet & Grooming Slot' : 'Optional Pet Care Add-ons'}
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1">
                  {activePkg.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {modalStep === 'CONFIGURE' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!contactPhone.trim() || contactPhone.trim().length < 10) {
                    setFormError('Please enter a valid 10-digit mobile number.');
                    return;
                  }
                  if (visitMode === 'HOME_VISIT' && !visitAddress.trim()) {
                    setFormError('Please enter your doorstep home address for the groomer visit.');
                    return;
                  }
                  if (vaccinationRequired && !vaccinationConfirmed) {
                    setFormError('Please confirm that your pet has up-to-date anti-rabies vaccination.');
                    return;
                  }
                  setFormError('');
                  if (availableAddons.length > 0) {
                    setModalStep('ADDONS');
                  } else {
                    handleProceedToCheckout([]);
                  }
                }}
                className="flex flex-col flex-1 min-h-0"
              >
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* 1. Pet Type, Pet Count & Pet Size */}
                <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {(['DOG', 'CAT', 'BOTH'] as PetType[]).map((pt) => {
                        const hidden =
                          (allowedPetType === 'DOG' && pt !== 'DOG') ||
                          (allowedPetType === 'CAT' && pt !== 'CAT') ||
                          (pt === 'BOTH' && maxPetsLimit < 2);
                        if (hidden) return null;
                        return (
                          <button
                            key={pt}
                            type="button"
                            onClick={() => setPetType(pt)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-black border transition-all cursor-pointer ${
                              petType === pt
                                ? 'bg-[#033266] text-white border-[#033266]'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {pt === 'DOG' ? 'Dog' : pt === 'CAT' ? 'Cat' : 'Dog & Cat'}
                          </button>
                        );
                      })}
                    </div>

                    {petType !== 'BOTH' && (
                      <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-1">
                        <button
                          type="button"
                          disabled={petCount <= 1}
                          onClick={() => setPetCount((c) => Math.max(1, c - 1))}
                          className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="min-w-[66px] text-center text-xs font-black text-[#033266] dark:text-white">
                          {petCount} {petCount === 1 ? 'Pet' : 'Pets'}
                        </span>
                        <button
                          type="button"
                          disabled={petCount >= maxPetsLimit}
                          onClick={() => setPetCount((c) => Math.min(maxPetsLimit, c + 1))}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {petType === 'BOTH' ? (
                    <div className="space-y-2.5">
                      {/* Dog Count & Size */}
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900 dark:text-white">Dogs</span>
                          <div className="flex items-center gap-1.5">
                            <button type="button" disabled={dogCount <= 1} onClick={() => setDogCount((c) => Math.max(1, c - 1))} className="w-6 h-6 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"><Minus size={12} /></button>
                            <span className="min-w-[44px] text-center text-xs font-black">{dogCount} {dogCount === 1 ? 'Dog' : 'Dogs'}</span>
                            <button type="button" disabled={dogCount + catCount >= maxPetsLimit} onClick={() => setDogCount((c) => (c + catCount < maxPetsLimit ? c + 1 : c))} className="w-6 h-6 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"><Plus size={12} /></button>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['SMALL', 'MEDIUM', 'LARGE', 'GIANT'] as PetSize[]).map((sz) => {
                            const fee = getSizeFee(sz);
                            return (
                              <button
                                key={`dog-${sz}`}
                                type="button"
                                onClick={() => setPetSize(sz)}
                                className={`py-1.5 px-2 rounded-lg border text-center cursor-pointer ${
                                  petSize === sz
                                    ? 'border-[#033266] bg-[#033266]/10 text-[#033266] dark:text-white font-black'
                                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-bold'
                                }`}
                              >
                                <span className="text-[11px] block capitalize">{sz.toLowerCase()}</span>
                                <span className="text-[9px] text-[#FF5201] block">{fee > 0 ? `+₹${fee}` : 'Base'}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Cat Count & Size */}
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900 dark:text-white">Cats</span>
                          <div className="flex items-center gap-1.5">
                            <button type="button" disabled={catCount <= 1} onClick={() => setCatCount((c) => Math.max(1, c - 1))} className="w-6 h-6 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"><Minus size={12} /></button>
                            <span className="min-w-[44px] text-center text-xs font-black">{catCount} {catCount === 1 ? 'Cat' : 'Cats'}</span>
                            <button type="button" disabled={dogCount + catCount >= maxPetsLimit} onClick={() => setCatCount((c) => (dogCount + c < maxPetsLimit ? c + 1 : c))} className="w-6 h-6 rounded-lg flex items-center justify-center bg-[#033266] text-white disabled:opacity-40 cursor-pointer"><Plus size={12} /></button>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['SMALL', 'MEDIUM', 'LARGE', 'GIANT'] as PetSize[]).map((sz) => {
                            const fee = getSizeFee(sz);
                            return (
                              <button
                                key={`cat-${sz}`}
                                type="button"
                                onClick={() => setCatSize(sz)}
                                className={`py-1.5 px-2 rounded-lg border text-center cursor-pointer ${
                                  catSize === sz
                                    ? 'border-[#033266] bg-[#033266]/10 text-[#033266] dark:text-white font-black'
                                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-bold'
                                }`}
                              >
                                <span className="text-[11px] block capitalize">{sz.toLowerCase()}</span>
                                <span className="text-[9px] text-[#FF5201] block">{fee > 0 ? `+₹${fee}` : 'Base'}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1.5">
                        Select Pet Size / Coat Tier
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {([
                          { id: 'SMALL', label: 'Small', sub: '< 10 kg', extra: 0 },
                          { id: 'MEDIUM', label: 'Medium', sub: '10–20 kg', extra: Number(unitMeta.mediumFee || 0) },
                          { id: 'LARGE', label: 'Large', sub: '20–35 kg', extra: Number(unitMeta.largeFee || 0) },
                          { id: 'GIANT', label: 'Giant', sub: '35+ kg', extra: Number(unitMeta.giantFee || 0) },
                        ] as { id: PetSize; label: string; sub: string; extra: number }[]).map((sz) => (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => setPetSize(sz.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              petSize === sz.id
                                ? 'border-[#033266] bg-[#033266]/5 dark:bg-white/10 ring-1 ring-[#033266]'
                                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800'
                            }`}
                          >
                            <span className="text-xs font-black text-slate-900 dark:text-white block">{sz.label}</span>
                            <span className="text-[10px] text-slate-400 block">{sz.sub}</span>
                            <span className="text-[10px] font-black text-[#FF5201] block mt-0.5">
                              {sz.extra > 0 ? `+₹${sz.extra}` : 'Base Rate'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Visit Mode (In-Salon vs Home Visit) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['IN_SALON', 'HOME_VISIT'] as VisitMode[]).map((vm) => {
                    const hidden = (allowedVisitMode === 'IN_SALON' && vm === 'HOME_VISIT') || (allowedVisitMode === 'HOME_VISIT' && vm === 'IN_SALON');
                    if (hidden) return null;
                    const fee = vm === 'HOME_VISIT' ? Number(unitMeta.homeVisitFee || 0) : 0;
                    return (
                      <button
                        key={vm}
                        type="button"
                        onClick={() => setVisitMode(vm)}
                        className={`p-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          visitMode === vm
                            ? 'border-[#033266] bg-[#033266]/5 ring-1 ring-[#033266]'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {vm === 'HOME_VISIT' ? <Home size={16} className="text-[#FF5201]" /> : <Building2 size={16} className="text-[#033266]" />}
                          <div>
                            <span className="text-xs font-black text-slate-900 dark:text-white block">
                              {vm === 'HOME_VISIT' ? 'Doorstep Home Visit' : 'In-Salon Spa Visit'}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {vm === 'HOME_VISIT' ? 'Groomer visits your home' : `Visit ${venueName}`}
                            </span>
                          </div>
                        </div>
                        <span className="text-[11px] font-black text-[#FF5201]">
                          {fee > 0 ? `+₹${fee}` : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {visitMode === 'HOME_VISIT' && (
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                      <MapPin size={13} /> Doorstep Home Address *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Flat / House No., Street, Landmark"
                      value={visitAddress}
                      onChange={(e) => setVisitAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                )}

                {/* 3. Date & Time Slot (Synced with Manage Slots) */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-3 relative">
                    <span className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Calendar size={14} className="text-[#FF5201]" /> Select Date &amp; Grooming Slot
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCalendar((v) => !v)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{selectedDate}</span>
                      <ChevronDown size={13} />
                    </button>

                    {showCalendar && (
                      <div className="absolute right-0 top-10 z-30 w-72 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl">
                        <div className="flex items-center justify-between mb-2">
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <span className="text-xs font-black">
                            {monthNames[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d}>{d}</span>)}
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() }).map((_, i) => (
                            <span key={`empty-${i}`} />
                          ))}
                          {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() }).map((_, idx) => {
                            const dayNum = idx + 1;
                            const iso = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                            const isPast = iso < todayStr;
                            const isSel = iso === selectedDate;
                            return (
                              <button
                                key={iso}
                                type="button"
                                disabled={isPast}
                                onClick={() => {
                                  setSelectedDate(iso);
                                  setShowCalendar(false);
                                }}
                                className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  isSel
                                    ? 'bg-[#FF5201] text-white'
                                    : isPast
                                      ? 'text-slate-300 cursor-not-allowed'
                                      : 'hover:bg-slate-100 dark:hover:bg-white/10'
                                }`}
                              >
                                {dayNum}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Shift Tabs */}
                  <div className="flex items-center gap-2">
                    {(['MORNING', 'AFTERNOON', 'EVENING'] as const).map((sh) => (
                      <button
                        key={sh}
                        type="button"
                        onClick={() => setSelectedShift(sh)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                          selectedShift === sh
                            ? 'bg-[#033266] text-white'
                            : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sh === 'MORNING' ? 'Morning' : sh === 'AFTERNOON' ? 'Afternoon' : 'Evening'}
                      </button>
                    ))}
                  </div>

                  {/* Time Chips */}
                  <div className="flex flex-wrap gap-2">
                    {dynamicSlots
                      .filter((s) => s.shift === selectedShift)
                      .map((s) => {
                        const status = getSlotStatus(s.time);
                        const isAvail = status === 'Available';
                        const isSel = selectedSlotTime === s.time;
                        return (
                          <button
                            key={s.time}
                            type="button"
                            disabled={!isAvail}
                            onClick={() => setSelectedSlotTime(s.time)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                              !isAvail
                                ? 'bg-slate-100 dark:bg-white/5 text-slate-400 border-slate-200 dark:border-white/5 cursor-not-allowed line-through'
                                : isSel
                                  ? 'bg-[#FF5201] text-white border-[#FF5201] cursor-pointer shadow-xs'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#FF5201] cursor-pointer'
                            }`}
                            title={status !== 'Available' ? status : 'Available'}
                          >
                            {s.time}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* 4. Pet Name/Breed, Mobile & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block mb-1">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      placeholder="e.g. 9876543210"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block mb-1">
                      Pet Name &amp; Breed
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Bruno • Golden Retriever"
                      value={petNameBreed}
                      onChange={(e) => setPetNameBreed(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-black text-slate-600 dark:text-slate-300 block mb-1">
                      Coat / Behavior Notes
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sensitive ears, mild matting"
                      value={coatNotes}
                      onChange={(e) => setCoatNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                </div>

                {vaccinationRequired && (
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-500/20 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vaccinationConfirmed}
                      onChange={(e) => setVaccinationConfirmed(e.target.checked)}
                      className="w-4 h-4 accent-[#033266]"
                    />
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      I confirm my pet has up-to-date anti-rabies vaccination.
                    </span>
                  </label>
                )}

                </div>

                {/* Pinned Static Footer */}
                <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-100 dark:border-white/10 bg-white dark:bg-[#0f1624] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Base Total</span>
                    <span className="text-xl font-black text-[#033266] dark:text-white">
                      ₹{baseBookingTotal.toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                  >
                    {availableAddons.length > 0 ? 'Next: Pet Care Add-ons →' : 'Proceed to Checkout →'}
                  </button>
                </div>
              </form>
            ) : (
              /* Step 2: Optional Pet Care Add-ons */
              <div className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enhance your pet&apos;s grooming session with optional treatments (leave unchecked to skip):
                </p>
                <div className="space-y-2.5">
                  {availableAddons.map((addon) => {
                    const isChecked = selectedAddons.some((a) => a.name === addon.name);
                    return (
                      <label
                        key={addon.name}
                        className={`flex items-center justify-between p-3.5 rounded-2xl border cursor-pointer transition-all ${
                          isChecked
                            ? 'border-[#033266] bg-[#033266]/5 ring-1 ring-[#033266]'
                            : 'border-slate-200 dark:border-white/10 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setSelectedAddons((prev) =>
                                isChecked ? prev.filter((a) => a.name !== addon.name) : [...prev, addon]
                              );
                            }}
                            className="w-4 h-4 accent-[#033266]"
                          />
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {addon.name}
                          </span>
                        </div>
                        <span className="text-xs font-black text-[#FF5201]">
                          +₹{Number(addon.price || 0).toLocaleString()}
                        </span>
                      </label>
                    );
                  })}
                </div>

                </div>

                {/* Pinned Static Footer */}
                <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-100 dark:border-white/10 bg-white dark:bg-[#0f1624] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Final Total</span>
                    <span className="text-xl font-black text-[#033266] dark:text-white">
                      ₹{finalTotal.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalStep('CONFIGURE')}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold cursor-pointer"
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProceedToCheckout()}
                      className="px-6 py-3 rounded-2xl bg-[#033266] hover:bg-[#02244a] text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                    >
                      Proceed to Checkout →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

