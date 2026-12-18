'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, KeyRound, MapPin, Music, Ticket } from 'lucide-react';
import { fetchSeatGeekConcerts, fetchTicketmasterConcerts, PartnerConcertEvent } from '@/lib/concertPartnerApi';

export default function ConcertDiscovery({ city }: { city: string }) {
  const router = useRouter();
  const [concerts, setConcerts] = useState<PartnerConcertEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [providerLabel, setProviderLabel] = useState('Partner Live');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchSeatGeekConcerts(city), fetchTicketmasterConcerts(city)]).then(([sg, tm]) => {
      if (cancelled) return;
      if (sg.configured && sg.concerts.length > 0) {
        setConfigured(true);
        setConcerts(sg.concerts);
        setProviderLabel('SeatGeek Live');
      } else if (tm.configured && tm.concerts.length > 0) {
        setConfigured(true);
        setConcerts(tm.concerts);
        setProviderLabel('Ticketmaster Live');
      } else {
        setConfigured(sg.configured || tm.configured);
        setConcerts([]);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [city]);

  if (loading) {
    return (
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="mb-6 rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-center dark:border-white/15 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <KeyRound className="h-4 w-4 text-[#ff6325]" />
          <span>
            <strong>Partner Concerts API:</strong> Add free <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">NEXT_PUBLIC_SEATGEEK_CLIENT_ID</code> (works with Gmail) in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">.env.local</code> for global tours. Local BOKSPOT concerts appear below.
          </span>
        </div>
      </div>
    );
  }

  if (concerts.length === 0) return null;

  return (
    <div className="mb-10 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-black text-slate-900 dark:text-white">
            <span>Global Partner Concerts</span>
            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              {providerLabel}
            </span>
          </h3>
          <p className="text-xs text-slate-500">Select a concert to view arena zones &amp; book inside BOKSPOT</p>
        </div>
        <span className="text-xs font-bold text-slate-400">{concerts.length} Shows</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {concerts.map((c) => (
          <div key={c.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-white/10 dark:bg-slate-900">
            <div className="relative h-40 w-full bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100">
              {c.imageUrl ? (
                <img src={c.imageUrl} alt={c.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-[#ff6325]/60">
                  <Music className="h-8 w-8" />
                </div>
              )}
              <span className="absolute left-2.5 top-2.5 rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                Partner Tour
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between space-y-3 p-3.5">
              <div className="space-y-1">
                <h4 className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">{c.name}</h4>
                {c.venueName && (
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3 text-[#ff6325]" /> {c.venueName}
                  </p>
                )}
                {c.date && (
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3 w-3 text-[#ff6325]" /> {c.date} {c.time ? `• ${c.time}` : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/entertainment-events/concerts/${c.id}?date=${encodeURIComponent(c.date || '')}&city=${encodeURIComponent(c.city || city)}&venue=${encodeURIComponent(c.venueName || c.name)}`
                  )
                }
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-[#ff6325]"
              >
                <Ticket className="h-3.5 w-3.5" /> Select Zone &amp; Book
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
