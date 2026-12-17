'use client';

import React, { useEffect, useState } from 'react';
import { Flame, Ticket, ChevronRight, Film, KeyRound } from 'lucide-react';
import { CinemaMovie, fetchTmdbNowPlaying } from '@/lib/cinemaPartnerApi';

export default function CinemaMoviesDiscovery({
  city,
  onSelectMovie,
}: {
  city: string;
  onSelectMovie: (movie: CinemaMovie) => void;
}) {
  const [movies, setMovies] = useState<CinemaMovie[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [apiError, setApiError] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchTmdbNowPlaying('IN').then((res) => {
      if (cancelled) return;
      setConfigured(res.configured);
      setMovies(res.movies);
      setApiError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [city]);

  if (loading) {
    return (
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    );
  }

  if (!configured || movies.length === 0) {
    return (
      <div className="mb-8 rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-white/15 dark:bg-slate-900">
        <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-[#ff6325]">
          {configured ? <Film className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
        </div>
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          {configured ? 'No Live Movies Returned From API' : 'Connect Free TMDB API for Live Now Showing Movies'}
        </h3>
        <p className="mx-auto mt-1 max-w-lg text-xs text-slate-500 dark:text-slate-400">
          {configured
            ? apiError || `No active now_playing movies found for ${city}.`
            : 'Add NEXT_PUBLIC_TMDB_API_KEY in .env.local (free from themoviedb.org) to load real Indian Now Showing movies & posters in BookMyShow layout. Live partner theatres are listed below.'}
        </p>
      </div>
    );
  }

  const featured = movies[0];

  return (
    <div className="mb-10 space-y-8">
      {/* 1. BookMyShow-style Featured Spotlight Banner */}
      <div className="relative flex min-h-[290px] items-center overflow-hidden rounded-3xl border border-white/10 bg-slate-950 text-white shadow-2xl md:min-h-[340px]">
        {(featured.backdropUrl || featured.posterUrl) && (
          <div
            className="absolute inset-0 bg-cover bg-center opacity-55 transition-transform duration-700 hover:scale-105"
            style={{ backgroundImage: `url("${featured.backdropUrl || featured.posterUrl}")` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-transparent" />
        <div className="relative z-10 max-w-xl space-y-3.5 p-6 md:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white">
              <Flame size={12} /> Now Showing • {city}
            </span>
            {featured.certificate && (
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-md">
                {featured.certificate}
              </span>
            )}
            {featured.rating != null && (
              <span className="text-xs font-extrabold text-amber-400">
                ★ {featured.rating}/10
              </span>
            )}
          </div>

          <h2 className="text-2xl font-black tracking-tight sm:text-4xl">{featured.title}</h2>
          {featured.synopsis && (
            <p className="line-clamp-2 text-xs text-slate-300 sm:text-sm">{featured.synopsis}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {featured.languages.map((lang) => (
              <span key={lang} className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold">
                {lang}
              </span>
            ))}
            {featured.genres.map((g) => (
              <span key={g} className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold">
                {g}
              </span>
            ))}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onSelectMovie(featured)}
              className="flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-[#ff6325] to-[#e04e13] px-6 py-3 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-[#ff6325]/30 transition hover:brightness-110"
            >
              <Ticket size={16} /> Book Tickets
            </button>
          </div>
        </div>
      </div>

      {/* 2. Now Showing Movies Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-black tracking-tight text-slate-900 dark:text-white">
              <span>Recommended Movies in {city}</span>
              <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                Live TMDB Feed
              </span>
            </h3>
            <p className="text-xs text-slate-500">Select a movie to view theatres, showtimes, and seats</p>
          </div>
          <span className="text-xs font-bold text-slate-400">{movies.length} Movies</span>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
          {movies.slice(0, 10).map((movie) => (
            <button
              key={movie.id}
              type="button"
              onClick={() => onSelectMovie(movie)}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#ff6325]/50 hover:shadow-xl dark:border-white/10 dark:bg-slate-900"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                {movie.posterUrl ? (
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-3xl text-white/60">🎬</div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                {movie.rating != null && (
                  <div className="absolute left-2 top-2 rounded-md border border-white/10 bg-black/75 px-2 py-0.5 text-[10px] font-black text-amber-400">
                    ★ {movie.rating}
                  </div>
                )}
                {movie.certificate && (
                  <div className="absolute right-2 top-2 rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    {movie.certificate}
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between space-y-2 p-3">
                <div>
                  <h4 className="line-clamp-1 text-xs font-black text-slate-900 transition-colors group-hover:text-[#ff6325] dark:text-white sm:text-sm">
                    {movie.title}
                  </h4>
                  <p className="mt-0.5 line-clamp-1 text-[10px] font-semibold text-slate-400">
                    {[movie.languages[0], ...movie.genres.slice(0, 2)].filter(Boolean).join(' • ') || 'In Theatres'}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-white/5">
                  <span className="text-[10px] font-bold text-slate-500">{movie.releaseDate || 'Now Showing'}</span>
                  <span className="flex items-center gap-0.5 rounded-lg bg-[#ff6325]/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-[#ff6325] transition-colors group-hover:bg-[#ff6325] group-hover:text-white">
                    Book <ChevronRight size={10} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

