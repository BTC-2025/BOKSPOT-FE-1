'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bike,
  Calendar,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Speaker,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

interface RentalAddon {
  id: string;
  name: string;
  price: number;
  pricingType?: 'per_day' | 'flat';
  stockType?: 'REUSABLE' | 'CONSUMABLE' | 'UNLIMITED';
  maxStock?: number;
  currentStock?: number;
}

export interface RentalListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  rentalMeta?: {
    rentalKind?: 'cycle' | 'sports-bike' | 'bike-rental' | 'car-rental' | 'camera' | 'sound-system' | 'event-equip' | 'vehicle';
    brandModel?: string;
    stockUnits?: number;
    minOrderQty?: number;
    cycleType?: string;
    frameSize?: string;
    gearCount?: string;
    engineCc?: string;
    bikeType?: string;
    carBodyType?: string;
    transmission?: string;
    fuelType?: string;
    seatingCapacity?: string;
    fastagIncluded?: boolean;
    kmLimitPerDay?: number;
    extraKmRate?: number;
    fuelPolicy?: string;
    cameraMount?: string;
    sensorFormat?: string;
    audioWattage?: string;
    micCount?: string;
    eventUnitLabel?: string;
    dimensions?: string;
    customSpecs?: { label: string; value: string }[];
    cycleVariants?: { cycleType: string; frameSize: string; gearCount: string }[];
    billingMode?: 'hourly_and_daily' | 'daily_only';
    hourlyRate?: number;
    dailyRate?: number;
    weekendRate?: number;
    securityDeposit?: number;
    depositMode?: 'per_unit' | 'per_booking';
    minDurationDays?: number;
    maxDurationDays?: number;
    lateFeePerHour?: number;
    includedKit?: string[];
    addons?: RentalAddon[];
    handoverModes?: ('hub_pickup' | 'delivery')[];
    pickupTimeSlots?: string[];
    deliveryFee?: number;
    operatorAvailable?: boolean;
    operatorFee?: number;
    kycRequirement?: 'driving_license' | 'govt_id' | 'govt_id_or_student' | 'custom';
    customKycText?: string;
    damageWaiverAvailable?: boolean;
    damageWaiverFee?: number;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    gstPercent?: number;
    gstInclusive?: boolean;
  };
}

function getRentalKindFromCategory(cat?: string, metaKind?: string) {
  if (metaKind) return metaKind;
  const s = (cat || '').toLowerCase();
  if (s.includes('cycle')) return 'cycle';
  if (s.includes('sports-bike') || s.includes('sports bike')) return 'sports-bike';
  if (s.includes('car-rental') || s.includes('car rental') || s.includes('self-drive')) return 'car-rental';
  if (s.includes('bike-rental') || s.includes('bike rental') || s.includes('bike')) return 'bike-rental';
  if (s.includes('camera')) return 'camera';
  if (s.includes('sound')) return 'sound-system';
  if (s.includes('event')) return 'event-equip';
  return 'vehicle';
}

function getRentalHeader(kind: string) {
  switch (kind) {
    case 'cycle':
      return { title: 'Select Cycle & Duration', badge: 'CYCLE RENTAL', icon: <Bike className="h-5 w-5 text-[#ff6325]" /> };
    case 'sports-bike':
      return { title: 'Select Sports Bike & Package', badge: 'SPORTS BIKE RENTAL', icon: <Bike className="h-5 w-5 text-[#ff6325]" /> };
    case 'bike-rental':
      return { title: 'Select Bike or Scooter', badge: 'BIKE & SCOOTER RENTAL', icon: <Bike className="h-5 w-5 text-[#ff6325]" /> };
    case 'car-rental':
      return { title: 'Select Self-Drive Car', badge: 'SELF-DRIVE CAR RENTAL', icon: <Car className="h-5 w-5 text-[#ff6325]" /> };
    case 'camera':
      return { title: 'Select Camera Gear & Lenses', badge: 'CAMERA RENTAL', icon: <Camera className="h-5 w-5 text-[#ff6325]" /> };
    case 'sound-system':
      return { title: 'Select Sound System & Setup', badge: 'SOUND SYSTEM RENTAL', icon: <Speaker className="h-5 w-5 text-[#ff6325]" /> };
    case 'event-equip':
      return { title: 'Select Event Equipment & Qty', badge: 'EVENT EQUIPMENT', icon: <Package className="h-5 w-5 text-[#ff6325]" /> };
    default:
      return { title: 'Select Vehicle / Gear', badge: 'ASSET RENTAL', icon: <Truck className="h-5 w-5 text-[#ff6325]" /> };
  }
}

function BokspotDatePicker({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const parsed = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(parsed.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed.getMonth());

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayIso = new Date().toISOString().split('T')[0];

  const displayLabel = useMemo(() => {
    if (!value) return 'Select Date';
    const [y, m, d] = value.split('-');
    return y && m && d ? `${d}-${m}-${y}` : value;
  }, [value]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:border-[#ff6325]"
      >
        <span>{displayLabel}</span>
        <Calendar className="h-4 w-4 text-[#ff6325]" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else setViewMonth((m) => m - 1);
              }}
              className="rounded-lg p-1 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else setViewMonth((m) => m + 1);
              }}
              className="rounded-lg p-1 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isPast = iso < todayIso;
              const selected = iso === value;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={isPast}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-8 w-8 rounded-lg font-bold transition-all ${
                    selected
                      ? 'bg-[#ff6325] text-white'
                      : isPast
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-orange-50'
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

function BokspotSelectPicker<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (val: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? String(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 hover:border-[#ff6325]"
      >
        <span>{currentLabel}</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180 text-[#ff6325]' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors ${
                  active
                    ? 'bg-orange-50 text-[#ff6325]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 text-[#ff6325]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function RentalBookingFlow({
  listings,
  selectedDate,
  merchantId,
  venueName,
  category,
  city,
  address,
}: {
  listings: RentalListingItem[];
  selectedDate: string;
  merchantId: string;
  venueName: string;
  category?: string;
  city?: string;
  address?: string;
}) {
  const router = useRouter();
  const { setSelectedService, checkIn, checkOut, guests } = useBookingFlowStore() as any;

  const [bookingItem, setBookingItem] = useState<RentalListingItem | null>(null);
  const [pickupDate, setPickupDate] = useState(selectedDate || new Date().toISOString().split('T')[0]);
  const [durationMode, setDurationMode] = useState<'daily' | 'hourly'>('daily');
  const [days, setDays] = useState(1);
  const [hours, setHours] = useState(4);
  const [qty, setQty] = useState(1);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [handoverMode, setHandoverMode] = useState<'hub_pickup' | 'delivery'>('hub_pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [includeOperator, setIncludeOperator] = useState(false);
  const [includeDamageWaiver, setIncludeDamageWaiver] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [pickupTime, setPickupTime] = useState('10:00 AM');
  const [kycDocNumber, setKycDocNumber] = useState('');
  const [kycDocFileName, setKycDocFileName] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [formError, setFormError] = useState('');

  const primaryKind = getRentalKindFromCategory(category, listings[0]?.rentalMeta?.rentalKind);
  const headerInfo = getRentalHeader(primaryKind);

  const openGearModal = (item: RentalListingItem) => {
    const m = item.rentalMeta || {};
    const minQ = Math.max(1, Number(m.minOrderQty ?? 1));
    const maxQ = Math.max(minQ, Number(m.stockUnits ?? 100));
    const minD = Math.max(1, Number(m.minDurationDays ?? 1));
    const maxD = Math.max(minD, Number(m.maxDurationDays ?? 30));

    let syncedDays = minD;
    if (checkIn && checkOut) {
      const diff = Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24));
      if (diff >= 1) syncedDays = Math.min(maxD, Math.max(minD, diff));
    }
    const syncedQty = Math.min(maxQ, Math.max(minQ, Number(guests?.adults || 1)));

    setBookingItem(item);
    setPickupDate(checkIn || selectedDate || new Date().toISOString().split('T')[0]);
    setDurationMode('daily');
    setDays(syncedDays);
    setHours(4);
    setQty(syncedQty);
    setAddonQty({});
    setHandoverMode(m.handoverModes?.includes('hub_pickup') ? 'hub_pickup' : 'delivery');
    setDeliveryAddress('');
    setIncludeOperator(false);
    setIncludeDamageWaiver(false);
    setSelectedVariantIdx(0);
    setPickupTime(
      Array.isArray(m.pickupTimeSlots) && m.pickupTimeSlots.length > 0
        ? m.pickupTimeSlots[0]
        : '10:00 AM'
    );
    setKycDocNumber('');
    setKycDocFileName('');
    setAgreedTerms(true);
    setFormError('');
  };

  const pricing = useMemo(() => {
    if (!bookingItem) {
      return {
        rentalBase: 0,
        addonsTotal: 0,
        deliveryTotal: 0,
        operatorTotal: 0,
        waiverTotal: 0,
        taxableSubtotal: 0,
        gstAmount: 0,
        depositTotal: 0,
        grandTotal: 0,
      };
    }
    const m = bookingItem.rentalMeta || {};
    const pickupDay = pickupDate ? new Date(`${pickupDate}T00:00:00`).getDay() : -1;
    const isWeekendPickup = pickupDay === 0 || pickupDay === 6;
    const baseDaily = Number(m.dailyRate ?? bookingItem.basePrice ?? bookingItem.price ?? 499);
    const dailyRate = isWeekendPickup && Number(m.weekendRate) > 0 ? Number(m.weekendRate) : baseDaily;
    const hourlyRate = Number(m.hourlyRate ?? 0);
    const effectiveDays = durationMode === 'hourly' ? 1 : days;

    const rentalBase =
      durationMode === 'hourly' && hourlyRate > 0
        ? hourlyRate * hours * qty
        : dailyRate * days * qty;

    const addonsTotal = (m.addons || []).reduce((sum, a) => {
      const q = addonQty[a.id] || 0;
      if (q <= 0) return sum;
      const mult = a.pricingType === 'flat' ? 1 : effectiveDays;
      return sum + Number(a.price) * q * mult;
    }, 0);

    const deliveryTotal = handoverMode === 'delivery' ? Number(m.deliveryFee ?? 199) : 0;
    const operatorTotal = includeOperator && m.operatorAvailable ? Number(m.operatorFee ?? 1200) * effectiveDays : 0;
    const waiverTotal = includeDamageWaiver && m.damageWaiverAvailable ? Number(m.damageWaiverFee ?? 199) * effectiveDays * qty : 0;

    const taxableSubtotal = rentalBase + addonsTotal + deliveryTotal + operatorTotal + waiverTotal;
    const gstRate = Number(m.gstPercent ?? 18);
    const gstAmount = m.gstInclusive || gstRate <= 0 ? 0 : Math.round((taxableSubtotal * gstRate) / 100);
    const kind = getRentalKindFromCategory(category, m.rentalKind);
    const unitDeposit = Number(m.securityDeposit ?? 0);
    const isPerUnitDeposit =
      m.depositMode ? m.depositMode === 'per_unit' : !['sound-system', 'event-equip'].includes(kind);
    const depositTotal = isPerUnitDeposit ? unitDeposit * qty : unitDeposit;

    return {
      rentalBase,
      addonsTotal,
      deliveryTotal,
      operatorTotal,
      waiverTotal,
      taxableSubtotal,
      gstAmount,
      depositTotal,
      grandTotal: taxableSubtotal + gstAmount + depositTotal,
    };
  }, [bookingItem, durationMode, days, hours, qty, addonQty, handoverMode, includeOperator, includeDamageWaiver]);

  const handleCheckout = () => {
    if (!bookingItem) return;
    setFormError('');
    if (handoverMode === 'delivery' && deliveryAddress.trim().length < 5) {
      setFormError('Please enter a valid delivery / venue address.');
      return;
    }
    if (!kycDocFileName && kycDocNumber.trim().length < 4) {
      setFormError('Mandatory KYC required: please upload your ID proof or enter a valid ID/DL number.');
      return;
    }
    if (!agreedTerms) {
      setFormError('Please accept the rental damage & late return terms to continue.');
      return;
    }
    const m = bookingItem.rentalMeta || {};
    const effectiveDays = durationMode === 'hourly' ? 1 : days;
    const kind = getRentalKindFromCategory(category, m.rentalKind);

    const selectedAddonsList = (m.addons || [])
      .filter((a) => (addonQty[a.id] || 0) > 0)
      .map((a) => ({
        name: `${a.name} × ${addonQty[a.id]}`,
        price: Number(a.price) * (addonQty[a.id] || 0) * (a.pricingType === 'flat' ? 1 : effectiveDays),
        qty: addonQty[a.id] || 0,
      }));

    if (pricing.deliveryTotal > 0) {
      selectedAddonsList.push({ name: 'Doorstep / Venue Delivery', price: pricing.deliveryTotal, qty: 1 });
    }
    if (pricing.operatorTotal > 0) {
      const opLabel =
        kind === 'camera'
          ? 'Camera Assistant / Technician'
          : kind === 'sound-system'
          ? 'Sound Operator / Technician'
          : kind === 'event-equip'
          ? 'Setup & Teardown Crew'
          : kind === 'car-rental'
          ? 'Chauffeur / Driver Assist'
          : 'Support Crew / Rider Assist';
      selectedAddonsList.push({ name: opLabel, price: pricing.operatorTotal, qty: 1 });
    }
    if (pricing.waiverTotal > 0) {
      selectedAddonsList.push({ name: 'Damage Waiver Protection', price: pricing.waiverTotal, qty: 1 });
    }
    if (pricing.depositTotal > 0) {
      selectedAddonsList.push({ name: 'Refundable Security Deposit (0% GST)', price: pricing.depositTotal, qty: 1 });
    }

    const durationLabel =
      durationMode === 'hourly'
        ? `${hours} Hr${hours > 1 ? 's' : ''} • ${qty} Unit${qty > 1 ? 's' : ''}`
        : `${days} Day${days > 1 ? 's' : ''} • ${qty} Unit${qty > 1 ? 's' : ''}`;

    setSelectedService({
      id: bookingItem.id,
      merchantId,
      merchant: venueName,
      venueName,
      name: bookingItem.name,
      category: headerInfo.badge,
      price: pricing.taxableSubtotal + pricing.depositTotal,
      basePrice: pricing.rentalBase,
      imageUrl: bookingItem.imageUrl,
      metadata: {
        ...m,
        rentalBooking: {
          rentalKind: kind,
          durationMode,
          days: durationMode === 'daily' ? days : 0,
          hours: durationMode === 'hourly' ? hours : 0,
          qty,
          pickupDate,
          pickupTime,
          handoverMode,
          deliveryAddress: handoverMode === 'delivery' ? deliveryAddress : undefined,
          includeOperator,
          includeDamageWaiver,
          securityDeposit: pricing.depositTotal,
          taxableSubtotal: pricing.taxableSubtotal,
          kycRequirement: m.kycRequirement || 'govt_id',
          customKycText: m.customKycText || '',
          kycDocNumber: kycDocNumber.trim() || undefined,
          kycDocFileName: kycDocFileName || undefined,
          selectedVariant:
            kind === 'cycle' && Array.isArray(m.cycleVariants) && m.cycleVariants[selectedVariantIdx]
              ? m.cycleVariants[selectedVariantIdx]
              : undefined,
          lateFeePerHour: m.lateFeePerHour,
        },
        visitDate: pickupDate,
        date: pickupDate,
        guestCount: qty,
        selectedSlot: `${pickupTime} • ${durationLabel} • ${handoverMode === 'delivery' ? 'Delivery' : 'Hub Pickup'}`,
        addons: selectedAddonsList,
        studioBooking: { addons: selectedAddonsList },
        gstAmount: pricing.gstAmount,
        totalAmount: pricing.grandTotal,
      },
    } as any);

    useBookingFlowStore.setState({
      selectedDate: pickupDate,
      selectedSlot: {
        id: `rental-slot-${Date.now()}`,
        date: pickupDate,
        time: `${pickupTime} • ${durationLabel} • ${handoverMode === 'delivery' ? 'Delivery' : 'Hub Pickup'}`,
        timeStr: `${pickupTime} • ${durationLabel} • ${handoverMode === 'delivery' ? 'Delivery' : 'Hub Pickup'}`,
        available: true,
      },
      selectedAddons: selectedAddonsList,
      guests: { adults: qty, children: 0, rooms: 1 },
    } as any);

    router.push('/booking/checkout');
  };

  if (!listings || listings.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-bold text-slate-700">No rental gear listed yet for this vendor.</p>
        <p className="mt-1 text-xs text-slate-500">Vendor can publish gear inventory from BOKSPOT Business.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#ff6325]">
            <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
            VERIFIED RENTAL INVENTORY
          </span>
          <h2 className="mt-0.5 flex items-center gap-2 text-2xl font-black text-slate-900">
            {headerInfo.icon}
            {headerInfo.title}
          </h2>
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
          🛡️ 100% Refundable Security Deposit
        </span>
      </div>

      {/* Gear Cards */}
      <div className="space-y-4">
        {listings.map((item) => {
          const m = item.rentalMeta || {};
          const kind = getRentalKindFromCategory(category, m.rentalKind);
          const dailyRate = Number(m.dailyRate ?? item.basePrice ?? item.price ?? 499);
          const hourlyRate = Number(m.hourlyRate ?? 0);
          const stock = Number(m.stockUnits ?? 5);

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#ff6325]/40 lg:flex-row lg:items-center"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:w-44">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-orange-50 to-slate-100 text-[#ff6325]">
                      {getRentalHeader(kind).icon}
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-lg bg-slate-900/85 px-2 py-0.5 text-[10px] font-black text-white">
                    {stock} IN STOCK
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-black text-[#ff6325]">
                      {getRentalHeader(kind).badge}
                    </span>
                    {m.brandModel && (
                      <span className="text-xs font-bold text-slate-500">{m.brandModel}</span>
                    )}
                  </div>

                  <h3 className="text-lg font-extrabold text-slate-900">{item.name}</h3>
                  {item.description && (
                    <p className="max-w-xl text-xs text-slate-500 line-clamp-2">{item.description}</p>
                  )}

                  {/* Dynamic Spec Pills */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {kind === 'cycle' && (m.cycleVariants && m.cycleVariants.length > 0 ? (
                      m.cycleVariants.map((v, i) => (
                        <span key={`cv-${i}`} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                          {v.cycleType} • {v.frameSize} • {v.gearCount}
                        </span>
                      ))
                    ) : m.cycleType ? (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {m.cycleType} • {m.frameSize || 'M'} • {m.gearCount || '21-Speed'}
                      </span>
                    ) : null)}
                    {(kind === 'sports-bike' || kind === 'bike-rental' || kind === 'vehicle') && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {m.bikeType ? `${m.bikeType} • ` : ''}{m.engineCc || '110cc'} • {m.kmLimitPerDay ?? 150} km/day • {m.fuelPolicy || 'Full-to-Full'}
                      </span>
                    )}
                    {kind === 'car-rental' && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {m.transmission || 'Automatic'} • {m.fuelType || 'Petrol'} • {m.seatingCapacity || '5-Seater'} • {m.kmLimitPerDay === 0 ? 'Unlimited KM' : `${m.kmLimitPerDay ?? 250} km/day`}{m.fastagIncluded ? ' • FASTag' : ''}
                      </span>
                    )}
                    {kind === 'camera' && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {m.cameraMount || 'Mirrorless'} • {m.sensorFormat || 'Full Frame'}
                      </span>
                    )}
                    {kind === 'sound-system' && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {m.audioWattage || '2000W PA'} • {m.micCount || '2 Mics'}
                      </span>
                    )}
                    {kind === 'event-equip' && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        Min {m.minOrderQty || 1} units • {m.dimensions || 'Event Grade'}
                      </span>
                    )}
                    {m.securityDeposit !== undefined && (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        Deposit: ₹{m.securityDeposit}{(m.depositMode ? m.depositMode === 'per_unit' : !['sound-system', 'event-equip'].includes(kind)) ? '/unit' : ''} (Refundable)
                      </span>
                    )}
                    {Array.isArray(m.handoverModes) && m.handoverModes.length > 0 && (
                      <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700">
                        {m.handoverModes.includes('delivery') && m.handoverModes.includes('hub_pickup')
                          ? 'Pickup / Delivery'
                          : m.handoverModes.includes('delivery')
                          ? 'Venue Delivery'
                          : 'Hub Pickup'}
                      </span>
                    )}
                    {m.kycRequirement && (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        🪪{' '}
                        {m.kycRequirement === 'driving_license'
                          ? 'DL Required'
                          : m.kycRequirement === 'govt_id_or_student'
                          ? 'Aadhaar / Student ID'
                          : m.kycRequirement === 'custom'
                          ? m.customKycText || 'Custom KYC'
                          : 'Govt ID'}
                      </span>
                    )}
                    {Array.isArray(m.includedKit) && m.includedKit.length > 0 && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                        ✓ {m.includedKit.length} Kit Items Included
                      </span>
                    )}
                    {Array.isArray(m.customSpecs) &&
                      m.customSpecs.map((sp, i) => (
                        <span key={i} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                          {sp.label}: {sp.value}
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-slate-100 pt-4 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                <div className="text-left lg:text-right">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    RENTAL RATE
                  </span>
                  <div className="flex items-baseline gap-1 lg:justify-end">
                    <span className="text-2xl font-black text-slate-900">₹{dailyRate}</span>
                    <span className="text-xs font-semibold text-slate-500">/ day</span>
                  </div>
                  {m.billingMode !== 'daily_only' && hourlyRate > 0 && (
                    <span className="block text-[11px] font-bold text-[#ff6325]">
                      or ₹{hourlyRate} / hr
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openGearModal(item)}
                  className="rounded-2xl bg-slate-900 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm transition-all hover:bg-[#ff6325]"
                >
                  SELECT GEAR →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Booking Modal */}
      {bookingItem && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-black text-[#ff6325]">
                  {getRentalHeader(getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind)).badge}
                </span>
                <h3 className="mt-1 text-xl font-black text-slate-900">{bookingItem.name}</h3>
                <p className="text-xs text-slate-500">
                  {bookingItem.rentalMeta?.brandModel || venueName} • {bookingItem.rentalMeta?.stockUnits ?? 5} units available
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingItem(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Duration & Pickup Date + Time */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-[#ff6325]" /> Pick-up Date
                    </label>
                    <BokspotDatePicker value={pickupDate} onChange={setPickupDate} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">Pick-up Time</label>
                    <BokspotSelectPicker
                      value={pickupTime}
                      options={(Array.isArray(bookingItem.rentalMeta?.pickupTimeSlots) && bookingItem.rentalMeta.pickupTimeSlots.length > 0
                        ? bookingItem.rentalMeta.pickupTimeSlots
                        : ['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM', '08:00 PM']
                      ).map((t) => ({
                        value: t,
                        label: t,
                      }))}
                      onChange={setPickupTime}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-[#ff6325]" /> Duration
                  </label>
                  {bookingItem.rentalMeta?.billingMode !== 'daily_only' && (bookingItem.rentalMeta?.hourlyRate ?? 0) > 0 && (
                    <div className="mb-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDurationMode('daily')}
                        className={`flex-1 rounded-lg py-1 text-[11px] font-bold ${durationMode === 'daily' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                      >
                        Daily (₹{bookingItem.rentalMeta?.dailyRate ?? bookingItem.basePrice})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDurationMode('hourly')}
                        className={`flex-1 rounded-lg py-1 text-[11px] font-bold ${durationMode === 'hourly' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                      >
                        Hourly (₹{bookingItem.rentalMeta?.hourlyRate})
                      </button>
                    </div>
                  )}

                  {durationMode === 'daily' ? (
                    <BokspotSelectPicker
                      value={days}
                      options={[1, 2, 3, 4, 5, 7, 10, 14, 21, 30]
                        .filter(
                          (d) =>
                            d >= (bookingItem.rentalMeta?.minDurationDays ?? 1) &&
                            d <= (bookingItem.rentalMeta?.maxDurationDays ?? 30)
                        )
                        .map((d) => ({
                          value: d,
                          label: `${d} Day${d > 1 ? 's' : ''}`,
                        }))}
                      onChange={setDays}
                    />
                  ) : (
                    <BokspotSelectPicker
                      value={hours}
                      options={[2, 4, 6, 8, 12].map((h) => ({
                        value: h,
                        label: `${h} Hours`,
                      }))}
                      onChange={setHours}
                    />
                  )}
                </div>
              </div>

              {/* Cycle Variant Selector (when multiple variants configured in Business) */}
              {Array.isArray(bookingItem.rentalMeta?.cycleVariants) &&
                bookingItem.rentalMeta.cycleVariants.length > 1 && (
                  <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5">
                    <span className="text-xs font-extrabold text-slate-800">Select Cycle Variant / Size</span>
                    <div className="flex flex-wrap gap-2">
                      {bookingItem.rentalMeta.cycleVariants.map((v, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                            selectedVariantIdx === idx
                              ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {v.cycleType} • {v.frameSize} • {v.gearCount}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* Quantity / Bulk Picker */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <span className="text-xs font-extrabold text-slate-800">Quantity / Units</span>
                  <span className="block text-[11px] text-slate-500">
                    Min: {bookingItem.rentalMeta?.minOrderQty ?? 1} • Max stock: {bookingItem.rentalMeta?.stockUnits ?? 10}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(bookingItem.rentalMeta?.rentalKind === 'event-equip' ||
                    (bookingItem.rentalMeta?.stockUnits ?? 0) >= 20) && (
                      <div className="hidden gap-1 sm:flex">
                        {[10, 25, 50, 100]
                          .filter((n) => n <= (bookingItem.rentalMeta?.stockUnits ?? 200))
                          .map((presetQty) => (
                            <button
                              key={presetQty}
                              type="button"
                              onClick={() => setQty(presetQty)}
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${qty === presetQty ? 'bg-[#ff6325] text-white' : 'bg-white text-slate-600 border border-slate-200'
                                }`}
                            >
                              {presetQty}
                            </button>
                          ))}
                      </div>
                    )}
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(bookingItem.rentalMeta?.minOrderQty ?? 1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-black text-slate-900">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(bookingItem.rentalMeta?.stockUnits ?? 100, q + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Included Kit */}
              {bookingItem.rentalMeta?.includedKit && bookingItem.rentalMeta.includedKit.length > 0 && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                    Included Free in Kit
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {bookingItem.rentalMeta.includedKit.map((k, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200"
                      >
                        ✓ {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Handover Mode */}
              <div className="space-y-2.5 rounded-2xl border border-slate-200 p-4">
                <span className="text-xs font-extrabold text-slate-800">Handover Mode</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(!bookingItem.rentalMeta?.handoverModes || bookingItem.rentalMeta.handoverModes.includes('hub_pickup')) && (
                    <button
                      type="button"
                      onClick={() => setHandoverMode('hub_pickup')}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs font-bold ${handoverMode === 'hub_pickup'
                        ? 'border-[#ff6325] bg-orange-50/60 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600'
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[#ff6325]" /> Store / Hub Pickup
                      </span>
                      <span className="text-emerald-600">Free</span>
                    </button>
                  )}

                  {bookingItem.rentalMeta?.handoverModes?.includes('delivery') && (
                    <button
                      type="button"
                      onClick={() => setHandoverMode('delivery')}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs font-bold ${handoverMode === 'delivery'
                        ? 'border-[#ff6325] bg-orange-50/60 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600'
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-[#ff6325]" /> Venue / Doorstep Delivery
                      </span>
                      <span>+₹{bookingItem.rentalMeta?.deliveryFee ?? 199}</span>
                    </button>
                  )}
                </div>

                {handoverMode === 'delivery' && (
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter delivery / event venue address..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#ff6325]"
                  />
                )}

                <div className="flex flex-wrap gap-4 pt-1">
                  {bookingItem.rentalMeta?.operatorAvailable && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={includeOperator}
                        onChange={(e) => setIncludeOperator(e.target.checked)}
                      />
                      <Wrench className="h-3.5 w-3.5 text-[#ff6325]" />
                      {getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind) === 'camera'
                        ? 'Add Camera Assistant / Technician'
                        : getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind) === 'sound-system'
                        ? 'Add Sound Operator / Technician'
                        : getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind) === 'event-equip'
                        ? 'Add Setup & Teardown Crew'
                        : getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind) === 'car-rental'
                        ? 'Add Chauffeur / Driver Assist'
                        : 'Add Support Crew / Rider Assist'}{' '}
                      (+₹{bookingItem.rentalMeta.operatorFee ?? 1200}/day)
                    </label>
                  )}

                  {bookingItem.rentalMeta?.damageWaiverAvailable && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={includeDamageWaiver}
                        onChange={(e) => setIncludeDamageWaiver(e.target.checked)}
                      />
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Damage Protection Waiver (+₹{bookingItem.rentalMeta.damageWaiverFee ?? 199}/day)
                    </label>
                  )}
                </div>
              </div>

              {/* Optional Add-ons */}
              {bookingItem.rentalMeta?.addons && bookingItem.rentalMeta.addons.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-slate-200 p-4">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Add-ons
                  </span>
                  {bookingItem.rentalMeta.addons.map((addon) => {
                    const q = addonQty[addon.id] || 0;
                    const maxCap = addon.stockType === 'UNLIMITED' ? 99 : Math.max(1, Number(addon.currentStock ?? addon.maxStock ?? 5));
                    return (
                      <div key={addon.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                        <div>
                          <span className="text-xs font-bold text-slate-800">{addon.name}</span>
                          <span className="block text-[11px] text-slate-500">
                            ₹{addon.price} {addon.pricingType === 'flat' ? 'flat' : '/ day'}
                            {addon.stockType !== 'UNLIMITED' ? ` • ${maxCap} left` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAddonQty((prev) => ({ ...prev, [addon.id]: Math.max(0, (prev[addon.id] || 0) - 1) }))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="w-5 text-center text-xs font-black">{q}</span>
                          <button
                            type="button"
                            disabled={q >= maxCap}
                            onClick={() => setAddonQty((prev) => ({ ...prev, [addon.id]: Math.min(maxCap, (prev[addon.id] || 0) + 1) }))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* KYC Verification & Document Upload */}
              <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                <div>
                  <span className="font-extrabold">🪪 Handover KYC Required: </span>
                  {bookingItem.rentalMeta?.kycRequirement === 'driving_license'
                    ? 'Original 2-Wheeler / 4-Wheeler Driving License + Govt ID mandatory at pickup.'
                    : bookingItem.rentalMeta?.kycRequirement === 'govt_id_or_student' ||
                      (!bookingItem.rentalMeta?.kycRequirement && getRentalKindFromCategory(category, bookingItem.rentalMeta?.rentalKind) === 'cycle')
                      ? 'Aadhaar Card or College Student ID required at hub pickup (No Driving License required).'
                      : bookingItem.rentalMeta?.kycRequirement === 'custom' && bookingItem.rentalMeta?.customKycText
                        ? bookingItem.rentalMeta.customKycText
                        : 'Original Govt ID (Aadhaar / PAN / Passport) verification at pickup/delivery.'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={kycDocNumber}
                    onChange={(e) => {
                      setKycDocNumber(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Enter ID / DL / Student ID number *"
                    className="flex-1 min-w-[200px] rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#ff6325]"
                  />
                  <label className="cursor-pointer rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700">
                    {kycDocFileName ? `✓ ${kycDocFileName}` : 'Upload ID Proof *'}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setKycDocFileName(e.target.files[0].name);
                          if (formError) setFormError('');
                        }
                      }}
                    />
                  </label>
                </div>
                <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-bold text-amber-900">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                  />
                  I confirm my KYC details &amp; agree to late return / damage terms.
                </label>
                <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-amber-800/90">
                  {Number(bookingItem.rentalMeta?.lateFeePerHour) > 0 && (
                    <span>⏱️ Late Return Fee: ₹{bookingItem.rentalMeta?.lateFeePerHour}/hr</span>
                  )}
                  <span>
                    • 🛡️{' '}
                    {bookingItem.rentalMeta?.cancellationPolicy === 'moderate'
                      ? 'Moderate Cancel (50% up to 12h)'
                      : bookingItem.rentalMeta?.cancellationPolicy === 'non_refundable'
                        ? 'Non-Refundable'
                        : 'Flexible Cancel (Free 24h before)'}
                  </span>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                  ⚠️ {formError}
                </div>
              )}

              <button
                type="button"
                onClick={handleCheckout}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ff6325] py-3.5 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#e5531a]"
              >
                <Check className="h-4 w-4" />
                Proceed to Checkout (₹{pricing.grandTotal}) →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
