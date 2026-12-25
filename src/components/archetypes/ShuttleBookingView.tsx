'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Bus,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';
import CabRouteMap from './CabRouteMap';

export interface ShuttleStop {
  id: string;
  name: string;
  time: string;
  landmark?: string;
  fareFromOrigin?: number;
  lat?: number;
  lng?: number;
}

export interface ShuttleTrip {
  tripId: string;
  serviceId: string;
  merchantId: string;
  merchantName: string;
  routeName: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationLabel: string;
  transitMode: 'shuttle' | 'carpool' | 'airport';
  vehicleType: string;
  vehicleName: string;
  acEnabled: boolean;
  totalSeats: number;
  availableSeats: number;
  bookedSeatNumbers: string[];
  luggageAllowance: string;
  driverName?: string;
  driverRating?: number;
  driverRides?: number;
  frequencyLabel?: string;
  vehiclePhotos?: { exterior?: string; interior?: string };
  freeCancellation?: boolean;
  negotiable?: boolean;
  pricePerSeat: number;
  stops: ShuttleStop[];
  originCoords?: { lat: number; lng: number } | null;
  destCoords?: { lat: number; lng: number } | null;
  raw?: any;
}

const SHUTTLE_GST_PERCENT = 5;

function parseTimeMinutes(t: string): number {
  const m = String(t || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const p = (m[3] || '').toUpperCase();
  if (p === 'PM' && h !== 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return h * 60 + min;
}

function getTimeBucket(t: string): 'morning' | 'afternoon' | 'evening' {
  const mins = parseTimeMinutes(t);
  const h = Math.floor(mins / 60);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function getDepartureStatus(departureTime: string, travelDate: string, nowMs: number): { label: string; tone: 'emerald' | 'amber' | 'navy' } {
  const todayStr = new Date(nowMs).toISOString().split('T')[0];
  if (travelDate > todayStr) return { label: 'Scheduled • On Time', tone: 'navy' };
  const now = new Date(nowMs);
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const depMins = parseTimeMinutes(departureTime);
  const diff = depMins - nowMins;
  if (diff > 0 && diff <= 20) return { label: `Boarding in ${diff}m`, tone: 'amber' };
  if (diff > 20 && diff <= 120) return { label: `Departs in ${diff}m`, tone: 'emerald' };
  return { label: 'On Time • Live GPS', tone: 'emerald' };
}

function normalizeShuttleRecord(item: any, idx: number, bookings: any[], travelDate: string): ShuttleTrip | null {
  if (!item) return null;
  const meta = item.shuttleMeta || item.microTransit || item.metadata?.shuttleMeta || item.metadata?.microTransit || {};
  const isShuttleLike =
    Boolean(item.tripId || item.shuttleMeta || item.microTransit || item.departureTime) ||
    String(item.category?.slug || item.category || '').toLowerCase().includes('shuttle');

  if (!isShuttleLike) return null;

  const tripId = String(item.tripId || item.id || `shuttle-${idx}`);
  const origin = String(meta.origin || item.origin || item.city || 'Origin').trim();
  const destination = String(meta.destination || item.destination || 'Destination').trim();
  const routeName = String(meta.routeName || item.routeName || item.name || `${origin} → ${destination}`);
  const departureTime = String(meta.departureTime || item.departureTime || '07:00 AM');
  const arrivalTime = String(meta.arrivalTime || item.arrivalTime || '10:00 AM');
  const durationLabel = String(meta.durationLabel || item.durationLabel || item.duration || 'Scheduled');

  const rawStops: any[] = Array.isArray(meta.stops)
    ? meta.stops
    : Array.isArray(item.stops)
    ? item.stops
    : [];

  const stops: ShuttleStop[] =
    rawStops.length > 0
      ? rawStops.map((s: any, si: number) => ({
          id: String(s.id || `stop-${si}`),
          name: String(s.name || s.stopName || `Stop ${si + 1}`),
          time: String(s.time || s.eta || (si === 0 ? departureTime : arrivalTime)),
          landmark: s.landmark ? String(s.landmark) : undefined,
          fareFromOrigin: typeof s.fareFromOrigin === 'number' ? s.fareFromOrigin : undefined,
          lat: typeof s.lat === 'number' ? s.lat : undefined,
          lng: typeof s.lng === 'number' ? s.lng : undefined,
        }))
      : [
          { id: 'stop-origin', name: origin, time: departureTime },
          { id: 'stop-dest', name: destination, time: arrivalTime },
        ];

  const totalSeats = Math.max(1, Number(meta.totalSeats ?? item.totalSeats ?? item.capacity ?? 12));
  const apiAvail = Number(meta.availableSeats ?? item.availableSeats ?? totalSeats);

  const bookedSeats = (bookings || []).reduce((sum: number, b: any) => {
    const sameTrip =
      b.serviceId === tripId ||
      b.metadata?.shuttleBooking?.tripId === tripId ||
      (b.serviceName && b.serviceName === routeName);
    const sameDate = String(b.date || b.metadata?.visitDate || '').slice(0, 10) === travelDate;
    const st = String(b.status || '').toUpperCase();
    if (sameTrip && sameDate && st !== 'CANCELLED' && st !== 'NO_SHOW') {
      return sum + Math.max(1, Number(b.guestCount || b.metadata?.shuttleBooking?.seats || 1));
    }
    return sum;
  }, 0);

  const availableSeats = Math.max(0, apiAvail - bookedSeats);
  const pricePerSeat = Math.max(1, Number(meta.pricePerSeat ?? item.pricePerSeat ?? item.price ?? 299));
  const rawMode = String(meta.transitMode || item.transitMode || '').toLowerCase();
  const transitMode: 'shuttle' | 'carpool' | 'airport' = rawMode.includes('carpool')
    ? 'carpool'
    : rawMode.includes('airport') || routeName.toLowerCase().includes('airport')
    ? 'airport'
    : 'shuttle';

  return {
    tripId,
    serviceId: String(item.serviceId || item.id || tripId),
    merchantId: String(item.merchantId || item.merchant?.id || ''),
    merchantName: String(item.merchant?.name || item.merchantName || item.operatorName || 'BokSpot Micro-Transit'),
    routeName,
    origin,
    destination,
    departureTime,
    arrivalTime,
    durationLabel,
    transitMode,
    vehicleType: String(meta.vehicleType || item.vehicleType || 'AC Shuttle Van'),
    vehicleName: String(meta.vehicleName || item.vehicleName || 'Force Traveller / Van'),
    acEnabled: meta.acEnabled !== false && item.acEnabled !== false,
    totalSeats,
    availableSeats,
    bookedSeatNumbers: Array.isArray(meta.bookedSeatNumbers || item.bookedSeatNumbers)
      ? (meta.bookedSeatNumbers || item.bookedSeatNumbers).map(String)
      : [],
    luggageAllowance: String(meta.luggageAllowance || item.luggageAllowance || '1 Cabin Bag + 1 Backpack'),
    driverName: meta.driverName || item.driverName ? String(meta.driverName || item.driverName) : undefined,
    driverRating: typeof (meta.driverRating ?? item.driverRating) === 'number' ? Number(meta.driverRating ?? item.driverRating) : undefined,
    driverRides: typeof (meta.driverRides ?? item.driverRides) === 'number' ? Number(meta.driverRides ?? item.driverRides) : undefined,
    frequencyLabel: meta.frequencyLabel || item.frequencyLabel ? String(meta.frequencyLabel || item.frequencyLabel) : undefined,
    vehiclePhotos: meta.vehiclePhotos || item.vehiclePhotos || undefined,
    freeCancellation: meta.freeCancellation !== false && item.freeCancellation !== false,
    negotiable: transitMode === 'carpool' || Boolean(meta.negotiable ?? item.negotiable),
    pricePerSeat,
    stops,
    originCoords: item.originCoords || meta.originCoords || null,
    destCoords: item.destCoords || meta.destCoords || null,
    raw: item,
  };
}

export default function ShuttleBookingView({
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

  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [fromCoords, setFromCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [toCoords, setToCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [cityCenter, setCityCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [routePoints, setRoutePoints] = useState<[number, number][]>([]);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | undefined>(undefined);
  const [routeDurationMins, setRouteDurationMins] = useState<number | null>(null);

  const [travelDate, setTravelDate] = useState(initialDate || todayStr);
  const [seatCount, setSeatCount] = useState(1);
  const [transitModeFilter, setTransitModeFilter] = useState<'all' | 'shuttle' | 'carpool' | 'airport'>('all');
  const [timeSlotFilter, setTimeSlotFilter] = useState<'all' | 'morning' | 'afternoon' | 'evening'>('all');
  const [acOnly, setAcOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'earliest' | 'price'>('earliest');

  const [openMenu, setOpenMenu] = useState<'date' | 'seats' | 'sort' | 'timing' | 'boarding' | 'drop' | null>(null);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(() => new Date());
  const [activeAddrField, setActiveAddrField] = useState<'from' | 'to' | null>(null);
  const [addrSuggestions, setAddrSuggestions] = useState<
    { placeId: string; mainText: string; secondaryText: string; description: string; lat: number | null; lng: number | null }[]
  >([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [liveApiTrips, setLiveApiTrips] = useState<any[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [expandedStopsTripId, setExpandedStopsTripId] = useState<string | null>(null);
  const [boardingStopId, setBoardingStopId] = useState<string>('');
  const [dropStopId, setDropStopId] = useState<string>('');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [showSeatMap, setShowSeatMap] = useState(true);
  const [shuttleTripDirection, setShuttleTripDirection] = useState<'one_way' | 'round_trip'>('one_way');
  const [showNegotiate, setShowNegotiate] = useState(false);
  const [offerFare, setOfferFare] = useState<string>('');
  const [offerStatusMsg, setOfferStatusMsg] = useState<string | null>(null);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());
  const [showFareDetails, setShowFareDetails] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowTickMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000/api/v1';
  const shuttleEndpoint = process.env.NEXT_PUBLIC_SHUTTLE_API_URL || `${apiBase}/shuttle/trips`;

  const selectCorridor = async (originText: string, destText: string) => {
    setFromLocation(originText);
    setToLocation(destText);
    setActiveAddrField(null);
    setOpenMenu(null);
    try {
      const [r1, r2] = await Promise.all([
        fetch(`${apiBase}/geo/autocomplete?input=${encodeURIComponent(originText)}`),
        fetch(`${apiBase}/geo/autocomplete?input=${encodeURIComponent(destText === 'Pondicherry' ? 'Puducherry, India' : destText)}`),
      ]);
      if (r1.ok) {
        const j1 = await r1.json();
        const f1 = (Array.isArray(j1) ? j1 : j1?.data || [])[0];
        if (f1 && typeof f1.lat === 'number' && typeof f1.lng === 'number') {
          setFromCoords({ lat: f1.lat, lng: f1.lng });
        }
      }
      if (r2.ok) {
        const j2 = await r2.json();
        const f2 = (Array.isArray(j2) ? j2 : j2?.data || [])[0];
        if (f2 && typeof f2.lat === 'number' && typeof f2.lng === 'number') {
          setToCoords({ lat: f2.lat, lng: f2.lng });
        }
      }
    } catch {}
  };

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

  const fetchRealtimeShuttles = useCallback(async () => {
    setLoadingTrips(true);
    try {
      const params = new URLSearchParams({
        date: travelDate,
        city,
        seats: String(seatCount),
      });
      if (fromLocation.trim()) params.set('origin', fromLocation.trim());
      if (toLocation.trim()) params.set('destination', toLocation.trim());

      const res = await fetch(`${shuttleEndpoint}?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : Array.isArray(json?.trips) ? json.trips : [];
        setLiveApiTrips(rows);
      } else {
        setLiveApiTrips([]);
      }
    } catch {
      setLiveApiTrips([]);
    } finally {
      setLoadingTrips(false);
    }
  }, [shuttleEndpoint, travelDate, city, seatCount, fromLocation, toLocation]);

  useEffect(() => {
    fetchRealtimeShuttles();
  }, [fetchRealtimeShuttles]);

  // Outside click & Escape handler
  useEffect(() => {
    if (!openMenu && !activeAddrField) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const hitMenu = target?.closest('[data-shuttle-dropdown]')?.getAttribute('data-shuttle-dropdown');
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

  // Live Ola Maps autocomplete for From / To
  useEffect(() => {
    if (!activeAddrField) return;
    const query = (activeAddrField === 'from' ? fromLocation : toLocation).trim();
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
      } catch {}
      finally {
        setLoadingSuggestions(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeAddrField, fromLocation, toLocation, city, cityCenter, apiBase]);

  // Live route directions
  useEffect(() => {
    if (!fromCoords || !toCoords) {
      setRoutePoints([]);
      setRouteDistanceKm(undefined);
      setRouteDurationMins(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${apiBase}/geo/directions?originLat=${fromCoords.lat}&originLng=${fromCoords.lng}&destLat=${toCoords.lat}&destLng=${toCoords.lng}`
        );
        if (res.ok && !cancelled) {
          const json = await res.json();
          const data = json?.data || json;
          if (typeof data?.distanceKm === 'number') setRouteDistanceKm(data.distanceKm);
          if (typeof data?.durationMins === 'number') setRouteDurationMins(data.durationMins);
          if (Array.isArray(data?.points)) setRoutePoints(data.points);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [fromCoords, toCoords, apiBase]);

  const shuttleTrips = useMemo<ShuttleTrip[]>(() => {
    const combinedRaw = [...liveApiTrips];

    (services || []).forEach((svc: any) => {
      const listings =
        Array.isArray(svc.listings) && svc.listings.length > 0
          ? svc.listings
          : Array.isArray(svc.metadata?.listings) && svc.metadata.listings.length > 0
          ? svc.metadata.listings
          : [svc];
      listings.forEach((l: any) => {
        combinedRaw.push({
          ...svc,
          ...l,
          serviceId: svc.id,
          merchantId: svc.merchantId || svc.merchant?.id,
          merchantName: svc.merchant?.name || svc.merchantName,
        });
      });
    });

    const seen = new Set<string>();
    const normalized: ShuttleTrip[] = [];
    combinedRaw.forEach((item, idx) => {
      const t = normalizeShuttleRecord(item, idx, bookings, travelDate);
      if (!t || seen.has(t.tripId)) return;
      seen.add(t.tripId);

      if (fromLocation.trim()) {
        const fq = fromLocation.trim().toLowerCase().split(',')[0];
        const matchOrigin =
          t.origin.toLowerCase().includes(fq) ||
          t.routeName.toLowerCase().includes(fq) ||
          t.stops.some((s) => s.name.toLowerCase().includes(fq));
        if (!matchOrigin) return;
      }

      if (toLocation.trim()) {
        const tq = toLocation.trim().toLowerCase().split(',')[0];
        const matchDest =
          t.destination.toLowerCase().includes(tq) ||
          t.routeName.toLowerCase().includes(tq) ||
          t.stops.some((s) => s.name.toLowerCase().includes(tq));
        if (!matchDest) return;
      }

      if (acOnly && !t.acEnabled) return;
      if (transitModeFilter !== 'all' && t.transitMode !== transitModeFilter) return;
      if (timeSlotFilter !== 'all' && getTimeBucket(t.departureTime) !== timeSlotFilter) return;

      normalized.push(t);
    });

    normalized.sort((a, b) => {
      if (sortBy === 'price') return a.pricePerSeat - b.pricePerSeat;
      return parseTimeMinutes(a.departureTime) - parseTimeMinutes(b.departureTime);
    });

    return normalized;
  }, [liveApiTrips, services, bookings, travelDate, fromLocation, toLocation, acOnly, transitModeFilter, timeSlotFilter, sortBy]);

  useEffect(() => {
    if (shuttleTrips.length > 0 && !shuttleTrips.some((t) => t.tripId === selectedTripId)) {
      const firstAvail = shuttleTrips.find((t) => t.availableSeats >= seatCount) || shuttleTrips[0];
      setSelectedTripId(firstAvail.tripId);
    }
  }, [shuttleTrips, selectedTripId, seatCount]);

  const activeTrip = useMemo(
    () => shuttleTrips.find((t) => t.tripId === selectedTripId) || shuttleTrips[0] || null,
    [shuttleTrips, selectedTripId]
  );

  useEffect(() => {
    if (!activeTrip || activeTrip.stops.length === 0) return;
    setBoardingStopId(activeTrip.stops[0].id);
    setDropStopId(activeTrip.stops[activeTrip.stops.length - 1].id);
    setSelectedSeats([]);
  }, [activeTrip]);

  const selectedBoardingStop = activeTrip?.stops.find((s) => s.id === boardingStopId) || activeTrip?.stops[0] || null;
  const selectedDropStop = activeTrip?.stops.find((s) => s.id === dropStopId) || activeTrip?.stops[activeTrip.stops.length - 1] || null;

  const effectiveSeatFare = useMemo(() => {
    if (!activeTrip) return 0;
    if (
      selectedBoardingStop &&
      selectedDropStop &&
      typeof selectedBoardingStop.fareFromOrigin === 'number' &&
      typeof selectedDropStop.fareFromOrigin === 'number' &&
      selectedDropStop.fareFromOrigin > selectedBoardingStop.fareFromOrigin
    ) {
      return selectedDropStop.fareFromOrigin - selectedBoardingStop.fareFromOrigin;
    }
    return activeTrip.pricePerSeat;
  }, [activeTrip, selectedBoardingStop, selectedDropStop]);

  const effectiveSeatQty = selectedSeats.length > 0 ? selectedSeats.length : seatCount;
  const singleTripFare = activeTrip ? effectiveSeatFare * effectiveSeatQty : 0;
  const baseFare = shuttleTripDirection === 'round_trip' ? Math.round(singleTripFare * 2 * 0.9) : singleTripFare;
  const gstAmount = Math.round((baseFare * SHUTTLE_GST_PERCENT) / 100);
  const grandTotal = baseFare + gstAmount;

  const handleBookShuttle = () => {
    if (!activeTrip) return;
    setFormError(null);

    if (activeTrip.availableSeats < effectiveSeatQty) {
      setFormError(`Only ${activeTrip.availableSeats} seat(s) left on this shuttle.`);
      return;
    }

    const boardingLabel = selectedBoardingStop ? `${selectedBoardingStop.name} (${selectedBoardingStop.time})` : activeTrip.origin;
    const dropLabel = selectedDropStop ? `${selectedDropStop.name} (${selectedDropStop.time})` : activeTrip.destination;
    const boardingOtp = String(Math.floor(1000 + Math.random() * 9000));

    setSelectedService({
      id: activeTrip.serviceId,
      merchantId: activeTrip.merchantId,
      merchant: activeTrip.merchantName,
      venueName: activeTrip.merchantName,
      name: `${activeTrip.routeName} (${activeTrip.vehicleName})`,
      category: 'SHUTTLE / VAN BOOKING',
      price: baseFare,
      basePrice: effectiveSeatFare,
      metadata: {
        shuttleBooking: {
          tripId: activeTrip.tripId,
          transitMode: activeTrip.transitMode,
          routeName: activeTrip.routeName,
          origin: activeTrip.origin,
          destination: activeTrip.destination,
          boardingStop: boardingLabel,
          boardingLandmark: selectedBoardingStop?.landmark,
          dropStop: dropLabel,
          departureTime: selectedBoardingStop?.time || activeTrip.departureTime,
          arrivalTime: selectedDropStop?.time || activeTrip.arrivalTime,
          travelDate,
          seats: effectiveSeatQty,
          seatNumbers: selectedSeats.length > 0 ? selectedSeats : undefined,
          pricePerSeat: effectiveSeatFare,
          proposedFarePerSeat: showNegotiate && Number(offerFare) > 0 ? Number(offerFare) : undefined,
          luggageAllowance: activeTrip.luggageAllowance,
          boardingOtp,
        },
        visitDate: travelDate,
        date: travelDate,
        guestCount: effectiveSeatQty,
        selectedSlot: `${selectedBoardingStop?.time || activeTrip.departureTime} • ${boardingLabel} → ${dropLabel}`,
        gstAmount,
        totalAmount: grandTotal,
      },
    } as any);

    useBookingFlowStore.setState({
      selectedDate: travelDate,
      selectedSlot: {
        id: `shuttle-${activeTrip.tripId}`,
        time: selectedBoardingStop?.time || activeTrip.departureTime,
        label: activeTrip.routeName,
        price: grandTotal,
      },
      guestCount: effectiveSeatQty,
      selectedAddons: [],
    } as any);

    router.push('/booking/checkout');
  };

  return (
    <div className="space-y-4">
      {/* Top Shuttle Search Bar: From | Swap | To | Date (BOKSPOT Calendar) | Seats | Find Shuttles */}
      <div id="shuttle-search-bar" className="rounded-3xl border border-slate-200 bg-white p-3 shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
          {/* From */}
          <div data-shuttle-dropdown="from" className="relative md:col-span-3 px-3 py-1.5 rounded-2xl hover:bg-slate-50">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> From
            </span>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={fromLocation}
                onFocus={() => {
                  setOpenMenu(null);
                  if (activeAddrField !== 'from') setAddrSuggestions([]);
                  setActiveAddrField('from');
                }}
                onChange={(e) => {
                  setFromLocation(e.target.value);
                  setFromCoords(null);
                  setActiveAddrField('from');
                }}
                placeholder={`Origin hub in ${city}...`}
                className="w-full bg-transparent text-sm font-black text-[#0A3161] outline-none placeholder:font-semibold placeholder:text-slate-400"
              />
              {fromLocation && (
                <button
                  type="button"
                  onClick={() => {
                    setFromLocation('');
                    setFromCoords(null);
                    setAddrSuggestions([]);
                    setActiveAddrField('from');
                  }}
                  className="shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeAddrField === 'from' && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                {loadingSuggestions ? (
                  <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff6325]" /> Searching stops...
                  </div>
                ) : addrSuggestions.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {addrSuggestions.map((s) => (
                      <button
                        key={s.placeId}
                        type="button"
                        onClick={() => {
                          setFromLocation(s.mainText);
                          if (typeof s.lat === 'number' && typeof s.lng === 'number') {
                            setFromCoords({ lat: s.lat, lng: s.lng });
                          }
                          setAddrSuggestions([]);
                          setActiveAddrField(null);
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
                ) : (
                  <div className="space-y-0.5">
                    {[`${city} Airport`, `${city} Railway Station`, `${city} Bus Stand`, `${city} IT Park`].map((spot) => (
                      <button
                        key={spot}
                        type="button"
                        onClick={() => {
                          setFromLocation(spot);
                          setActiveAddrField(null);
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

          {/* To */}
          <div data-shuttle-dropdown="to" className="relative md:col-span-3 px-3 py-1.5 rounded-2xl border-t md:border-t-0 md:border-l border-slate-100 hover:bg-slate-50">
            <button
              type="button"
              title="Swap From & To"
              onClick={() => {
                const f = fromLocation;
                const fc = fromCoords;
                setFromLocation(toLocation);
                setFromCoords(toCoords);
                setToLocation(f);
                setToCoords(fc);
              }}
              className="hidden md:flex absolute -left-3.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-[#ff6325] hover:text-[#ff6325] cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 md:pl-2">
              <span className="h-2 w-2 rounded-xs bg-[#ff6325]" /> To
            </span>
            <div className="flex items-center gap-1 md:pl-2">
              <input
                type="text"
                value={toLocation}
                onFocus={() => {
                  setOpenMenu(null);
                  if (activeAddrField !== 'to') setAddrSuggestions([]);
                  setActiveAddrField('to');
                }}
                onChange={(e) => {
                  setToLocation(e.target.value);
                  setToCoords(null);
                  setActiveAddrField('to');
                }}
                placeholder="Destination city or hub..."
                className="w-full bg-transparent text-sm font-black text-[#0A3161] outline-none placeholder:font-semibold placeholder:text-slate-400"
              />
              {toLocation && (
                <button
                  type="button"
                  onClick={() => {
                    setToLocation('');
                    setToCoords(null);
                    setAddrSuggestions([]);
                    setActiveAddrField('to');
                  }}
                  className="shrink-0 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeAddrField === 'to' && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                {loadingSuggestions ? (
                  <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ff6325]" /> Searching destinations...
                  </div>
                ) : addrSuggestions.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {addrSuggestions.map((s) => (
                      <button
                        key={s.placeId}
                        type="button"
                        onClick={() => {
                          setToLocation(s.mainText);
                          if (typeof s.lat === 'number' && typeof s.lng === 'number') {
                            setToCoords({ lat: s.lat, lng: s.lng });
                          }
                          setAddrSuggestions([]);
                          setActiveAddrField(null);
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
                ) : (
                  <div className="space-y-0.5">
                    {[`Pondicherry`, `Bangalore`, `Coimbatore`, `${city} Airport`].map((spot) => (
                      <button
                        key={spot}
                        type="button"
                        onClick={() => {
                          setToLocation(spot);
                          setActiveAddrField(null);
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

          {/* Date (BOKSPOT Calendar Popover) */}
          <div data-shuttle-dropdown="date" className="relative md:col-span-2 px-3 py-1.5 rounded-2xl hover:bg-slate-50 border-t md:border-t-0 md:border-l border-slate-100">
            <span className="block text-[10px] font-bold uppercase text-slate-400">Travel Date</span>
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setCalendarViewDate(new Date(travelDate || todayStr));
                setOpenMenu((m) => (m === 'date' ? null : 'date'));
              }}
              className="flex w-full items-center justify-between bg-transparent text-sm font-black text-[#0A3161] outline-none cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Calendar className="h-3.5 w-3.5 text-[#ff6325]" />
                {new Date(`${travelDate}T00:00:00`).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {openMenu === 'date' && (
              <div className="absolute right-0 top-full z-50 mt-3 w-72 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl text-slate-900">
                <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-1.5 mb-2 border border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(calendarViewDate);
                      d.setMonth(d.getMonth() - 1);
                      setCalendarViewDate(d);
                    }}
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-600 hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <span className="font-extrabold text-xs tracking-tight text-[#0A3161]">
                    {calendarViewDate.toLocaleString('default', { month: 'long' })} {calendarViewDate.getFullYear()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date(calendarViewDate);
                      d.setMonth(d.getMonth() + 1);
                      setCalendarViewDate(d);
                    }}
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-600 hover:bg-white cursor-pointer"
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
                    for (let i = 0; i < firstDayIndex; i++) cells.push(<div key={`empty-${i}`} className="h-7 w-7" />);
                    for (let day = 1; day <= totalDays; day++) {
                      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const isSelected = dateStr === travelDate;
                      const isPast = dateStr < todayStr;
                      cells.push(
                        <button
                          key={`day-${day}`}
                          type="button"
                          disabled={isPast}
                          onClick={() => {
                            setTravelDate(dateStr);
                            setOpenMenu(null);
                          }}
                          className={`h-7 w-7 mx-auto rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-[#ff6325] text-white font-black'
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
            )}
          </div>

          {/* Seats */}
          <div data-shuttle-dropdown="seats" className="relative md:col-span-2 px-3 py-1.5 rounded-2xl hover:bg-slate-50 border-t md:border-t-0 md:border-l border-slate-100">
            <span className="block text-[10px] font-bold uppercase text-slate-400">Seats</span>
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setOpenMenu((m) => (m === 'seats' ? null : 'seats'));
              }}
              className="flex w-full items-center justify-between bg-transparent text-sm font-black text-[#0A3161] outline-none cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#ff6325]" />
                {seatCount} Seat{seatCount > 1 ? 's' : ''}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>

            {openMenu === 'seats' && (
              <div className="absolute right-0 top-full z-50 mt-2 w-40 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setSeatCount(n);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                      seatCount === n ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{n} Seat{n > 1 ? 's' : ''}</span>
                    {seatCount === n && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                fetchRealtimeShuttles();
                document.getElementById('shuttle-trips-list')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full rounded-2xl bg-[#ff6325] hover:bg-[#e5551c] py-3 px-4 text-xs font-black text-white shadow-md cursor-pointer transition-colors"
            >
              Find Shuttles
            </button>
          </div>
        </div>
      </div>

      {/* Single Clean Real-Time Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'shuttle', label: 'Fixed Shuttle' },
            { id: 'carpool', label: 'Carpool' },
            { id: 'airport', label: 'Airport' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setTransitModeFilter(m.id as any)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-black cursor-pointer transition-all ${
                transitModeFilter === m.id
                  ? 'bg-[#0A3161] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0A3161]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div data-shuttle-dropdown="timing" className="relative">
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setOpenMenu((m) => (m === 'timing' ? null : 'timing'));
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                timeSlotFilter !== 'all'
                  ? 'border-[#ff6325] bg-orange-50 text-[#ff6325]'
                  : 'border-slate-200 bg-white text-[#0A3161] hover:border-[#ff6325]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {timeSlotFilter === 'all'
                  ? 'All Timings'
                  : timeSlotFilter === 'morning'
                  ? 'Morning'
                  : timeSlotFilter === 'afternoon'
                  ? 'Afternoon'
                  : 'Evening'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            {openMenu === 'timing' && (
              <div className="absolute right-0 top-full z-40 mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {[
                  { id: 'all', label: 'All Timings' },
                  { id: 'morning', label: 'Morning (6AM–12PM)' },
                  { id: 'afternoon', label: 'Afternoon (12PM–5PM)' },
                  { id: 'evening', label: 'Evening (5PM–11PM)' },
                ].map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      setTimeSlotFilter(slot.id as any);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                      timeSlotFilter === slot.id ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{slot.label}</span>
                    {timeSlotFilter === slot.id && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAcOnly((p) => !p)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
              acOnly ? 'border-[#0A3161] bg-[#0A3161] text-white' : 'border-slate-200 bg-white text-[#0A3161] hover:border-[#0A3161]'
            }`}
          >
            AC Only
          </button>

          <div data-shuttle-dropdown="sort" className="relative">
            <button
              type="button"
              onClick={() => {
                setActiveAddrField(null);
                setOpenMenu((m) => (m === 'sort' ? null : 'sort'));
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0A3161] hover:border-[#ff6325] cursor-pointer"
            >
              <span>Sort: {sortBy === 'earliest' ? 'Earliest' : 'Lowest Fare'}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            {openMenu === 'sort' && (
              <div className="absolute right-0 top-full z-40 mt-2 w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {[
                  { id: 'earliest', label: 'Earliest' },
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
      </div>

      {/* Main 2-Column Layout: Left Shuttle Timelines (8 cols) + Right Your Booking (4 cols) */}
      <div id="shuttle-trips-list" className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-[#0A3161]">
              {loadingTrips ? 'Syncing live shuttle timelines...' : `${shuttleTrips.length} ${shuttleTrips.length === 1 ? 'shuttle' : 'shuttles'} available`}
            </p>
            <button
              type="button"
              onClick={fetchRealtimeShuttles}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ff6325] hover:underline cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${loadingTrips ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {loadingTrips ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#ff6325]" />
              <p className="text-xs font-bold text-slate-500">Fetching live intercity carpool paths &amp; shuttle schedules...</p>
            </div>
          ) : shuttleTrips.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#ff6325]">
                  <Bus className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-black uppercase tracking-wide text-emerald-700">Live Micro-Transit Sync</span>
                  </div>
                  <p className="text-sm font-black text-[#0A3161] mt-0.5">
                    {fromLocation || toLocation
                      ? `No active departures for ${fromLocation || city} → ${toLocation || 'Destination'} on ${travelDate}`
                      : `Explore live shuttle corridors from ${city}`}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select a popular corridor below to preview the live route on the map and check upcoming fixed departures.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { from: `${city} Central`, to: `${city} Airport`, tag: 'Airport Express' },
                  { from: city, to: 'Pondicherry', tag: 'Intercity Carpool' },
                  { from: city, to: 'Bangalore', tag: 'Intercity Shuttle' },
                  { from: `${city} Bus Stand`, to: `${city} IT Park`, tag: 'Daily Commute' },
                ].map((c) => (
                  <button
                    key={`${c.from}-${c.to}`}
                    type="button"
                    onClick={() => selectCorridor(c.from, c.to)}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left hover:border-[#ff6325] hover:bg-orange-50/40 cursor-pointer transition-all"
                  >
                    <div>
                      <p className="text-xs font-black text-[#0A3161]">{c.from} → {c.to}</p>
                      <p className="text-[10px] font-bold text-slate-500">{c.tag}</p>
                    </div>
                    <span className="text-xs font-black text-[#ff6325]">View →</span>
                  </button>
                ))}
              </div>

              {(fromLocation || toLocation || transitModeFilter !== 'all' || timeSlotFilter !== 'all' || acOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromLocation('');
                    setToLocation('');
                    setFromCoords(null);
                    setToCoords(null);
                    setTransitModeFilter('all');
                    setTimeSlotFilter('all');
                    setAcOnly(false);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-black text-[#0A3161] hover:border-[#ff6325] cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            shuttleTrips.map((trip) => {
              const selected = activeTrip?.tripId === trip.tripId;
              const soldOut = trip.availableSeats < seatCount;
              const stopsExpanded = expandedStopsTripId === trip.tripId;
              const depStatus = getDepartureStatus(trip.departureTime, travelDate, nowTickMs);
              const filledSeats = Math.max(0, trip.totalSeats - trip.availableSeats);
              const fillPct = Math.min(100, Math.round((filledSeats / Math.max(1, trip.totalSeats)) * 100));

              return (
                <div
                  key={trip.tripId}
                  onClick={() => !soldOut && setSelectedTripId(trip.tripId)}
                  className={`rounded-2xl p-4 transition-all ${
                    soldOut
                      ? 'cursor-not-allowed border border-slate-200 bg-slate-50 opacity-60'
                      : selected
                      ? 'cursor-pointer border-2 border-[#ff6325] bg-white shadow-sm'
                      : 'cursor-pointer border border-slate-200 bg-white hover:border-[#ff6325]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      {/* Live Departure Status & Mode Badge */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                            depStatus.tone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : depStatus.tone === 'emerald'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-[#0A3161]'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${depStatus.tone === 'amber' ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                          {depStatus.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0A3161]">
                          {trip.transitMode === 'carpool' ? 'Intercity Carpool' : trip.transitMode === 'airport' ? 'Airport Express' : 'Fixed Shuttle'}
                        </span>
                        {trip.frequencyLabel && (
                          <span className="text-[10px] font-bold text-slate-500">• {trip.frequencyLabel}</span>
                        )}
                      </div>

                      {/* Departure -> Duration -> Arrival Timeline */}
                      <div className="flex items-center gap-3">
                        <span className="text-base font-black text-[#0A3161]">{trip.departureTime}</span>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                          <span className="h-px w-6 bg-slate-300" />
                          <span>{trip.durationLabel} • {trip.stops.length} stops</span>
                          <span className="h-px w-6 bg-slate-300" />
                        </div>
                        <span className="text-base font-black text-[#0A3161]">{trip.arrivalTime}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-slate-800">{trip.routeName}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {trip.vehicleName} • {trip.acEnabled ? 'AC' : 'Non-AC'}
                        </span>
                        {trip.freeCancellation !== false && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Free Cancellation
                          </span>
                        )}
                      </div>

                      {(trip.vehiclePhotos?.exterior || trip.vehiclePhotos?.interior) && (
                        <div className="flex items-center gap-2 pt-1">
                          {trip.vehiclePhotos.exterior && (
                            <img src={trip.vehiclePhotos.exterior} alt="Vehicle Exterior" className="h-10 w-16 rounded-lg object-cover border border-slate-200" />
                          )}
                          {trip.vehiclePhotos.interior && (
                            <img src={trip.vehiclePhotos.interior} alt="Vehicle Interior" className="h-10 w-16 rounded-lg object-cover border border-slate-200" />
                          )}
                        </div>
                      )}

                      {/* Carpool Driver Rating vs Fixed Shuttle Occupancy Bar */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        {trip.transitMode === 'carpool' && trip.driverName ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#0A3161]">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {trip.driverRating ? trip.driverRating.toFixed(1) : '4.8'} • {trip.driverName}
                            {trip.driverRides ? ` (${trip.driverRides} rides)` : ''}
                          </span>
                        ) : (
                          <span>{trip.merchantName}</span>
                        )}
                        <span>• {trip.luggageAllowance}</span>
                        <div className="inline-flex items-center gap-1.5">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${fillPct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                          <span className={`font-black ${soldOut ? 'text-rose-600' : trip.availableSeats <= 3 ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {soldOut ? 'Full' : `${trip.availableSeats} left`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedStopsTripId(stopsExpanded ? null : trip.tripId);
                          }}
                          className="font-bold text-[#ff6325] hover:underline cursor-pointer"
                        >
                          {stopsExpanded ? 'Hide Stops' : `View ${trip.stops.length} Stops`}
                        </button>
                      </div>
                    </div>

                    <div className="text-right space-y-1.5 shrink-0">
                      <div>
                        <p className="text-lg font-black text-[#0A3161]">₹{trip.pricePerSeat.toLocaleString()}</p>
                        <p className="text-[10px] font-semibold text-slate-400">per seat</p>
                      </div>
                      <button
                        type="button"
                        disabled={soldOut}
                        className={`rounded-xl px-4 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                          soldOut
                            ? 'bg-slate-200 text-slate-500'
                            : selected
                            ? 'bg-[#ff6325] text-white'
                            : 'border border-slate-200 bg-white text-[#0A3161] hover:border-[#ff6325]'
                        }`}
                      >
                        {soldOut ? 'Full' : selected ? '✓ Selected' : 'Select'}
                      </button>
                    </div>
                  </div>

                  {/* Vertical Connected Stop-by-Stop Timeline */}
                  {stopsExpanded && (
                    <div className="mt-3 border-t border-slate-100 pt-3 pl-2 space-y-2.5">
                      {trip.stops.map((st, sIdx) => {
                        const isFirst = sIdx === 0;
                        const isLast = sIdx === trip.stops.length - 1;
                        return (
                          <div key={st.id} className="relative flex items-start justify-between gap-3 pl-5 text-[11px]">
                            {!isLast && (
                              <span className="absolute left-[5px] top-3 h-full w-0.5 border-l-2 border-dashed border-slate-300" />
                            )}
                            <span
                              className={`absolute left-0 top-1 h-3 w-3 rounded-full border-2 border-white shadow-xs ${
                                isFirst ? 'bg-emerald-500' : isLast ? 'bg-[#ff6325]' : 'bg-[#0A3161]'
                              }`}
                            />
                            <div>
                              <span className="font-black text-[#0A3161]">{st.name}</span>
                              {st.landmark && <span className="ml-1.5 text-slate-400">• {st.landmark}</span>}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-slate-600">{st.time}</span>
                              {typeof st.fareFromOrigin === 'number' && (
                                <span className="ml-2 font-black text-[#ff6325]">₹{st.fareFromOrigin}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right: Map-First Live Preview (when no trip selected) OR Booking & Seat Deck */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 sticky top-28">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-[#0A3161]">
              {activeTrip ? 'Your booking' : 'Live Transit Map'}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
            </span>
          </div>

          <CabRouteMap
            pickupCoords={fromCoords || activeTrip?.originCoords || null}
            dropCoords={toCoords || activeTrip?.destCoords || null}
            routePoints={routePoints}
            intermediateStops={
              activeTrip?.stops
                .filter((st) => typeof st.lat === 'number' && typeof st.lng === 'number')
                .map((st) => ({
                  name: st.name,
                  time: st.time,
                  lat: st.lat as number,
                  lng: st.lng as number,
                  isSelectedBoarding: st.id === selectedBoardingStop?.id,
                  isSelectedDrop: st.id === selectedDropStop?.id,
                })) || undefined
            }
            cityCenter={cityCenter}
            distanceKm={routeDistanceKm}
            durationMins={routeDurationMins}
            heightClass={activeTrip ? 'h-44' : 'h-72'}
          />

          {!activeTrip ? (
            <div className="rounded-2xl bg-slate-50 p-3.5 text-xs space-y-1.5">
              <p className="font-black text-[#0A3161]">
                {fromLocation && toLocation ? `${fromLocation} → ${toLocation}` : `${city} Shuttle Network`}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Pick a corridor or select any scheduled shuttle on the left to choose boarding stops, pick your seats, and view fare breakdown.
              </p>
            </div>
          ) : (
            <>
              {/* One-Way / Round-Trip Return Shuttle Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setShuttleTripDirection('one_way')}
                  className={`rounded-xl py-1.5 font-black cursor-pointer transition-all ${
                    shuttleTripDirection === 'one_way' ? 'bg-white text-[#0A3161] shadow-xs' : 'text-slate-500'
                  }`}
                >
                  One-Way
                </button>
                <button
                  type="button"
                  onClick={() => setShuttleTripDirection('round_trip')}
                  className={`rounded-xl py-1.5 font-black cursor-pointer transition-all ${
                    shuttleTripDirection === 'round_trip' ? 'bg-[#0A3161] text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Return Trip (10% Off)
                </button>
              </div>

              <div className="space-y-2 text-xs border-b border-slate-100 pb-3">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Route</span>
                  <span className="font-bold text-slate-900 text-right truncate max-w-[190px]">
                    {activeTrip.routeName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Date</span>
                  <span className="font-bold text-slate-900">{travelDate}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Vehicle</span>
                  <span className="font-bold text-slate-900">{activeTrip.vehicleName}</span>
                </div>
              </div>

          {/* Boarding & Drop Stop Selectors */}
          {activeTrip && (
            <div className="space-y-2.5 border-b border-slate-100 pb-3 text-xs">
              <div data-shuttle-dropdown="boarding" className="relative">
                <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Boarding Stop</span>
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'boarding' ? null : 'boarding'))}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0A3161] hover:border-[#ff6325] cursor-pointer"
                >
                  <span className="truncate">{selectedBoardingStop ? `${selectedBoardingStop.name} (${selectedBoardingStop.time})` : activeTrip.origin}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>
                {openMenu === 'boarding' && (
                  <div className="absolute left-0 top-full z-40 mt-1 w-full rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl max-h-44 overflow-y-auto">
                    {activeTrip.stops.slice(0, Math.max(1, activeTrip.stops.length - 1)).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setBoardingStopId(st.id);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          boardingStopId === st.id ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{st.name}</span>
                        <span className="text-[11px] text-slate-400">{st.time}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div data-shuttle-dropdown="drop" className="relative">
                <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Drop Stop</span>
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'drop' ? null : 'drop'))}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0A3161] hover:border-[#ff6325] cursor-pointer"
                >
                  <span className="truncate">{selectedDropStop ? `${selectedDropStop.name} (${selectedDropStop.time})` : activeTrip.destination}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>
                {openMenu === 'drop' && (
                  <div className="absolute left-0 top-full z-40 mt-1 w-full rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl max-h-44 overflow-y-auto">
                    {activeTrip.stops.slice(1).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setDropStopId(st.id);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          dropStopId === st.id ? 'bg-orange-50 text-[#ff6325]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{st.name}</span>
                        <span className="text-[11px] text-slate-400">{st.time}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {selectedBoardingStop?.landmark && (
                <p className="text-[11px] text-slate-500">
                  📍 Landmark: <span className="font-bold text-slate-700">{selectedBoardingStop.landmark}</span>
                </p>
              )}

              {/* Visual Van / Carpool Seat Map */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Seat Layout {selectedSeats.length > 0 ? `(${selectedSeats.join(', ')})` : '(Optional)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSeatMap((p) => !p)}
                    className="text-[11px] font-bold text-[#ff6325] hover:underline cursor-pointer"
                  >
                    {showSeatMap ? 'Hide Map' : 'Pick Seats'}
                  </button>
                </div>

                {showSeatMap && (() => {
                  const isCarpool = activeTrip.totalSeats <= 4;
                  const rows = isCarpool
                    ? [['1A'], ['2A', '2B', '2C']]
                    : Array.from({ length: Math.ceil(Math.min(15, activeTrip.totalSeats) / 3) }, (_, r) => [
                        `${r + 1}A`,
                        `${r + 1}B`,
                        `${r + 1}C`,
                      ]);
                  const bookedCountFallback = Math.max(0, activeTrip.totalSeats - activeTrip.availableSeats);
                  let runningIdx = 0;

                  return (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1.5">
                        <span className="inline-flex items-center gap-1 font-black text-[#0A3161]">🛞 Front / Driver</span>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs border border-slate-300 bg-white" /> Free</span>
                          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs bg-[#ff6325]" /> Picked</span>
                          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-xs bg-slate-300" /> Full</span>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        {rows.map((rowSeats, rIdx) => (
                          <div key={rIdx} className="grid grid-cols-4 gap-1.5 items-center">
                            {rowSeats.map((code, cIdx) => {
                              const idx = runningIdx++;
                              const isBooked =
                                activeTrip.bookedSeatNumbers.length > 0
                                  ? activeTrip.bookedSeatNumbers.includes(code)
                                  : idx < bookedCountFallback;
                              const isSel = selectedSeats.includes(code);
                              const isWindow = cIdx === 0 || cIdx === rowSeats.length - 1;
                              return (
                                <React.Fragment key={code}>
                                  {!isCarpool && cIdx === 2 && <div className="h-6 border-x border-dashed border-slate-200/80" />}
                                  <button
                                    type="button"
                                    title={`Seat ${code}${isWindow ? ' (Window)' : ' (Aisle)'} • ₹${effectiveSeatFare}`}
                                    disabled={isBooked}
                                    onClick={() => {
                                      setSelectedSeats((prev) => {
                                        if (prev.includes(code)) return prev.filter((s) => s !== code);
                                        if (prev.length >= 6) return prev;
                                        const next = [...prev, code];
                                        setSeatCount(next.length);
                                        return next;
                                      });
                                    }}
                                    className={`rounded-lg border py-1.5 text-[11px] font-black transition-all ${
                                      isBooked
                                        ? 'border-slate-200 bg-slate-200 text-slate-400 cursor-not-allowed'
                                        : isSel
                                        ? 'border-[#ff6325] bg-[#ff6325] text-white cursor-pointer shadow-xs'
                                        : 'border-slate-200 bg-white text-[#0A3161] hover:border-[#ff6325] cursor-pointer'
                                    }`}
                                  >
                                    {code}
                                    {isWindow && <span className="ml-0.5 text-[8px] opacity-70">W</span>}
                                  </button>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Seats Stepper */}
          <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-3">
            <span className="font-bold text-slate-700">
              Seats {selectedSeats.length > 0 && <span className="text-[#ff6325]">({selectedSeats.join(', ')})</span>}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedSeats([]);
                  setSeatCount((s) => Math.max(1, s - 1));
                }}
                className="h-6 w-6 rounded-lg border border-slate-200 font-black hover:border-[#ff6325] cursor-pointer"
              >
                -
              </button>
              <span className="w-4 text-center font-black text-[#0A3161]">{effectiveSeatQty}</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedSeats([]);
                  setSeatCount((s) => Math.min(6, s + 1));
                }}
                className="h-6 w-6 rounded-lg border border-slate-200 font-black hover:border-[#ff6325] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

              {/* Carpool Negotiate / Propose Fare (BlaBlaCar Flow) */}
              {activeTrip.negotiable && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#0A3161]">💬 Negotiate Carpool Fare</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNegotiate((p) => !p);
                        setOfferStatusMsg(null);
                      }}
                      className="text-[11px] font-black text-[#ff6325] hover:underline cursor-pointer"
                    >
                      {showNegotiate ? 'Close' : 'Make Offer'}
                    </button>
                  </div>
                  {showNegotiate && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={50}
                          placeholder={`Offer / seat (₹${effectiveSeatFare})`}
                          value={offerFare}
                          onChange={(e) => setOfferFare(e.target.value)}
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A3161]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const val = Number(offerFare);
                            if (!val || val <= 0) {
                              setOfferStatusMsg('Enter a valid offer amount.');
                              return;
                            }
                            try {
                              const res = await fetch(`${shuttleEndpoint}/${encodeURIComponent(activeTrip.tripId)}/negotiate`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ proposedFarePerSeat: val, seats: effectiveSeatQty }),
                              });
                              setOfferStatusMsg(
                                res.ok
                                  ? `Offer ₹${val}/seat sent to driver via Sort API.`
                                  : `Offer ₹${val}/seat attached to booking request.`
                              );
                            } catch {
                              setOfferStatusMsg(`Offer ₹${val}/seat attached to booking request.`);
                            }
                          }}
                          className="rounded-xl bg-[#0A3161] px-3 py-1.5 text-[11px] font-black text-white cursor-pointer"
                        >
                          Send Offer
                        </button>
                      </div>
                      {offerStatusMsg && <p className="text-[11px] font-bold text-emerald-700">{offerStatusMsg}</p>}
                    </div>
                  )}
                </div>
              )}

              {/* Total & Expandable Fare Breakdown */}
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
                  <span className="text-2xl font-black text-[#0A3161]">₹{grandTotal.toLocaleString()}</span>
                </div>

                {showFareDetails && (
                  <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span>Seat Fare (₹{effectiveSeatFare} × {effectiveSeatQty})</span>
                      <span className="font-bold">₹{baseFare}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST ({SHUTTLE_GST_PERCENT}%)</span>
                      <span className="font-bold">₹{gstAmount}</span>
                    </div>
                  </div>
                )}
              </div>

              {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}

              <button
                type="button"
                disabled={activeTrip.availableSeats < effectiveSeatQty}
                onClick={handleBookShuttle}
                className="w-full rounded-2xl bg-[#ff6325] hover:bg-[#e5551c] py-3.5 text-sm font-black text-white shadow-md disabled:bg-slate-300 cursor-pointer transition-colors"
              >
                {activeTrip.availableSeats < effectiveSeatQty ? 'Seats Unavailable' : 'Continue'}
              </button>

              <p className="text-center text-[11px] text-slate-400">
                Price includes taxes ({SHUTTLE_GST_PERCENT}% GST) • Zero Cancellation Fee
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

