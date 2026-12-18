'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Drama,
  ExternalLink,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Accessibility,
} from 'lucide-react';
import { useBookingFlowStore } from '@/lib/store';

export interface TheatreSectionItem {
  id: string;
  name: string;
  price: number;
  rowCount: number;
  seatsPerRow: number;
  aisleStyle: 'center' | 'two_aisles' | 'continuous';
  sightlineNote?: string;
  wheelchairAccessible?: boolean;
  maxPerBooking?: number;
}

export interface TheatreListingItem {
  id: string;
  name: string;
  description?: string;
  basePrice?: number;
  price?: number;
  imageUrl?: string;
  source?: 'bokspot' | 'api';
  externalBookingUrl?: string;
  theatreMeta?: {
    genre?: string;
    customGenre?: string;
    language?: string;
    ageRating?: string;
    duration?: string;
    intermission?: string;
    director?: string;
    cast?: string[];
    auditoriumName?: string;
    layoutPreset?: 'proscenium' | 'thrust' | 'black_box';
    sections?: TheatreSectionItem[];
    blockedSeats?: string[];
    addons?: Array<{ id: string; name: string; price: number }>;
    scheduleMode?: 'single_day' | 'multi_day';
    showDate?: string;
    endDate?: string;
    doorsOpenMinutes?: number;
    showtimes?: Array<{ id: string; time: string; label: string }>;
    facilities?: string[];
    lateEntryPolicy?: string;
    cancellationPolicy?: 'flexible' | 'moderate' | 'non_refundable';
    instantQrEnabled?: boolean;
    gstPercent?: number;
    gstInclusive?: boolean;
  };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function BokspotCalendarInput({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const initialDate = value ? new Date(value + 'T00:00:00') : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-[#ff6325]"
      >
        <span>{value || 'Select Date'}</span>
        <CalendarIcon className="h-4 w-4 text-[#ff6325]" />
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
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full font-medium ${
                    value === iso ? 'bg-[#ff6325] font-bold text-white' : 'text-slate-700 hover:bg-orange-50'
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

export default function TheatreBookingFlow({
  listings = [],
  selectedDate,
  merchantId,
  venueName,
}: {
  listings: TheatreListingItem[];
  selectedDate?: string;
  merchantId?: string;
  venueName?: string;
}) {
  const router = useRouter();
  const { setSelectedService } = useBookingFlowStore();
  const [activeFilter, setActiveFilter] = useState('All Plays');
  const [bookingItem, setBookingItem] = useState<TheatreListingItem | null>(null);
  const [visitDate, setVisitDate] = useState(selectedDate || new Date().toISOString().slice(0, 10));
  const [selectedShowtime, setSelectedShowtime] = useState('');
  const [selectedSeats, setSelectedSeats] = useState<Array<{ seatId: string; sectionId: string; sectionName: string; price: number }>>([]);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedDate) setVisitDate(selectedDate);
  }, [selectedDate]);

  const filtered = useMemo(() => {
    const hasRich = listings.some((l) => Boolean(l.theatreMeta));
    const base = hasRich
      ? listings.filter((l) => Boolean(l.theatreMeta))
      : listings.filter((l) => (l.basePrice ?? l.price ?? 0) > 0);
    if (activeFilter === 'All Plays') return base;
    if (activeFilter === 'All Ages') return base.filter((l) => l.theatreMeta?.ageRating === 'All Ages');
    if (activeFilter === 'Instant QR') return base.filter((l) => l.theatreMeta?.instantQrEnabled !== false);
    return base;
  }, [listings, activeFilter]);

  const openModal = (item: TheatreListingItem, preselectedTime?: string) => {
    if (item.source === 'api' && item.externalBookingUrl) {
      window.open(item.externalBookingUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const meta = item.theatreMeta || {};
    setBookingItem(item);
    if (meta.showDate) setVisitDate(meta.showDate);
    setSelectedShowtime(preselectedTime || meta.showtimes?.[0]?.time || '07:00 PM');
    setSelectedSeats([]);
    setAddonQty({});
  };

  const subtotal = useMemo(() => {
    const seatsSum = selectedSeats.reduce((acc, s) => acc + s.price, 0);
    const addonsSum = (bookingItem?.theatreMeta?.addons || []).reduce(
      (acc, a) => acc + a.price * (addonQty[a.id] || 0),
      0
    );
    return seatsSum + addonsSum;
  }, [selectedSeats, addonQty, bookingItem]);

  const gstAmount = useMemo(() => {
    if (!bookingItem) return 0;
    const meta = bookingItem.theatreMeta || {};
    const rate = meta.gstPercent ?? 0;
    if (rate <= 0 || meta.gstInclusive) return 0;
    return Math.round((subtotal * rate) / 100);
  }, [bookingItem, subtotal]);

  // Build row labels continuously across sections (A, B, C...)
  const sectionRows = useMemo(() => {
    if (!bookingItem) return [];
    const secs = bookingItem.theatreMeta?.sections || [];
    let rowCursor = 0;
    return secs.map((sec) => {
      const rows = Array.from({ length: sec.rowCount || 2 }).map((_, rIdx) => {
        const label = String.fromCharCode(65 + ((rowCursor + rIdx) % 26));
        return { label, seatsPerRow: sec.seatsPerRow || 10 };
      });
      rowCursor += sec.rowCount || 2;
      return { sec, rows };
    });
  }, [bookingItem]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff6325]">
            <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
            Verified Theatre &amp; Stage Plays
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Select Show &amp; Auditorium Seats</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'Show' : 'Shows'} Available
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All Plays', 'All Ages', 'Instant QR'].map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setActiveFilter(pill)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeFilter === pill ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.map((item) => {
          const meta = item.theatreMeta || {};
          const genreLabel = meta.genre === 'Custom' ? meta.customGenre || 'Play' : meta.genre || 'Theatre Show';
          const minPrice =
            meta.sections && meta.sections.length > 0
              ? Math.min(...meta.sections.map((s) => s.price))
              : item.basePrice ?? item.price ?? 0;

          return (
            <div key={item.id} className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-12">
              <div className="lg:col-span-4">
                <div className="relative h-44 w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-orange-900 to-[#ff6325]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white/80">
                      <Drama className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {genreLabel}
                  </span>
                  {item.source === 'api' && (
                    <span className="absolute right-2.5 top-2.5 rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      Partner Show
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                {meta.director && <p className="text-[11px] font-semibold text-[#ff6325]">{meta.director}</p>}
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description || 'Live stage performance.'}</p>
              </div>

              <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
                <div className="flex flex-wrap gap-1.5">
                  {meta.instantQrEnabled !== false && item.source !== 'api' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <QrCode className="h-3 w-3" /> Instant M-Ticket
                    </span>
                  )}
                  {meta.language && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                      {meta.language}
                    </span>
                  )}
                  {meta.ageRating && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700">
                      <Users className="h-3 w-3" /> {meta.ageRating}
                    </span>
                  )}
                  {meta.duration && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      <Clock className="h-3 w-3" /> {meta.duration}
                    </span>
                  )}
                </div>

                {meta.auditoriumName && (
                  <div className="text-xs font-semibold text-slate-700">
                    🎭 {meta.auditoriumName} {meta.intermission ? `• ${meta.intermission}` : ''}
                    {meta.doorsOpenMinutes ? ` • Doors open ${meta.doorsOpenMinutes}m prior` : ''}
                  </div>
                )}

                {meta.cast && meta.cast.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.cast.slice(0, 4).map((actor) => (
                      <span key={actor} className="rounded-lg bg-purple-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-purple-800">
                        {actor}
                      </span>
                    ))}
                  </div>
                )}

                {meta.showtimes && meta.showtimes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.showtimes.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => openModal(item, st.time)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:border-[#ff6325] hover:text-[#ff6325]"
                      >
                        {st.time} <span className="text-[10px] font-normal text-slate-500">({st.label})</span>
                      </button>
                    ))}
                  </div>
                )}

                {meta.sections && meta.sections.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.sections.map((s) => (
                      <span key={s.id} className="rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        {s.name}: ₹{s.price}
                      </span>
                    ))}
                  </div>
                )}

                {meta.facilities && meta.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {meta.facilities.slice(0, 5).map((f) => (
                      <span key={f} className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between border-t border-slate-100 pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Starting from</div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900">₹{minPrice}</span>
                    <span className="text-xs text-slate-500">/ seat</span>
                  </div>
                  {(meta.gstPercent ?? 0) > 0 && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {meta.gstInclusive ? 'Inclusive of GST' : `+${meta.gstPercent}% GST applicable`}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => openModal(item)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#ff6325]"
                  >
                    {item.source === 'api' && item.externalBookingUrl ? (
                      <>Get Partner Ticket <ExternalLink className="h-3.5 w-3.5" /></>
                    ) : (
                      <>Select Seats →</>
                    )}
                  </button>
                  <div className="text-center text-[11px] font-medium text-emerald-700">
                    {item.source === 'api' ? 'Verified Partner Ticketing' : 'Interactive Auditorium Map'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Auditorium Seat Selection Modal */}
      {bookingItem && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{bookingItem.name}</h3>
                <p className="text-xs text-slate-500">
                  {bookingItem.theatreMeta?.auditoriumName || 'Main Auditorium'} • {bookingItem.theatreMeta?.language} • {bookingItem.theatreMeta?.duration}
                  {bookingItem.theatreMeta?.lateEntryPolicy === 'not_allowed'
                    ? ' • No Late Entry'
                    : bookingItem.theatreMeta?.lateEntryPolicy === 'intermission_only'
                    ? ' • Late Entry at Intermission'
                    : ''}
                </p>
              </div>
              <button type="button" onClick={() => setBookingItem(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Show Date</label>
                  <BokspotCalendarInput value={visitDate} onChange={setVisitDate} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Showtime</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(bookingItem.theatreMeta?.showtimes || [{ id: 's1', time: '07:00 PM', label: 'Evening' }]).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedShowtime(st.time)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          selectedShowtime === st.time
                            ? 'border-[#ff6325] bg-[#ff6325] text-white'
                            : 'border-slate-200 text-slate-700 hover:border-[#ff6325]'
                        }`}
                      >
                        {st.time}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Auditorium Stage + Section Seat Map (BOKSPOT Light Theme) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] border border-slate-300 bg-white" /> Available</span>
                    <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] bg-[#ff6325]" /> Selected</span>
                    <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] bg-slate-200" /> Booked / Blocked</span>
                  </div>
                  <span className="flex items-center gap-1 text-sky-600"><Accessibility className="h-3 w-3" /> Wheelchair Section</span>
                </div>
                <div className="mb-4 text-center">
                  <div
                    className={`mx-auto h-2.5 w-3/4 bg-gradient-to-r from-orange-200 via-[#ff6325] to-orange-200 ${
                      bookingItem.theatreMeta?.layoutPreset === 'thrust' ? 'rounded-b-full h-3.5' : 'rounded-full'
                    }`}
                  />
                  <span className="mt-1 inline-block text-[10px] font-bold uppercase tracking-widest text-[#ff6325]">
                    🎭 STAGE — ALL EYES THIS WAY
                  </span>
                </div>

                <div className="space-y-4">
                  {sectionRows.map(({ sec, rows }) => (
                    <div key={sec.id} className="space-y-2 border-t border-slate-200 pt-3 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                          <span>{sec.name}</span>
                          {sec.wheelchairAccessible && <Accessibility className="h-3.5 w-3.5 text-sky-600" />}
                          {sec.sightlineNote && <span className="text-[10px] font-normal text-slate-500">• {sec.sightlineNote}</span>}
                        </div>
                        <span className="font-extrabold text-[#ff6325]">₹{sec.price} / seat</span>
                      </div>

                      <div className="space-y-1.5 overflow-x-auto pb-1">
                        {rows.map((r) => (
                          <div key={r.label} className="flex items-center justify-center gap-1.5">
                            <span className="w-4 text-center text-[10px] font-bold text-slate-400">{r.label}</span>
                            {Array.from({ length: r.seatsPerRow }).map((_, cIdx) => {
                              const seatNum = cIdx + 1;
                              const seatId = `${r.label}${seatNum}`;
                              const isBlocked = (bookingItem.theatreMeta?.blockedSeats || []).includes(seatId);
                              const isPicked = selectedSeats.some((s) => s.seatId === seatId);
                              const gapAfter =
                                (sec.aisleStyle === 'center' && cIdx === Math.floor(r.seatsPerRow / 2) - 1) ||
                                (sec.aisleStyle === 'two_aisles' &&
                                  (cIdx === Math.floor(r.seatsPerRow / 3) - 1 ||
                                    cIdx === Math.floor((r.seatsPerRow * 2) / 3) - 1));
                              return (
                                <React.Fragment key={seatId}>
                                  <button
                                    type="button"
                                    disabled={isBlocked}
                                    title={isBlocked ? `${seatId} • Unavailable` : `${sec.name} • Seat ${seatId} • ₹${sec.price}`}
                                    onClick={() => {
                                      if (isBlocked) return;
                                      if (isPicked) {
                                        setSelectedSeats((prev) => prev.filter((s) => s.seatId !== seatId));
                                      } else {
                                        const secCount = selectedSeats.filter((s) => s.sectionId === sec.id).length;
                                        const maxCap = sec.maxPerBooking || 8;
                                        if (secCount >= maxCap) return;
                                        setSelectedSeats((prev) => [
                                          ...prev,
                                          { seatId, sectionId: sec.id, sectionName: sec.name, price: sec.price },
                                        ]);
                                      }
                                    }}
                                    className={`flex h-6 w-6 items-center justify-center rounded-md text-[9px] font-bold transition ${
                                      isBlocked
                                        ? 'cursor-not-allowed bg-slate-200 text-slate-400 opacity-70'
                                        : isPicked
                                        ? 'bg-[#ff6325] text-white shadow-sm'
                                        : 'border border-slate-300 bg-white text-slate-700 hover:border-[#ff6325]'
                                    }`}
                                  >
                                    {seatNum}
                                  </button>
                                  {gapAfter && <span className="w-4" />}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedSeats.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2 text-xs">
                  <span className="font-bold text-slate-800">
                    Selected Seats: <span className="text-[#ff6325]">{selectedSeats.map((s) => s.seatId).join(', ')}</span>
                  </span>
                  <span className="font-extrabold text-slate-900">
                    ₹{selectedSeats.reduce((acc, s) => acc + s.price, 0).toLocaleString()}
                  </span>
                </div>
              )}

              {(bookingItem.theatreMeta?.addons || []).length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Sparkles className="h-3.5 w-3.5 text-[#ff6325]" /> Optional Theatre Add-ons
                  </label>
                  <div className="space-y-2">
                    {(bookingItem.theatreMeta?.addons || []).map((a) => {
                      const qty = addonQty[a.id] || 0;
                      return (
                        <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                          <div>
                            <div className="text-xs font-semibold text-slate-800">{a.name}</div>
                            <div className="text-[11px] text-slate-500">₹{a.price}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddonQty((p) => ({ ...p, [a.id]: Math.max(0, (p[a.id] || 0) - 1) }))}
                              className="rounded-lg border border-slate-200 p-1 text-slate-600"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() => setAddonQty((p) => ({ ...p, [a.id]: (p[a.id] || 0) + 1 }))}
                              className="rounded-lg border border-slate-200 p-1 text-slate-600"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={selectedSeats.length === 0}
                onClick={() => {
                  const sectionMap: Record<string, { name: string; price: number; qty: number }> = {};
                  selectedSeats.forEach((s) => {
                    if (!sectionMap[s.sectionId]) sectionMap[s.sectionId] = { name: s.sectionName, price: s.price, qty: 0 };
                    sectionMap[s.sectionId].qty += 1;
                  });
                  const sectionBreakdown = Object.values(sectionMap);
                  const selectedAddonsList = (bookingItem.theatreMeta?.addons || [])
                    .filter((a) => (addonQty[a.id] || 0) > 0)
                    .map((a) => ({ id: a.id, name: a.name, price: a.price, qty: addonQty[a.id] }));
                  const slotLabel = `${selectedShowtime} • ${bookingItem.theatreMeta?.auditoriumName || 'Main Auditorium'}`;

                  setSelectedService({
                    id: bookingItem.id,
                    merchantId,
                    venueName,
                    name: bookingItem.name,
                    category: 'Theatre Shows',
                    price: subtotal,
                    basePrice: subtotal,
                    imageUrl: bookingItem.imageUrl,
                    metadata: {
                      ...bookingItem.theatreMeta,
                      visitDate,
                      date: visitDate,
                      guestCount: selectedSeats.length,
                      selectedSlot: slotLabel,
                      selectedSeats: selectedSeats.map((s) => s.seatId),
                      sectionBreakdown,
                      tiers: sectionBreakdown,
                      addons: selectedAddonsList,
                      studioBooking: {
                        addons: selectedAddonsList.map((a) => ({
                          name: a.name,
                          price: a.price * a.qty,
                          qty: a.qty,
                        })),
                      },
                      gstAmount,
                      totalAmount: subtotal + gstAmount,
                    },
                  } as any);
                  useBookingFlowStore.setState({
                    selectedDate: visitDate,
                    selectedSlot: { date: visitDate, time: slotLabel },
                    selectedAddons: selectedAddonsList,
                  } as any);
                  setBookingItem(null);
                  router.push('/booking/checkout');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff6325] py-3 text-sm font-bold text-white hover:bg-[#e5531a] disabled:opacity-40"
              >
                <ShieldCheck className="h-4 w-4" /> Proceed to Checkout
                {selectedSeats.length > 0 ? ` (${selectedSeats.length} ${selectedSeats.length === 1 ? 'Seat' : 'Seats'} • ₹${subtotal.toLocaleString()})` : ''} →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

