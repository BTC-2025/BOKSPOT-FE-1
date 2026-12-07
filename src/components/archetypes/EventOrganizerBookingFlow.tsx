'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar,
  Clock,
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
  Home,
  Building2,
  MapPin,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';
import { computeEventBreakdown } from '@/lib/eventPricing';

interface EventOrganizerBookingFlowProps {
  venueName: string;
  merchantId: string;
  category: string;
  city?: string;
  liveServices: any[];
  setSelectedService: (svc: any) => void;
  setSelectedSlot: (slot: any) => void;
  externalDate?: string;
}

const DEFAULT_FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=800&auto=format&fit=crop&q=80';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function EventOrganizerBookingFlow({
  venueName,
  merchantId,
  category,
  city = 'Chennai',
  liveServices,
  setSelectedService,
  setSelectedSlot,
  externalDate,
}: EventOrganizerBookingFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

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
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const [eventType, setEventType] = useState<string>('Wedding & Reception');
  const [venueMode, setVenueMode] = useState<'CLIENT_VENUE' | 'OUR_VENUE'>('CLIENT_VENUE');
  const [venueAddress, setVenueAddress] = useState<string>('');
  const [eventDate, setEventDate] = useState<string>(externalDate || searchParams?.get('date') || todayStr);
  const [isCalOpen, setIsCalOpen] = useState<boolean>(false);
  const calRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [calMonth, setCalMonth] = useState<Date>(() => new Date());
  const [guestCount, setGuestCount] = useState<number>(100);
  const [eventNotes, setEventNotes] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});
  const [selectedOptionalCharges, setSelectedOptionalCharges] = useState<Record<string, boolean>>({});
  const [chargeQuantities, setChargeQuantities] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (externalDate) setEventDate(externalDate);
  }, [externalDate]);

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

  // Keep the calendar popover fully visible inside the modal scroll area.
  // Opens below the date field by default; flips upward only when there is
  // enough space above and not enough below. Scrolls itself into view on open.
  useEffect(() => {
    if (!isCalOpen) return;
    const pop = popRef.current;
    if (!pop || !calRef.current) return;
    const container = (calRef.current.closest('.overflow-y-auto') || document.scrollingElement)!;
    const containerRect = container.getBoundingClientRect();
    const btnRect = calRef.current.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const pad = 8;
    const spaceBelow = containerRect.bottom - btnRect.bottom - popRect.height - pad;
    const spaceAbove = btnRect.top - containerRect.top - popRect.height - pad;
    if (spaceBelow < 0 && spaceAbove > 0) {
      pop.style.top = 'auto';
      pop.style.bottom = '100%';
      pop.style.marginTop = '0';
      pop.style.marginBottom = '6px';
    } else {
      pop.style.top = '100%';
      pop.style.bottom = 'auto';
      pop.style.marginTop = '6px';
      pop.style.marginBottom = '0';
    }
    pop.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
  }, [isCalOpen]);

  useEffect(() => {
    const hasModal = Boolean(previewPkg || isModalOpen);
    if (!hasModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewPkg, isModalOpen]);

  const filteredPackages = useMemo(() => {
    return resolvedPackages.filter((pkg) => {
      const m = pkg.metadata || {};
      const types: string[] = Array.isArray(m.eventTypes) && m.eventTypes.length > 0
        ? m.eventTypes
        : ['Wedding & Reception', 'Birthday & Private Party'];
      if (filterChip !== 'ALL') return types.includes(filterChip);
      return true;
    });
  }, [resolvedPackages, filterChip]);

  const openBookingModal = (pkg: any) => {
    const m = pkg.metadata || {};
    const types: string[] = Array.isArray(m.eventTypes) && m.eventTypes.length > 0
      ? m.eventTypes
      : ['Wedding & Reception'];
    const minNotice = Math.max(1, Number(m.minNoticeDays || 7));
    const minDate = new Date();
    minDate.setDate(minDate.getDate() + minNotice);
    const minDateStr = `${minDate.getFullYear()}-${String(minDate.getMonth() + 1).padStart(2, '0')}-${String(minDate.getDate()).padStart(2, '0')}`;

    setSelectedPkg(pkg);
    setEventType(types[0]);
    setVenueMode(m.eventVenueType === 'OUR_VENUE' ? 'OUR_VENUE' : 'CLIENT_VENUE');
    setGuestCount(Number(m.baseGuestsIncluded || 100));
    if (eventDate < minDateStr) setEventDate(minDateStr);
    setSelectedAddons({});
    setSelectedOptionalCharges({});
    setFormError('');
    setIsModalOpen(true);
  };

  const pricing = useMemo(() => computeEventBreakdown({
    pkg: selectedPkg,
    guestCount,
    venueMode,
    eventDate,
    selectedAddons,
    selectedOptionalCharges,
    chargeQuantities,
  }), [selectedPkg, guestCount, venueMode, selectedAddons, selectedOptionalCharges, chargeQuantities, eventDate]);

  const handleConfirmBooking = () => {
    if (!selectedPkg) return;
    if (venueMode === 'CLIENT_VENUE' && !venueAddress.trim()) {
      setFormError('Please enter your event venue address / city.');
      return;
    }
    if (!/^\d{10}$/.test(contactPhone)) {
      setFormError('Please enter a valid 10-digit contact number.');
      return;
    }

    const addonsList: any[] = Array.isArray(selectedPkg.addons) && selectedPkg.addons.length > 0
      ? selectedPkg.addons
      : Array.isArray(selectedPkg.metadata?.addons)
      ? selectedPkg.metadata.addons
      : [];
    const chosenAddons = addonsList
      .filter((a) => selectedAddons[a.name])
      .map((a) => ({ id: a.id || a.name, name: a.name, price: Number(a.price || 0) }));

    const locTag = venueMode === 'CLIENT_VENUE' ? 'Client Venue' : 'Our Venue';
    const slotLabel = `${eventType} • ${guestCount} Guests • ${locTag}`;

    const serviceObj = {
      id: selectedPkg.id || `event-${Date.now()}`,
      name: selectedPkg.name || 'Event Organizer Package',
      price: pricing.grandTotal,
      duration: 480,
      category,
      merchant: venueName,
      merchantId,
      city,
      imageUrl: selectedPkg.imageUrl || DEFAULT_FALLBACK_PHOTO,
      addons: chosenAddons,
      metadata: {
        ...(selectedPkg.metadata || {}),
        selectedAddons: chosenAddons,
        eventType,
        venueMode,
        homeAddress: venueMode === 'CLIENT_VENUE' ? venueAddress.trim() : `${venueName} Venue`,
        guestCount,
        careNotes: eventNotes.trim() || 'Standard event production',
        emergencyPhone: contactPhone,
        eventOrganizerBooking: true,
        eventBasePrice: pricing.rawBase,
        eventAddons: chosenAddons,
        eventOptionalCharges: selectedOptionalCharges,
        eventChargeQuantities: chargeQuantities,
        eventBreakdown: pricing,
      },
    };

    const slotObj = {
      id: `slot-${eventDate}`,
      time: slotLabel,
      date: eventDate,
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

  if (resolvedPackages.length === 0) return null;

  return (
    <section className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff6325]" />
              <span className="text-[11px] font-black uppercase tracking-widest text-[#0A3161] dark:text-blue-400">
                Verified Event Packages
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              Select Event Package &amp; Planner
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-400">
            {filteredPackages.length} {filteredPackages.length === 1 ? 'Package' : 'Packages'} Available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const dynamicTypes = new Set<string>();
            resolvedPackages.forEach((p) => {
              const t = p.metadata?.eventTypes;
              if (Array.isArray(t)) t.forEach((x: string) => dynamicTypes.add(x));
            });
            return ['ALL', ...Array.from(dynamicTypes)].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setFilterChip(chip)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  filterChip === chip
                    ? 'bg-[#0A3161] text-white border-[#0A3161] shadow-xs'
                    : 'bg-white dark:bg-[#131b2c] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0A3161]/40'
                }`}
              >
                {chip === 'ALL' ? 'All Events' : chip}
              </button>
            ));
          })()}
        </div>
      </div>

      {/* Horizontal 12-Col Package Cards */}
      <div className="space-y-5">
        {filteredPackages.map((pkg, idx) => {
          const m = pkg.metadata || {};
          const rawPrice = Number(pkg.price || 45000);
          const offerRate = Number(m.offerRate || 0);
          const effectiveRate = offerRate > 0 && offerRate < rawPrice ? offerRate : rawPrice;
          const hasOffer = offerRate > 0 && offerRate < rawPrice;
          const discountPct = hasOffer ? Math.round(((rawPrice - offerRate) / rawPrice) * 100) : 0;
          const eventTypes: string[] = Array.isArray(m.eventTypes) && m.eventTypes.length > 0
            ? m.eventTypes
            : ['Wedding & Reception', 'Birthday & Private Party'];
          const servicesOffered: string[] = Array.isArray(m.eventServicesOffered) && m.eventServicesOffered.length > 0
            ? m.eventServicesOffered
            : ['Decor', 'Lighting'];
          const perks: string[] = Array.isArray(pkg.perks) && pkg.perks.length > 0
            ? pkg.perks
            : Array.isArray(m.perks)
            ? m.perks
            : [];
          const photo = pkg.imageUrl || (Array.isArray(pkg.gallery) && pkg.gallery[0]) || DEFAULT_FALLBACK_PHOTO;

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
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div className="relative h-44 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900">
                    <img src={photo} alt={pkg.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                    <div className="absolute top-2.5 left-2.5">
                      <span className="px-2.5 py-1 rounded-lg bg-[#033266] text-white text-[10px] font-black uppercase tracking-wider shadow">
                        {m.eventScope === 'DECOR_ONLY' ? 'Decor & Theme' : m.eventScope === 'DAY_OF' ? 'Day-Of Coord' : 'Full Planning'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">{pkg.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">★ 4.9</span>
                      <span className="text-[11px] font-bold text-slate-400">Up to {m.maxGuests || 500} Guests • {m.crewSize || 4} Crew</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {pkg.description || 'Complete event planning with theme decor, vendor coordination, sound & lighting, and on-site crew.'}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between space-y-3 border-y lg:border-y-0 lg:border-x border-slate-100 dark:border-white/10 py-4 lg:py-0 lg:px-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {m.instantConfirmation !== false && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
                          <CheckCircle2 size={12} />
                          <span>Instant Confirmation</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                        <ShieldCheck size={12} />
                        <span>Verified Planner</span>
                      </span>
                    </div>

                    {perks.length > 0 && (
                      <div className="space-y-1">
                        {perks.map((pk: string, i: number) => (
                          <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>{pk}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-y-2 gap-x-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-100 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <div className="flex items-center gap-1.5 truncate">
                        <Users size={13} className="text-[#ff6325] shrink-0" />
                        <span className="truncate">Base {m.baseGuestsIncluded || 100} • Max {m.maxGuests || 500}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Home size={13} className="text-[#033266] dark:text-blue-400 shrink-0" />
                        <span className="truncate">{m.eventVenueType === 'OUR_VENUE' ? 'Our Venue' : m.eventVenueType === 'BOTH' ? 'Client & Our Venue' : 'Client Venue'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Clock size={13} className="text-slate-500 shrink-0" />
                        <span className="truncate">{m.eventDurationHours || 12}h Event • Min {m.minNoticeDays || 7}d Notice</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <Sparkles size={13} className="text-slate-500 shrink-0" />
                        <span>{servicesOffered.join(', ')}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {eventTypes.map((ev) => (
                        <span key={ev} className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                          ✓ {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-3 flex flex-col justify-between space-y-3">
                  <div>
                    {hasOffer && (
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-slate-400 line-through">₹{rawPrice.toLocaleString()}</span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-black">-{discountPct}%</span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-[#033266] dark:text-white">₹{effectiveRate.toLocaleString()}</span>
                      <span className="text-xs font-bold text-slate-400">/ event</span>
                    </div>
                    <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                      Includes {m.baseGuestsIncluded || 100} Guests
                      {Number(m.extraGuestFee || 0) > 0 ? ` • +₹${m.extraGuestFee}/guest` : ''}
                    </p>
                    {Array.isArray(m.customCharges) && m.customCharges.length > 0 && (
                      <p className="text-[10px] font-bold text-amber-600 mt-0.5">Extra charges may apply</p>
                    )}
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
                      BOOK EVENT PLANNER →
                    </button>
                    <p className="text-[10px] font-bold text-emerald-600 text-center">
                      {Number(m.advancePercent || 30)}% Advance to Lock Date
                    </p>
                  </div>

                  {pkg.offerBadge && (
                    <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-center gap-1.5 text-xs font-bold text-[#033266] dark:text-blue-300">
                      <Zap size={12} className="text-[#ff6325] shrink-0" />
                      <span className="truncate">{pkg.offerBadge}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview Modal */}
      {previewPkg && typeof document !== 'undefined' && createPortal((() => {
        const m = previewPkg.metadata || {};
        const photos: string[] = Array.isArray(previewPkg.gallery) && previewPkg.gallery.length > 0
          ? previewPkg.gallery
          : [previewPkg.imageUrl || DEFAULT_FALLBACK_PHOTO];
        const safeIdx = previewPhotoIdx % photos.length;
        const rawPrice = Number(previewPkg.price || 45000);
        const offerRate = Number(m.offerRate || 0);
        const effectiveRate = offerRate > 0 && offerRate < rawPrice ? offerRate : rawPrice;
        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#0f172a] w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="relative h-56 sm:h-64 bg-slate-900 shrink-0">
                <img src={photos[safeIdx]} alt={previewPkg.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">{previewPkg.name}</h3>
                    <p className="text-xs text-white/80 font-medium">{venueName} • {city}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-black text-white">₹{effectiveRate.toLocaleString()}</span>
                    <span className="text-xs text-white/80 font-bold"> / event</span>
                  </div>
                </div>
              </div>
              <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar text-xs">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {previewPkg.description || 'Complete event planning with theme decor, vendor coordination, sound & lighting, and on-site crew.'}
                </p>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                  <span className="font-bold text-slate-700 dark:text-slate-200 block">
                    Cancellation Policy: <span className="font-normal">{m.cancellationPolicy || '30+ days: Full refund • 14+ days: 50% refund'}</span>
                  </span>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Base Package</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white">₹{effectiveRate.toLocaleString()}</span>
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
                  Book Event Planner →
                </button>
              </div>
            </div>
          </div>
        );
      })(), document.body)}

      {/* Booking Modal */}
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
              {/* Event Type */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                  Event Type
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Array.isArray(selectedPkg.metadata?.eventTypes) && selectedPkg.metadata.eventTypes.length > 0
                    ? (selectedPkg.metadata.eventTypes as string[])
                    : ['Wedding & Reception', 'Birthday & Private Party']
                  ).map((ev) => (
                    <button
                      key={ev}
                      type="button"
                      onClick={() => setEventType(ev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        eventType === ev
                          ? 'bg-[#ff6325] text-white border-[#ff6325]'
                          : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {ev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Venue Mode & Address */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                  Event Venue
                </label>
                {(selectedPkg.metadata?.eventVenueType || 'CLIENT_VENUE') === 'BOTH' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setVenueMode('CLIENT_VENUE')}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        venueMode === 'CLIENT_VENUE' ? 'bg-[#ff6325] text-white border-[#ff6325]' : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Home size={13} />
                      <span>Client Venue</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVenueMode('OUR_VENUE')}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        venueMode === 'OUR_VENUE' ? 'bg-[#ff6325] text-white border-[#ff6325]' : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Building2 size={13} />
                      <span>Our Venue</span>
                    </button>
                  </div>
                )}
                {venueMode === 'CLIENT_VENUE' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin size={12} className="text-[#ff6325]" />
                      <span>Event Venue / Hall Address *</span>
                    </label>
                    <input
                      type="text"
                      value={venueAddress}
                      onChange={(e) => setVenueAddress(e.target.value)}
                      placeholder={`e.g. Grand Ballroom, Leela Palace, ${city}`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-semibold outline-none focus:border-[#ff6325]"
                    />
                  </div>
                )}
              </div>

              {/* Event Date & Guest Count */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div ref={calRef} className="relative space-y-1.5">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Event Date (Min {selectedPkg.metadata?.minNoticeDays || 7}d notice)
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCalOpen(!isCalOpen)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Calendar size={14} className="text-[#ff6325]" />
                      {eventDate}
                    </span>
                  </button>
                  {isCalOpen && (
                    <div ref={popRef} className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/15 shadow-2xl p-3 z-[60]">
                      <div className="flex items-center justify-between mb-2">
                        <button type="button" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ChevronLeft size={14} /></button>
                        <span className="text-xs font-bold">{calMonth.toLocaleString('en-US', { month: 'short', year: 'numeric' })}</span>
                        <button type="button" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ChevronRight size={14} /></button>
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {calendarDays.map((day, idx) => {
                          if (!day) return <div key={idx} />;
                          const cellStr = `${calMonth.getFullYear()}-${String(calMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                          const minNotice = Math.max(1, Number(selectedPkg.metadata?.minNoticeDays || 7));
                          const minD = new Date();
                          minD.setDate(minD.getDate() + minNotice);
                          const minDStr = `${minD.getFullYear()}-${String(minD.getMonth() + 1).padStart(2, '0')}-${String(minD.getDate()).padStart(2, '0')}`;
                          const availDays: string[] = Array.isArray(selectedPkg.metadata?.availableDays) && selectedPkg.metadata.availableDays.length > 0 ? selectedPkg.metadata.availableDays : WEEKDAYS;
                          const blockedDates: string[] = Array.isArray(selectedPkg.metadata?.blockedDates) ? selectedPkg.metadata.blockedDates : [];
                          const windowDays = Math.max(7, Number(selectedPkg.metadata?.bookingWindowDays || 365));
                          const maxD = new Date();
                          maxD.setDate(maxD.getDate() + windowDays);
                          const maxDStr = `${maxD.getFullYear()}-${String(maxD.getMonth() + 1).padStart(2, '0')}-${String(maxD.getDate()).padStart(2, '0')}`;
                          const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${cellStr}T00:00:00`).getDay()];
                          const isDisabled = cellStr < minDStr || cellStr > maxDStr || blockedDates.includes(cellStr) || !availDays.includes(dayName);
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => {
                                setEventDate(cellStr);
                                setIsCalOpen(false);
                              }}
                              className={`h-7 rounded-lg text-xs font-bold ${
                                isDisabled ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed' : cellStr === eventDate ? 'bg-[#ff6325] text-white cursor-pointer' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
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
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Expected Guests (Max {selectedPkg.metadata?.maxGuests || 500})
                  </label>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setGuestCount((g) => Math.max(10, g - 25))} className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 flex items-center justify-center cursor-pointer"><Minus size={14} /></button>
                    <input
                      type="number"
                      min={10}
                      max={Number(selectedPkg.metadata?.maxGuests || 500)}
                      value={guestCount}
                      onChange={(e) => setGuestCount(Math.max(10, Math.min(Number(selectedPkg.metadata?.maxGuests || 500), Number(e.target.value) || 10)))}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-black text-center outline-none appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button type="button" onClick={() => setGuestCount((g) => Math.min(Number(selectedPkg.metadata?.maxGuests || 500), g + 25))} className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 flex items-center justify-center cursor-pointer"><Plus size={14} /></button>
                  </div>
                </div>
              </div>

              {/* Theme Notes & Contact */}
              <div className="space-y-3">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText size={13} className="text-[#ff6325]" />
                  <span>Theme, Decor &amp; Event Notes</span>
                </label>
                <textarea
                  rows={2}
                  value={eventNotes}
                  onChange={(e) => setEventNotes(e.target.value)}
                  placeholder="Share color theme, stage preferences, catering notes, or schedule..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-medium outline-none focus:border-[#ff6325]"
                />
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone size={12} className="text-[#ff6325]" />
                    <span>Contact Number *</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-bold outline-none focus:border-[#ff6325]"
                  />
                </div>
              </div>

              {/* Optional Extra Charges */}
              {(() => {
                const optCharges = Array.isArray(selectedPkg.metadata?.customCharges)
                  ? selectedPkg.metadata.customCharges.filter((c: any) => c.required === false && String(c.label || '').trim() && Number(c.amount || 0) > 0)
                  : [];
                if (optCharges.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      Optional Event Charges
                    </label>
                    <div className="space-y-1.5">
                      {optCharges.map((chg: any) => {
                        const key = chg.id || chg.label;
                        const checked = Boolean(selectedOptionalCharges[key]);
                        const qty = Number(chargeQuantities[key] || (chg.unit === 'PER_GUEST' ? guestCount : 1));
                        const unitLabel = chg.unit === 'PER_HOUR' ? ' / hr' : chg.unit === 'PER_GUEST' ? ' / guest' : chg.unit === 'PER_DAY' ? ' / day' : ' (Flat)';
                        const showStepper = checked && (chg.unit === 'PER_HOUR' || chg.unit === 'PER_GUEST' || chg.unit === 'PER_DAY');
                        const qtyMin = chg.unit === 'PER_HOUR' ? 1 : 1;
                        const qtyMax = chg.unit === 'PER_HOUR' ? 6 : (chg.unit === 'PER_DAY' ? 30 : Number(selectedPkg.metadata?.maxGuests || 500));
                        return (
                          <div key={key} className="space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                const k = chg.id || chg.label;
                                if (checked) {
                                  setSelectedOptionalCharges((prev) => { const { [k]: _omit, ...rest } = prev; return rest; });
                                  setChargeQuantities((prev) => { const { [k]: _omit, ...rest } = prev; return rest; });
                                } else {
                                  const defaultQty = chg.unit === 'PER_GUEST' ? guestCount : 1;
                                  setSelectedOptionalCharges((prev) => ({ ...prev, [k]: true }));
                                  setChargeQuantities((prev) => ({ ...prev, [k]: defaultQty }));
                                }
                              }}
                              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                                checked ? 'border-[#ff6325] bg-[#ff6325]/5 text-slate-900 dark:text-white' : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span>{chg.label}</span>
                              <span className="text-[#ff6325]">+₹{Number(chg.amount || 0).toLocaleString()}{unitLabel}</span>
                            </button>
                            {showStepper && (
                              <div className="flex items-center gap-2 px-2">
                                <button
                                  type="button"
                                  onClick={() => setChargeQuantities((prev) => ({ ...prev, [key]: Math.max(qtyMin, qty - 1) }))}
                                  className="w-7 h-7 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-black cursor-pointer"
                                  disabled={qty <= qtyMin}
                                >−</button>
                                <input
                                  type="number"
                                  min={qtyMin}
                                  max={qtyMax}
                                  value={qty}
                                  onChange={(e) => {
                                    const v = Math.max(qtyMin, Math.min(qtyMax, Number(e.target.value) || qtyMin));
                                    setChargeQuantities((prev) => ({ ...prev, [key]: v }));
                                  }}
                                  className="w-10 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-black text-center outline-none appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setChargeQuantities((prev) => ({ ...prev, [key]: Math.min(qtyMax, qty + 1) }))}
                                  className="w-7 h-7 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 text-xs font-black cursor-pointer"
                                  disabled={qty >= qtyMax}
                                >+</button>
                                <span className="text-[10px] font-bold text-slate-500">{chg.unit === 'PER_HOUR' ? 'hrs' : chg.unit === 'PER_DAY' ? 'days' : 'guests'}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Optional Add-ons */}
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
                      Optional Event Add-ons
                    </label>
                    <div className="space-y-1.5">
                      {modalAddons.map((addon: any) => {
                        const checked = Boolean(selectedAddons[addon.name]);
                        return (
                          <button
                            key={addon.name}
                            type="button"
                            onClick={() => setSelectedAddons((prev) => ({ ...prev, [addon.name]: !prev[addon.name] }))}
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                              checked ? 'border-[#ff6325] bg-[#ff6325]/5 text-slate-900 dark:text-white' : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span>{addon.name}</span>
                            <span className="text-[#ff6325]">+₹{Number(addon.price || 0).toLocaleString()}</span>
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
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  ESTIMATED TOTAL
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    ₹{pricing.grandTotal.toLocaleString()}
                  </span>
                  <span className="text-xs font-bold text-slate-400 ml-0.5">
                    • {pricing.advancePct}% advance: ₹{pricing.advanceAmount.toLocaleString()}
                  </span>
                </div>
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

