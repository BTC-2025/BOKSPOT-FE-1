export interface CinemaMovie {
  id: string;
  slug: string;
  title: string;
  posterUrl: string;
  backdropUrl?: string;
  rating?: number;
  votes?: string;
  certificate?: string;
  runtime?: string;
  languages: string[];
  formats: string[];
  genres: string[];
  synopsis?: string;
  releaseDate?: string;
  source?: 'bokspot' | 'api';
  externalBookingUrl?: string;
  partnerProvider?: string;
}

export interface CinemaFormatOption {
  id: string;
  label: string;
  sub: string;
  icon: string;
}

export interface CinemaShowtimeOption {
  id?: string;
  time: string;
  status: string;
  audi: string;
  seatLayoutId?: string;
  externalBookingUrl?: string;
}

export interface CinemaSeatTierOption {
  id: string;
  name: string;
  price: number;
  icon: string;
  desc: string;
}

export interface CinemaSnackOption {
  id: string;
  name: string;
  price: number;
  icon: string;
  desc: string;
}

export interface CinemaPartnerFeed {
  provider: string;
  source: 'bokspot' | 'api' | 'none';
  movies: CinemaMovie[];
  formats: CinemaFormatOption[];
  showtimes: CinemaShowtimeOption[];
  seatTiers: CinemaSeatTierOption[];
  snacks: CinemaSnackOption[];
  externalBookingUrl?: string;
}

function slugify(val: string): string {
  return String(val || 'movie')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function formatIconAndSub(fmtName: string): { icon: string; sub: string } {
  const upper = fmtName.toUpperCase();
  if (upper.includes('IMAX')) return { icon: '🎥', sub: 'Next-Gen 4K Laser Projection' };
  if (upper.includes('ATMOS') || upper.includes('DOLBY')) return { icon: '🔊', sub: 'Immersive Spatial Audio' };
  if (upper.includes('4DX')) return { icon: '⚡', sub: 'Synchronised Motion Seats' };
  return { icon: '👓', sub: 'Digital Cinema Projection' };
}

/**
 * Normalizes any external Partner Cinema API payload (MovieGlu, Vista Connect,
 * or BOKSPOT backend liveServices) into a unified CinemaPartnerFeed.
 * Zero hardcoded seed data — returns empty arrays if no live feed is present.
 */
export function mapExternalCinemaFeed(input: {
  apiPayload?: any;
  liveServices?: any[];
  merchant?: any;
}): CinemaPartnerFeed {
  const { apiPayload, liveServices = [], merchant } = input;

  // 1. External Partner API payload (MovieGlu / Vista Connect / Aggregator)
  if (apiPayload && (Array.isArray(apiPayload.movies) || Array.isArray(apiPayload.films) || Array.isArray(apiPayload.sessions))) {
    const provider = String(apiPayload.provider || merchant?.metadata?.cinemaProvider || 'Partner Cinema API');
    const rawMovies: any[] = apiPayload.movies || apiPayload.films || [];

    const movies: CinemaMovie[] = rawMovies.map((m: any, idx: number) => ({
      id: String(m.id || m.film_id || `api-mov-${idx}`),
      slug: slugify(m.slug || m.title || m.film_name || `movie-${idx}`),
      title: String(m.title || m.film_name || 'Untitled Feature'),
      posterUrl: String(m.posterUrl || m.images?.poster?.['1']?.medium?.film_image || m.imageUrl || ''),
      backdropUrl: String(m.backdropUrl || m.images?.still?.['1']?.medium?.film_image || m.posterUrl || ''),
      rating: m.rating != null ? Number(m.rating) : undefined,
      votes: m.votes ? String(m.votes) : provider,
      certificate: m.certificate || m.age_rating?.[0]?.rating || undefined,
      runtime: m.runtime || (m.duration_mins ? `${Math.floor(m.duration_mins / 60)}h ${m.duration_mins % 60}m` : undefined),
      languages: Array.isArray(m.languages) ? m.languages : m.language ? [m.language] : [],
      formats: Array.isArray(m.formats) ? m.formats : [],
      genres: Array.isArray(m.genres) ? m.genres : [],
      synopsis: m.synopsis || m.synopsis_long || m.description || '',
      releaseDate: m.releaseDate || m.release_dates?.[0]?.release_date || undefined,
      source: 'api',
      externalBookingUrl: m.externalBookingUrl || m.purchase_url || apiPayload.externalBookingUrl || undefined,
      partnerProvider: provider,
    }));

    const formats: CinemaFormatOption[] = Array.isArray(apiPayload.formats)
      ? apiPayload.formats.map((f: any) => {
          const label = typeof f === 'string' ? f : String(f.label || f.name || f.id);
          const meta = formatIconAndSub(label);
          return {
            id: typeof f === 'string' ? f : String(f.id || label),
            label,
            sub: typeof f === 'object' && f.sub ? f.sub : meta.sub,
            icon: typeof f === 'object' && f.icon ? f.icon : meta.icon,
          };
        })
      : [];

    const rawSessions: any[] = apiPayload.showtimes || apiPayload.sessions || [];
    const showtimes: CinemaShowtimeOption[] = rawSessions.map((s: any) => ({
      id: s.id || s.sessionId || undefined,
      time: String(s.time || s.start_time || ''),
      status: String(s.status || (s.seatsAvailable === 0 ? 'Sold Out' : 'Available')),
      audi: String(s.audi || s.screen || s.screenName || 'Screen 1'),
      seatLayoutId: s.seatLayoutId || undefined,
      externalBookingUrl: s.externalBookingUrl || s.bookingUrl || undefined,
    }));

    const rawTiers: any[] = apiPayload.seatTiers || apiPayload.areaCategories || [];
    const seatTiers: CinemaSeatTierOption[] = rawTiers.map((t: any, idx: number) => ({
      id: String(t.id || t.areaCategoryCode || `tier-${idx}`),
      name: String(t.name || t.description || 'Standard Seat'),
      price: Number(t.price || t.priceInCents ? (t.price ?? t.priceInCents / 100) : 0),
      icon: String(t.icon || '🎟️'),
      desc: String(t.desc || ''),
    }));

    const rawSnacks: any[] = apiPayload.snacks || apiPayload.concessions || [];
    const snacks: CinemaSnackOption[] = rawSnacks.map((snk: any, idx: number) => ({
      id: String(snk.id || `snack-${idx}`),
      name: String(snk.name || snk.description || 'Concession'),
      price: Number(snk.price || 0),
      icon: String(snk.icon || '🍿'),
      desc: String(snk.desc || ''),
    }));

    return {
      provider,
      source: 'api',
      movies,
      formats,
      showtimes,
      seatTiers,
      snacks,
      externalBookingUrl: apiPayload.externalBookingUrl || undefined,
    };
  }

  // 2. Backend liveServices (only if genuine cinema/movie listings exist)
  const activeEntSvc = liveServices.find(
    (s: any) =>
      s?.metadata?.isEntertainment ||
      String(s?.category || '').toLowerCase().includes('movie') ||
      String(s?.category || '').toLowerCase().includes('cinema')
  );

  const rawListings: any[] = Array.isArray(activeEntSvc?.listings) ? activeEntSvc.listings : [];
  if (rawListings.length > 0) {
    const isPartnerApi = Boolean(activeEntSvc?.metadata?.source === 'api' || merchant?.metadata?.cinemaApiEndpoint);
    const provider = String(activeEntSvc?.metadata?.partnerProvider || merchant?.metadata?.cinemaProvider || (isPartnerApi ? 'Partner Cinema API' : 'BOKSPOT Cinema'));

    const isSeatTierItem = (l: any) => {
      const name = String(l.title || l.name || '').toLowerCase();
      const hasMovieMeta = Boolean(l.posterUrl || l.certificate || l.runtime || (Array.isArray(l.languages) && l.languages.length > 0));
      if (hasMovieMeta) return false;
      return /(seat|recliner|lounge|classic|prime|gold|silver|balcony|vip|executive|box|row)/i.test(name);
    };

    const movieListings = rawListings.filter((l: any) => !isSeatTierItem(l));
    const seatTierListings = rawListings.filter((l: any) => isSeatTierItem(l));

    const movies: CinemaMovie[] = movieListings.map((l: any, idx: number) => ({
      id: String(l.id || `live-mov-${idx}`),
      slug: slugify(l.title || l.name || `movie-${idx}`),
      title: String(l.title || l.name || 'Untitled Feature'),
      posterUrl: String(l.image || l.posterUrl || l.imageUrl || ''),
      backdropUrl: String(l.backdropUrl || l.image || l.posterUrl || l.imageUrl || ''),
      rating: l.rating != null ? Number(l.rating) : undefined,
      votes: l.votes ? String(l.votes) : provider,
      certificate: l.certificate || undefined,
      runtime: l.runtime || undefined,
      languages: Array.isArray(l.languages) ? l.languages : [],
      formats: Array.isArray(l.formats) ? l.formats : [],
      genres: Array.isArray(l.genres) ? l.genres : [],
      synopsis: l.description || l.synopsis || '',
      releaseDate: l.releaseDate || undefined,
      source: l.source || (isPartnerApi ? 'api' : 'bokspot'),
      externalBookingUrl: l.externalBookingUrl || activeEntSvc?.metadata?.externalBookingUrl || undefined,
      partnerProvider: l.partnerProvider || provider,
    }));

    const formats: CinemaFormatOption[] = Array.isArray(activeEntSvc?.metadata?.formats)
      ? activeEntSvc.metadata.formats.map((fmt: any) => {
          const label = typeof fmt === 'string' ? fmt : String(fmt.label || fmt.name || fmt.id);
          const meta = formatIconAndSub(label);
          return {
            id: typeof fmt === 'string' ? fmt : String(fmt.id || label),
            label,
            sub: typeof fmt === 'object' && fmt.sub ? fmt.sub : meta.sub,
            icon: typeof fmt === 'object' && fmt.icon ? fmt.icon : meta.icon,
          };
        })
      : [];

    const showtimes: CinemaShowtimeOption[] = Array.isArray(activeEntSvc?.metadata?.showtimes)
      ? activeEntSvc.metadata.showtimes.map((st: any) => ({
          id: st.id || undefined,
          time: String(st.time || ''),
          status: String(st.status || (st.fillingFast ? 'Fast Filling' : 'Available')),
          audi: String(st.screen || st.audi || 'Screen 1'),
          seatLayoutId: st.seatLayoutId || undefined,
          externalBookingUrl: st.externalBookingUrl || undefined,
        }))
      : [];

    const metaSeatTiers: CinemaSeatTierOption[] = Array.isArray(activeEntSvc?.metadata?.seatTiers)
      ? activeEntSvc.metadata.seatTiers.map((tier: any, idx: number) => ({
          id: String(tier.id || tier.name || `tier-${idx}`),
          name: String(tier.name || 'Standard'),
          price: Number(tier.price || 0),
          icon: String(tier.icon || '🎟️'),
          desc: String(tier.desc || ''),
        }))
      : [];

    const derivedSeatTiers: CinemaSeatTierOption[] = seatTierListings.map((l: any, idx: number) => ({
      id: String(l.id || `tier-${idx}`),
      name: String(l.name || l.title || 'Standard Seat'),
      price: Number(l.basePrice ?? l.price ?? 0),
      icon: /recliner|vip|lounge/i.test(String(l.name || '')) ? '👑' : /prime|gold/i.test(String(l.name || '')) ? '🌟' : '🎟️',
      desc: String(l.description || ''),
    }));

    const seatTiers = metaSeatTiers.length > 0 ? metaSeatTiers : derivedSeatTiers;

    const snacks: CinemaSnackOption[] = Array.isArray(activeEntSvc?.metadata?.snackAddons)
      ? activeEntSvc.metadata.snackAddons.map((snk: any, idx: number) => ({
          id: String(snk.id || snk.name || `snack-${idx}`),
          name: String(snk.name || 'Snack'),
          price: Number(snk.price || 0),
          icon: String(snk.icon || '🍿'),
          desc: String(snk.desc || ''),
        }))
      : [];

    return {
      provider,
      source: isPartnerApi ? 'api' : 'bokspot',
      movies,
      formats,
      showtimes,
      seatTiers,
      snacks,
      externalBookingUrl: activeEntSvc?.metadata?.externalBookingUrl || undefined,
    };
  }

  // 3. Zero-seed fallback: nothing hardcoded
  return {
    provider: 'Not Connected',
    source: 'none',
    movies: [],
    formats: [],
    showtimes: [],
    seatTiers: [],
    snacks: [],
  };
}

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

const TMDB_LANG_MAP: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  bn: 'Bengali',
  mr: 'Marathi',
  pa: 'Punjabi',
};

/**
 * Fetches real live Now Playing movies in India from TMDB (Free API).
 * Supports both TMDB v3 API Key and v4 Read Access Token via NEXT_PUBLIC_TMDB_API_KEY.
 * Returns empty array if key is not configured (zero hardcoded seed data).
 */
export async function fetchTmdbNowPlaying(region = 'IN'): Promise<{
  configured: boolean;
  movies: CinemaMovie[];
  error?: string;
}> {
  const tokenOrKey = process.env.NEXT_PUBLIC_TMDB_API_KEY || '';
  if (!tokenOrKey) {
    return { configured: false, movies: [] };
  }

  try {
    const isBearer = tokenOrKey.length > 40;
    const url = isBearer
      ? `https://api.themoviedb.org/3/movie/now_playing?region=${encodeURIComponent(region)}&page=1`
      : `https://api.themoviedb.org/3/movie/now_playing?api_key=${encodeURIComponent(tokenOrKey)}&region=${encodeURIComponent(region)}&page=1`;

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (isBearer) headers.Authorization = `Bearer ${tokenOrKey}`;

    const res = await fetch(url, { headers, cache: 'no-store' });
    if (!res.ok) {
      return { configured: true, movies: [], error: `TMDB returned ${res.status}` };
    }
    const data = await res.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];

    const movies: CinemaMovie[] = results.map((m: any) => ({
      id: `tmdb-${m.id}`,
      slug: slugify(m.title || m.original_title || `movie-${m.id}`),
      title: String(m.title || m.original_title || 'Untitled'),
      posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : '',
      backdropUrl: m.backdrop_path ? `https://image.tmdb.org/t/p/w1280${m.backdrop_path}` : '',
      rating: m.vote_average ? Number(Number(m.vote_average).toFixed(1)) : undefined,
      votes: m.vote_count ? `${m.vote_count} votes` : 'TMDB Live',
      certificate: m.adult ? 'A' : 'UA',
      languages: m.original_language ? [TMDB_LANG_MAP[m.original_language] || m.original_language.toUpperCase()] : [],
      formats: ['2D', 'Dolby Atmos'],
      genres: Array.isArray(m.genre_ids)
        ? m.genre_ids.map((gid: number) => TMDB_GENRE_MAP[gid]).filter(Boolean).slice(0, 3)
        : [],
      synopsis: m.overview || '',
      releaseDate: m.release_date || undefined,
      source: 'api',
      partnerProvider: 'TMDB Now Playing',
    }));

    return { configured: true, movies };
  } catch (err: any) {
    return { configured: true, movies: [], error: err?.message || 'TMDB fetch failed' };
  }
}

/**
 * Fetches live cinema feed from an external Partner Cinema API endpoint
 * when configured (via merchant metadata or NEXT_PUBLIC_CINEMA_PARTNER_API_URL),
 * or falls back to backend liveServices / TMDB without any hardcoded seed movies.
 */
export async function fetchCinemaPartnerFeed(params: {
  merchantId?: string;
  city?: string;
  date?: string;
  merchant?: any;
  liveServices?: any[];
}): Promise<CinemaPartnerFeed> {
  const endpoint =
    params.merchant?.metadata?.cinemaApiEndpoint ||
    process.env.NEXT_PUBLIC_CINEMA_PARTNER_API_URL ||
    '';

  if (endpoint) {
    try {
      const url = new URL(endpoint, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000');
      if (params.merchantId) url.searchParams.set('merchantId', params.merchantId);
      if (params.city) url.searchParams.set('city', params.city);
      if (params.date) url.searchParams.set('date', params.date);

      const headers: Record<string, string> = { Accept: 'application/json' };
      const apiKey = params.merchant?.metadata?.cinemaApiKey || process.env.NEXT_PUBLIC_CINEMA_PARTNER_API_KEY;
      if (apiKey) headers['x-api-key'] = apiKey;

      const res = await fetch(url.toString(), { headers, cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        return mapExternalCinemaFeed({ apiPayload: json, liveServices: params.liveServices, merchant: params.merchant });
      }
    } catch (err) {
      console.warn('Cinema Partner API fetch failed, falling back to liveServices:', err);
    }
  }

  const baseFeed = mapExternalCinemaFeed({ liveServices: params.liveServices, merchant: params.merchant });
  if (baseFeed.movies.length > 0) return baseFeed;

  const tmdb = await fetchTmdbNowPlaying('IN');
  if (tmdb.movies.length > 0) {
    return {
      ...baseFeed,
      provider: 'TMDB Now Playing (India)',
      source: 'api',
      movies: tmdb.movies,
    };
  }

  return baseFeed;
}

