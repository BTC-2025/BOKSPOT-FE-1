'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Plane,
  Route,
  ShieldCheck,
  Sparkles,
  X,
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
import {
  CAB_PASS_PLANS,
  computeCabPassSavings,
  useCabPassStore,
} from '@/lib/cabPassStore';
import CabRouteMap from './CabRouteMap';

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

const TIER_ORDER = ['Mini / Hatchback', 'Sedan', 'SUV', 'MUV / Innova', 'Luxury Sedan', 'EV Cab', 'Traveller (12+ Seater)'];

function normalizeCabTier(raw?: string): string {
  const s = String(raw || '').toLowerCase();
  if (s.includes('mini') || s.includes('hatch') || s.includes('alto') || s.includes('wagon') || s.includes('swift')) {
    if (!s.includes('dzire')) return 'Mini / Hatchback';
  }
  if (s.includes('innova') || s.includes('crysta') || s.includes('muv')) return 'MUV / Innova';
  if (s.includes('luxury') || s.includes('bmw') || s.includes('audi') || s.includes('mercedes')) return 'Luxury Sedan';
  if (s.includes('traveller') || s.includes('tempo')) return 'Traveller (12+ Seater)';
  if (s.includes('ev') || s.includes('electric')) return 'EV Cab';
  if (s.includes('suv') || s.includes('ertiga') || s.includes('xuv') || s.includes('scorpio')) return 'SUV';
  if (s.includes('sedan') || s.includes('dzire') || s.includes('etios') || s.includes('aura') || s.includes('city')) return 'Sedan';
  return raw?.trim() || 'Sedan';
}

function getTierEta(tierLabel: string): number {
  if (tierLabel.includes('Mini')) return 4;
  if (tierLabel === 'Sedan') return 6;
  if (tierLabel === 'EV Cab') return 5;
  if (tierLabel === 'SUV') return 8;
  if (tierLabel.includes('Innova')) return 9;
  if (tierLabel.includes('Luxury')) return 10;
  return 7;
}

function isNightSlot(slot: string): boolean {
  const m = String(slot || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return false;
  let h = parseInt(m[1], 10);
  const p = m[3].toUpperCase();
  if (p === 'PM' && h !== 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return h >= 22 || h < 6;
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
  const { setSelectedService, bookings } = useBookingFlowStore();
  const todayStr = new Date().toISOString().split('T')[0];

  const [rideMode, setRideMode] = useState<RideMode>('ride_now');
  const [whenType, setWhenType] = useState<'now' | 'schedule'>('now');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropAddress, setDropAddress] = useState('');
  const [pickupDate, setPickupDate] = useState(initialDate || todayStr);
  const [pickupTime, setPickupTime] = useState(() => {
    const now = new Date();
    const h = now.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = String(h % 12 || 12).padStart(2, '0');
    const min = now.getMinutes() < 30 ? '30' : '00';
    return `${h12}:${min} ${ampm}`;
  });

  const [distanceKm, setDistanceKm] = useState(10);
  const [routeDurationMins, setRouteDurationMins] = useState<number | null>(null);
  const [routePoints, setRoutePoints] = useState<[number, number][]>([]);
  const [cityCenter, setCityCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [dropCoords, setDropCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [activeAddrField, setActiveAddrField] = useState<'pickup' | 'drop' | null>(null);
  const [addrSuggestions, setAddrSuggestions] = useState<
    { placeId: string; mainText: string; secondaryText: string; description: string; lat: number | null; lng: number | null }[]
  >([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [airportDirection, setAirportDirection] = useState<'pickup' | 'drop'>('pickup');
  const [flightNumber, setFlightNumber] = useState('');
  const [selectedPkgLabel, setSelectedPkgLabel] = useState('4 Hr / 40 KM');
  const [outstationTripType, setOutstationTripType] = useState<'round_trip' | 'one_way'>('round_trip');
  const [outstationDays, setOutstationDays] = useState(1);

  const [acOnly, setAcOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'recommended' | 'price'>('recommended');
  const [openMenu, setOpenMenu] = useState<'when' | 'trip' | 'sort' | 'time' | 'days' | null>(null);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(() => new Date());
  const [showFareDetails, setShowFareDetails] = useState(false);
  const [selectedTierKey, setSelectedTierKey] = useState<string>('');
  const [addonQtys, setAddonQtys] = useState<Record<string, number>>({});
  const [applyCabPass, setApplyCabPass] = useState(true);
  const [showPassPicker, setShowPassPicker] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { activePass, activatePass, redeemPassRide, clearExpired } = useCabPassStore();

  useEffect(() => {
    clearExpired();
  }, [clearExpired]);

  useEffect(() => {
    if (!openMenu && !activeAddrField) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const hitMenu = target?.closest('[data-cab-dropdown]')?.getAttribute('data-cab-dropdown');
      if (activeAddrField && hitMenu !== activeAddrField) {
        setActiveAddrField(null);
      }
      if (openMenu && hitMenu !== openMenu) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setActiveAddrField(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenu, activeAddrField]);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000/api/v1';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${apiBase}/geo/autocomplete?input=${encodeURIComponent(city)}`);
        if (res.ok && !cancelled) {
          const json = await res.json();
          const first = (Array.isArray(json) ? json : json?.data || [])[0];
          if (first && typeof first.lat === 'number' && typeof first.lng === 'number') {
            setCityCenter({ lat: first.lat, lng: first.lng });
          }
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [city, apiBase]);

  useEffect(() => {
    if (!activeAddrField) return;
    const query = (activeAddrField === 'pickup' ? pickupAddress : dropAddress).trim();
    if (query.length < 2) {
      setAddrSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const locBias = cityCenter ? `&lat=${cityCenter.lat}&lng=${cityCenter.lng}` : '';
        const res = await fetch(
          `${apiBase}/geo/autocomplete?input=${encodeURIComponent(query)}&city=${encodeURIComponent(city)}${locBias}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
          setAddrSuggestions(list);
        }
      } catch {
        // Ignore aborted or transient autocomplete errors
      } finally {
        setLoadingSuggestions(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeAddrField, pickupAddress, dropAddress, city, apiBase]);

  useEffect(() => {
    if (!pickupCoords || !dropCoords) {
      setRouteDurationMins(null);
      setRoutePoints([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${apiBase}/geo/directions?originLat=${pickupCoords.lat}&originLng=${pickupCoords.lng}&destLat=${dropCoords.lat}&destLng=${dropCoords.lng}`
        );
        if (res.ok && !cancelled) {
          const json = await res.json();
          const data = json?.data || json;
          if (typeof data?.distanceKm === 'number') setDistanceKm(data.distanceKm);
          if (typeof data?.durationMins === 'number') setRouteDurationMins(data.durationMins);
          if (Array.isArray(data?.points)) setRoutePoints(data.points);
        }
      } catch {
        // Keep existing estimate
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pickupCoords, dropCoords, apiBase]);

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setPickupCoords({ lat: latitude, lng: longitude });
        try {
          const res = await fetch(`${apiBase}/geo/reverse-geocode?lat=${latitude}&lng=${longitude}`);
          if (res.ok) {
            const json = await res.json();
            const data = json?.data || json;
            setPickupAddress(data?.address || `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
          } else {
            setPickupAddress(`Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
          }
        } catch {
          setPickupAddress(`Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
        } finally {
          setLocatingGps(false);
          setActiveAddrField(null);
        }
      },
      () => {
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const tierGroups = useMemo<TierGroup[]>(() => {
    const flatEntries: TierPoolEntry[] = [];

    (services || []).forEach((svc: any) => {
      const mId = svc.merchantId || svc.merchant?.id || '';
      const mName = svc.merchant?.name || svc.merchantName || 'BokSpot Fleet Partner';
      const listings =
        Array.isArray(svc.listings) && svc.listings.length > 0
          ? svc.listings
          : Array.isArray(svc.metadata?.listings) && svc.metadata.listings.length > 0
          ? svc.metadata.listings
          : [svc];

      listings.forEach((l: any) => {
        const meta = l.cabMeta || svc.metadata?.cabMeta || {};
        if (!l.cabMeta && !String(svc.category?.slug || svc.category || '').toLowerCase().includes('cab')) return;
        if (l.isAvailable === false || Number(meta.fleetCount ?? 1) <= 0) return;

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

      const seats = Number(bestEntry.cabMeta?.seats ?? 4);
      const acEnabled = bestEntry.cabMeta?.acEnabled !== false;
      if (acOnly && !acEnabled) return;

      const totalAvailable = entries.reduce((sum, e) => sum + e.remainingCabs, 0);
      const modelsList = Array.from(
        new Set(entries.map((e) => e.cabMeta?.vehicleModels).filter(Boolean))
      ).join(' • ');

      result.push({
        tierKey: tierLabel,
        tierLabel,
        etaMins: getTierEta(tierLabel),
        modelsSample: modelsList || bestEntry.name,
        seats,
        luggageBags: Number(bestEntry.cabMeta?.luggageBags ?? 3),
        fuelType: bestEntry.cabMeta?.fuelType || 'Diesel / CNG',
        acEnabled,
        totalAvailable,
        entries,
        bestEntry,
      });
    });

    result.sort((a, b) => {
      if (sortBy === 'price') {
        const fa = getPlatformTierTariff(a.tierLabel).rideNowExtraPerKm;
        const fb = getPlatformTierTariff(b.tierLabel).rideNowExtraPerKm;
        return fa - fb;
      }
      const ia = TIER_ORDER.indexOf(a.tierLabel);
      const ib = TIER_ORDER.indexOf(b.tierLabel);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    return result;
  }, [services, bookings, pickupDate, rideMode, outstationTripType, acOnly, sortBy]);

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
      whenType === 'schedule' && isNightSlot(pickupTime)
        ? pt.nightAllowance
        : whenType === 'now' && (new Date().getHours() >= 22 || new Date().getHours() < 6)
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
    const prePassGrandTotal = taxable + gstAmount;
    const passInfo = applyCabPass
      ? computeCabPassSavings(activePass, rideMode, baseFare, nightAllowance)
      : { discountAmount: 0, label: null };
    const grandTotal = Math.max(0, prePassGrandTotal - passInfo.discountAmount);
    return {
      baseFare,
      driverAllowance,
      nightAllowance,
      addonsTotal,
      gstAmount,
      prePassGrandTotal,
      passDiscount: passInfo.discountAmount,
      passLabel: passInfo.label,
      grandTotal,
      tripSummary,
    };
  };

  const activeFare = useMemo(
    () => (activeTier ? computeTierFare(activeTier) : null),
    [activeTier, rideMode, distanceKm, airportDirection, selectedPkgLabel, outstationTripType, outstationDays, pickupTime, addonQtys, activePass, applyCabPass]
  );

  const handleBookRide = () => {
    if (!activeTier || !activeFare) return;
    setFormError(null);
    if (!pickupAddress.trim() || !dropAddress.trim()) {
      setFormError('Please enter both Pickup and Drop locations.');
      document.getElementById('cab-search-bar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (activeTier.totalAvailable <= 0) {
      setFormError(`All ${activeTier.tierLabel} cabs are currently booked.`);
      return;
    }

    const assigned = activeTier.entries.find((e) => e.remainingCabs > 0) || activeTier.bestEntry;
    const m = assigned.cabMeta || {};
    const rideOtp = String(Math.floor(1000 + Math.random() * 9000));
    const effectiveTime =
      whenType === 'now'
        ? rideMode === 'ride_now'
          ? `Arriving in ${activeTier.etaMins} mins`
          : `Immediate (${pickupTime})`
        : pickupTime;
    const effectiveDate = whenType === 'now' ? todayStr : pickupDate;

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
      activeFare.prePassGrandTotal,
      activeFare.gstAmount,
      activeFare.driverAllowance
    );

    if (activeFare.passDiscount > 0 && activePass) {
      redeemPassRide();
    }

    setSelectedService({
      id: assigned.listingId,
      merchantId: assigned.merchantId,
      merchant: assigned.merchantName,
      venueName: assigned.merchantName,
      name: `${activeTier.tierLabel} (${assigned.name})`,
      category: 'CAB & TAXI BOOKING',
      price: Math.max(0, activeFare.baseFare + activeFare.driverAllowance + activeFare.nightAllowance + activeFare.addonsTotal - activeFare.passDiscount),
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
          passengers: 1,
          pickupDate: effectiveDate,
          pickupTime: effectiveTime,
          pickupAddress: pickupAddress.trim(),
          dropAddress: dropAddress.trim(),
          pickupCoords: pickupCoords || undefined,
          dropCoords: dropCoords || undefined,
          distanceKm,
          flightNumber: rideMode === 'airport' && flightNumber.trim() ? flightNumber.trim() : undefined,
          rideOtp,
          etaMins: whenType === 'now' && rideMode === 'ride_now' ? activeTier.etaMins : undefined,
          driverAllowance: activeFare.driverAllowance,
          payoutBreakdown: payoutSnapshot,
          cabPassUsed: activeFare.passDiscount > 0 && activePass
            ? { planId: activePass.planId, title: activePass.title, discountAmount: activeFare.passDiscount }
            : undefined,
        },
        visitDate: effectiveDate,
        date: effectiveDate,
        guestCount: 1,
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
        id: `cab-${Date.now()}`,
        time: effectiveTime,
        label: activeFare.tripSummary,
        price: activeFare.grandTotal,
      },
      guestCount: 1,
      selectedAddons: selectedAddonsList,
    } as any);

    router.push('/booking/checkout');
  };

  return (
    <div className="space-y-4">
      {/* Top Cab Search Bar: Pickup | Swap | Drop | When (Now / BOKSPOT Calendar) | Trip Type | Find rides */}
      <div id="cab-search-bar" className="rounded-3xl border border-slate-200 bg-white p-3 shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
          <div data-cab-dropdown="pickup" className={`relative md:col-span-3 px-3 py-1.5 rounded-2xl transition-colors ${formError && !pickupAddress.trim() ? 'bg-rose-50/70 ring-1 ring-rose-300' : 'hover:bg-slate-50'}`}>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pickup
            </span>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={pickupAddress}
                onFocus={() => {
                  setOpenMenu(null);
                  if (activeAddrField !== 'pickup') setAddrSuggestions([]);
                  setActiveAddrField('pickup');
                }}
                onChange={(e) => {
                  setPickupAddress(e.target.value);
                  setPickupCoords(null);
                  setActiveAddrField('pickup');
                  if (formError) setFormError(null);
                }}
                placeholder={`Enter pickup street in ${city}...`}
                className="w-full bg-transparent text-sm font-black text-[#0A3161] outline-none placeholder:font-semibold placeholder:text-slate-400"
              />
              {pickupAddress && (
                <button
                  type="button"
                  title="Clear pickup"
                  onClick={() => {
                    setPickupAddress('');
                    setPickupCoords(null);
                    setAddrSuggestions([]);
                    setActiveAddrField('pickup');
                  }}
                  className="shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeAddrField === 'pickup' && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={locatingGps}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-black text-[#ff6325] hover:bg-orange-50 cursor-pointer"
                >
                  {locatingGps ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
                  <span>{locatingGps ? 'Detecting GPS location...' : 'Use Current Location (GPS)'}</span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                {loadingSuggestions ? (
                  <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff6325]" /> Searching streets in {city}...
                  </div>
                ) : addrSuggestions.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {addrSuggestions.map((s) => (
                      <button
                        key={s.placeId}
                        type="button"
                        onClick={() => {
                          const parts = (s.secondaryText || '').split(',').map((p) => p.trim()).filter(Boolean);
                          const cityPart = parts.find((p) => !/^\d{6}$/.test(p) && p.toLowerCase() !== 'india' && p.toLowerCase() !== 'tamil nadu' && !s.mainText.toLowerCase().includes(p.toLowerCase()));
                          const cleanAddr = cityPart && parts.length >= 3 ? `${s.mainText}, ${parts[parts.length - 3] || cityPart}` : s.mainText;
                          setPickupAddress(cleanAddr);
                          if (typeof s.lat === 'number' && typeof s.lng === 'number') {
                            setPickupCoords({ lat: s.lat, lng: s.lng });
                          }
                          setAddrSuggestions([]);
                          setActiveAddrField(null);
                          if (formError) setFormError(null);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff6325]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-black text-[#0A3161]">{s.mainText}</p>
                          <p className="truncate text-[11px] text-slate-500">{s.secondaryText}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : pickupAddress.trim().length >= 2 ? (
                  <p className="px-3 py-2 text-xs text-slate-500">No street matches found. You can still use this address.</p>
                ) : (
                  <div className="space-y-0.5">
                    {[`${city} Airport`, `${city} Railway Station`, `${city} Bus Stand`, `${city} IT Park`].map((spot) => (
                      <button
                        key={spot}
                        type="button"
                        onClick={async () => {
                          setPickupAddress(spot);
                          setActiveAddrField(null);
                          if (formError) setFormError(null);
                          try {
                            const res = await fetch(`${apiBase}/geo/autocomplete?input=${encodeURIComponent(spot)}&city=${encodeURIComponent(city)}`);
                            if (res.ok) {
                              const json = await res.json();
                              const first = (Array.isArray(json) ? json : json?.data || [])[0];
                              if (first && typeof first.lat === 'number' && typeof first.lng === 'number') {
                                setPickupCoords({ lat: first.lat, lng: first.lng });
                              }
                            }
                          } catch {}
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5 text-slate-400" /> {spot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div data-cab-dropdown="drop" className={`relative md:col-span-3 px-3 py-1.5 rounded-2xl border-t md:border-t-0 md:border-l border-slate-100 transition-colors ${formError && !dropAddress.trim() ? 'bg-rose-50/70 ring-1 ring-rose-300' : 'hover:bg-slate-50'}`}>
            <button
              type="button"
              title="Swap Pickup & Drop"
              onClick={() => {
                const p = pickupAddress;
                const pc = pickupCoords;
                setPickupAddress(dropAddress);
                setPickupCoords(dropCoords);
                setDropAddress(p);
                setDropCoords(pc);
              }}
              className="hidden md:flex absolute -left-3.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-[#ff6325] hover:text-[#ff6325] cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 md:pl-2">
              <span className="h-2 w-2 rounded-xs bg-[#ff6325]" /> Drop
            </span>
            <div className="flex items-center gap-1 md:pl-2">
              <input
                type="text"
                value={dropAddress}
                onFocus={() => {
                  setOpenMenu(null);
                  if (activeAddrField !== 'drop') setAddrSuggestions([]);
                  setActiveAddrField('drop');
                }}
                onChange={(e) => {
                  setDropAddress(e.target.value);
                  setDropCoords(null);
                  setActiveAddrField('drop');
                  if (formError) setFormError(null);
                }}
                placeholder="Airport, station, or street..."
                className="w-full bg-transparent text-sm font-black text-[#0A3161] outline-none placeholder:font-semibold placeholder:text-slate-400"
              />
              {dropAddress && (
                <button
                  type="button"
                  title="Clear drop"
                  onClick={() => {
                    setDropAddress('');
                    setDropCoords(null);
                    setAddrSuggestions([]);
                    setActiveAddrField('drop');
                  }}
                  className="shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeAddrField === 'drop' && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                {loadingSuggestions ? (
                  <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff6325]" /> Searching streets in {city}...
                  </div>
                ) : addrSuggestions.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {addrSuggestions.map((s) => (
                      <button
                        key={s.placeId}
                        type="button"
                        onClick={() => {
                          const parts = (s.secondaryText || '').split(',').map((p) => p.trim()).filter(Boolean);
                          const cityPart = parts.find((p) => !/^\d{6}$/.test(p) && p.toLowerCase() !== 'india' && p.toLowerCase() !== 'tamil nadu' && !s.mainText.toLowerCase().includes(p.toLowerCase()));
                          const cleanAddr = cityPart && parts.length >= 3 ? `${s.mainText}, ${parts[parts.length - 3] || cityPart}` : s.mainText;
                          setDropAddress(cleanAddr);
                          if (typeof s.lat === 'number' && typeof s.lng === 'number') {
                            setDropCoords({ lat: s.lat, lng: s.lng });
                          }
                          setAddrSuggestions([]);
                          setActiveAddrField(null);
                          if (formError) setFormError(null);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff6325]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-black text-[#0A3161]">{s.mainText}</p>
                          <p className="truncate text-[11px] text-slate-500">{s.secondaryText}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : dropAddress.trim().length >= 2 ? (
                  <p className="px-3 py-2 text-xs text-slate-500">No street matches found. You can still use this address.</p>
                ) : (
                  <div className="space-y-0.5">
                    {[`${city} Airport`, `${city} Railway Station`, `${city} Bus Stand`, `${city} IT Park`].map((spot) => (
                      <button
                        key={spot}
                        type="button"
                        onClick={async () => {
                          setDropAddress(spot);
                          setActiveAddrField(null);
                          if (formError) setFormError(null);
                          try {
                            const res = await fetch(`${apiBase}/geo/autocomplete?input=${encodeURIComponent(spot)}&city=${encodeURIComponent(city)}`);
                            if (res.ok) {
                              const json = await res.json();
                              const first = (Array.isArray(json) ? json : json?.data || [])[0];
                              if (first && typeof first.lat === 'number' && typeof first.lng === 'number') {
                                setDropCoords({ lat: first.lat, lng: first.lng });
                              }
                            }
                          } catch {}
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5 text-slate-400" /> {spot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div data-cab-dropdown="when" className="relative md:col-span-2 px-3 py-1.5 rounded-2xl hover:bg-slate-50 border-t md:border-t-0 md:border-l border-slate-100">
            <span className="block text-[10px] font-bold uppercase text-slate-400">When</span>
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setCalendarViewDate(new Date(pickupDate || todayStr));
                setOpenMenu((m) => (m === 'when' ? null : 'when'));
              }}
              className="flex w-full items-center justify-between bg-transparent text-sm font-black text-[#0A3161] outline-none cursor-pointer"
            >
              <span className="truncate">
                {whenType === 'now'
                  ? 'Now (5–10m)'
                  : `${new Date(`${pickupDate}T00:00:00`).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })} • ${pickupTime}`}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {openMenu === 'when' && (
              <div className="absolute right-0 top-full z-50 mt-3 w-[calc(100vw-2rem)] sm:w-[540px] rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl text-slate-900">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
                    {/* Left Column: Now + Custom Time Picker */}
                    <div className="sm:col-span-5 flex flex-col gap-2.5 sm:border-r sm:border-slate-100 sm:pr-3.5">
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setWhenType('now');
                            setOpenMenu(null);
                          }}
                          className={`w-full rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                            whenType === 'now'
                              ? 'border-[#ff6325] bg-orange-50/60 ring-1 ring-[#ff6325]/30'
                              : 'border-slate-200 bg-white hover:border-[#ff6325]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#0A3161]">
                              <Zap className="h-3.5 w-3.5 text-[#ff6325]" /> Now (5–10m)
                            </span>
                            {whenType === 'now' && <Check className="h-3.5 w-3.5 text-[#ff6325]" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">Immediate cab pickup</p>
                        </button>

                        {/* Custom Time Selector (Sleek & Compact) */}
                        <div
                          className={`rounded-2xl border p-2.5 space-y-2 transition-all ${
                            whenType === 'schedule'
                              ? 'border-[#0A3161] bg-slate-50/70'
                              : 'border-slate-200 bg-slate-50/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#0A3161]">
                              <Clock className="h-3 w-3 text-[#ff6325]" /> Pickup Time
                            </span>
                            <span className="text-[11px] font-black text-[#ff6325]">{pickupTime}</span>
                          </div>

                          {(() => {
                            const m = pickupTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
                            const curH = m ? parseInt(m[1], 10) : 10;
                            const curM = m ? parseInt(m[2], 10) : 0;
                            const curP = m ? m[3].toUpperCase() : 'AM';
                            const setTime = (h: number, min: number, p: string) => {
                              setPickupTime(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')} ${p}`);
                              setWhenType('schedule');
                            };
                            return (
                              <div className="space-y-1.5">
                                <div className="grid grid-cols-2 gap-1.5">
                                  {/* Hour Stepper */}
                                  <div className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center">
                                    <span className="block text-[8px] font-bold uppercase tracking-wider text-slate-400">Hr</span>
                                    <div className="mt-0.5 flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => setTime(curH === 1 ? 12 : curH - 1, curM, curP)}
                                        className="h-5 w-5 rounded bg-slate-100 text-[11px] font-black text-[#0A3161] hover:bg-orange-50 hover:text-[#ff6325] cursor-pointer"
                                      >
                                        -
                                      </button>
                                      <span className="text-xs font-black text-[#0A3161]">{String(curH).padStart(2, '0')}</span>
                                      <button
                                        type="button"
                                        onClick={() => setTime(curH === 12 ? 1 : curH + 1, curM, curP)}
                                        className="h-5 w-5 rounded bg-slate-100 text-[11px] font-black text-[#0A3161] hover:bg-orange-50 hover:text-[#ff6325] cursor-pointer"
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>

                                  {/* Minute Stepper */}
                                  <div className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center">
                                    <span className="block text-[8px] font-bold uppercase tracking-wider text-slate-400">Min</span>
                                    <div className="mt-0.5 flex items-center justify-between">
                                      <button
                                        type="button"
                                        onClick={() => setTime(curH, curM < 5 ? 55 : curM - 5, curP)}
                                        className="h-5 w-5 rounded bg-slate-100 text-[11px] font-black text-[#0A3161] hover:bg-orange-50 hover:text-[#ff6325] cursor-pointer"
                                      >
                                        -
                                      </button>
                                      <span className="text-xs font-black text-[#0A3161]">{String(curM).padStart(2, '0')}</span>
                                      <button
                                        type="button"
                                        onClick={() => setTime(curH, curM >= 55 ? 0 : curM + 5, curP)}
                                        className="h-5 w-5 rounded bg-slate-100 text-[11px] font-black text-[#0A3161] hover:bg-orange-50 hover:text-[#ff6325] cursor-pointer"
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* AM / PM Toggle */}
                                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-0.5">
                                  {(['AM', 'PM'] as const).map((period) => (
                                    <button
                                      key={period}
                                      type="button"
                                      onClick={() => setTime(curH, curM, period)}
                                      className={`rounded-md py-1 text-[11px] font-black cursor-pointer transition-all ${
                                        curP === period
                                          ? 'bg-[#0A3161] text-white shadow-xs'
                                          : 'text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      {period}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setWhenType('schedule');
                          setOpenMenu(null);
                        }}
                        className="w-full rounded-xl bg-[#ff6325] hover:bg-[#e5551c] py-2 text-[11px] font-black text-white shadow-sm cursor-pointer transition-colors"
                      >
                        Confirm {new Date(`${pickupDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} • {pickupTime}
                      </button>
                    </div>

                    {/* Right Column: BOKSPOT Calendar */}
                    <div className="sm:col-span-7">
                      <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-1.5 mb-2 border border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            const newD = new Date(calendarViewDate);
                            newD.setMonth(newD.getMonth() - 1);
                            setCalendarViewDate(newD);
                          }}
                          className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-600 hover:bg-white hover:shadow-xs transition-all cursor-pointer"
                        >
                          <ChevronLeft size={15} />
                        </button>
                        <span className="font-extrabold text-xs sm:text-sm tracking-tight text-[#0A3161]">
                          {calendarViewDate.toLocaleString('default', { month: 'long' })} {calendarViewDate.getFullYear()}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const newD = new Date(calendarViewDate);
                            newD.setMonth(newD.getMonth() + 1);
                            setCalendarViewDate(newD);
                          }}
                          className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-600 hover:bg-white hover:shadow-xs transition-all cursor-pointer"
                        >
                          <ChevronRight size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                          <div key={day} className="py-0.5">{day}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {(() => {
                          const year = calendarViewDate.getFullYear();
                          const month = calendarViewDate.getMonth();
                          const firstDayIndex = new Date(year, month, 1).getDay();
                          const totalDays = new Date(year, month + 1, 0).getDate();

                          const cells = [];
                          for (let i = 0; i < firstDayIndex; i++) {
                            cells.push(<div key={`empty-${i}`} className="h-7 w-7" />);
                          }

                          for (let day = 1; day <= totalDays; day++) {
                            const monthStr = String(month + 1).padStart(2, '0');
                            const dayStr = String(day).padStart(2, '0');
                            const dateStr = `${year}-${monthStr}-${dayStr}`;
                            const isSelected = whenType === 'schedule' && dateStr === pickupDate;
                            const isPast = dateStr < todayStr;

                            cells.push(
                              <button
                                key={`day-${day}`}
                                type="button"
                                disabled={isPast}
                                onClick={() => {
                                  setPickupDate(dateStr);
                                  setWhenType('schedule');
                                }}
                                className={`h-7 w-7 mx-auto rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                                  isSelected
                                    ? 'bg-[#ff6325] text-white shadow-sm font-black'
                                    : isPast
                                    ? 'text-slate-300 cursor-not-allowed'
                                    : 'hover:bg-orange-50 hover:text-[#ff6325] text-slate-700 cursor-pointer'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          }
                          return cells;
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
            )}
          </div>

          <div data-cab-dropdown="trip" className="relative md:col-span-2 px-3 py-1.5 rounded-2xl hover:bg-slate-50 border-t md:border-t-0 md:border-l border-slate-100">
            <span className="block text-[10px] font-bold uppercase text-slate-400">Trip Type</span>
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setOpenMenu((m) => (m === 'trip' ? null : 'trip'));
              }}
              className="flex w-full items-center justify-between bg-transparent text-sm font-black text-[#0A3161] outline-none cursor-pointer"
            >
              <span>
                {rideMode === 'ride_now'
                  ? 'One Way'
                  : rideMode === 'outstation'
                  ? 'Round Trip'
                  : rideMode === 'airport'
                  ? 'Airport'
                  : 'Hourly'}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>

            {openMenu === 'trip' && (
              <div className="absolute left-0 top-full z-40 mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {[
                  { id: 'ride_now', label: 'One Way', icon: <Zap className="h-3.5 w-3.5" /> },
                  { id: 'outstation', label: 'Round Trip', icon: <Route className="h-3.5 w-3.5" /> },
                  { id: 'airport', label: 'Airport', icon: <Plane className="h-3.5 w-3.5" /> },
                  { id: 'local', label: 'Hourly', icon: <Clock className="h-3.5 w-3.5" /> },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const val = opt.id as RideMode;
                      setRideMode(val);
                      if (val === 'outstation') setOutstationTripType('round_trip');
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                      rideMode === opt.id ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">{opt.icon} {opt.label}</span>
                    {rideMode === opt.id && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={() => document.getElementById('cab-rides-list')?.scrollIntoView({ behavior: 'smooth' })}
              className="w-full rounded-2xl bg-[#ff6325] hover:bg-[#e5551c] py-3 px-4 text-xs font-black text-white shadow-md cursor-pointer transition-colors"
            >
              Find rides
            </button>
          </div>
        </div>
      </div>

      {/* Clean Filter & Trust Bar (No duplicate mode pills or popular chips) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAcOnly((p) => !p)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
              acOnly ? 'border-[#0A3161] bg-[#0A3161] text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-[#0A3161]'
            }`}
          >
            AC Only
          </button>
          <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified Chauffeurs • Live GPS
          </span>
        </div>

        <div data-cab-dropdown="sort" className="relative">
          <button
            type="button"
            onClick={() => {
              setActiveAddrField(null);
              setOpenMenu((m) => (m === 'sort' ? null : 'sort'));
            }}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A3161] hover:border-[#ff6325] outline-none cursor-pointer"
          >
            <span>Sort: {sortBy === 'recommended' ? 'Recommended' : 'Lowest Fare'}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {openMenu === 'sort' && (
            <div className="absolute right-0 top-full z-40 mt-2 w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {[
                { id: 'recommended', label: 'Recommended' },
                { id: 'price', label: 'Lowest Fare' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSortBy(s.id as any);
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                    sortBy === s.id ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{s.label}</span>
                  {sortBy === s.id && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mode-Specific Controls (Airport, Hourly, Round Trip Days) */}
      {(rideMode === 'airport' || rideMode === 'local' || rideMode === 'outstation') && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs">

          {rideMode === 'airport' && (
            <div className="flex items-center gap-2">
              {(['pickup', 'drop'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAirportDirection(d)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                    airportDirection === d ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {d === 'pickup' ? 'Airport Pickup' : 'Airport Drop'}
                </button>
              ))}
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value.toUpperCase())}
                placeholder="Flight No. (opt)"
                className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold"
              />
            </div>
          )}

          {rideMode === 'local' && activeTier?.bestEntry.cabMeta?.localPackages && (
            <div className="flex flex-wrap gap-1.5">
              {activeTier.bestEntry.cabMeta.localPackages.filter((p: any) => p.enabled).map((pkg: any) => (
                <button
                  key={pkg.id || pkg.label}
                  type="button"
                  onClick={() => setSelectedPkgLabel(pkg.label)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                    selectedPkgLabel === pkg.label ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]' : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {pkg.label} (₹{pkg.price})
                </button>
              ))}
            </div>
          )}

          {rideMode === 'outstation' && (
            <div data-cab-dropdown="days" className="relative flex items-center gap-2">
              <span className="font-bold text-slate-700">Duration:</span>
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'days' ? null : 'days'))}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white text-[#0A3161] px-3 py-1.5 text-xs font-bold hover:border-[#ff6325] cursor-pointer"
              >
                <span>{outstationDays} Day{outstationDays > 1 ? 's' : ''}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
              {openMenu === 'days' && (
                  <div className="absolute left-16 top-full z-50 mt-1.5 w-36 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {[1, 2, 3, 4, 5, 7].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setOutstationDays(d);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          outstationDays === d ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{d} Day{d > 1 ? 's' : ''}</span>
                        {outstationDays === d && <Check className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Layout: Left Rides List (8 cols) + Right "Your booking" Summary (4 cols) */}
      <div id="cab-rides-list" className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-3">
          <p className="text-xs font-black text-[#0A3161]">
            {tierGroups.length} {tierGroups.length === 1 ? 'ride' : 'rides'} available
          </p>

          {tierGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center space-y-1.5">
              <Car className="mx-auto h-8 w-8 text-slate-400" />
              <p className="text-sm font-black text-slate-800">No cabs available right now</p>
              <p className="text-xs text-slate-500">
                Try switching trip type or wait for fleet partners to go online.
              </p>
            </div>
          ) : (
            tierGroups.map((tier, idx) => {
              const fare = computeTierFare(tier);
              const selected = activeTier?.tierKey === tier.tierKey;
              const soldOut = tier.totalAvailable <= 0;
              const pt = getPlatformTierTariff(tier.tierLabel);
              const modelsDisplay =
                tier.modelsSample && tier.modelsSample.toLowerCase() !== tier.tierLabel.toLowerCase()
                  ? tier.modelsSample
                  : '';

              return (
                <div
                  key={tier.tierKey}
                  onClick={() => !soldOut && setSelectedTierKey(tier.tierKey)}
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 transition-all ${
                    soldOut
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                      : selected
                      ? 'border-[#ff6325] bg-orange-50/40 shadow-sm ring-1 ring-[#ff6325]/30'
                      : 'border-slate-200 bg-white hover:border-[#ff6325]/60 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${selected ? 'bg-[#ff6325] text-white' : 'bg-slate-100 text-[#0A3161]'}`}>
                      <Car className="h-6 w-6" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-black text-[#0A3161]">{tier.tierLabel}</span>
                        {idx === 0 && !soldOut && (
                          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-black text-[#ff6325]">
                            Fastest
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {tier.totalAvailable} nearby
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {tier.seats} seats • {tier.luggageBags} bags • {tier.acEnabled ? 'AC' : 'Non-AC'}
                        {modelsDisplay ? ` • ${modelsDisplay}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {whenType === 'now' && rideMode === 'ride_now' && !soldOut && (
                          <span className="text-[11px] font-bold text-emerald-700">● {tier.etaMins} min away</span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-400">
                          {rideMode === 'ride_now'
                            ? `₹${pt.rideNowExtraPerKm}/km after ${pt.rideNowIncludedKm} km`
                            : rideMode === 'outstation'
                            ? `₹${pt.roundTripPerKm}/km`
                            : 'Platform standard rate'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right space-y-1.5 shrink-0">
                    <p className="text-lg font-black text-[#0A3161]">₹{fare.grandTotal.toLocaleString()}</p>
                    <button
                      type="button"
                      disabled={soldOut}
                      className={`rounded-xl px-4 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                        soldOut
                          ? 'bg-slate-200 text-slate-500'
                          : selected
                          ? 'bg-[#ff6325] text-white shadow-xs'
                          : 'border border-slate-200 bg-white text-[#0A3161] hover:border-[#ff6325]'
                      }`}
                    >
                      {soldOut ? 'Booked' : selected ? '✓ Selected' : 'Select'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: "Your booking" Summary Card (Matching Reference Screenshot) */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 sticky top-28">
          <h3 className="text-base font-black text-[#0A3161]">Your booking</h3>

          <CabRouteMap
            pickupCoords={pickupCoords}
            dropCoords={dropCoords}
            routePoints={routePoints}
            cityCenter={cityCenter}
            distanceKm={distanceKm}
            durationMins={routeDurationMins}
          />

          <div className="space-y-2 text-xs border-b border-slate-100 pb-3">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Route</span>
              <span className="font-bold text-slate-900 text-right truncate max-w-[180px]">
                {pickupAddress.trim() || city} → {dropAddress.trim() || 'Drop'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Trip</span>
              <span className="font-bold text-slate-900">
                {rideMode === 'ride_now' ? 'One Way' : rideMode === 'outstation' ? 'Round Trip' : rideMode === 'airport' ? 'Airport' : 'Hourly'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Ride</span>
              <span className="font-bold text-slate-900">{activeTier?.tierLabel || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">When</span>
              <span className="font-bold text-slate-900">
                {whenType === 'now' ? 'Now (5–10m)' : `${pickupDate} • ${pickupTime}`}
              </span>
            </div>
          </div>

          {/* Optional Add-ons (Readable without truncation) */}
          {activeTier?.bestEntry.cabMeta?.addons && activeTier.bestEntry.cabMeta.addons.length > 0 && (
            <div className="space-y-2 border-b border-slate-100 pb-3">
              <span className="flex items-center gap-1 text-[11px] font-black text-[#0A3161]">
                <Sparkles className="h-3 w-3 text-[#ff6325]" /> Add-ons
              </span>
              {activeTier.bestEntry.cabMeta.addons.map((ad: any) => {
                const q = addonQtys[ad.id] || 0;
                const isUnlimited = ad.stockType === 'UNLIMITED';
                const maxAllowed = isUnlimited ? 10 : Number(ad.maxStock ?? 5);
                const std = PLATFORM_CAB_ADDONS.find((p) => p.id === ad.id || p.name === ad.name);
                const unitPrice = std ? std.price : Number(ad.price);
                return (
                  <div key={ad.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-700 font-medium leading-tight flex-1">
                      {ad.name} <span className="font-bold text-slate-500">(₹{unitPrice})</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button type="button" onClick={() => setAddonQtys((p) => ({ ...p, [ad.id]: Math.max(0, q - 1) }))} className="h-5 w-5 rounded border border-slate-200 font-bold hover:border-[#ff6325] cursor-pointer">-</button>
                      <span className="w-3 text-center font-black text-[#0A3161]">{q}</span>
                      <button type="button" disabled={q >= maxAllowed} onClick={() => setAddonQtys((p) => ({ ...p, [ad.id]: Math.min(maxAllowed, q + 1) }))} className="h-5 w-5 rounded border border-slate-200 font-bold hover:border-[#ff6325] disabled:opacity-40 cursor-pointer">+</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Cab Pass */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5 text-[11px] space-y-1.5">
            {activePass ? (
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 font-bold text-indigo-900">
                  <input type="checkbox" checked={applyCabPass} onChange={(e) => setApplyCabPass(e.target.checked)} className="accent-[#ff6325]" />
                  <span>🎫 {activePass.title} ({activePass.remainingRides} left)</span>
                </label>
                {activeFare && activeFare.passDiscount > 0 && (
                  <span className="font-black text-emerald-700">-₹{activeFare.passDiscount}</span>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-900">🎫 Save with Cab Pass</span>
                  <button type="button" onClick={() => setShowPassPicker((p) => !p)} className="font-black text-[#ff6325] cursor-pointer">
                    {showPassPicker ? 'Close' : 'View'}
                  </button>
                </div>
                {showPassPicker && (
                  <div className="space-y-1 pt-1.5">
                    {CAB_PASS_PLANS.map((plan) => (
                      <div key={plan.id} className="flex items-center justify-between rounded-lg bg-white px-2 py-1.5 border border-indigo-100">
                        <span className="font-bold text-slate-800">{plan.title} • ₹{plan.price}</span>
                        <button type="button" onClick={() => { activatePass(plan.id); setShowPassPicker(false); }} className="rounded bg-[#ff6325] px-2 py-0.5 text-[10px] font-black text-white">
                          Activate
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-baseline justify-between">
              <button
                type="button"
                onClick={() => setShowFareDetails((p) => !p)}
                className="inline-flex items-center gap-1 text-sm font-black text-[#0A3161] hover:text-[#ff6325] cursor-pointer"
              >
                <span>Total</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showFareDetails ? 'rotate-180' : ''}`} />
              </button>
              <span className="text-2xl font-black text-[#0A3161]">
                ₹{(activeFare?.grandTotal ?? 0).toLocaleString()}
              </span>
            </div>

            {showFareDetails && activeFare && (
              <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] space-y-1 text-slate-600">
                <div className="flex justify-between"><span>Base Fare</span><span className="font-bold">₹{activeFare.baseFare}</span></div>
                {activeFare.driverAllowance > 0 && (
                  <div className="flex justify-between"><span>Driver Allowance</span><span className="font-bold">₹{activeFare.driverAllowance}</span></div>
                )}
                {activeFare.nightAllowance > 0 && (
                  <div className="flex justify-between"><span>Night Allowance</span><span className="font-bold">₹{activeFare.nightAllowance}</span></div>
                )}
                {activeFare.addonsTotal > 0 && (
                  <div className="flex justify-between"><span>Add-ons</span><span className="font-bold">₹{activeFare.addonsTotal}</span></div>
                )}
                <div className="flex justify-between"><span>GST ({CAB_PLATFORM_GST_PERCENT}%)</span><span className="font-bold">₹{activeFare.gstAmount}</span></div>
                {activeFare.passDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>Cab Pass</span><span className="font-bold">-₹{activeFare.passDiscount}</span></div>
                )}
              </div>
            )}
          </div>

          {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

          <button
            type="button"
            disabled={!activeTier || activeTier.totalAvailable <= 0}
            onClick={handleBookRide}
            className="w-full rounded-2xl bg-[#ff6325] hover:bg-[#e5551c] py-3.5 text-sm font-black text-white shadow-md disabled:bg-slate-300 cursor-pointer transition-colors"
          >
            {activeTier && activeTier.totalAvailable <= 0 ? 'All Cabs Booked' : 'Continue'}
          </button>

          <p className="text-center text-[11px] text-slate-400">
            Price includes taxes (5% GST) • ₹0 security deposit
          </p>
        </div>
      </div>
    </div>
  );
}
