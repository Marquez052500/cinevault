'use client';

import { memo, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { WatchLogEntry, getDisplayScore } from '@/types/vault';
import {
  Film,
  Award,
  Camera,
  Clapperboard,
  Activity,
  UserCheck,
  Tags,
  Clock,
  CalendarRange,
  Layers,
  Repeat,
  X,
  Globe2,
  Hourglass,
  Sparkles,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onOpenVault?: () => void;
}

interface ArchiveModalState {
  eyebrow: string;
  title: string;
  items: WatchLogEntry[];
}

type CastFilter = 'ALL' | 'FEMALE' | 'MALE';

interface MovieWithRuntime extends WatchLogEntry {
  runtimeMinutes: number;
}

const KNOWN_ACTRESSES = new Set([
  'scarlett johansson',
  'jennifer lawrence',
  'emma stone',
  'margot robbie',
  'sigourney weaver',
  'jodie foster',
  'uma thurman',
  'nicole kidman',
  'charlize theron',
  'amy adams',
  'saoirse ronan',
  'florence pugh',
  'anne hathaway',
  'cate blanchett',
  'kate winslet',
  'natalie portman',
  'sandra bullock',
  'julia roberts',
  'meryl streep',
  'viola davis',
  'zendaya',
  'ana de armas',
  'rebecca ferguson',
  'emily blunt',
  'rachel mcadams',
  'keira knightley',
  'halle berry',
  'michelle rodriguez',
  'gal gadot',
  'bryce dallas howard',
  'jennifer connelly',
  'naomi watts',
  'julianne moore',
  'helena bonham carter',
  'toni collette',
  'anya taylor-joy',
  'aubrey plaza',
  'elizabeth olsen',
  'brie larson',
  'dakota fanning',
  'elle fanning',
  'chloë grace moretz',
  'chloe grace moretz',
  'kirsten dunst',
  'drew barrymore',
  'cameron diaz',
  'angelina jolie',
  'salma hayek',
  'penélope cruz',
  'penelope cruz',
]);

const COUNTRY_NAMES: Record<string, string> = {
  US: 'Estados Unidos',
  GB: 'Reino Unido',
  FR: 'Francia',
  JP: 'Japón',
  KR: 'Corea del Sur',
  DE: 'Alemania',
  ES: 'España',
  IT: 'Italia',
  CA: 'Canadá',
  AU: 'Australia',
  CN: 'China',
  HK: 'Hong Kong',
  IN: 'India',
  BR: 'Brasil',
  MX: 'México',
  AR: 'Argentina',
  CO: 'Colombia',
  SE: 'Suecia',
  DK: 'Dinamarca',
  NO: 'Noruega',
  BE: 'Bélgica',
  NL: 'Países Bajos',
  CH: 'Suiza',
  IE: 'Irlanda',
  NZ: 'Nueva Zelanda',
  RU: 'Rusia',
  PL: 'Polonia',
  TH: 'Tailandia',
  TW: 'Taiwán',
};

function formatCountryCode(raw: string): { code: string; label: string } {
  const clean = raw.trim();
  const upper = clean.toUpperCase();
  if (COUNTRY_NAMES[upper]) {
    return { code: upper, label: COUNTRY_NAMES[upper] };
  }
  return {
    code: upper.slice(0, 2) || 'INT',
    label: clean,
  };
}

function extractMovieCountries(movie: unknown): { code: string; label: string }[] {
  if (!movie || typeof movie !== 'object') return [];
  const m = movie as Record<string, unknown>;
  const results: { code: string; label: string }[] = [];

  if (Array.isArray(m.origin_country)) {
    m.origin_country.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      }
    });
  }

  if (Array.isArray(m.countries)) {
    m.countries.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      }
    });
  }

  if (Array.isArray(m.production_countries)) {
    m.production_countries.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) {
        results.push(formatCountryCode(entry));
      } else if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        const iso = typeof obj.iso_3166_1 === 'string' ? obj.iso_3166_1 : '';
        const name = typeof obj.name === 'string' ? obj.name : '';
        if (iso || name) {
          const parsed = formatCountryCode(iso || name);
          results.push({
            code: parsed.code,
            label: name || parsed.label,
          });
        }
      }
    });
  }

  const seen = new Set<string>();
  return results.filter((item) => {
    const key = `${item.code}-${item.label.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function formatMinutesLabel(mins: number): string {
  if (!mins || mins <= 0) return '—';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

const AXIS_CONFIG = [
  {
    key: 'cinematography' as const,
    label: 'Fotografía',
    barClass: 'bg-cyan-400',
    textClass: 'text-cyan-300',
  },
  {
    key: 'screenplay' as const,
    label: 'Guion',
    barClass: 'bg-amber-400',
    textClass: 'text-amber-300',
  },
  {
    key: 'sound' as const,
    label: 'Sonido',
    barClass: 'bg-rose-400',
    textClass: 'text-rose-300',
  },
  {
    key: 'direction' as const,
    label: 'Dirección',
    barClass: 'bg-violet-400',
    textClass: 'text-violet-300',
  },
  {
    key: 'pacing' as const,
    label: 'Ritmo',
    barClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
  },
];

function TechnicalTelemetryComponent({
  logs,
  onOpenVault,
}: TechnicalTelemetryProps) {
  const [archiveModal, setArchiveModal] = useState<ArchiveModalState | null>(
    null
  );
  const [castFilter, setCastFilter] = useState<CastFilter>('ALL');

  const stats = useMemo(() => {
    if (logs.length === 0) return null;

    const n = logs.length;

    const moviesWithRuntime: MovieWithRuntime[] = logs
      .filter(
        (item): item is MovieWithRuntime =>
          typeof item.movies?.runtime === 'number' && item.movies.runtime > 0
      )
      .map((item) => ({
        ...item,
        runtimeMinutes: item.movies.runtime as number,
      }));

    const totalMinutes = moviesWithRuntime.reduce(
      (acc, item) => acc + item.runtimeMinutes,
      0
    );
    const totalHours = (totalMinutes / 60).toFixed(1);
    const avgRuntime =
      moviesWithRuntime.length > 0
        ? Math.round(totalMinutes / moviesWithRuntime.length)
        : 0;

    const sortedByRuntime = [...moviesWithRuntime].sort(
      (a, b) => b.runtimeMinutes - a.runtimeMinutes
    );
    const longestMovie = sortedByRuntime[0] || null;
    const shortestMovie =
      sortedByRuntime.length > 0
        ? sortedByRuntime[sortedByRuntime.length - 1]
        : null;

    const avgAxes = {
      cinematography: 0,
      screenplay: 0,
      sound: 0,
      direction: 0,
      pacing: 0,
    };

    let sumGlobal = 0;
    let rewatchCount = 0;

    const currentYear = String(new Date().getFullYear());
    let thisYearCount = 0;
    const latestMonth = logs[0]?.watched_at?.slice(0, 7) || '';
    let thisMonthCount = 0;

    const directorMap = new Map<
      string,
      {
        count: number;
        totalScore: number;
        bestMovie: string;
        bestPoster: string | null;
        bestScore: number;
        logs: WatchLogEntry[];
      }
    >();
    const dopMap = new Map<
      string,
      {
        count: number;
        totalCinematography: number;
        bestMovie: string;
        bestPoster: string | null;
      }
    >();
    const genreMap = new Map<string, { count: number; totalScore: number }>();
    const countryMap = new Map<
      string,
      {
        code: string;
        label: string;
        count: number;
        totalScore: number;
        logs: WatchLogEntry[];
      }
    >();
    const actorGlobalMap = new Map<
      string,
      {
        count: number;
        totalScore: number;
        movies: string[];
        posters: (string | null)[];
        logs: WatchLogEntry[];
      }
    >();
    const decadeMap = new Map<string, number>();
    const releaseYearMap = new Map<number, number>();

    logs.forEach((log) => {
      avgAxes.cinematography += log.cinematography;
      avgAxes.screenplay += log.screenplay;
      avgAxes.sound += log.sound;
      avgAxes.direction += log.direction;
      avgAxes.pacing += log.pacing;

      const score = getDisplayScore(log);
      sumGlobal += score;
      if (log.rewatch) rewatchCount += 1;

      const watchedDate = log.watched_at || '';
      if (watchedDate.startsWith(currentYear)) thisYearCount += 1;
      const ym = watchedDate.slice(0, 7);
      if (latestMonth && ym === latestMonth) thisMonthCount += 1;

      const year = log.movies?.release_year;
      if (year) {
        const decade = `${Math.floor(year / 10) * 10}s`;
        decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
        releaseYearMap.set(year, (releaseYearMap.get(year) || 0) + 1);
      }

      const genres = log.movies?.genres || [];
      genres.forEach((g) => {
        const prevG = genreMap.get(g) || { count: 0, totalScore: 0 };
        genreMap.set(g, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
        });
      });

      const countries = extractMovieCountries(log.movies);
      countries.forEach((c) => {
        const key = c.code;
        const prevC = countryMap.get(key) || {
          code: c.code,
          label: c.label,
          count: 0,
          totalScore: 0,
          logs: [],
        };
        countryMap.set(key, {
          code: c.code,
          label: prevC.label || c.label,
          count: prevC.count + 1,
          totalScore: prevC.totalScore + score,
          logs: [...prevC.logs, log],
        });
      });

      const poster = log.movies?.poster_url || null;
      const cast = log.movies?.cast_members || [];

      cast.forEach((actor) => {
        const prevG = actorGlobalMap.get(actor) || {
          count: 0,
          totalScore: 0,
          movies: [],
          posters: [],
          logs: [],
        };
        const alreadyInGlobal = prevG.movies.includes(log.movies.title);
        actorGlobalMap.set(actor, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
          movies: alreadyInGlobal ? prevG.movies : [...prevG.movies, log.movies.title],
          posters:
            !alreadyInGlobal && poster ? [...prevG.posters, poster] : prevG.posters,
          logs: [...prevG.logs, log],
        });
      });

      const dir = log.movies?.director;
      if (dir && dir !== 'Desconocido') {
        const prev = directorMap.get(dir) || {
          count: 0,
          totalScore: 0,
          bestMovie: log.movies.title,
          bestPoster: poster,
          bestScore: score,
          logs: [],
        };
        const isBetter = score >= prev.bestScore;
        directorMap.set(dir, {
          count: prev.count + 1,
          totalScore: prev.totalScore + score,
          bestMovie: isBetter ? log.movies.title : prev.bestMovie,
          bestPoster: isBetter ? poster || prev.bestPoster : prev.bestPoster,
          bestScore: Math.max(prev.bestScore, score),
          logs: [...prev.logs, log],
        });
      }

      const dop = log.movies?.cinematographer;
      if (dop && dop !== 'No acreditado' && dop !== 'Desconocido') {
        const prev = dopMap.get(dop) || {
          count: 0,
          totalCinematography: 0,
          bestMovie: log.movies.title,
          bestPoster: poster,
        };
        dopMap.set(dop, {
          count: prev.count + 1,
          totalCinematography: prev.totalCinematography + log.cinematography,
          bestMovie: log.movies.title,
          bestPoster: poster || prev.bestPoster,
        });
      }
    });

    const globalAvg = (sumGlobal / n).toFixed(2);
    const rewatchPct = Math.round((rewatchCount / n) * 100);

    const axisMetrics = AXIS_CONFIG.map((cfg) => {
      const avg = Number((avgAxes[cfg.key] / n).toFixed(2));
      return {
        ...cfg,
        avg,
      };
    });

    const sortedAxes = [...axisMetrics].sort((a, b) => b.avg - a.avg);
    const strongestAxis = sortedAxes[0];

    const weightedScore = (avg: number, count: number) =>
      avg * (1 - 0.12 / Math.sqrt(count));

    const topDirectors = Array.from(directorMap.entries())
      .map(([name, val]) => {
        const avg = Number((val.totalScore / val.count).toFixed(2));
        return {
          name,
          count: val.count,
          avg,
          weighted: weightedScore(avg, val.count),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
        };
      })
      .sort((a, b) => b.weighted - a.weighted || b.count - a.count)
      .slice(0, 5);

    const mostWatchedDirector =
      Array.from(directorMap.entries())
        .map(([name, val]) => ({
          name,
          count: val.count,
          avg: Number((val.totalScore / val.count).toFixed(2)),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
          logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
        }))
        .sort((a, b) => b.count - a.count || b.avg - a.avg)[0] || null;

    const featuredCastPerson =
      Array.from(actorGlobalMap.entries())
        .filter(([name]) => {
          const lower = name.toLowerCase().trim();
          if (castFilter === 'FEMALE') return KNOWN_ACTRESSES.has(lower);
          if (castFilter === 'MALE') return !KNOWN_ACTRESSES.has(lower);
          return true;
        })
        .map(([name, val]) => ({
          name,
          count: val.count,
          avg: Number((val.totalScore / val.count).toFixed(2)),
          movies: val.movies,
          posters: val.posters,
          logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
        }))
        .sort((a, b) => b.count - a.count || b.avg - a.avg)[0] || null;

    const topDops = Array.from(dopMap.entries())
      .map(([name, val]) => {
        const avgPhoto = Number((val.totalCinematography / val.count).toFixed(2));
        return {
          name,
          count: val.count,
          avgPhoto,
          weighted: weightedScore(avgPhoto, val.count),
          bestMovie: val.bestMovie,
          bestPoster: val.bestPoster,
        };
      })
      .sort((a, b) => b.weighted - a.weighted || b.count - a.count)
      .slice(0, 3);

    const topGenres = Array.from(genreMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        pct: Math.round((val.count / n) * 100),
        avg: Number((val.totalScore / val.count).toFixed(2)),
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 5);

    const favoriteGenre = topGenres[0] || null;

    const topCountries = Array.from(countryMap.values())
      .map((c) => ({
        code: c.code,
        label: c.label,
        count: c.count,
        pct: Math.min(100, Math.round((c.count / n) * 100)),
        avg: Number((c.totalScore / c.count).toFixed(2)),
        logs: [...c.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 6);

    const maxCountryCount = Math.max(...topCountries.map((c) => c.count), 1);

    const topActors = Array.from(actorGlobalMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avg: Number((val.totalScore / val.count).toFixed(2)),
        movies: val.movies,
        posters: val.posters,
        logs: [...val.logs].sort((a, b) => getDisplayScore(b) - getDisplayScore(a)),
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 4);

    const featuredPosters = logs
      .map((l) => l.movies?.poster_url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 5);

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, count]) => ({
        decade,
        count,
        pct: Math.round((count / n) * 100),
      }))
      .sort(
        (a, b) =>
          Number(a.decade.replace('s', '')) - Number(b.decade.replace('s', ''))
      );

    const maxDecadeCount = Math.max(...decadeData.map((d) => d.count), 1);

    const topReleaseYears = Array.from(releaseYearMap.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => b.count - a.count || b.year - a.year)
      .slice(0, 4);

    return {
      totalMovies: n,
      totalHours,
      avgRuntime,
      longestMovie,
      shortestMovie,
      rewatchCount,
      rewatchPct,
      thisYearCount,
      thisMonthCount,
      globalAvg,
      strongestAxis,
      axisMetrics,
      mostWatchedDirector,
      featuredCastPerson,
      favoriteGenre,
      topDirectors,
      topDops,
      topGenres,
      topCountries,
      maxCountryCount,
      topActors,
      featuredPosters,
      decadeData,
      maxDecadeCount,
      topReleaseYears,
    };
  }, [logs, castFilter]);

  const openDecadeModal = (decade: string) => {
    const startYear = Number(decade.replace('s', ''));
    if (Number.isNaN(startYear)) return;
    const endYear = startYear + 9;

    const items = logs
      .filter((item) => {
        const y = item.movies?.release_year;
        return typeof y === 'number' && y >= startYear && y <= endYear;
      })
      .sort((a, b) => getDisplayScore(b) - getDisplayScore(a));

    setArchiveModal({
      eyebrow: 'ARCHIVO POR DÉCADA',
      title: decade,
      items,
    });
  };

  if (!stats) {
    return (
      <div className="rounded-3xl border border-amber-400/20 bg-[#07080d]/90 p-10 text-center">
        <Activity className="w-8 h-8 text-amber-400 mx-auto mb-3 animate-pulse" />
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Sin rollos cargados · Registra tu primera película para encender la cabina de telemetría
        </p>
      </div>
    );
  }

  const castTitleLabel =
    castFilter === 'FEMALE'
      ? 'Actriz Más Vista'
      : castFilter === 'MALE'
      ? 'Actor Más Visto'
      : 'Intérprete Más Visto';

  const castModalEyebrow =
    castFilter === 'FEMALE'
      ? 'PELÍCULAS DE LA ACTRIZ MÁS VISTA'
      : castFilter === 'MALE'
      ? 'PELÍCULAS DEL ACTOR MÁS VISTO'
      : 'PELÍCULAS DEL INTÉRPRETE MÁS VISTO';

  return (
    <section className="space-y-6">
      {/* FILA 1: 4 TARJETAS PRINCIPALES — DISEÑO CABINA EXTREMA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* 1. BÓVEDA ACTIVA */}
        <div className="group relative">
          <div className="pointer-events-none absolute -inset-1 rounded-[26px] bg-linear-to-r from-cyan-400/35 via-sky-500/20 to-indigo-500/35 opacity-60 blur-lg group-hover:opacity-100 transition duration-500" />
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            whileHover={{ y: -4, scale: 1.01 }}
            onClick={onOpenVault}
            className="relative h-full overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.18),transparent_55%),linear-gradient(155deg,#091221_0%,#06080f_55%,#040509_100%)] border border-cyan-400/45 group-hover:border-cyan-300 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-cyan-300/60 group-hover:border-cyan-200 transition-colors" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-cyan-300/60 group-hover:border-cyan-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-cyan-300/60 group-hover:border-cyan-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-cyan-300/60 group-hover:border-cyan-200 transition-colors" />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300 font-black">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
                    Bóveda Activa
                  </span>
                  <span className="font-mono text-[10px] font-bold text-cyan-200 bg-cyan-400/15 border border-cyan-300/35 px-2 py-0.5 rounded-full group-hover:bg-cyan-300 group-hover:text-zinc-950 transition-colors">
                    VER TODAS ▸
                  </span>
                </div>

                <p className="text-4xl font-black text-white mt-2 tracking-tight tabular-nums leading-none drop-shadow-[0_0_18px_rgba(34,211,238,0.28)]">
                  {stats.totalMovies}
                </p>

                <p className="font-mono text-xs text-zinc-300 mt-2.5 tabular-nums">
                  <span className="text-cyan-300 font-black">{stats.totalHours}h</span>{' '}
                  totales · Prom. TMDB{' '}
                  <span className="text-white font-extrabold">{stats.globalAvg}/10</span>
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-cyan-400/15 border border-cyan-300/40 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.22)] shrink-0">
                <Film className="w-5 h-5" />
              </div>
            </div>

            {stats.featuredPosters.length > 0 && (
              <div className="mt-4 pt-3 border-t border-cyan-400/15 flex items-center gap-1.5">
                {stats.featuredPosters.map((url, idx) => (
                  <img
                    key={`${url}-${idx}`}
                    src={url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-8 h-11 rounded-md object-cover border border-cyan-300/25 group-hover:border-cyan-300/70 transition-all shrink-0 shadow-sm"
                  />
                ))}
                <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-cyan-300/80 font-bold">
                  ● Live Vault
                </span>
              </div>
            )}
          </motion.div>
        </div>

        {/* 2. DIRECTOR MÁS VISTO */}
        <div className="group relative">
          <div className="pointer-events-none absolute -inset-1 rounded-[26px] bg-linear-to-r from-amber-400/40 via-orange-500/25 to-yellow-300/35 opacity-60 blur-lg group-hover:opacity-100 transition duration-500" />
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.04 }}
            whileHover={{ y: -4, scale: 1.01 }}
            onClick={() => {
              if (!stats.mostWatchedDirector) return;
              setArchiveModal({
                eyebrow: 'PELÍCULAS DEL DIRECTOR MÁS VISTO',
                title: stats.mostWatchedDirector.name,
                items: stats.mostWatchedDirector.logs,
              });
            }}
            className="relative h-full overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.2),transparent_55%),linear-gradient(155deg,#1b1206_0%,#09080c_55%,#040509_100%)] border border-amber-400/45 group-hover:border-amber-300 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-amber-300/60 group-hover:border-amber-200 transition-colors" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-amber-300/60 group-hover:border-amber-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-amber-300/60 group-hover:border-amber-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-amber-300/60 group-hover:border-amber-200 transition-colors" />

            <div className="flex items-start gap-3.5">
              {stats.mostWatchedDirector?.bestPoster ? (
                <div className="relative shrink-0">
                  <img
                    src={stats.mostWatchedDirector.bestPoster}
                    alt={stats.mostWatchedDirector.bestMovie}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-24 rounded-xl object-cover border border-amber-300/50 group-hover:scale-105 transition-transform duration-300 shadow-[0_0_24px_rgba(251,191,36,0.25)]"
                  />
                  <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-amber-400 text-zinc-950 font-mono text-[9px] font-black shadow">
                    {stats.mostWatchedDirector.count}x
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-amber-400/15 border border-amber-300/40 text-amber-300 shrink-0">
                  <Clapperboard className="w-5 h-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-300 font-black truncate">
                    Director Top
                  </span>
                  {stats.mostWatchedDirector && (
                    <span className="font-mono text-[10px] font-bold text-amber-200 bg-amber-400/15 border border-amber-300/35 px-2 py-0.5 rounded-full group-hover:bg-amber-300 group-hover:text-zinc-950 transition-colors shrink-0">
                      VER ({stats.mostWatchedDirector.count}) ▸
                    </span>
                  )}
                </div>

                <p
                  title={stats.mostWatchedDirector?.name || ''}
                  className="text-lg font-black text-white mt-1 tracking-tight leading-snug line-clamp-2 drop-shadow-[0_0_14px_rgba(251,191,36,0.2)]"
                >
                  {stats.mostWatchedDirector?.name || 'Pendiente'}
                </p>

                <p className="font-mono text-xs text-amber-300 font-extrabold mt-1 tabular-nums">
                  {stats.mostWatchedDirector
                    ? `${stats.mostWatchedDirector.count} obras · ★ ${stats.mostWatchedDirector.avg}`
                    : 'Registra más obras'}
                </p>

                <p className="font-mono text-[11px] text-zinc-400 truncate mt-0.5">
                  {stats.mostWatchedDirector?.bestMovie || ''}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 3. INTÉRPRETE / ACTRIZ / ACTOR */}
        <div className="group relative">
          <div className="pointer-events-none absolute -inset-1 rounded-[26px] bg-linear-to-r from-rose-500/40 via-fuchsia-500/25 to-pink-400/35 opacity-60 blur-lg group-hover:opacity-100 transition duration-500" />
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.08 }}
            whileHover={{ y: -4, scale: 1.01 }}
            onClick={() => {
              if (!stats.featuredCastPerson) return;
              setArchiveModal({
                eyebrow: castModalEyebrow,
                title: stats.featuredCastPerson.name,
                items: stats.featuredCastPerson.logs,
              });
            }}
            className="relative h-full overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_top_right,rgba(244,63,94,0.22),transparent_55%),linear-gradient(155deg,#1d0816_0%,#09080d_55%,#040509_100%)] border border-rose-400/45 group-hover:border-rose-300 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all cursor-pointer flex flex-col justify-between"
          >
            <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-rose-300/60 group-hover:border-rose-200 transition-colors" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-rose-300/60 group-hover:border-rose-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-rose-300/60 group-hover:border-rose-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-rose-300/60 group-hover:border-rose-200 transition-colors" />

            <div className="flex items-start gap-3.5">
              {stats.featuredCastPerson?.posters?.[0] ? (
                <div className="relative shrink-0">
                  <img
                    src={stats.featuredCastPerson.posters[0]!}
                    alt={stats.featuredCastPerson.name}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-24 rounded-xl object-cover border border-rose-300/50 group-hover:scale-105 transition-transform duration-300 shadow-[0_0_24px_rgba(244,63,94,0.28)]"
                  />
                  <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-rose-400 text-zinc-950 font-mono text-[9px] font-black shadow">
                    {stats.featuredCastPerson.count}x
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-rose-400/15 border border-rose-300/40 text-rose-300 shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-rose-300 font-black">
                    {castTitleLabel}
                  </span>
                  <div
                    className="flex items-center gap-0.5 bg-black/50 p-0.5 rounded-lg border border-rose-400/25"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {[
                      { id: 'ALL', label: 'Todo' },
                      { id: 'FEMALE', label: 'Actriz' },
                      { id: 'MALE', label: 'Actor' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCastFilter(tab.id as CastFilter)}
                        className={`px-1.5 py-0.5 rounded-md font-mono text-[9px] font-black transition cursor-pointer ${
                          castFilter === tab.id
                            ? 'bg-rose-400 text-zinc-950 shadow-[0_0_10px_rgba(251,113,133,0.6)]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p
                  title={stats.featuredCastPerson?.name || ''}
                  className="text-lg font-black text-white mt-1 tracking-tight leading-snug line-clamp-2 drop-shadow-[0_0_14px_rgba(244,63,94,0.22)]"
                >
                  {stats.featuredCastPerson?.name || 'Sin coincidencias'}
                </p>

                <p className="font-mono text-xs text-rose-300 font-extrabold mt-1 tabular-nums">
                  {stats.featuredCastPerson
                    ? `${stats.featuredCastPerson.count} películas · ★ ${stats.featuredCastPerson.avg}`
                    : 'Agrega más títulos'}
                </p>

                <p className="font-mono text-[11px] text-zinc-300 truncate mt-0.5">
                  {stats.featuredCastPerson
                    ? `${stats.featuredCastPerson.movies?.[0] || ''} · VER (${stats.featuredCastPerson.count}) ▸`
                    : ''}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4. GÉNERO DOMINANTE */}
        <div className="group relative">
          <div className="pointer-events-none absolute -inset-1 rounded-[26px] bg-linear-to-r from-emerald-400/35 via-teal-400/20 to-lime-400/30 opacity-60 blur-lg group-hover:opacity-100 transition duration-500" />
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            whileHover={{ y: -4, scale: 1.01 }}
            className="relative h-full overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_top_right,rgba(52,211,153,0.18),transparent_55%),linear-gradient(155deg,#071b15_0%,#06090e_55%,#040509_100%)] border border-emerald-400/45 group-hover:border-emerald-300 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all flex flex-col justify-between"
          >
            <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-emerald-300/60 group-hover:border-emerald-200 transition-colors" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-emerald-300/60 group-hover:border-emerald-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-emerald-300/60 group-hover:border-emerald-200 transition-colors" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-emerald-300/60 group-hover:border-emerald-200 transition-colors" />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300 font-black">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                  Género Dominante
                </span>

                <p className="text-2xl font-black text-white mt-1.5 tracking-tight leading-snug truncate drop-shadow-[0_0_14px_rgba(52,211,153,0.22)]">
                  {stats.favoriteGenre?.name || 'Sin etiquetas'}
                </p>

                <p className="font-mono text-xs text-zinc-300 mt-2 tabular-nums">
                  <span className="text-emerald-300 font-black">
                    {stats.favoriteGenre?.pct ?? 0}%
                  </span>{' '}
                  del archivo · ★ {stats.favoriteGenre?.avg ?? '—'}
                </p>

                <p className="font-mono text-[11px] text-zinc-400 mt-1 tabular-nums">
                  {stats.favoriteGenre?.count ?? 0} títulos etiquetados
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-400/15 border border-emerald-300/40 text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.22)] shrink-0">
                <Tags className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-emerald-400/15 space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-linear-to-r from-emerald-400 via-teal-300 to-lime-300"
                  style={{
                    width: `${Math.min(100, stats.favoriteGenre?.pct ?? 0)}%`,
                  }}
                />
              </div>
              <div className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-emerald-300/80 font-bold">
                <span>Participación en bóveda</span>
                <span>{stats.favoriteGenre?.pct ?? 0}%</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* FILA 2: CUADRÍCULA 2x2 DE DURACIÓN + RANKINGS + GÉNEROS, PAÍSES Y DÉCADAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: Cuadrícula 2x2 (Más Larga, Más Corta, Promedio, Rewatch) + Ejes Técnicos + Años */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-6 flex flex-col justify-between shadow-[0_14px_36px_rgba(0,0,0,0.55)] space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-white tracking-tight flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                Radiografía de los {stats.totalMovies} Rollos
              </h3>
              <span className="font-mono text-[10px] text-cyan-300 font-bold tabular-nums">
                {stats.totalHours}h
              </span>
            </div>

            {/* CUADRÍCULA 2x2: MÁS LARGA / MÁS CORTA / DURACIÓN PROM. / REWATCH */}
            <div className="grid grid-cols-2 gap-3">
              {/* 1. Película más larga */}
              <div className="rounded-xl bg-amber-400/[0.06] border border-amber-400/25 p-3 flex flex-col justify-between min-h-[104px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-amber-300 font-black flex items-center gap-1">
                  <Hourglass className="w-3 h-3 shrink-0" /> Más Larga
                </p>
                {stats.longestMovie ? (
                  <>
                    <p
                      title={`${stats.longestMovie.movies?.title} (${stats.longestMovie.runtimeMinutes} min)`}
                      className="text-xs font-black text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.longestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-extrabold text-amber-300 mt-1 tabular-nums">
                      {stats.longestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.longestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-400 mt-2">Sin datos</p>
                )}
              </div>

              {/* 2. Película más corta */}
              <div className="rounded-xl bg-cyan-400/[0.06] border border-cyan-400/25 p-3 flex flex-col justify-between min-h-[104px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-cyan-300 font-black flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" /> Más Corta
                </p>
                {stats.shortestMovie ? (
                  <>
                    <p
                      title={`${stats.shortestMovie.movies?.title} (${stats.shortestMovie.runtimeMinutes} min)`}
                      className="text-xs font-black text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.shortestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-extrabold text-cyan-300 mt-1 tabular-nums">
                      {stats.shortestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.shortestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-400 mt-2">Sin datos</p>
                )}
              </div>

              {/* 3. Duración promedio */}
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex flex-col justify-between min-h-[86px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-cyan-400 shrink-0" /> Duración Prom.
                </p>
                <p className="text-xl font-black text-white mt-1 tabular-nums">
                  {stats.avgRuntime > 0 ? `${stats.avgRuntime} min` : '—'}
                </p>
                <p className="font-mono text-[10px] text-cyan-300 tabular-nums">
                  {stats.totalHours}h en total
                </p>
              </div>

              {/* 4. Rewatch */}
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex flex-col justify-between min-h-[86px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Repeat className="w-3 h-3 text-amber-400 shrink-0" /> Rewatch
                </p>
                <p className="text-xl font-black text-white mt-1 tabular-nums">
                  {stats.rewatchPct}%
                </p>
                <p className="font-mono text-[10px] text-amber-300 tabular-nums">
                  {stats.rewatchCount} revisionados
                </p>
              </div>
            </div>

            {/* Ejes técnicos */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
                <span>PROMEDIO POR EJE TÉCNICO</span>
                <span className="text-zinc-300">
                  Top:{' '}
                  <strong className="text-cyan-300">
                    {stats.strongestAxis.label}
                  </strong>
                </span>
              </div>

              {stats.axisMetrics.map((axis) => (
                <div key={axis.key} className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-zinc-200 font-semibold">
                      {axis.label}
                    </span>
                    <span className={`font-extrabold ${axis.textClass}`}>
                      {axis.avg.toFixed(2)} / 10
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${axis.barClass}`}
                      style={{
                        width: `${Math.min(100, (axis.avg / 10) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-300 font-bold mb-2.5 flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5 text-amber-400" /> Años de
              Estreno Más Frecuentes
            </p>
            <div className="grid grid-cols-4 gap-2">
              {stats.topReleaseYears.map((ry) => (
                <div
                  key={ry.year}
                  className="rounded-xl bg-white/[0.03] border border-white/10 px-2.5 py-2 text-center"
                >
                  <p className="font-mono text-xs font-extrabold text-white tabular-nums">
                    {ry.year}
                  </p>
                  <p className="font-mono text-[10px] text-amber-300 font-bold tabular-nums">
                    {ry.count} pel.
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Columna Central: Ranking Directores + DoP + Elenco Más Repetido */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-6 space-y-5 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-extrabold text-base text-white tracking-tight">
                  Directores Destacados
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-400 uppercase">
                TMDB · PONDERADO
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] border border-white/8 hover:border-amber-400/35 p-2.5 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {dir.bestPoster ? (
                      <img
                        src={dir.bestPoster}
                        alt={dir.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-14 rounded-md object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-14 rounded-md bg-zinc-900 flex items-center justify-center font-mono text-xs text-zinc-500 shrink-0">
                        0{i + 1}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">
                        <span className="font-mono text-[11px] text-amber-400 mr-1.5 tabular-nums">
                          #{i + 1}
                        </span>
                        {dir.name}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dir.count} {dir.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dir.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-amber-300 bg-amber-400/12 border border-amber-400/30 px-2.5 py-1 rounded-lg shrink-0 tabular-nums">
                    {dir.avg}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <h3 className="font-extrabold text-sm text-white tracking-tight">
                  Fotografía (DoP)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-400 uppercase">
                EJE FOTO
              </span>
            </div>

            <div className="space-y-2">
              {stats.topDops.map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] border border-white/8 hover:border-cyan-400/35 p-2 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dop.bestPoster && (
                      <img
                        src={dop.bestPoster}
                        alt={dop.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-12 rounded-md object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {dop.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dop.count} {dop.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dop.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-cyan-300 bg-cyan-400/12 border border-cyan-400/30 px-2.5 py-1 rounded-lg shrink-0 tabular-nums">
                    {dop.avgPhoto}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-rose-400" />
                Elenco Más Repetido
              </h3>
              <span className="font-mono text-[10px] text-rose-300 font-bold">
                ARCHIVO TOTAL
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stats.topActors.map((actor) => (
                <button
                  key={actor.name}
                  type="button"
                  onClick={() =>
                    setArchiveModal({
                      eyebrow: 'PELÍCULAS DEL INTÉRPRETE',
                      title: actor.name,
                      items: actor.logs,
                    })
                  }
                  title={`Ver las ${actor.count} películas de ${actor.name}: ${actor.movies.join(', ')}`}
                  className="flex items-center gap-2 rounded-xl bg-white/[0.025] border border-white/8 hover:border-rose-400/45 hover:bg-rose-400/8 p-2 transition text-left cursor-pointer"
                >
                  {actor.posters?.[0] && (
                    <img
                      src={actor.posters[0]!}
                      alt={actor.name}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-11 rounded object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">
                      {actor.name}
                    </p>
                    <p className="font-mono text-[10px] text-rose-300 font-bold truncate tabular-nums">
                      ×{actor.count} · {actor.movies[0]}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Columna Derecha: Géneros + Geografía (Países TMDB) + Décadas Interactivas */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-6 space-y-5 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          {/* Géneros */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-base text-white tracking-tight flex items-center gap-2">
                <Tags className="w-4 h-4 text-emerald-400" />
                Géneros Más Mirados
              </h3>
              <span className="font-mono text-[10px] text-zinc-400 uppercase">
                FRECUENCIA
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.topGenres.map((g) => (
                <div key={g.name} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-zinc-100 font-semibold">{g.name}</span>
                    <span className="text-zinc-400">
                      {g.count} ({g.pct}%) ·{' '}
                      <span className="text-amber-300 font-bold">★ {g.avg}</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-emerald-400 via-cyan-400 to-amber-400"
                      style={{ width: `${Math.min(100, g.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* GEOGRAFÍA DE PAÍSES MÁS MIRADOS (TMDB) — BARRAS + BADGES */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-400" />
                Geografía · Países (TMDB)
              </h3>
              <span className="font-mono text-[10px] text-sky-300 font-bold uppercase">
                % BÓVEDA
              </span>
            </div>

            {stats.topCountries.length > 0 ? (
              <div className="space-y-2.5">
                {stats.topCountries.map((country) => {
                  const proportionalWidth = Math.max(
                    8,
                    Math.round((country.count / stats.maxCountryCount) * 100)
                  );
                  return (
                    <button
                      key={country.code}
                      type="button"
                      onClick={() =>
                        setArchiveModal({
                          eyebrow: `PELÍCULAS DE ${country.label.toUpperCase()}`,
                          title: `${country.label} (${country.code})`,
                          items: country.logs,
                        })
                      }
                      className="w-full text-left rounded-xl bg-white/[0.02] hover:bg-sky-400/10 border border-white/8 hover:border-sky-400/40 p-2.5 transition space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-sky-400/15 border border-sky-400/35 font-mono text-[10px] font-black text-sky-300 shrink-0">
                            {country.code}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {country.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                          <span className="px-1.5 py-0.5 rounded-md bg-white/8 text-zinc-200 font-extrabold">
                            {country.pct}%
                          </span>
                          <span className="text-zinc-400 text-[10px]">
                            ({country.count})
                          </span>
                        </div>
                      </div>

                      <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-sky-400 via-cyan-300 to-indigo-400"
                          style={{ width: `${proportionalWidth}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-sky-400/[0.04] border border-sky-400/20 p-3 space-y-1">
                <p className="font-mono text-[11px] text-sky-200 font-bold">
                  Sin datos de país en las películas cargadas
                </p>
                <p className="font-mono text-[10px] text-zinc-400 leading-relaxed">
                  Guarda <span className="text-sky-300">origin_country</span> o{' '}
                  <span className="text-sky-300">production_countries</span> desde TMDB para activar el mapa de países.
                </p>
              </div>
            )}
          </div>

          {/* Décadas interactivas + Ritmo de registro */}
          <div className="pt-4 border-t border-white/10 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-300 font-bold">
                  Décadas en tu Bóveda ({stats.decadeData.length})
                </p>
                <span className="font-mono text-[10px] text-amber-300">
                  Clic para ver pel.
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 items-end">
                {stats.decadeData.map((d, idx) => {
                  const barHeight = Math.max(
                    18,
                    Math.round((d.count / stats.maxDecadeCount) * 100)
                  );
                  return (
                    <button
                      key={d.decade}
                      type="button"
                      onClick={() => openDecadeModal(d.decade)}
                      title={`Ver las ${d.count} películas de ${d.decade}`}
                      className="rounded-lg bg-white/[0.025] hover:bg-amber-400/12 border border-white/8 hover:border-amber-400/50 p-2 flex flex-col items-center justify-between h-20 transition cursor-pointer"
                    >
                      <span className="font-mono text-[11px] font-extrabold text-white tabular-nums">
                        {d.count}
                      </span>
                      <div className="w-full h-7 flex items-end justify-center px-1">
                        <div
                          className={`w-full rounded-t-xs ${
                            idx % 2 === 0 ? 'bg-amber-400/90' : 'bg-cyan-400/90'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-bold text-zinc-200 tabular-nums">
                        {d.decade}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-300 mb-2 font-bold">
                Ritmo de Registro
              </p>
              <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este mes</span>
                  <span className="text-cyan-300 font-extrabold">
                    {stats.thisMonthCount}
                  </span>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este año</span>
                  <span className="text-amber-300 font-extrabold">
                    {stats.thisYearCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL UNIFICADO: DÉCADA / DIRECTOR / INTÉRPRETE / PAÍS */}
      {archiveModal && (
        <div
          onClick={() => setArchiveModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[82vh] rounded-2xl bg-[#07080e] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-amber-400 font-bold">
                  {archiveModal.eyebrow}
                </p>
                <h3 className="text-lg font-black text-white tracking-tight tabular-nums">
                  {archiveModal.title} · {archiveModal.items.length}{' '}
                  {archiveModal.items.length === 1 ? 'película' : 'películas'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setArchiveModal(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {archiveModal.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.025] border border-white/10 p-2.5"
                >
                  {item.movies?.poster_url ? (
                    <img
                      src={item.movies.poster_url}
                      alt={item.movies.title}
                      loading="lazy"
                      decoding="async"
                      className="w-11 h-16 rounded-md object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-16 rounded-md bg-zinc-900 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                      SIN IMG
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-white truncate">
                      {item.movies?.title}
                    </p>
                    <p className="font-mono text-[10px] text-cyan-300 truncate mt-0.5 tabular-nums">
                      {item.movies?.release_year} · {item.movies?.director}
                    </p>
                  </div>

                  <span className="font-mono text-xs font-black text-amber-300 bg-amber-400/12 border border-amber-400/30 px-2 py-1 rounded-lg shrink-0 tabular-nums">
                    {getDisplayScore(item)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const TechnicalTelemetry = memo(TechnicalTelemetryComponent);
export default TechnicalTelemetry;