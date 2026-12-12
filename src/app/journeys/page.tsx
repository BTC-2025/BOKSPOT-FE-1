'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus,
  Route,
  AlertTriangle,
  Trash2,
  ArrowRight,
  X,
  Copy,
  Check,
  Pencil,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  useJourneyStore,
  checkJourneyConnections,
  getNextSuggestions,
} from '@/store/useJourneyStore';
import { AVAILABLE_SHORTCUTS } from '@/store/useShortcutStore';

function formatBkId(leg: any): string {
  const raw = String(
    leg?.bookingReference || leg?.ref || leg?.bookingRef || leg?.bookingCode || leg?.code || leg?.id || ''
  );
  if (raw.toUpperCase().startsWith('BK-')) return raw.toUpperCase();
  return `BK-${raw.slice(-6).toUpperCase()}`;
}

function extractStartTime(timeStr: string): string {
  const m = String(timeStr || '').match(/(\d{1,2}:\d{2})/);
  return m ? m[1].padStart(5, '0') : '09:00';
}

function formatDayLabel(dateStr: string, dayIdx: number): string {
  if (!dateStr) return `DAY ${dayIdx + 1}`;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return `DAY ${dayIdx + 1} • ${dateStr}`;
  const formatted = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `DAY ${dayIdx + 1} • ${formatted}`;
}

function getLegIcon(nameOrCat: string): string | undefined {
  const s = String(nameOrCat || '').toLowerCase();
  const match = AVAILABLE_SHORTCUTS.find((sc) => {
    const lbl = sc.label.toLowerCase();
    if (s.includes('darshan') && sc.id === 'darshan') return true;
    if ((s.includes('homam') || s.includes('pooja') || s.includes('archana')) && sc.id === 'pooja') return true;
    if ((s.includes('sitter') || s.includes('babysit')) && sc.id === 'babysitting') return true;
    if ((s.includes('cab') || s.includes('taxi')) && sc.id === 'cabs') return true;
    if (s.includes('flight') && sc.id === 'flights') return true;
    if (s.includes('train') && sc.id === 'trains') return true;
    if (s.includes('bus') && sc.id === 'buses') return true;
    if (s.includes('hotel') && sc.id === 'hotels') return true;
    if (s.includes('meeting') && sc.id === 'meeting-room') return true;
    if (s.includes('coworking') && sc.id === 'coworking') return true;
    return s.includes(lbl.split(' ')[0]);
  });
  return match?.image;
}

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
      } catch {}
      try {
        const raw = localStorage.getItem('bokspot_bookings') || localStorage.getItem('bookings');
        if (raw && active) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setBookings(parsed);
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  const {
    journeys,
    createJourney,
    addBookingToJourney,
    removeBookingFromJourney,
    deleteJourney,
    renameJourney,
  } = useJourneyStore();

  const [activeJourneyId, setActiveJourneyId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [titleError, setTitleError] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [showAddBookingModal, setShowAddBookingModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [serviceQuery, setServiceQuery] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editTitleDraft, setEditTitleDraft] = useState('');

  const selectedJourney = useMemo(
    () => journeys.find((j) => j.id === activeJourneyId) || journeys[0] || null,
    [journeys, activeJourneyId]
  );

  const allBookings = useMemo(() => (Array.isArray(bookings) ? bookings : []), [bookings]);

  // Keep exact user-added order (so date-order warnings trigger naturally)
  const legs = useMemo(() => {
    if (!selectedJourney) return [];
    return selectedJourney.bookingIds
      .map((id) => allBookings.find((b: any) => b.id === id || b.bookingCode === id))
      .filter(Boolean);
  }, [selectedJourney, allBookings]);

  // Group sorted legs by date
  const groupedDays = useMemo(() => {
    const map = new Map<string, any[]>();
    legs.forEach((leg: any) => {
      const key = leg.date || 'Unscheduled';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(leg);
    });
    return Array.from(map.entries());
  }, [legs]);

  const warnings = useMemo(() => checkJourneyConnections(legs), [legs]);

  const totalPaid = useMemo(
    () => legs.reduce((sum: number, l: any) => sum + (Number(l?.amount ?? l?.totalFare ?? l?.totalAmount ?? l?.price ?? 0) || 0), 0),
    [legs]
  );

  const lastLeg: any = legs[legs.length - 1] || null;
  const firstLeg: any = legs[0] || null;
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
    if (newTitle.trim().length < 3) {
      setTitleError('Enter at least 3 characters for journey name.');
      return;
    }
    setTitleError('');
    const id = createJourney(newTitle.trim());
    setActiveJourneyId(id);
    setNewTitle('');
    setShowNewForm(false);
  };

  const handleCopyId = () => {
    if (!selectedJourney) return;
    navigator.clipboard?.writeText(selectedJourney.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] pt-28 pb-14 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-[1600px] mx-auto space-y-5">
        {/* Top Bar: Breadcrumb + Title + Summary Chips + New Journey */}
        <div className="flex flex-wrap items-start justify-between gap-4 pt-2">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-500">
              <Link href="/booking" className="hover:underline">Bookings</Link>
              <span className="mx-1.5">/</span>
              <span>My Plans</span>
              {selectedJourney && (
                <>
                  <span className="mx-1.5">/</span>
                  <span className="font-bold text-[#0A3161] dark:text-white">{selectedJourney.id}</span>
                </>
              )}
            </div>

            {selectedJourney && editingTitle ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editTitleDraft.trim().length >= 3) {
                    renameJourney(selectedJourney.id, editTitleDraft.trim());
                    setEditingTitle(false);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={editTitleDraft}
                  onChange={(e) => setEditTitleDraft(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-[#0A3161]/30 bg-white text-lg font-black text-[#0A3161]"
                  autoFocus
                />
                <button type="submit" className="px-3 h-9 rounded-xl bg-[#0A3161] text-white text-xs font-bold cursor-pointer">
                  Save
                </button>
                <button type="button" onClick={() => setEditingTitle(false)} className="px-2.5 h-9 rounded-xl border text-xs cursor-pointer">
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-[#0A3161] dark:text-white tracking-tight">
                  {selectedJourney ? selectedJourney.title : 'Connected Point'}
                </h1>
                {selectedJourney && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditTitleDraft(selectedJourney.title);
                      setEditingTitle(true);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0A3161] hover:bg-slate-200/60 cursor-pointer"
                    title="Rename journey"
                  >
                    <Pencil size={14} />
                  </button>
                )}
              </div>
            )}

            {selectedJourney && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                {firstLeg?.date && (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                    {firstLeg.date}{lastLeg?.date && lastLeg.date !== firstLeg.date ? ` → ${lastLeg.date}` : ''}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                  {legs.length} {legs.length === 1 ? 'booking' : 'bookings'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
                  ₹{totalPaid.toLocaleString('en-IN')} paid
                </span>
                {warnings.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#FF5201]">
                    {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="px-4 py-2.5 rounded-full bg-[#FF5201] hover:bg-[#e64900] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
          >
            <Plus size={15} />
            New Plan
          </button>
        </div>

        {/* New Journey Inline Form */}
        {showNewForm && (
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-[#0A3161]/20 space-y-2 shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  if (titleError) setTitleError('');
                }}
                placeholder="Plan name (e.g. Weekend Schedule)"
                className="flex-1 min-w-[220px] h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              />
              <button type="submit" className="px-4 h-10 rounded-xl bg-[#0A3161] text-white text-xs font-bold cursor-pointer">
                Create Plan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewForm(false);
                  setTitleError('');
                }}
                className="px-3 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {titleError && <p className="text-xs text-rose-500 font-semibold">{titleError}</p>}
          </form>
        )}

        {/* Journey Switcher Pills */}
        {journeys.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {journeys.map((j) => {
              const active = selectedJourney?.id === j.id;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setActiveJourneyId(j.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0A3161] text-white border-[#0A3161]'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-slate-300'
                  }`}
                >
                  {j.title} <span className="opacity-70 ml-1">({j.bookingIds.length})</span>
                </button>
              );
            })}
          </div>
        )}

        {!selectedJourney ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-3">
            <Route size={36} className="mx-auto text-slate-300" />
            <h2 className="text-base font-black text-slate-800 dark:text-white">No Connected Plans Yet</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Create a plan to link your cabs, flights, trains, hotels, or temple visits into one clear timeline.
            </p>
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="px-5 py-2.5 rounded-full bg-[#FF5201] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Create Your First Plan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Day-wise Vertical Timeline */}
            <div className="lg:col-span-8 space-y-6">
              {legs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 p-10 text-center text-xs text-slate-400">
                  No bookings linked yet. Click <strong>Add existing booking</strong> or <strong>+ Connect next booking</strong> on the right.
                </div>
              ) : (
                groupedDays.map(([dateKey, dayLegs], dayIdx) => (
                  <div key={dateKey} className="space-y-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#FF5201] sm:pl-16">
                      {formatDayLabel(dateKey, dayIdx)}
                    </div>

                    <div className="relative space-y-3">
                      {dayLegs.map((leg: any, idx: number) => {
                        const globalIdx = legs.indexOf(leg);
                        const legWarnings = warnings.filter((w) => w.legIndex === globalIdx);
                        const bkId = formatBkId(leg);
                        const iconImg = getLegIcon(leg.serviceName || leg.category || '');
                        const startTime = extractStartTime(leg.time);
                        const peopleCount = leg.metadata?.devotees || leg.guests || leg.people;
                        const statusStr = String(leg.status || 'CONFIRMED').toUpperCase();
                        const dotColor = statusStr.includes('CANCEL')
                          ? 'bg-rose-500'
                          : 'bg-emerald-500';

                        return (
                          <div key={`${leg.id || bkId}-${idx}`} className="space-y-2.5">
                            {legWarnings.map((w, wi) => (
                              <div key={wi} className="flex items-stretch gap-3 sm:pl-16">
                                <div className="flex-1 flex items-center justify-between gap-3 px-4 py-2 rounded-xl bg-[#FFF4ED] border border-[#FFD8C2] text-[#9A3412] text-xs font-semibold">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <AlertTriangle size={14} className="shrink-0 text-[#FF5201]" />
                                    <span className="truncate">{w.message}</span>
                                  </div>
                                </div>
                              </div>
                            ))}

                            <div className="flex items-center gap-3">
                              {/* Desktop Left Time */}
                              <div className="hidden sm:block w-12 text-right text-xs font-bold text-slate-600 dark:text-slate-400 shrink-0">
                                {startTime}
                              </div>

                              {/* Timeline Dot + Vertical Line */}
                              <div className="hidden sm:flex relative flex-col items-center self-stretch justify-center shrink-0">
                                <span className="absolute top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700" />
                                <span className={`w-3 h-3 rounded-full ${dotColor} ring-4 ring-[#F8FAFC] dark:ring-[#0B1120] z-10`} />
                              </div>

                              {/* 3-Column Card */}
                              <div className="flex-1 bg-white dark:bg-slate-900 rounded-[18px] border border-slate-200/80 dark:border-white/10 px-4 py-3.5 shadow-2xs hover:bg-orange-50/30 hover:shadow-sm transition-all grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                                {/* Col 1: Icon + Title + Date & BK */}
                                <div className="md:col-span-5 flex items-center gap-3 min-w-0">
                                  <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                                    {iconImg ? (
                                      <img src={iconImg} alt={leg.serviceName || ''} className="w-9 h-9 object-contain mix-blend-multiply" />
                                    ) : (
                                      <Sparkles size={18} className="text-[#FF5201]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                                      {leg.serviceName || leg.name || 'BokSpot Booking'}
                                    </div>
                                    <div className="text-[11px] text-slate-500 font-medium truncate">
                                      {leg.date || 'Scheduled'} • <span className="font-mono font-bold text-slate-700">{bkId}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Col 2: Time Range, City, People */}
                                <div className="md:col-span-4 text-[11px] text-slate-600 dark:text-slate-300 font-semibold truncate">
                                  {[leg.time, leg.city, peopleCount ? `${peopleCount} people` : ''].filter(Boolean).join(' • ') || 'Confirmed slot'}
                                </div>

                                {/* Col 3: Status + Amount + View Ticket + Remove */}
                                <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-2 shrink-0">
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider">
                                    {statusStr}
                                  </span>
                                  {Number(leg.amount ?? leg.totalFare ?? leg.totalAmount ?? leg.price ?? 0) > 0 && (
                                    <span className="text-xs font-black text-slate-900 dark:text-white">
                                      ₹{Number(leg.amount ?? leg.totalFare ?? leg.totalAmount ?? leg.price).toLocaleString('en-IN')}
                                    </span>
                                  )}
                                  <Link
                                    href={`/booking/track?ref=${encodeURIComponent(bkId)}`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0A3161] hover:bg-slate-100"
                                    title="View ticket"
                                  >
                                    <ExternalLink size={13} />
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm('Remove from journey? The booking stays active.')) {
                                        removeBookingFromJourney(selectedJourney.id, leg.id);
                                      }
                                    }}
                                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    title="Remove from journey"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {/* What Next Strip */}
              <div className="sm:pl-16 pt-2">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-extrabold text-[#0A3161] dark:text-white">
                    What next after {lastLeg?.serviceName || 'this'}?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((sug) => {
                      const params = new URLSearchParams();
                      if (lastLeg?.city) params.set('city', lastLeg.city);
                      if (lastLeg?.date) params.set('date', lastLeg.date);
                      const href = params.toString() ? `${sug.href}?${params.toString()}` : sug.href;
                      return (
                        <Link
                          key={sug.label}
                          href={href}
                          className="px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-[#FF5201] text-[11px] font-bold hover:bg-[#FF5201] hover:text-white transition-all"
                        >
                          + {sug.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Summary & Actions Card */}
            <div className="lg:col-span-4 space-y-3">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      PLAN ID
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-black text-[#0A3161] dark:text-white font-mono">
                        {selectedJourney.id}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                        title="Copy Journey ID"
                      >
                        {copiedId ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete plan "${selectedJourney.title}"? Your bookings stay active.`)) {
                        deleteJourney(selectedJourney.id);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-500 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>

                <div className="space-y-2 text-xs pt-2 border-t border-slate-100 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Bookings</span>
                    <span className="font-black text-slate-900 dark:text-white">{legs.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Total paid</span>
                    <span className="font-black text-slate-900 dark:text-white">
                      ₹{totalPaid.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">First start</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {firstLeg ? `${firstLeg.date || ''} ${extractStartTime(firstLeg.time)}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Last end</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {lastLeg ? `${lastLeg.date || ''} ${extractStartTime(lastLeg.time)}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Warnings</span>
                    <span className="font-black text-[#FF5201]">{warnings.length}</span>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowConnectModal(true)}
                    className="w-full py-2.5 rounded-full bg-[#FF5201] hover:bg-[#e64900] text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    + Connect next booking
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddBookingModal(true)}
                    className="w-full py-2.5 rounded-full border border-slate-200 dark:border-white/10 hover:bg-slate-50 text-slate-800 dark:text-white text-xs font-bold cursor-pointer"
                  >
                    Add existing booking
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#EEF4FB] dark:bg-slate-800/60 border border-blue-100 dark:border-white/10 p-4 text-xs space-y-1">
                <div className="font-extrabold text-[#0A3161] dark:text-white">Track this plan</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Enter <span className="font-mono font-bold">{selectedJourney.id}</span> in Track Live to see the status of every booking.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Connect Next Booking Modal */}
      {showConnectModal && selectedJourney && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0A3161] dark:text-white">+ Connect Next Booking</h3>
              <button
                type="button"
                onClick={() => {
                  setShowConnectModal(false);
                  setServiceQuery('');
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Suggested Next Steps
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((sug) => {
                  const params = new URLSearchParams();
                  if (lastLeg?.city) params.set('city', lastLeg.city);
                  if (lastLeg?.date) params.set('date', lastLeg.date);
                  const href = params.toString() ? `${sug.href}?${params.toString()}` : sug.href;
                  return (
                    <Link
                      key={sug.label}
                      href={href}
                      className="px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-[#FF5201] text-xs font-bold hover:bg-[#FF5201] hover:text-white transition-all"
                    >
                      + {sug.label}
                    </Link>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              value={serviceQuery}
              onChange={(e) => setServiceQuery(e.target.value)}
              placeholder="Search any of 55 BokSpot services..."
              className="w-full h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            />
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {AVAILABLE_SHORTCUTS.filter((s) =>
                s.label.toLowerCase().includes(serviceQuery.trim().toLowerCase())
              ).map((s) => {
                const params = new URLSearchParams();
                if (lastLeg?.city) params.set('city', lastLeg.city);
                if (lastLeg?.date) params.set('date', lastLeg.date);
                const baseHref = s.actionTarget.startsWith('/') ? s.actionTarget : '/categories';
                const href = params.toString() ? `${baseHref}?${params.toString()}` : baseHref;
                return (
                  <Link
                    key={s.id}
                    href={href}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200/80 hover:border-[#FF5201] hover:bg-orange-50/40 transition-all text-xs font-bold text-slate-800 dark:text-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {s.image && (
                        <img
                          src={s.image}
                          alt={s.label}
                          className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
                        />
                      )}
                      <span className="truncate">{s.label}</span>
                    </div>
                    <ArrowRight size={14} className="text-[#FF5201] shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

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
                        {formatBkId(b)} {b.date ? `• ${b.date}` : ''} {b.city ? `• ${b.city}` : ''}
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
