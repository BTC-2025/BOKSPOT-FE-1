'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Car,
  Check,
  Clock,
  Fuel,
  Luggage,
  MapPin,
  Navigation,
  Plane,
  Route,
  Snowflake,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';
import {
  CAB_PLATFORM_GST_PERCENT,
  CAB_RATE_CARD_VERSION,
  PLATFORM_CAB_ADDONS,
  computeOwnerPayoutBreakdown,
  getPlatformTierTariff,
} from '@/lib/cabPlatformRates';

type RideMode = 'ride_now' | 'airport' | 'local' | 'outstation';

interface TierPoolEntry {
  serviceId: string;
  listingId: string;
  merchantId: string;
  merchantName: string;
  name: string;
  imageUrl?: string;
  cabMeta: any;
  remainingCabs: number;
}

interface TierGroup {
  tierKey: string;
  tierLabel: string;
  etaMins: number;
  modelsSample: string;
  seats: number;
  luggageBags: number;
  fuelType: string;
  acEnabled: boolean;
  totalAvailable: number;
  entries: TierPoolEntry[];
  bestEntry: TierPoolEntry;
}

const TIER_ORDER = ['Auto Rickshaw', 'Mini / Hatchback', 'Sedan', 'SUV', 'Premium SUV / Innova', 'EV Cab', 'Luxury Sedan', 'Tempo Traveller'];

function normalizeCabTier(raw?: string): string {
  const cleaned = (raw || '').trim();
  const s = cleaned.toLowerCase();
  if (!s) return 'Sedan';
  if (s.includes('auto') || s.includes('rickshaw')) return 'Auto Rickshaw';
  if (s.includes('mini') || s.includes('hatch')) return 'Mini / Hatchback';
  if (s.includes('innova') || s.includes('crysta') || s.includes('premium')) return 'Premium SUV / Innova';
  if (s.includes('luxury')) return 'Luxury Sedan';
  if (s.includes('suv') || s.includes('ertiga') || s.includes('muv')) return 'SUV';
  if (s.includes('ev') || s.includes('electric')) return 'EV Cab';
  if (s.includes('tempo') || s.includes('traveller')) return 'Tempo Traveller';
  if (s.includes('sedan') || s.includes('dzire') || s.includes('etios')) return 'Sedan';
  return cleaned;
}

function getTierEta(tierLabel: string): number {
  if (tierLabel === 'Mini / Hatchback') return 4;
  if (tierLabel === 'Sedan') return 5;
  if (tierLabel === 'EV Cab') return 6;
  if (tierLabel === 'SUV') return 7;
  if (tierLabel === 'Premium SUV / Innova') return 9;
  return 12;
}

function isNightSlot(slot: string): boolean {
  const m = (slot || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return false;
  let hr = Number(m[1]);
  const per = m[3].toUpperCase();
  if (per === 'AM' && hr === 12) hr = 0;
  if (per === 'PM' && hr !== 12) hr += 12;
  return hr >= 22 || hr < 6;
}

export default function CabUnifiedPoolView({
  services,
  city,
  initialDate,
}: {
  services: any[];
  city: string;
  initialDate?: string;
}) {
  const router = useRouter();
  const setSelectedService = useBookingFlowStore((s) => s.setSelectedService);
  const bookings = useBookingFlowStore((s) => s.bookings);
  const fetchBookings = useBookingFlowStore((s) => s.fetchBookings);

  useEffect(() => {
    fetchBookings().catch(() => {});
  }, [fetchBookings]);

  const todayStr = new Date().toISOString().split('T')[0];
  const [rideMode, setRideMode] = useState<RideMode>('ride_now');
  const [pickupDate, setPickupDate] = useState(initialDate || todayStr);
  const [pickupTime, setPickupTime] = useState(() => {
    const now = new Date();
    const h = now.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = String(h % 12 || 12).padStart(2, '0');
    const min = now.getMinutes() < 30 ? '30' : '00';
    return `${h12}:${min} ${ampm}`;
  });
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropAddress, setDropAddress] = useState('');
  const [distanceKm, setDistanceKm] = useState(12);
  const [airportDirection, setAirportDirection] = useState<'pickup' | 'drop'>('pickup');
  const [flightNumber, setFlightNumber] = useState('');
  const [selectedPkgLabel, setSelectedPkgLabel] = useState('4 Hr / 40 KM');
  const [outstationTripType, setOutstationTripType] = useState<'round_trip' | 'one_way'>('round_trip');
  const [outstationDays, setOutstationDays] = useState(1);
  const [selectedTierKey, setSelectedTierKey] = useState<string>('');
  const [addonQtys, setAddonQtys] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Flatten all live Business Cab listings across all cab merchants and group by normalized Cab Tier
  const tierGroups = useMemo<TierGroup[]>(() => {
    const flatEntries: TierPoolEntry[] = [];

    (services || []).forEach((svc: any) => {
      const mId = svc.merchantId || svc.merchant?.id || '';
      const mName = svc.merchant?.name || svc.merchantName || 'BokSpot Fleet Partner';
      const listings = Array.isArray(svc.listings) && svc.listings.length > 0 ? svc.listings : [svc];

      listings.forEach((l: any) => {
        const meta = l.cabMeta || svc.metadata?.cabMeta || {};
        if (!l.cabMeta && !String(svc.category?.slug || svc.category || '').toLowerCase().includes('cab')) return;

        // Respect Business Step 2 trip-mode enable/disable toggles
        if (rideMode === 'ride_now' && meta.enableRideNow === false) return;
        if (rideMode === 'airport' && meta.enableAirport === false) return;
        if (rideMode === 'local' && meta.enableLocal === false) return;
        if (rideMode === 'outstation') {
          if (outstationTripType === 'one_way' && meta.enableOneWay === false) return;
          if (outstationTripType === 'round_trip' && meta.enableRoundTrip === false) return;
        }

        const totalFleet = Math.max(1, Number(meta.fleetCount ?? 5));
        const activeBooked = (bookings || []).filter((b: any) => {
          const sameListing = b.serviceId === (l.id || svc.id) || (b.serviceName && b.serviceName === l.name);
          const sameDate = (b.date || b.metadata?.visitDate || '').slice(0, 10) === pickupDate;
          const st = String(b.status || '').toUpperCase();
          return sameListing && sameDate && st !== 'CANCELLED' && st !== 'COMPLETED' && st !== 'NO_SHOW';
        }).length;

        flatEntries.push({
          serviceId: svc.id,
          listingId: l.id || svc.id,
          merchantId: mId,
          merchantName: mName,
          name: l.name || meta.cabTier || 'Cab',
          imageUrl: l.imageUrl || svc.imageUrl,
          cabMeta: meta,
          remainingCabs: Math.max(0, totalFleet - activeBooked),
        });
      });
    });

    const grouped = new Map<string, TierPoolEntry[]>();
    flatEntries.forEach((entry) => {
      const tier = normalizeCabTier(entry.cabMeta?.cabTier || entry.name);
      const arr = grouped.get(tier) || [];
      arr.push(entry);
      grouped.set(tier, arr);
    });

    const result: TierGroup[] = [];
    Array.from(grouped.entries()).forEach(([tierLabel, entries]) => {
      const availableEntries = entries.filter((e) => e.remainingCabs > 0);
      const pool = availableEntries.length > 0 ? availableEntries : entries;
      const bestEntry = [...pool].sort((a, b) => {
        const pa = Number(a.cabMeta?.oneWayPerKm ?? a.cabMeta?.airportFlatFare ?? 15);
        const pb = Number(b.cabMeta?.oneWayPerKm ?? b.cabMeta?.airportFlatFare ?? 15);
        return pa - pb;
      })[0];

      const totalAvailable = entries.reduce((sum, e) => sum + e.remainingCabs, 0);
      const modelsList = Array.from(
        new Set(entries.map((e) => e.cabMeta?.vehicleModels).filter(Boolean))
      ).join(' • ');

      result.push({
        tierKey: tierLabel,
        tierLabel,
        etaMins: getTierEta(tierLabel),
        modelsSample: modelsList || bestEntry.name,
        seats: Number(bestEntry.cabMeta?.seats ?? 4),
        luggageBags: Number(bestEntry.cabMeta?.luggageBags ?? 3),
        fuelType: bestEntry.cabMeta?.fuelType || 'Diesel / CNG',
        acEnabled: bestEntry.cabMeta?.acEnabled !== false,
        totalAvailable,
        entries,
        bestEntry,
      });
    });

    result.sort((a, b) => {
      const ia = TIER_ORDER.indexOf(a.tierLabel);
      const ib = TIER_ORDER.indexOf(b.tierLabel);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    return result;
  }, [services, bookings, pickupDate, rideMode, outstationTripType]);

  useEffect(() => {
    if (tierGroups.length > 0 && !tierGroups.some((t) => t.tierKey === selectedTierKey)) {
      const firstAvail = tierGroups.find((t) => t.totalAvailable > 0) || tierGroups[0];
      setSelectedTierKey(firstAvail.tierKey);
    }
  }, [tierGroups, selectedTierKey]);

  const activeTier = useMemo(
    () => tierGroups.find((t) => t.tierKey === selectedTierKey) || tierGroups[0] || null,
    [tierGroups, selectedTierKey]
  );

  const computeTierFare = (tier: TierGroup) => {
    const m = tier.bestEntry.cabMeta || {};
    const pt = getPlatformTierTariff(tier.tierLabel);
    let baseFare = pt.rideNowMinFare;
    let driverAllowance = 0;
    const nightAllowance =
      rideMode !== 'ride_now' && isNightSlot(pickupTime)
        ? pt.nightAllowance
        : rideMode === 'ride_now' && (new Date().getHours() >= 22 || new Date().getHours() < 6)
        ? pt.nightAllowance
        : 0;
    let tripSummary = '';

    if (rideMode === 'ride_now') {
      baseFare = Math.max(
        pt.rideNowMinFare,
        Math.round(pt.rideNowBaseFare + Math.max(0, distanceKm - pt.rideNowIncludedKm) * pt.rideNowExtraPerKm)
      );
      tripSummary = `Ride Now (${distanceKm} km • ${tier.etaMins} min ETA)`;
    } else if (rideMode === 'airport') {
      baseFare = pt.airportFlatFare;
      tripSummary = airportDirection === 'pickup' ? 'Airport Pickup (Flat)' : 'Airport Drop (Flat)';
    } else if (rideMode === 'local') {
      const enabledLabels = new Set(
        Array.isArray(m.localPackages) ? m.localPackages.filter((p: any) => p.enabled).map((p: any) => p.label) : []
      );
      const pkgs = pt.hourlyPackages.filter((p) => enabledLabels.size === 0 || enabledLabels.has(p.label));
      const chosen = pkgs.find((p) => p.label === selectedPkgLabel) || pkgs[0] || pt.hourlyPackages[0];
      baseFare = chosen.price;
      tripSummary = `Local (${chosen.label})`;
    } else if (rideMode === 'outstation') {
      if (outstationTripType === 'one_way') {
        const billableKm = Math.max(pt.oneWayMinKm, distanceKm);
        baseFare = billableKm * pt.oneWayPerKm;
        driverAllowance = 0;
        tripSummary = `Outstation One-Way (${billableKm} km)`;
      } else {
        const minTotalKm = pt.roundTripMinKmPerDay * outstationDays;
        const billableKm = Math.max(minTotalKm, distanceKm);
        baseFare = billableKm * pt.roundTripPerKm;
        driverAllowance = pt.driverAllowancePerDay * outstationDays;
        tripSummary = `Outstation Round-Trip (${outstationDays}d • ${billableKm} km)`;
      }
    }

    let addonsTotal = 0;
    (m.addons || []).forEach((ad: any) => {
      const q = addonQtys[ad.id] || 0;
      if (q > 0) {
        const std = PLATFORM_CAB_ADDONS.find((p) => p.id === ad.id || p.name === ad.name);
        const unitPrice = std ? std.price : Number(ad.price);
        addonsTotal += unitPrice * q * (ad.pricingType === 'per_day' ? outstationDays : 1);
      }
    });

    const taxable = baseFare + driverAllowance + nightAllowance + addonsTotal;
    const gstAmount = Math.round((taxable * CAB_PLATFORM_GST_PERCENT) / 100);
    return { baseFare, driverAllowance, nightAllowance, addonsTotal, gstAmount, grandTotal: taxable + gstAmount, tripSummary };
  };

  const activeFare = useMemo(() => (activeTier ? computeTierFare(activeTier) : null), [activeTier, rideMode, distanceKm, airportDirection, selectedPkgLabel, outstationTripType, outstationDays, pickupTime, addonQtys]);

  const handleBookRide = () => {
    if (!activeTier || !activeFare) return;
    setFormError(null);
    if (!pickupAddress.trim() || !dropAddress.trim()) {
      setFormError('Please enter both Pickup Location and Drop Location.');
      return;
    }
    if (activeTier.totalAvailable <= 0) {
      setFormError(`All ${activeTier.tierLabel} cabs are currently booked. Please pick another tier.`);
      return;
    }

    const assigned = activeTier.entries.find((e) => e.remainingCabs > 0) || activeTier.bestEntry;
    const m = assigned.cabMeta || {};
    const rideOtp = String(Math.floor(1000 + Math.random() * 9000));
    const effectiveTime = rideMode === 'ride_now' ? `Arriving in ${activeTier.etaMins} mins` : pickupTime;
    const effectiveDate = rideMode === 'ride_now' ? todayStr : pickupDate;

    const selectedAddonsList: { name: string; price: number; qty: number }[] = [];
    if (activeFare.driverAllowance > 0) {
      selectedAddonsList.push({ name: `Chauffeur Allowance (${outstationDays}d)`, price: activeFare.driverAllowance, qty: 1 });
    }
    if (activeFare.nightAllowance > 0) {
      selectedAddonsList.push({ name: 'Night / Early-Morning Allowance (10 PM–6 AM)', price: activeFare.nightAllowance, qty: 1 });
    }
    (m.addons || []).forEach((ad: any) => {
      const q = addonQtys[ad.id] || 0;
      if (q > 0) {
        const std = PLATFORM_CAB_ADDONS.find((p) => p.id === ad.id || p.name === ad.name);
        const unitPrice = std ? std.price : Number(ad.price);
        selectedAddonsList.push({
          name: ad.name,
          price: unitPrice * q * (ad.pricingType === 'per_day' ? outstationDays : 1),
          qty: q,
        });
      }
    });

    const payoutSnapshot = computeOwnerPayoutBreakdown(
      activeFare.grandTotal,
      activeFare.gstAmount,
      activeFare.driverAllowance
    );

    setSelectedService({
      id: assigned.listingId,
      merchantId: assigned.merchantId,
      merchant: assigned.merchantName,
      venueName: assigned.merchantName,
      name: `${activeTier.tierLabel} (${assigned.name})`,
      category: 'CAB & TAXI BOOKING',
      price: activeFare.baseFare + activeFare.driverAllowance + activeFare.nightAllowance + activeFare.addonsTotal,
      basePrice: activeFare.baseFare,
      imageUrl: assigned.imageUrl,
      metadata: {
        ...m,
        cabBooking: {
          rateCardVersion: CAB_RATE_CARD_VERSION,
          tripMode: rideMode,
          tripLabel: activeFare.tripSummary,
          cabTier: activeTier.tierLabel,
          seats: activeTier.seats,
          pickupDate: effectiveDate,
          pickupTime: effectiveTime,
          pickupAddress: pickupAddress.trim(),
          dropAddress: dropAddress.trim(),
          flightNumber: rideMode === 'airport' && flightNumber.trim() ? flightNumber.trim() : undefined,
          rideOtp,
          etaMins: rideMode === 'ride_now' ? activeTier.etaMins : undefined,
          driverAllowance: activeFare.driverAllowance,
          payoutBreakdown: payoutSnapshot,
        },
        visitDate: effectiveDate,
        date: effectiveDate,
        guestCount: activeTier.seats,
        selectedSlot: `${effectiveTime} • ${activeFare.tripSummary}`,
        addons: selectedAddonsList,
        studioBooking: { addons: selectedAddonsList },
        gstAmount: activeFare.gstAmount,
        totalAmount: activeFare.grandTotal,
      },
    } as any);

    useBookingFlowStore.setState({
      selectedDate: effectiveDate,
      selectedSlot: {
        id: `cab-ride-${Date.now()}`,
        date: effectiveDate,
        time: `${effectiveTime} • ${activeFare.tripSummary}`,
        timeStr: `${effectiveTime} • ${activeFare.tripSummary}`,
        available: true,
      },
      selectedAddons: selectedAddonsList,
      guests: { adults: 1, children: 0, rooms: 1 },
    } as any);

    router.push('/booking/checkout');
  };

  if (tierGroups.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <Car className="mx-auto h-10 w-10 text-[#ff6325]" />
        <h3 className="mt-3 text-lg font-black text-slate-900">No Cabs Live in {city} Yet</h3>
        <p className="mt-1 text-xs text-slate-500">
          Fleet partners can list Mini, Sedan, SUV or EV cabs from Business Portal to go live instantly.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ride_now', label: 'Ride Now (5–10 mins)', icon: <Zap className="h-3.5 w-3.5" /> },
            { id: 'airport', label: 'Airport', icon: <Plane className="h-3.5 w-3.5" /> },
            { id: 'local', label: 'Hourly Rental', icon: <Clock className="h-3.5 w-3.5" /> },
            { id: 'outstation', label: 'Outstation', icon: <Route className="h-3.5 w-3.5" /> },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRideMode(m.id as RideMode)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-black transition-all ${
                rideMode === m.id
                  ? 'bg-[#ff6325] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-[#ff6325] hover:text-[#ff6325]'
              }`}
            >
              {m.icon} {m.label}
            </button>
          ))}
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
          ✓ Verified Chauffeurs • ₹0 Security Deposit • 5% GST
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Pickup / Drop & Trip Details */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Navigation className="h-4 w-4 text-[#ff6325]" /> Trip Route &amp; Timing
          </h3>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-[#ff6325]" /> Pickup Location *
            </label>
            <input
              type="text"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder={`Enter pickup street, landmark or ${city} area...`}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#ff6325]"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Drop Location *
            </label>
            <input
              type="text"
              value={dropAddress}
              onChange={(e) => setDropAddress(e.target.value)}
              placeholder="Enter destination address, airport or city..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#ff6325]"
            />
          </div>

          {(rideMode === 'ride_now' || rideMode === 'outstation') && (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Estimated Distance</span>
                <span className="text-[#ff6325]">{distanceKm} km</span>
              </div>
              <input
                type="range"
                min={rideMode === 'ride_now' ? 2 : 100}
                max={rideMode === 'ride_now' ? 60 : 800}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value))}
                className="w-full accent-[#ff6325]"
              />
            </div>
          )}

          {rideMode !== 'ride_now' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-[#ff6325]" /> Pickup Date
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-none focus:border-[#ff6325]"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-[#ff6325]" /> Pickup Time
                </label>
                <select
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold outline-none focus:border-[#ff6325]"
                >
                  {(activeTier?.bestEntry.cabMeta?.pickupTimeSlots || ['05:00 AM', '06:00 AM', '08:00 AM', '10:00 AM', '12:00 PM', '02:00 PM', '04:00 PM', '06:00 PM', '08:00 PM', '10:00 PM']).map((s: string) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {rideMode === 'airport' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex gap-1.5">
                {(['pickup', 'drop'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAirportDirection(d)}
                    className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                      airportDirection === d ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {d === 'pickup' ? 'Pickup' : 'Drop'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="Flight No. (e.g. 6E-204)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#ff6325]"
              />
            </div>
          )}

          {rideMode === 'local' && activeTier?.bestEntry.cabMeta?.localPackages && (
            <div className="grid grid-cols-3 gap-2">
              {activeTier.bestEntry.cabMeta.localPackages.filter((p: any) => p.enabled).map((pkg: any) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkgLabel(pkg.label)}
                  className={`rounded-xl border p-2 text-left ${
                    selectedPkgLabel === pkg.label ? 'border-[#ff6325] bg-orange-50' : 'border-slate-200'
                  }`}
                >
                  <p className="text-[11px] font-black text-slate-900">{pkg.label}</p>
                  <p className="text-xs font-black text-[#ff6325]">₹{pkg.price}</p>
                </button>
              ))}
            </div>
          )}

          {rideMode === 'outstation' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(['round_trip', 'one_way'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOutstationTripType(t)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                      outstationTripType === t ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {t === 'round_trip' ? 'Round-Trip' : 'One-Way Drop'}
                  </button>
                ))}
              </div>
              {outstationTripType === 'round_trip' && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Trip Days</label>
                  <select
                    value={outstationDays}
                    onChange={(e) => setOutstationDays(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    {[1, 2, 3, 4, 5, 7].map((d) => (
                      <option key={d} value={d}>{d} Day{d > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {activeTier && (
            <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-[11px] font-bold text-sky-800">
              <div>⏱️ Waiting: {activeTier.bestEntry.cabMeta?.airportFreeWaitMins ?? 45} mins free • ₹{activeTier.bestEntry.cabMeta?.waitingChargePerHr ?? 180}/hr post-grace</div>
              {activeFare && activeFare.nightAllowance > 0 && (
                <div className="text-amber-700">🌙 Night / Early-Morning Allowance (10 PM–6 AM): +₹{activeFare.nightAllowance}</div>
              )}
            </div>
          )}

          {activeTier?.bestEntry.cabMeta?.addons && activeTier.bestEntry.cabMeta.addons.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Add-ons
              </p>
              <div className="grid gap-2">
                {activeTier.bestEntry.cabMeta.addons.map((ad: any) => {
                  const q = addonQtys[ad.id] || 0;
                  const isUnlimited = ad.stockType === 'UNLIMITED';
                  const usedStock = isUnlimited
                    ? 0
                    : (bookings || []).reduce((sum: number, b: any) => {
                        const st = String(b.status || '').toUpperCase();
                        if (st === 'CANCELLED' || st === 'COMPLETED' || st === 'NO_SHOW') return sum;
                        const sameDate = (b.date || b.metadata?.visitDate || '').slice(0, 10) === pickupDate;
                        if (!sameDate && ad.stockType !== 'CONSUMABLE') return sum;
                        const matched = (b.metadata?.addons || []).find((ba: any) => ba.name === ad.name);
                        return sum + Number(matched?.qty || 0);
                      }, 0);
                  const maxAllowed = isUnlimited ? 10 : Math.max(0, Number(ad.maxStock ?? 5) - usedStock);
                  return (
                    <div key={ad.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{ad.name}</p>
                        <p className="text-[11px] text-slate-500">
                          ₹{ad.price} {ad.pricingType === 'per_day' ? '/ day' : 'flat'}
                          {!isUnlimited && (
                            <span className={`ml-1.5 font-bold ${maxAllowed <= 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              • {maxAllowed <= 0 ? 'Out of Stock' : `${maxAllowed} left`}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setAddonQtys((p) => ({ ...p, [ad.id]: Math.max(0, q - 1) }))} className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-xs font-bold">-</button>
                        <span className="w-4 text-center text-xs font-black">{q}</span>
                        <button type="button" disabled={q >= maxAllowed} onClick={() => setAddonQtys((p) => ({ ...p, [ad.id]: Math.min(maxAllowed, q + 1) }))} className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-xs font-bold disabled:opacity-40">+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

          <button
            type="button"
            disabled={!activeTier || activeTier.totalAvailable <= 0}
            onClick={handleBookRide}
            className="w-full rounded-2xl bg-[#ff6325] py-3.5 text-sm font-black text-white shadow-lg hover:bg-[#e5551c] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {activeTier && activeTier.totalAvailable <= 0
              ? `All ${activeTier.tierLabel} Cabs Booked`
              : `Book ${activeTier?.tierLabel || 'Cab'} (₹${activeFare?.grandTotal ?? 0}) →`}
          </button>
        </div>

        {/* Right: Tier-Grouped Cab List (1 Card Per Tier — Zero Duplicates!) */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
              Choose Ride Category ({tierGroups.length} Tiers Available)
            </h3>
            <span className="text-xs font-semibold text-slate-500">Live fleet pooled across verified partners</span>
          </div>

          {tierGroups.map((tier) => {
            const fare = computeTierFare(tier);
            const selected = activeTier?.tierKey === tier.tierKey;
            const soldOut = tier.totalAvailable <= 0;

            return (
              <div
                key={tier.tierKey}
                onClick={() => !soldOut && setSelectedTierKey(tier.tierKey)}
                className={`flex cursor-pointer flex-col justify-between gap-4 rounded-2xl border p-4 transition-all sm:flex-row sm:items-center ${
                  soldOut
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                    : selected
                    ? 'border-[#ff6325] bg-orange-50/40 shadow-sm ring-1 ring-[#ff6325]/30'
                    : 'border-slate-200 bg-white hover:border-[#ff6325]/50'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-[#ff6325]">
                    {tier.bestEntry.imageUrl ? (
                      <img src={tier.bestEntry.imageUrl} alt={tier.tierLabel} className="h-full w-full object-cover" />
                    ) : (
                      <Car className="h-7 w-7" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-black text-slate-900">{tier.tierLabel}</span>
                      {rideMode === 'ride_now' && !soldOut && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                          {tier.etaMins} mins away
                        </span>
                      )}
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${soldOut ? 'bg-rose-100 text-rose-700' : 'bg-slate-900 text-white'}`}>
                        {soldOut ? 'ALL BOOKED' : `${tier.totalAvailable} Cabs Nearby`}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs font-medium text-slate-500">{tier.modelsSample}</p>
                    <div className="flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1"><Users className="h-3 w-3 text-[#ff6325]" /> {tier.seats} Seats</span>
                      <span className="inline-flex items-center gap-1"><Luggage className="h-3 w-3 text-[#ff6325]" /> {tier.luggageBags} Bags</span>
                      <span className="inline-flex items-center gap-1"><Fuel className="h-3 w-3 text-[#ff6325]" /> {tier.fuelType}</span>
                      {tier.acEnabled && <span className="inline-flex items-center gap-1 text-sky-700"><Snowflake className="h-3 w-3" /> AC</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <div className="sm:text-right">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">Est. Total (incl. GST)</span>
                    <span className="text-xl font-black text-slate-900">₹{fare.grandTotal}</span>
                  </div>
                  {selected && !soldOut && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#ff6325] px-2.5 py-1 text-[10px] font-black text-white">
                      <Check className="h-3 w-3" /> Selected
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

