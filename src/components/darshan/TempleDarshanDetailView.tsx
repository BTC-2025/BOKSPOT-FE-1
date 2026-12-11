'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MapPin, Clock, Users, ShieldCheck, Calendar, CheckCircle2,
  ChevronRight, Phone, Info, Sparkles, Plus, Minus, ArrowLeft, X, Check
} from 'lucide-react';
import { useUserStore, useBookingFlowStore } from '@/lib/store';

interface TempleDarshanDetailViewProps {
  service: any;
  venueName: string;
  address: string;
  city: string;
  bookingType: string;
  category: string;
}

export default function TempleDarshanDetailView({
  service,
  venueName,
  address,
  city,
  bookingType,
  category,
}: TempleDarshanDetailViewProps) {
  const router = useRouter();
  const { user: currentUser } = useUserStore() as any;
  const rawListings: any[] = service?.listings || service?.metadata?.listings || [];
  const listings = rawListings.length > 0
    ? rawListings
    : [{ id: service?.id || 'default', name: venueName, description: service?.description || '', price: service?.price ?? 100, images: service?.image ? [service.image] : [] }];

  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [detailModalListing, setDetailModalListing] = useState<any | null>(null);
  const [bookingModalListing, setBookingModalListing] = useState<any | null>(null);

  useEffect(() => {
    if (detailModalListing || bookingModalListing) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [detailModalListing, bookingModalListing]);

  // Booking modal states
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [faithFilter, setFaithFilter] = useState<'all' | 'hindu' | 'christian' | 'muslim'>('all');
  const [withSamagri, setWithSamagri] = useState<boolean>(true);
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const isPooja = category === 'pooja';
  const [devotees, setDevotees] = useState<number>(2);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [sankalpamName, setSankalpamName] = useState<string>('');
  const [nakshatra, setNakshatra] = useState<string>('');
  const [gotra, setGotra] = useState<string>('');
  const [occasion, setOccasion] = useState<string>('General Blessing');
  const [prasadamMode, setPrasadamMode] = useState<'temple' | 'courier'>('temple');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const allTierNames = useMemo(() => {
    const names = new Set<string>();
    listings.forEach((l) => {
      const tiers = l?.darshanData?.tiers || [];
      tiers.forEach((t: any) => {
        if (t?.name) names.add(t.name);
      });
    });
    return Array.from(names);
  }, [listings]);

  const filteredListings = useMemo(() => {
    if (tierFilter === 'ALL') return listings;
    return listings.filter((l) => {
      const tiers = l?.darshanData?.tiers || [];
      return tiers.some((t: any) => t?.name === tierFilter);
    });
  }, [listings, tierFilter]);

  const openBookingModal = (listing: any) => {
    const d = listing?.darshanData || {};
    const tiers = Array.isArray(d.tiers) && d.tiers.length > 0
      ? d.tiers
      : [{ id: 'tier-1', name: 'Special Darshan', price: listing?.price ?? 100 }];
    const sessions = Array.isArray(d.sessions) && d.sessions.length > 0
      ? d.sessions
      : [{ id: 'ses-1', name: 'Morning Darshan', start: '06:00', end: '12:00' }];
    const sharedSlots = Array.isArray(d.sharedSlots) ? d.sharedSlots : [];

    setSelectedTierId(tiers[0]?.id || 'tier-1');
    setDevotees((v) => Math.min(v, Number(tiers[0]?.maxPersons || 20)));
    setSelectedAddons([]);
    setContactPhone('');
    setSelectedSlot(
      sharedSlots[0]
        ? `${sharedSlots[0].start} - ${sharedSlots[0].end}`
        : `${sessions[0].start} - ${sessions[0].end}`
    );
    setBookingSuccess(null);
    setBookingError(null);
    setDetailModalListing(null);
    setBookingModalListing(listing);
  };

  const handleBookNow = async () => {
    if (!bookingModalListing) return;
    const d = bookingModalListing?.darshanData || {};
    const poojaItems: any[] = Array.isArray(d.poojaItems) ? d.poojaItems : [];
    const tiers = isPooja && poojaItems.length > 0
      ? poojaItems.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          samagriMode: p.samagriMode,
          samagriPrice: Number(p.samagriPrice) || 0,
          maxPersons: Number(p.maxPersons) || 4,
        }))
      : Array.isArray(d.tiers) && d.tiers.length > 0
      ? d.tiers
      : [{ id: 'tier-1', name: isPooja ? 'Archana' : 'Special Darshan', price: bookingModalListing?.price ?? 100 }];
    const selectedTier = tiers.find((t: any) => t.id === selectedTierId) || tiers[0];
    const paidInfoAddons: any[] = Array.isArray(d.templeInfoItems)
      ? d.templeInfoItems
          .filter((x: any) => x.feeType === 'paid' && Number(x.price) > 0)
          .map((x: any) => ({ id: x.id || x.name, name: x.name, price: Number(x.price) }))
      : [];
    const addonsList: any[] = [
      ...(Array.isArray(d.addons) ? d.addons : []),
      ...paidInfoAddons.filter((p) => !(Array.isArray(d.addons) ? d.addons : []).some((a: any) => a.name === p.name)),
    ];
    const addonsTotal = addonsList
      .filter((a: any) => selectedAddons.includes(a.name))
      .reduce((sum: number, a: any) => sum + (Number(a.price) || 0), 0);
    const samagriExtra = isPooja
      ? (selectedTier?.samagriMode === 'optional' && withSamagri ? Number(selectedTier?.samagriPrice || 0) : 0)
      : 0;
    const totalAmount = (Number(selectedTier?.price || 0) + samagriExtra) * devotees + addonsTotal;
    const templeName = d.templeName || bookingModalListing?.name || venueName;

    setBookingError(null);
    setBookingSuccess(null);
    setBookingLoading(true);
    try {
      const serviceObj: any = {
        id: service.id,
        name: `${templeName} (${selectedTier?.name || 'Darshan'})`,
        price: totalAmount,
        category: 'darshan',
        merchantId: service.merchantId || service.merchantObj?.id || '',
        merchantName: templeName,
        image: d.coverPhoto || bookingModalListing?.images?.[0] || service?.image || '',
        metadata: {
          ...(service.metadata || {}),
          emergencyPhone: contactPhone,
          notes,
          devotees,
          darshanTier: selectedTier?.name || 'Darshan',
          ...(isPooja ? {
            faith: d.faith || 'hindu',
            poojaType: d.poojaType || 'Archana',
            sankalpamName,
            nakshatra,
            gotra,
            occasion,
            prasadamMode,
          } : {}),
          addons: addonsList.filter((a: any) => selectedAddons.includes(a.name)),
          selectedAddons: addonsList
            .filter((a: any) => selectedAddons.includes(a.name))
            .map((a: any, idx: number) => ({ id: a.id || `addon-${idx}`, name: a.name, price: Number(a.price || 0) })),
        },
      };
      const slotObj: any = {
        id: `slot-${selectedDate}`,
        time: selectedSlot,
        date: selectedDate,
        price: totalAmount,
      };
      const chosenAddons = addonsList
        .filter((a: any) => selectedAddons.includes(a.name))
        .map((a: any, idx: number) => ({ id: a.id || `addon-${idx}`, name: a.name, price: Number(a.price || 0) }));
      useBookingFlowStore.setState({
        selectedService: serviceObj,
        selectedSlot: slotObj,
        adults: devotees,
        children: 0,
        selectedAddons: chosenAddons,
      } as any);
      setBookingModalListing(null);
      router.push('/booking/checkout');
    } catch (err: any) {
      setBookingError(err?.message || 'Could not proceed to checkout.');
    } finally {
      setBookingLoading(false);
    }
  };

  const getListingMeta = (listing: any) => {
    const d = listing?.darshanData || {};
    const templeName = d.templeName || listing?.name || venueName || 'Temple Darshan';
    const mainDeity = d.mainDeity || listing?.description || 'Main Deity';
    const fullAddress = d.fullAddress || address || city || 'Chennai';
    const description = d.description || service?.description || 'Sacred darshan pass with verified temple entry.';
    const facilities: string[] = Array.isArray(d.facilities) ? d.facilities : [];
    const dressCode: string = d.dressCode || '';
    const showTicketAt: string = d.showTicketAt || d.entryGate || 'Main Entrance';
    const sessions: any[] = Array.isArray(d.sessions) && d.sessions.length > 0
      ? d.sessions
      : [{ id: 'ses-1', name: 'Morning Darshan', start: '06:00', end: '12:00' }];
    const poojaItems: any[] = Array.isArray(d.poojaItems) ? d.poojaItems : [];
    const tiers: any[] = isPooja && poojaItems.length > 0
      ? poojaItems.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          duration: p.duration,
          timings: p.timings,
          samagriMode: p.samagriMode,
          samagriPrice: Number(p.samagriPrice) || 0,
          samagriItems: p.samagriItems,
          maxPersons: Number(p.maxPersons) || 4,
        }))
      : Array.isArray(d.tiers) && d.tiers.length > 0
        ? d.tiers
        : [{ id: 'tier-1', name: isPooja ? 'Archana' : 'Special Darshan', price: listing?.price ?? 100 }];
    const sharedSlots: any[] = Array.isArray(d.sharedSlots) ? d.sharedSlots : [];
    const minPrice = tiers.length ? Math.min(...tiers.map((t: any) => Number(t.price) || 0)) : Number(listing?.price || 0);
    const photo = d.coverPhoto || listing?.images?.[0] || service?.image || '';
    const isInfoOnly = d.ticketMode === 'info_only';
    const pincode = d.pincode ? ` – ${d.pincode}` : '';
    const addressLine = `${fullAddress}${pincode}`;
    const paidInfoAddons: any[] = Array.isArray(d.templeInfoItems)
      ? d.templeInfoItems
          .filter((x: any) => x.feeType === 'paid' && Number(x.price) > 0)
          .map((x: any) => ({ id: x.id || x.name, name: x.name, price: Number(x.price) }))
      : [];
    const baseAddons: any[] = Array.isArray(d.addons) ? d.addons : [];
    const addons: any[] = [
      ...baseAddons,
      ...paidInfoAddons.filter((p) => !baseAddons.some((a: any) => a.name === p.name)),
    ];
    const openDaysSummary = (() => {
      if (!d.weeklySchedule || typeof d.weeklySchedule !== 'object') return '';
      const dayLabels: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
      const open: string[] = [];
      const closed: string[] = [];
      Object.entries(dayLabels).forEach(([k, lbl]) => {
        if (d.weeklySchedule[k]?.closed) closed.push(lbl);
        else open.push(lbl);
      });
      const parts: string[] = [];
      if (open.length) parts.push(open.join(', '));
      if (closed.length) parts.push(`${closed.join(', ')} closed`);
      return parts.join(' • ');
    })();
    const policyParts: string[] = [];
    if (d.cancellationPolicy) policyParts.push(d.cancellationPolicy);
    if (d.idProofRequired) policyParts.push('Original ID proof required at entry');
    if (dressCode) policyParts.push(`Dress code: ${dressCode}`);
    const bookingWindowText = d.bookingWindowDays
      ? `Booking opens ${d.bookingWindowDays} days ahead${d.reportingBufferMins ? ` • closes ${d.reportingBufferMins} min before closing` : ''}`
      : '';
    return { templeName, mainDeity, fullAddress: addressLine, description, facilities, dressCode, showTicketAt, sessions, tiers, sharedSlots, minPrice, photo, isInfoOnly, helpline: d.helpline || '', addons, openDaysSummary, policyParts, bookingWindowText };
  };

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-orange-600 mb-1">
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              {isPooja ? 'VERIFIED TEMPLE POOJA' : 'VERIFIED TEMPLE DARSHAN'}
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              {isPooja ? 'Select Pooja & Temple' : 'Select Darshan Pass & Temple'}
            </h1>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {filteredListings.length} {filteredListings.length === 1 ? 'Temple' : 'Temples'} Available
          </span>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'hindu', 'christian', 'muslim'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFaithFilter(f)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                faithFilter === f
                  ? 'bg-[#FF5201] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {f === 'all' ? 'All Faiths' : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
          <span className="h-4 w-px bg-slate-200 mx-1" />
          <button
            type="button"
            onClick={() => setTierFilter('ALL')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
              tierFilter === 'ALL'
                ? 'bg-[#0F294A] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            {isPooja ? 'All Poojas' : 'All Darshans'}
          </button>
          {allTierNames.map((tName) => (
            <button
              key={tName}
              type="button"
              onClick={() => setTierFilter(tName)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                tierFilter === tName
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              {tName}
            </button>
          ))}
        </div>

        {/* Horizontal Cards (EventOrganizerBookingFlow template) */}
        <div className="space-y-4">
          {filteredListings.map((listing, idx) => {
            const m = getListingMeta(listing);
            return (
              <div
                key={listing.id || idx}
                onClick={() => setDetailModalListing(listing)}
                className="cursor-pointer rounded-3xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-all grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                {/* Left: Photo + Title */}
                <div className="lg:col-span-4 space-y-3">
                  <div className="relative rounded-2xl overflow-hidden h-44 bg-slate-100">
                    {m.photo ? (
                      <img src={m.photo} alt={m.templeName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400 text-xs font-semibold">
                        Temple cover photo
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0F294A]/90 text-white text-[10px] font-extrabold uppercase tracking-wider">
                      {m.isInfoOnly
                        ? 'INFO ONLY'
                        : isPooja
                        ? ((m as any).d?.faith === 'christian' ? 'MASS INTENTION' : (m as any).d?.faith === 'muslim' ? 'OFFERING / DUA' : ((m as any).d?.poojaType || 'POOJA SLOT'))
                        : ((m as any).d?.faith === 'christian' ? 'VISIT SLOT' : (m as any).d?.faith === 'muslim' ? 'ZIYARAT SLOT' : 'SPECIAL DARSHAN')}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900">{m.templeName}</h2>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-bold">
                        ★ 4.9
                      </span>
                      <span className="text-xs font-semibold text-slate-600">{m.mainDeity}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{m.fullAddress}</p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{m.description}</p>
                  </div>
                </div>

                {/* Middle: Highlights & Sessions */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      <CheckCircle2 size={12} /> Instant Confirmation
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold">
                      <ShieldCheck size={12} /> {isPooja ? ((m as any).d?.samagriMode === 'bring_own' ? 'Bring Own Samagri' : 'Samagri Included') : 'Verified Temple'}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-2 text-xs text-slate-700">
                    <div className="flex items-start gap-1.5 font-semibold">
                      <Clock size={13} className="text-orange-500 shrink-0 mt-0.5" />
                      <span>{m.sessions.map((s: any) => `${s.name}: ${s.start}–${s.end}`).join(' • ')}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <MapPin size={13} className="text-orange-500 shrink-0" />
                      <span>Gate: {m.showTicketAt}</span>
                    </div>
                    {m.openDaysSummary && (
                      <div className="flex items-start gap-1.5 text-slate-600">
                        <Calendar size={13} className="text-orange-500 shrink-0 mt-0.5" />
                        <span>Open: {m.openDaysSummary}</span>
                      </div>
                    )}
                    {m.facilities.length > 0 && (
                      <div className="flex items-start gap-1.5 text-slate-600">
                        <Sparkles size={13} className="text-orange-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{m.facilities.join(', ')}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {isPooja ? 'POOJA PACKAGES' : 'DARSHAN TIERS'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.tiers.map((t: any) => (
                        <span key={t.id || t.name} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-700">
                          <span className="font-bold text-slate-900">{t.name}</span>
                          <span className="text-orange-600 font-bold">₹{Number(t.price || 0)}</span>
                          {t.maxPersons ? <span className="text-slate-400">• up to {t.maxPersons} persons</span> : null}
                        </span>
                      ))}
                    </div>
                  </div>

                  {m.addons.length > 0 && (
                    <div className="text-[11px] text-slate-600">
                      <span className="font-bold text-slate-800">Add-ons: </span>
                      {m.addons.map((a: any) => `${a.name} ₹${a.price}`).join(' • ')}
                    </div>
                  )}
                  {m.policyParts.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      <span className="font-bold text-slate-700">Policy: </span>
                      {m.policyParts.join(' • ')}
                    </div>
                  )}
                  {Array.isArray((m as any).d?.templeInfoItems) && (m as any).d.templeInfoItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(m as any).d.templeInfoItems.map((item: any) => (
                        <span key={item.id || item.name} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-200/70">
                          {item.name}: {item.feeType === 'paid' ? `₹${item.price || 0}` : 'Free'}
                          {(item.timing || item.place || item.note) ? ` (${[item.timing, item.place, item.note].filter(Boolean).join(' • ')})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {Array.isArray((m as any).d?.restrictions) && (m as any).d.restrictions.length > 0 && (
                    <div className="text-[11px] text-rose-600 font-semibold">
                      <span className="font-bold">Restrictions: </span>
                      {(m as any).d.restrictions.join(' • ')}
                    </div>
                  )}
                </div>

                {/* Right: Price & CTA */}
                <div className="lg:col-span-3 flex flex-col items-start lg:items-end justify-between gap-3 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6">
                  <div className="lg:text-right">
                    <div className="text-[11px] font-semibold text-slate-400">Starting from</div>
                    <div className="text-2xl font-black text-slate-900">
                      ₹{m.minPrice} <span className="text-xs font-semibold text-slate-500">/ ticket</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {m.tiers.length} {isPooja ? 'Pooja Package(s)' : 'Darshan Tier(s)'}
                    </div>
                  </div>

                  {!m.isInfoOnly ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBookingModal(listing);
                      }}
                      className="w-full py-3 px-5 rounded-full bg-[#0F294A] hover:bg-[#173b69] text-white text-xs font-extrabold tracking-wide transition-colors"
                    >
                      {isPooja
                        ? ((m as any).d?.faith === 'christian' ? 'BOOK PRAYER SLOT →' : (m as any).d?.faith === 'muslim' ? 'BOOK OFFERING SLOT →' : 'BOOK POOJA SLOT →')
                        : ((m as any).d?.faith === 'christian' ? 'BOOK VISIT SLOT →' : (m as any).d?.faith === 'muslim' ? 'BOOK ZIYARAT SLOT →' : 'BOOK DARSHAN PASS →')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailModalListing(listing);
                      }}
                      className="w-full py-3 px-5 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold tracking-wide transition-colors"
                    >
                      VIEW TIMINGS →
                    </button>
                  )}

                  {m.bookingWindowText && (
                    <div className="text-[11px] text-slate-400 lg:text-right leading-snug">
                      {m.bookingWindowText}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail Modal */}
      {detailModalListing && (() => {
        const m = getListingMeta(detailModalListing);
        return (
          <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pt-28" onClick={() => setDetailModalListing(null)}>
            <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="relative h-56 bg-slate-900">
                {m.photo && <img src={m.photo} alt={m.templeName} className="w-full h-full object-cover opacity-80" />}
                <button
                  type="button"
                  onClick={() => setDetailModalListing(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                >
                  <X size={18} />
                </button>
                <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between text-white">
                  <div>
                    <h2 className="text-xl font-black">{m.templeName}</h2>
                    <p className="text-xs opacity-90">{m.mainDeity} • {m.fullAddress}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black">₹{m.minPrice}</span>
                    <span className="text-xs opacity-80"> / ticket</span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">{m.description}</p>
                <div className="rounded-2xl bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
                  <div><strong>{isPooja ? 'Pooja Sessions:' : 'Darshan Sessions:'}</strong> {m.sessions.map((s: any) => `${s.name} (${s.start}–${s.end})`).join(' • ')}</div>
                  <div><strong>{isPooja ? 'Pooja Counter:' : 'Entry Gate:'}</strong> {m.showTicketAt}</div>
                  {m.helpline && <div><strong>Helpline:</strong> {m.helpline}</div>}
                  {m.dressCode && <div><strong>Dress Code:</strong> {m.dressCode}</div>}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">
                      {isPooja ? 'Starting Pooja' : 'Starting Pass'}
                    </div>
                    <div className="text-xl font-black text-slate-900">₹{m.minPrice}</div>
                  </div>
                  {!m.isInfoOnly && (
                    <button
                      type="button"
                      onClick={() => openBookingModal(detailModalListing)}
                      className="px-6 py-3 rounded-full bg-[#0F294A] hover:bg-[#173b69] text-white text-xs font-extrabold"
                    >
                      {isPooja
                        ? ((m as any).d?.faith === 'christian' ? 'BOOK PRAYER SLOT →' : (m as any).d?.faith === 'muslim' ? 'BOOK OFFERING SLOT →' : 'BOOK POOJA SLOT →')
                        : ((m as any).d?.faith === 'christian' ? 'BOOK VISIT SLOT →' : (m as any).d?.faith === 'muslim' ? 'BOOK ZIYARAT SLOT →' : 'BOOK DARSHAN PASS →')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Booking Modal */}
      {bookingModalListing && (() => {
        const m = getListingMeta(bookingModalListing);
        const d = bookingModalListing?.darshanData || {};
        const selectedTier = m.tiers.find((t: any) => t.id === selectedTierId) || m.tiers[0];
        const maxPersons = Number(selectedTier?.maxPersons || 20);
        const addonsTotal = m.addons
          .filter((a: any) => selectedAddons.includes(a.name))
          .reduce((sum: number, a: any) => sum + (Number(a.price) || 0), 0);
        const samagriExtra = isPooja && selectedTier?.samagriMode === 'optional' && withSamagri ? Number(selectedTier?.samagriPrice || 0) : 0;
        const totalAmount = (Number(selectedTier?.price || 0) + samagriExtra) * devotees + addonsTotal;
        const slots = (() => {
          if (isPooja && selectedTier?.timings) {
            return String(selectedTier.timings)
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
              .map((t: string, i: number) => {
                const [start, end] = t.split('-').map((x: string) => x.trim());
                return { id: `ps-${i}`, start: start || t, end: end || '' };
              });
          }
          return m.sharedSlots.length > 0 ? m.sharedSlots : m.sessions;
        })();

        const todayIso = new Date().toISOString().slice(0, 10);
        const maxDateStr = (() => {
          if (!d.bookingWindowDays) return undefined;
          const dt = new Date();
          dt.setDate(dt.getDate() + Number(d.bookingWindowDays));
          return dt.toISOString().slice(0, 10);
        })();

        const dateValidationError = (() => {
          if (!selectedDate) return 'Please select a darshan date.';
          if (selectedDate < todayIso) return 'Past dates cannot be booked.';
          if (maxDateStr && selectedDate > maxDateStr) {
            return `Bookings are only open up to ${d.bookingWindowDays} days ahead.`;
          }
          if (d.weeklySchedule && typeof d.weeklySchedule === 'object') {
            const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
            const dayKey = dayKeys[new Date(`${selectedDate}T00:00:00`).getDay()];
            if (d.weeklySchedule[dayKey]?.closed) {
              return 'Temple is closed on this day of the week.';
            }
          }
          if (Array.isArray(d.specialDates)) {
            const match = d.specialDates.find(
              (sd: any) => selectedDate >= sd.dateFrom && selectedDate <= (sd.dateTo || sd.dateFrom)
            );
            if (match && String(match.type || '').toLowerCase().includes('closed')) {
              return `Temple closed on ${selectedDate} (${match.reason || match.type}).`;
            }
          }
          return null;
        })();

        return (
          <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 pt-28" onClick={() => setBookingModalListing(null)}>
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[calc(100vh-8rem)] flex flex-col overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black text-slate-900">{m.templeName}</h3>
                  <p className="text-xs text-slate-500">{m.mainDeity} • {city}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingModalListing(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5">
                {/* Darshan Tier */}
                <div className="space-y-2">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    {isPooja ? 'Pooja Package' : 'Darshan Tier'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {m.tiers.map((t: any) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTierId(t.id);
                          setDevotees((v) => Math.min(v, Number(t.maxPersons || 20)));
                        }}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                          selectedTierId === t.id
                            ? 'bg-orange-500 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t.name} • ₹{Number(t.price || 0)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date & Devotees */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                      {isPooja ? 'Pooja Date' : 'Darshan Date'}
                    </label>
                    <input
                      type="date"
                      value={selectedDate}
                      min={todayIso}
                      max={maxDateStr}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                    />
                    {dateValidationError && (
                      <p className="text-[11px] font-semibold text-red-600">{dateValidationError}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                      Devotees (Max {maxPersons})
                    </label>
                    <div className="flex items-center justify-between border border-slate-200 rounded-xl px-3 py-1.5">
                      <button type="button" onClick={() => setDevotees((v) => Math.max(1, v - 1))} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center">
                        <Minus size={14} />
                      </button>
                      <span className="text-sm font-black">{devotees}</span>
                      <button type="button" onClick={() => setDevotees((v) => Math.min(maxPersons, v + 1))} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center">
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Pooja Samagri & Duration Info */}
                {isPooja && (selectedTier?.samagriItems || selectedTier?.duration || selectedTier?.samagriMode === 'optional') && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                    {selectedTier?.duration && (
                      <div><strong>Duration:</strong> {selectedTier.duration}</div>
                    )}
                    {selectedTier?.samagriMode === 'optional' ? (
                      <div className="space-y-1.5">
                        <div className="font-bold text-slate-700">Samagri Option:</div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setWithSamagri(false)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                              !withSamagri
                                ? 'bg-[#0A3161] text-white border-[#0A3161]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            Without Samagri (₹{Number(selectedTier?.price || 0)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setWithSamagri(true)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                              withSamagri
                                ? 'bg-[#FF5201] text-white border-[#FF5201]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            With Samagri (+₹{Number(selectedTier?.samagriPrice || 0)})
                          </button>
                        </div>
                        {selectedTier?.samagriItems && (
                          <div className="text-[11px] text-slate-500">Items: {selectedTier.samagriItems}</div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <strong>Samagri:</strong>{' '}
                        {selectedTier?.samagriMode === 'bring_own' ? 'Devotee Brings Own' : 'Included by Temple'}
                        {selectedTier?.samagriItems ? ` (${selectedTier.samagriItems})` : ''}
                      </div>
                    )}
                  </div>
                )}

                {/* Time Slot */}
                <div className="space-y-2">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Time Slot</label>
                  <div className="flex flex-wrap gap-2">
                    {slots.map((s: any, idx: number) => {
                      const label = `${s.start} - ${s.end}`;
                      return (
                        <button
                          key={s.id || idx}
                          type="button"
                          onClick={() => setSelectedSlot(label)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                            selectedSlot === label
                              ? 'bg-[#0F294A] text-white border-[#0F294A]'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add-ons */}
                {m.addons.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Optional Add-ons</label>
                    <div className="space-y-2">
                      {m.addons.map((a: any) => {
                        const checked = selectedAddons.includes(a.name);
                        return (
                          <label
                            key={a.name}
                            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer transition-all ${
                              checked ? 'border-orange-500 bg-orange-50' : 'border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedAddons((prev) =>
                                    checked ? prev.filter((x) => x !== a.name) : [...prev, a.name]
                                  )
                                }
                                className="accent-orange-500"
                              />
                              <span className="text-xs font-bold text-slate-800">{a.name}</span>
                            </div>
                            <span className="text-xs font-extrabold text-orange-600">+₹{Number(a.price || 0)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sankalpam / Intention / Dua Details */}
                {isPooja && (
                  <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200/70 space-y-3">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                      {(bookingModalListing?.darshanData?.faith || 'hindu') === 'christian'
                        ? 'Mass Intention / Prayer Details'
                        : (bookingModalListing?.darshanData?.faith || 'hindu') === 'muslim'
                        ? 'Dua / Offering Details'
                        : 'Sankalpam Details'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">
                          {(bookingModalListing?.darshanData?.faith || 'hindu') === 'christian'
                            ? 'Intention For *'
                            : (bookingModalListing?.darshanData?.faith || 'hindu') === 'muslim'
                            ? 'Name for Dua *'
                            : 'Devotee Name *'}
                        </label>
                        <input
                          type="text"
                          placeholder={
                            (bookingModalListing?.darshanData?.faith || 'hindu') === 'christian'
                              ? 'e.g. John Doe (Living / Departed)'
                              : (bookingModalListing?.darshanData?.faith || 'hindu') === 'muslim'
                              ? 'e.g. Ayesha / Family'
                              : 'e.g. Karthik R'
                          }
                          value={sankalpamName}
                          onChange={(e) => setSankalpamName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">Nakshatra (Birth Star)</label>
                        <input
                          type="text"
                          placeholder="e.g. Rohini"
                          value={nakshatra}
                          onChange={(e) => setNakshatra(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">Gotra (Optional)</label>
                        <input
                          type="text"
                          placeholder="e.g. Bharadwaja"
                          value={gotra}
                          onChange={(e) => setGotra(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-600 block mb-1">Prasadam</label>
                        <select
                          value={prasadamMode}
                          onChange={(e) => setPrasadamMode(e.target.value as 'temple' | 'courier')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                        >
                          {(Array.isArray(bookingModalListing?.darshanData?.prasadamOptions) && bookingModalListing.darshanData.prasadamOptions.length > 0
                            ? bookingModalListing.darshanData.prasadamOptions
                            : ['Collect at Temple']
                          ).map((opt: string) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contact & Notes */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Contact Number *</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="e.g. 9876543210"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                  {contactPhone.length > 0 && contactPhone.length < 10 && (
                    <p className="text-[11px] font-semibold text-red-600">Enter a valid 10-digit mobile number.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Gotra / Special Notes (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder={isPooja ? 'Any special pooja or sankalpam notes...' : 'Any special darshan or wheelchair assistance notes...'}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                {bookingSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 size={16} /> {bookingSuccess}
                  </div>
                )}
                {bookingError && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold">{bookingError}</div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Estimated Total</div>
                  <div className="text-xl font-black text-slate-900">₹{totalAmount}</div>
                </div>
                <button
                  type="button"
                  disabled={bookingLoading || Boolean(dateValidationError) || contactPhone.length !== 10}
                  onClick={handleBookNow}
                  className="px-6 py-3 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold tracking-wide disabled:opacity-60"
                >
                  {bookingLoading ? 'BOOKING...' : 'PROCEED TO BOOK'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

