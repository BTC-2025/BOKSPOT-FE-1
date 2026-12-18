export interface PartnerConcertEvent {
  id: string;
  name: string;
  artist?: string;
  genre?: string;
  date?: string;
  time?: string;
  venueName?: string;
  city?: string;
  imageUrl?: string;
  minPrice?: number;
  maxPrice?: number;
  currency?: string;
  externalBookingUrl?: string;
  source: 'api';
}

/**
 * Fetches live music concerts from SeatGeek Platform API (Free, works with personal Gmail).
 * Requires NEXT_PUBLIC_SEATGEEK_CLIENT_ID in .env.local.
 */
export async function fetchSeatGeekConcerts(city?: string): Promise<{
  configured: boolean;
  concerts: PartnerConcertEvent[];
  error?: string;
}> {
  const clientId = process.env.NEXT_PUBLIC_SEATGEEK_CLIENT_ID || '';
  if (!clientId) {
    return { configured: false, concerts: [] };
  }

  try {
    const fetchUrl = async (withCity: boolean) => {
      const url = new URL('https://api.seatgeek.com/2/events');
      url.searchParams.set('client_id', clientId);
      url.searchParams.set('taxonomies.name', 'concert');
      url.searchParams.set('per_page', '12');
      url.searchParams.set('sort', 'datetime_local.asc');
      if (withCity && city) url.searchParams.set('venue.city', city);
      const res = await fetch(url.toString(), { cache: 'no-store' });
      if (!res.ok) return { ok: false, status: res.status, events: [] };
      const data = await res.json();
      return { ok: true, status: res.status, events: Array.isArray(data?.events) ? data.events : [] };
    };

    let result = await fetchUrl(Boolean(city));
    if (result.ok && result.events.length === 0 && city) {
      result = await fetchUrl(false);
    }
    if (!result.ok) {
      return { configured: true, concerts: [], error: `SeatGeek returned ${result.status}` };
    }

    const concerts: PartnerConcertEvent[] = result.events.map((ev: any) => {
      const performers: any[] = Array.isArray(ev.performers) ? ev.performers : [];
      const performer = performers.find((p) => p?.image || p?.images?.huge || p?.images?.large) || performers[0];
      const venue = ev.venue;
      const dt = String(ev.datetime_local || '');
      const img =
        performer?.images?.huge ||
        performer?.images?.large ||
        performer?.image ||
        '';
      return {
        id: `sg-${ev.id}`,
        name: String(ev.short_title || ev.title || 'Live Concert'),
        artist: performer?.name || undefined,
        genre: ev.type || 'Live Concert',
        date: dt ? dt.slice(0, 10) : undefined,
        time: dt.length >= 16 ? dt.slice(11, 16) : undefined,
        venueName: venue?.name || undefined,
        city: venue?.city || city || undefined,
        imageUrl: img,
        minPrice: ev.stats?.lowest_price != null ? Number(ev.stats.lowest_price) : undefined,
        maxPrice: ev.stats?.highest_price != null ? Number(ev.stats.highest_price) : undefined,
        currency: 'USD',
        externalBookingUrl: ev.url || undefined,
        source: 'api',
      };
    });

    return { configured: true, concerts };
  } catch (err: any) {
    return { configured: true, concerts: [], error: err?.message || 'SeatGeek fetch failed' };
  }
}

export async function fetchSeatGeekConcertById(id: string): Promise<PartnerConcertEvent | null> {
  const clientId = process.env.NEXT_PUBLIC_SEATGEEK_CLIENT_ID || '';
  if (!clientId || !id.startsWith('sg-')) return null;
  const numericId = id.replace(/^sg-/, '');
  try {
    const url = `https://api.seatgeek.com/2/events/${encodeURIComponent(numericId)}?client_id=${encodeURIComponent(clientId)}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const ev = await res.json();
    const performers: any[] = Array.isArray(ev.performers) ? ev.performers : [];
    const performer = performers.find((p) => p?.image || p?.images?.huge || p?.images?.large) || performers[0];
    const venue = ev.venue;
    const dt = String(ev.datetime_local || '');
    return {
      id: `sg-${ev.id}`,
      name: String(ev.short_title || ev.title || 'Live Concert'),
      artist: performer?.name || undefined,
      genre: ev.type || 'Live Concert',
      date: dt ? dt.slice(0, 10) : undefined,
      time: dt.length >= 16 ? dt.slice(11, 16) : undefined,
      venueName: venue?.name || undefined,
      city: venue?.city || undefined,
      imageUrl: performer?.images?.huge || performer?.images?.large || performer?.image || '',
      minPrice: ev.stats?.lowest_price != null ? Number(ev.stats.lowest_price) : undefined,
      maxPrice: ev.stats?.highest_price != null ? Number(ev.stats.highest_price) : undefined,
      currency: 'USD',
      externalBookingUrl: ev.url || undefined,
      source: 'api',
    };
  } catch {
    return null;
  }
}

export function partnerConcertToListing(c: PartnerConcertEvent, fallbackCity = 'Chennai') {
  const base = c.minPrice && c.minPrice > 0 ? Math.round(c.minPrice * 85) : 1499;
  const vip = c.maxPrice && c.maxPrice > 0 ? Math.round(c.maxPrice * 85) : Math.round(base * 2.5);
  return {
    id: c.id,
    name: c.name,
    description: `${c.artist ? `${c.artist} live at ` : ''}${c.venueName || c.city || 'Arena'}`,
    basePrice: base,
    price: base,
    imageUrl: c.imageUrl,
    source: 'bokspot' as const,
    concertMeta: {
      genre: c.genre || 'Live Concert',
      headliner: c.artist || c.name,
      ageLimit: 'All Ages',
      arenaName: c.venueName || `${c.city || fallbackCity} Arena`,
      layoutPreset: 'stadium' as const,
      concertDate: c.date || new Date().toISOString().slice(0, 10),
      gatesOpenTime: '17:00',
      headlinerTime: c.time || '20:00',
      entryMode: 'qr_mticket' as const,
      reEntryAllowed: false,
      cancellationPolicy: 'non_refundable' as const,
      gstPercent: 18,
      gstInclusive: false,
      zones: [
        {
          id: `${c.id}-fanpit`,
          name: 'Fan Pit (Front Stage)',
          accessType: 'standing' as const,
          phase: 'Phase 1',
          price: Math.round(base * 1.6),
          proximityNote: 'Closest to Main Stage • Standing',
          wheelchairAccessible: false,
          maxPerBooking: 6,
        },
        {
          id: `${c.id}-vip`,
          name: 'VIP Elevated Deck',
          accessType: 'seated' as const,
          phase: 'Phase 1',
          price: vip,
          proximityNote: 'Elevated Viewing Deck + Lounge',
          wheelchairAccessible: true,
          maxPerBooking: 6,
        },
        {
          id: `${c.id}-ga`,
          name: 'GA Standing',
          accessType: 'standing' as const,
          phase: 'Phase 1',
          price: base,
          proximityNote: 'Main Ground Standing • First-Come Entry',
          wheelchairAccessible: true,
          maxPerBooking: 8,
        },
      ],
    },
  };
}

/**
 * Fetches live music concerts from Ticketmaster Discovery API (Free tier: 5,000 req/day).
 * Requires NEXT_PUBLIC_TICKETMASTER_API_KEY in .env.local.
 * Zero hardcoded seed data — returns empty array if key is not configured.
 */
export async function fetchTicketmasterConcerts(city?: string): Promise<{
  configured: boolean;
  concerts: PartnerConcertEvent[];
  error?: string;
}> {
  const apiKey = process.env.NEXT_PUBLIC_TICKETMASTER_API_KEY || '';
  if (!apiKey) {
    return { configured: false, concerts: [] };
  }

  try {
    const url = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
    url.searchParams.set('apikey', apiKey);
    url.searchParams.set('classificationName', 'music');
    url.searchParams.set('size', '10');
    url.searchParams.set('sort', 'date,asc');
    if (city) url.searchParams.set('city', city);

    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) {
      return { configured: true, concerts: [], error: `Ticketmaster returned ${res.status}` };
    }
    const data = await res.json();
    const events: any[] = data?._embedded?.events || [];

    const concerts: PartnerConcertEvent[] = events.map((ev: any) => {
      const venue = ev._embedded?.venues?.[0];
      const attraction = ev._embedded?.attractions?.[0];
      const images: any[] = Array.isArray(ev.images) ? ev.images : [];
      const bestImg = images.find((i) => i.width >= 600)?.url || images[0]?.url || '';
      const priceRange = ev.priceRanges?.[0];
      return {
        id: String(ev.id),
        name: String(ev.name || 'Live Concert'),
        artist: attraction?.name || undefined,
        genre: ev.classifications?.[0]?.genre?.name || 'Live Music',
        date: ev.dates?.start?.localDate || undefined,
        time: ev.dates?.start?.localTime ? ev.dates.start.localTime.slice(0, 5) : undefined,
        venueName: venue?.name || undefined,
        city: venue?.city?.name || city || undefined,
        imageUrl: bestImg,
        minPrice: priceRange?.min != null ? Number(priceRange.min) : undefined,
        maxPrice: priceRange?.max != null ? Number(priceRange.max) : undefined,
        currency: priceRange?.currency || 'USD',
        externalBookingUrl: ev.url || undefined,
        source: 'api',
      };
    });

    return { configured: true, concerts };
  } catch (err: any) {
    return { configured: true, concerts: [], error: err?.message || 'Ticketmaster fetch failed' };
  }
}

