'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus,
  Route,
  Calendar,
  MapPin,
  AlertTriangle,
  Trash2,
  ArrowRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  useJourneyStore,
  checkJourneyConnections,
  getNextSuggestions,
} from '@/store/useJourneyStore';

export default function ConnectedJourneysPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/bookings/sync?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.bookings)
              ? data.bookings
              : Array.isArray(data)
                ? data
                : [];
          if (active && list.length > 0) {
            setBookings(list);
            return;
          }
        }
      } catch { }
      try {
        const raw = localStorage.getItem('bokspot_bookings') || localStorage.getItem('bookings');
        if (raw && active) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setBookings(parsed);
        }
      } catch { }
    })();
    return () => { active = false; };
  }, []);
  const {
    journeys,
    createJourney,
    addBookingToJourney,
    removeBookingFromJourney,
    deleteJourney,
  } = useJourneyStore();

  const [activeJourneyId, setActiveJourneyId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [showAddBookingModal, setShowAddBookingModal] = useState(false);

  const selectedJourney = useMemo(
    () => journeys.find((j) => j.id === activeJourneyId) || journeys[0] || null,
    [journeys, activeJourneyId]
  );

  const allBookings = useMemo(() => {
    return Array.isArray(bookings) ? bookings : [];
  }, [bookings]);

  const legs = useMemo(() => {
    if (!selectedJourney) return [];
    return selectedJourney.bookingIds
      .map((id) => allBookings.find((b: any) => b.id === id || b.bookingCode === id))
      .filter(Boolean);
  }, [selectedJourney, allBookings]);

  const warnings = useMemo(() => checkJourneyConnections(legs), [legs]);

  const lastLeg: any = legs[legs.length - 1] || null;
  const suggestions = useMemo(
    () => getNextSuggestions(lastLeg?.serviceName || lastLeg?.category || ''),
    [lastLeg]
  );

  const availableBookings = useMemo(() => {
    const usedIds = new Set(journeys.flatMap((j) => j.bookingIds));
    return allBookings.filter((b: any) => !usedIds.has(b.id) && !usedIds.has(b.bookingCode));
  }, [allBookings, journeys]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const id = createJourney(newTitle || 'My Connected Journey');
    setActiveJourneyId(id);
    setNewTitle('');
    setShowNewForm(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] pt-28 pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FF5201] mb-1">
              <Route size={14} />
              Connected Journey
            </div>
            <h1 className="text-2xl font-black text-[#0A3161] dark:text-white">
              Plan & Link Your BokSpot Bookings
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Chain your existing BokSpot bookings into one ordered day-wise itinerary.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="px-4 py-2.5 rounded-xl bg-[#FF5201] hover:bg-[#e64900] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
          >
            <Plus size={15} />
            New Journey
          </button>
        </div>

        {/* New Journey Inline Form */}
        {showNewForm && (
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-[#0A3161]/20 flex flex-wrap items-center gap-3 shadow-xs"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Journey name (e.g. Bengaluru Work Trip)"
              className="flex-1 min-w-[220px] h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            />
            <button
              type="submit"
              className="px-4 h-10 rounded-xl bg-[#0A3161] text-white text-xs font-bold cursor-pointer"
            >
              Create Journey
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Journey Tabs */}
        {journeys.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {journeys.map((j) => {
              const active = selectedJourney?.id === j.id;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setActiveJourneyId(j.id)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${active
                      ? 'bg-[#0A3161] text-white border-[#0A3161] shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-slate-300'
                    }`}
                >
                  {j.title} <span className="opacity-70 ml-1">({j.id})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Journey View */}
        {!selectedJourney ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-3">
            <Route size={36} className="mx-auto text-slate-300" />
            <h2 className="text-base font-black text-slate-800 dark:text-white">No Connected Journeys Yet</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create a journey to link your cabs, flights, trains, hotels, or temple visits into one clear timeline.
            </p>
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="px-5 py-2.5 rounded-xl bg-[#FF5201] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Create Your First Journey
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Timeline */}
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-white/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/10">
                <div>
                  <span className="text-[11px] font-mono font-bold text-[#FF5201]">{selectedJourney.id}</span>
                  <h2 className="text-lg font-black text-[#0A3161] dark:text-white">{selectedJourney.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddBookingModal(true)}
                    className="px-3.5 py-2 rounded-xl border border-[#0A3161]/30 text-[#0A3161] dark:text-blue-300 text-xs font-bold hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus size={14} /> Add Existing Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteJourney(selectedJourney.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                    title="Delete Journey"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {legs.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No bookings linked yet. Click <strong>+ Add Existing Booking</strong> or pick a next step on the right.
                </div>
              ) : (
                <div className="space-y-3">
                  {legs.map((leg: any, idx: number) => {
                    const legWarnings = warnings.filter((w) => w.legIndex === idx);
                    const bkId = leg.bookingCode || leg.id;
                    return (
                      <div key={leg.id || idx} className="space-y-2">
                        {legWarnings.map((w, wi) => (
                          <div
                            key={wi}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold"
                          >
                            <AlertTriangle size={13} className="shrink-0 text-amber-600" />
                            <span>{w.message}</span>
                          </div>
                        ))}
                        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-[#0A3161] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                                {leg.serviceName || leg.name || 'BokSpot Booking'}
                              </span>
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 text-slate-600">
                                {bkId}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pl-7">
                              {leg.date && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar size={12} /> {leg.date} {leg.time ? `• ${leg.time}` : ''}
                                </span>
                              )}
                              {leg.city && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin size={12} /> {leg.city}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                                <CheckCircle2 size={12} /> {leg.status || 'Confirmed'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeBookingFromJourney(selectedJourney.id, leg.id)}
                            className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Connect Next Booking */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-black text-[#0A3161] dark:text-white">
                  + Connect Next Booking
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lastLeg
                    ? `Suggested next steps after ${lastLeg.serviceName || 'your booking'}:`
                    : 'Start adding bookings to your journey:'}
                </p>
                <div className="space-y-2">
                  {suggestions.map((sug) => {
                    const params = new URLSearchParams();
                    if (lastLeg?.city) params.set('city', lastLeg.city);
                    if (lastLeg?.date) params.set('date', lastLeg.date);
                    const href = params.toString() ? `${sug.href}?${params.toString()}` : sug.href;
                    return (
                      <Link
                        key={sug.label}
                        href={href}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 dark:border-white/10 hover:border-[#FF5201] hover:bg-orange-50/40 transition-all text-xs font-bold text-slate-800 dark:text-white"
                      >
                        <span>{sug.label}</span>
                        <ArrowRight size={14} className="text-[#FF5201]" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Existing Booking Modal */}
      {showAddBookingModal && selectedJourney && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0A3161] dark:text-white">Add Existing Booking</h3>
              <button
                type="button"
                onClick={() => setShowAddBookingModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {availableBookings.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No unlinked BokSpot bookings found. Book any service first, then link it here!
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2">
                {availableBookings.map((b: any, idx: number) => (
                  <button
                    key={`${b.id || b.bookingCode || 'bk'}-${idx}`}
                    type="button"
                    onClick={() => {
                      addBookingToJourney(selectedJourney.id, b.id);
                      setShowAddBookingModal(false);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#FF5201] hover:bg-orange-50/40 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {b.serviceName || b.name || 'Booking'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {b.bookingCode || b.id} {b.date ? `• ${b.date}` : ''} {b.city ? `• ${b.city}` : ''}
                      </div>
                    </div>
                    <Plus size={15} className="text-[#FF5201] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

