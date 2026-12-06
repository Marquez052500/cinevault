'use client';

import { FormEvent, memo, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  WatchFormat,
  WatchLogEntry,
  YearMovieInput,
  getDisplayScore,
  getYearEntryScore,
  isCurrentYearEntry,
} from '@/types/vault';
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
  CalendarCheck,
  Plus,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onOpenVault?: () => void;
  onAddYearMovie?: (input: YearMovieInput) => Promise<void> | void;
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

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

function buildLocalYearEntry(
  input: YearMovieInput,
  index: number
): WatchLogEntry {
  const nowIso = new Date().toISOString();
  const watchedDate = input.watchedAt || nowIso.slice(0, 10);
  const clampedRating = Number(
    Math.min(10, Math.max(0, Number(input.rating) || 0)).toFixed(1)
  );
  const cleanTitle = input.title.trim();

  return {
    id: `year-${Date.now()}-${index}`,
    user_id: 'local-year-bucket',
    movie_id: `year-movie-${Date.now()}-${index}`,
    watched_at: watchedDate,
    format: input.format || 'Smart TV',
    rewatch: false,
    cinematography: clampedRating,
    screenplay: clampedRating,
    sound: clampedRating,
    direction: clampedRating,
    pacing: clampedRating,
    personal_note: null,
    created_at: nowIso,
    archive_bucket: 'CURRENT_YEAR',
    year_rating: clampedRating,
    scene_notes: [],
    movies: {
      id: `year-movie-${Date.now()}-${index}`,
      tmdb_id: 0,
      title: cleanTitle,
      release_year: new Date().getFullYear(),
      director: null,
      cinematographer: null,
      poster_url: null,
      runtime: input.runtime ?? null,
      overview: null,
      tmdb_vote_average: null,
      genres: [],
      cast_members: [],
    },
  };
}

const AXIS_CONFIG = [
  {
    key: 'cinematography' as const,
    label: 'Fotografía',
    barClass: 'bg-cyan-400/85',
    textClass: 'text-cyan-300',
  },
  {
    key: 'screenplay' as const,
    label: 'Guion',
    barClass: 'bg-amber-400/85',
    textClass: 'text-amber-300',
  },
  {
    key: 'sound' as const,
    label: 'Sonido',
    barClass: 'bg-zinc-300/80',
    textClass: 'text-zinc-200',
  },
  {
    key: 'direction' as const,
    label: 'Dirección',
    barClass: 'bg-sky-400/80',
    textClass: 'text-sky-300',
  },
  {
    key: 'pacing' as const,
    label: 'Ritmo',
    barClass: 'bg-emerald-400/80',
    textClass: 'text-emerald-300',
  },
];

const PANEL_SURFACE =
  'rounded-xl bg-[#090a0f] border border-white/10 border-t-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_32px_rgba(0,0,0,0.55)]';

const TOP_CARD_SURFACE =
  'relative h-full overflow-hidden rounded-xl bg-[#090a0f] border border-white/10 border-t-white/15 group-hover:border-white/25 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_12px_28px_rgba(0,0,0,0.6)] transition-colors flex flex-col justify-between';

function TechnicalTelemetryComponent({
  logs,
  onOpenVault,
  onAddYearMovie,
}: TechnicalTelemetryProps) {
  const [archiveModal, setArchiveModal] = useState<ArchiveModalState | null>(
    null
  );
  const [castFilter, setCastFilter] = useState<CastFilter>('ALL');

  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [localYearEntries, setLocalYearEntries] = useState<WatchLogEntry[]>([]);
  const [yearTitle, setYearTitle] = useState('');
  const [yearRating, setYearRating] = useState('7.5');
  const [yearFormat, setYearFormat] = useState<WatchFormat>('Smart TV');
  const [isSavingYear, setIsSavingYear] = useState(false);

  // Historial principal de la bóveda (excluye por completo las películas del año)
  const vaultLogs = useMemo(
    () => logs.filter((entry) => !isCurrentYearEntry(entry)),
    [logs]
  );

  // Películas vistas este año (separadas del historial de 665 rollos)
  const yearLogs = useMemo(() => {
    const externalYear = logs.filter((entry) => isCurrentYearEntry(entry));
    const existingIds = new Set(externalYear.map((item) => item.id));
    const merged = [
      ...externalYear,
      ...localYearEntries.filter((item) => !existingIds.has(item.id)),
    ];
    return merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [logs, localYearEntries]);

  const yearStats = useMemo(() => {
    const count = yearLogs.length;
    if (count === 0) {
      return {
        count: 0,
        avgScore: '—',
        items: [] as WatchLogEntry[],
      };
    }

    const totalScore = yearLogs.reduce(
      (acc, entry) => acc + getYearEntryScore(entry),
      0
    );

    return {
      count,
      avgScore: (totalScore / count).toFixed(2),
      items: yearLogs,
    };
  }, [yearLogs]);

  const stats = useMemo(() => {
    if (vaultLogs.length === 0) return null;

    const n = vaultLogs.length;

    const moviesWithRuntime: MovieWithRuntime[] = vaultLogs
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
    const latestMonth = vaultLogs[0]?.watched_at?.slice(0, 7) || '';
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

    vaultLogs.forEach((log) => {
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

    const featuredPosters = vaultLogs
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
  }, [vaultLogs, castFilter]);

  const openDecadeModal = (decade: string) => {
    const startYear = Number(decade.replace('s', ''));
    if (Number.isNaN(startYear)) return;
    const endYear = startYear + 9;

    const items = vaultLogs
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

  const handleCreateYearEntry = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = yearTitle.trim();
    const parsedRating = Number(yearRating);
    if (!cleanTitle || Number.isNaN(parsedRating)) return;

    const payload: YearMovieInput = {
      title: cleanTitle,
      rating: Math.min(10, Math.max(0, parsedRating)),
      watchedAt: new Date().toISOString().slice(0, 10),
      format: yearFormat,
    };

    setIsSavingYear(true);
    try {
      if (onAddYearMovie) {
        await onAddYearMovie(payload);
      } else {
        setLocalYearEntries((prev) => [
          buildLocalYearEntry(payload, prev.length),
          ...prev,
        ]);
      }
      setYearTitle('');
      setYearRating('7.5');
    } finally {
      setIsSavingYear(false);
    }
  };

  if (!stats) {
    return (
      <div className={`${PANEL_SURFACE} p-10 text-center`}>
        <Activity className="w-7 h-7 text-amber-400 mx-auto mb-3" />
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

  const featuredActorImage = stats.featuredCastPerson?.posters?.[0] || null;
  const currentYearLabel = new Date().getFullYear();

  return (
    <section className="space-y-6">
      {/* FILA 1: TARJETAS PRINCIPALES + TARJETA APARTE DE PELÍCULAS DEL AÑO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
        {/* 1. BÓVEDA ACTIVA (665 ROLLOS) */}
        <div className="group">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            whileHover={{ y: -2 }}
            onClick={onOpenVault}
            className={`${TOP_CARD_SURFACE} cursor-pointer`}
          >
            <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/20 group-hover:border-cyan-400/60 transition-colors" />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400 font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                    Bóveda Activa
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-zinc-300 bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded-md group-hover:border-cyan-400/40 group-hover:text-cyan-300 transition-colors">
                    VER TODAS
                  </span>
                </div>

                <p className="text-4xl font-bold text-white mt-2.5 tracking-tight tabular-nums leading-none">
                  {stats.totalMovies}
                </p>

                <p className="font-mono text-xs text-zinc-400 mt-2.5 tabular-nums">
                  <span className="text-cyan-300 font-semibold">
                    {stats.totalHours}h
                  </span>{' '}
                  totales · Prom.{' '}
                  <span className="text-zinc-200 font-semibold">
                    {stats.globalAvg}/10
                  </span>
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 text-cyan-300 shrink-0">
                <Film className="w-5 h-5" />
              </div>
            </div>

            {stats.featuredPosters.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/8 flex items-center gap-1.5">
                {stats.featuredPosters.map((url, idx) => (
                  <img
                    key={`${url}-${idx}`}
                    src={url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-7 h-10 rounded-sm object-cover border border-white/10 shrink-0"
                  />
                ))}
                <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Archivo
                </span>
              </div>
            )}
          </motion.div>
        </div>

        {/* 2. DIRECTOR MÁS VISTO */}
        <div className="group">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.03 }}
            whileHover={{ y: -2 }}
            onClick={() => {
              if (!stats.mostWatchedDirector) return;
              setArchiveModal({
                eyebrow: 'PELÍCULAS DEL DIRECTOR MÁS VISTO',
                title: stats.mostWatchedDirector.name,
                items: stats.mostWatchedDirector.logs,
              });
            }}
            className={`${TOP_CARD_SURFACE} cursor-pointer`}
          >
            <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />

            <div className="flex items-start gap-3.5">
              {stats.mostWatchedDirector?.bestPoster ? (
                <div className="relative shrink-0">
                  <img
                    src={stats.mostWatchedDirector.bestPoster}
                    alt={stats.mostWatchedDirector.bestMovie}
                    loading="lazy"
                    decoding="async"
                    className="w-15 h-22 rounded-lg object-cover border border-white/12"
                  />
                  <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-zinc-900 border border-amber-400/40 text-amber-300 font-mono text-[9px] font-bold tabular-nums">
                    {stats.mostWatchedDirector.count}x
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 text-amber-300 shrink-0">
                  <Clapperboard className="w-5 h-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400 font-bold truncate">
                    Director Top
                  </span>
                  {stats.mostWatchedDirector && (
                    <span className="font-mono text-[10px] font-semibold text-zinc-300 bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded-md group-hover:border-amber-400/40 group-hover:text-amber-300 transition-colors shrink-0 tabular-nums">
                      ({stats.mostWatchedDirector.count})
                    </span>
                  )}
                </div>

                <p
                  title={stats.mostWatchedDirector?.name || ''}
                  className="text-base font-bold text-white mt-1 tracking-tight leading-snug line-clamp-2"
                >
                  {stats.mostWatchedDirector?.name || 'Pendiente'}
                </p>

                <p className="font-mono text-xs text-amber-300 font-semibold mt-1 tabular-nums">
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
        <div className="group">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.06 }}
            whileHover={{ y: -2 }}
            onClick={() => {
              if (!stats.featuredCastPerson) return;
              setArchiveModal({
                eyebrow: castModalEyebrow,
                title: stats.featuredCastPerson.name,
                items: stats.featuredCastPerson.logs,
              });
            }}
            className={`${TOP_CARD_SURFACE} cursor-pointer`}
          >
            <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />

            <div className="flex items-start gap-3.5">
              {featuredActorImage ? (
                <div className="relative shrink-0">
                  <img
                    src={featuredActorImage}
                    alt={stats.featuredCastPerson?.name || 'Intérprete'}
                    loading="lazy"
                    decoding="async"
                    className="w-15 h-22 rounded-lg object-cover border border-white/12"
                  />
                  {stats.featuredCastPerson && (
                    <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded bg-zinc-900 border border-amber-400/40 text-amber-300 font-mono text-[9px] font-bold tabular-nums">
                      {stats.featuredCastPerson.count}x
                    </span>
                  )}
                </div>
              ) : (
                <div className="w-15 h-22 rounded-lg bg-white/[0.04] border border-white/10 text-zinc-200 flex items-center justify-center font-mono text-sm font-bold shrink-0">
                  {stats.featuredCastPerson ? (
                    getInitials(stats.featuredCastPerson.name)
                  ) : (
                    <UserCheck className="w-5 h-5" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400 font-bold">
                    {castTitleLabel}
                  </span>
                  <div
                    className="flex items-center gap-0.5 bg-black/60 p-0.5 rounded-md border border-white/10"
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
                        className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold transition cursor-pointer ${
                          castFilter === tab.id
                            ? 'bg-zinc-800 text-amber-300 border border-white/10'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p
                  title={stats.featuredCastPerson?.name || ''}
                  className="text-base font-bold text-white mt-1 tracking-tight leading-snug line-clamp-2"
                >
                  {stats.featuredCastPerson?.name || 'Sin coincidencias'}
                </p>

                <p className="font-mono text-xs text-amber-300 font-semibold mt-1 tabular-nums">
                  {stats.featuredCastPerson
                    ? `${stats.featuredCastPerson.count} películas · ★ ${stats.featuredCastPerson.avg}`
                    : 'Agrega más títulos'}
                </p>

                <p className="font-mono text-[11px] text-zinc-400 truncate mt-0.5">
                  {stats.featuredCastPerson
                    ? stats.featuredCastPerson.movies?.[0] || ''
                    : ''}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4. GÉNERO DOMINANTE */}
        <div className="group">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.31, delay: 0.09 }}
            whileHover={{ y: -2 }}
            className={TOP_CARD_SURFACE}
          >
            <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/20 group-hover:border-cyan-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/20 group-hover:border-cyan-400/60 transition-colors" />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Género Dominante
                </span>

                <p className="text-xl font-bold text-white mt-1.5 tracking-tight leading-snug truncate">
                  {stats.favoriteGenre?.name || 'Sin etiquetas'}
                </p>

                <p className="font-mono text-xs text-zinc-400 mt-2 tabular-nums">
                  <span className="text-amber-300 font-semibold">
                    {stats.favoriteGenre?.pct ?? 0}%
                  </span>{' '}
                  del archivo · ★ {stats.favoriteGenre?.avg ?? '—'}
                </p>

                <p className="font-mono text-[11px] text-zinc-500 mt-1 tabular-nums">
                  {stats.favoriteGenre?.count ?? 0} títulos etiquetados
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 text-amber-300 shrink-0">
                <Tags className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/8 space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400/85"
                  style={{
                    width: `${Math.min(100, stats.favoriteGenre?.pct ?? 0)}%`,
                  }}
                />
              </div>
              <div className="flex justify-between font-mono text-[9px] uppercase tracking-wider text-zinc-500 font-semibold tabular-nums">
                <span>Participación</span>
                <span>{stats.favoriteGenre?.pct ?? 0}%</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 5. PELÍCULAS DE ESTE AÑO (FUERA DE LOS 665 ROLLOS, CON PROMEDIO PROPIO) */}
        <div className="group">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.12 }}
            whileHover={{ y: -2 }}
            onClick={() => setYearModalOpen(true)}
            className={`${TOP_CARD_SURFACE} cursor-pointer`}
          >
            <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/20 group-hover:border-amber-400/60 transition-colors" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/20 group-hover:border-amber-400/60 transition-colors" />

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400 font-bold truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                    Películas de este año
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setYearModalOpen(true);
                    }}
                    className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-amber-300 bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded-md hover:border-amber-400/40 transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Añadir
                  </button>
                </div>

                <p className="text-4xl font-bold text-white mt-2.5 tracking-tight tabular-nums leading-none">
                  {yearStats.count}
                </p>

                <p className="font-mono text-xs text-zinc-400 mt-2.5 tabular-nums">
                  Prom. año:{' '}
                  <span className="text-amber-300 font-semibold">
                    {yearStats.avgScore === '—'
                      ? '—'
                      : `${yearStats.avgScore}/10`}
                  </span>
                </p>

                <p className="font-mono text-[11px] text-zinc-500 mt-1 truncate">
                  {yearStats.items[0]?.movies?.title ||
                    `Fuera de los ${stats.totalMovies} rollos`}
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 text-amber-300 shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between font-mono text-[10px] text-zinc-500 tabular-nums">
              <span>APARTE DE LA BÓVEDA</span>
              <span className="text-zinc-300">Ver lista</span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* FILA 2: CUADRÍCULA 2x2 DE DURACIÓN + RANKINGS + GÉNEROS, PAÍSES Y DÉCADAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Columna Izquierda: Cuadrícula 2x2 + Ejes Técnicos + Años */}
        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 flex flex-col justify-between space-y-5`}>
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                Radiografía de los {stats.totalMovies} Rollos
              </h3>
              <span className="font-mono text-[10px] text-cyan-300 font-semibold tabular-nums">
                {stats.totalHours}h
              </span>
            </div>

            {/* CUADRÍCULA 2x2 */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* 1. Película más larga */}
              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[100px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1">
                  <Hourglass className="w-3 h-3 shrink-0" /> Más Larga
                </p>
                {stats.longestMovie ? (
                  <>
                    <p
                      title={`${stats.longestMovie.movies?.title} (${stats.longestMovie.runtimeMinutes} min)`}
                      className="text-xs font-bold text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.longestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-amber-300 mt-1 tabular-nums">
                      {stats.longestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.longestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-500 mt-2">Sin datos</p>
                )}
              </div>

              {/* 2. Película más corta */}
              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[100px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-cyan-300 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" /> Más Corta
                </p>
                {stats.shortestMovie ? (
                  <>
                    <p
                      title={`${stats.shortestMovie.movies?.title} (${stats.shortestMovie.runtimeMinutes} min)`}
                      className="text-xs font-bold text-white line-clamp-2 mt-1 leading-snug"
                    >
                      {stats.shortestMovie.movies?.title}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-cyan-300 mt-1 tabular-nums">
                      {stats.shortestMovie.runtimeMinutes} min (
                      {formatMinutesLabel(stats.shortestMovie.runtimeMinutes)})
                    </p>
                  </>
                ) : (
                  <p className="font-mono text-xs text-zinc-500 mt-2">Sin datos</p>
                )}
              </div>

              {/* 3. Duración promedio */}
              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[82px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-cyan-400 shrink-0" /> Duración Prom.
                </p>
                <p className="text-lg font-bold text-white mt-1 tabular-nums">
                  {stats.avgRuntime > 0 ? `${stats.avgRuntime} min` : '—'}
                </p>
                <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {stats.totalHours}h en total
                </p>
              </div>

              {/* 4. Rewatch */}
              <div className="rounded-lg bg-white/[0.025] border border-white/8 p-3 flex flex-col justify-between min-h-[82px]">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <Repeat className="w-3 h-3 text-amber-400 shrink-0" /> Rewatch
                </p>
                <p className="text-lg font-bold text-white mt-1 tabular-nums">
                  {stats.rewatchPct}%
                </p>
                <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {stats.rewatchCount} revisionados
                </p>
              </div>
            </div>

            {/* Ejes técnicos */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
                <span>PROMEDIO POR EJE TÉCNICO</span>
                <span>
                  Top:{' '}
                  <strong className="text-cyan-300">
                    {stats.strongestAxis.label}
                  </strong>
                </span>
              </div>

              {stats.axisMetrics.map((axis) => (
                <div key={axis.key} className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-zinc-300">{axis.label}</span>
                    <span className={`font-semibold ${axis.textClass}`}>
                      {axis.avg.toFixed(2)} / 10
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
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

          <div className="pt-4 border-t border-white/8">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold mb-2.5 flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5 text-amber-400" /> Años de
              Estreno Más Frecuentes
            </p>
            <div className="grid grid-cols-4 gap-2">
              {stats.topReleaseYears.map((ry) => (
                <div
                  key={ry.year}
                  className="rounded-lg bg-white/[0.025] border border-white/8 px-2 py-2 text-center"
                >
                  <p className="font-mono text-xs font-bold text-white tabular-nums">
                    {ry.year}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400 tabular-nums">
                    {ry.count} pel.
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Columna Central: Ranking Directores + DoP + Elenco Más Repetido */}
        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 space-y-5`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm text-white tracking-tight">
                  Directores Destacados
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                Ponderado
              </span>
            </div>

            <div className="space-y-2">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/20 p-2.5 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {dir.bestPoster ? (
                      <img
                        src={dir.bestPoster}
                        alt={dir.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-13 rounded object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-13 rounded bg-zinc-900 flex items-center justify-center font-mono text-xs text-zinc-500 shrink-0">
                        0{i + 1}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        <span className="font-mono text-[11px] text-amber-300 mr-1.5 tabular-nums">
                          #{i + 1}
                        </span>
                        {dir.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dir.count} {dir.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dir.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-amber-300 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
                    {dir.avg}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm text-white tracking-tight">
                  Fotografía (DoP)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                Eje Foto
              </span>
            </div>

            <div className="space-y-2">
              {stats.topDops.map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/20 p-2 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dop.bestPoster && (
                      <img
                        src={dop.bestPoster}
                        alt={dop.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-11 rounded object-cover border border-white/10 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {dop.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                        {dop.count} {dop.count === 1 ? 'obra' : 'obras'} ·{' '}
                        {dop.bestMovie}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-cyan-300 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
                    {dop.avgPhoto}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-zinc-300" />
                Elenco Más Repetido
              </h3>
              <span className="font-mono text-[10px] text-zinc-500">
                Archivo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stats.topActors.map((actor) => {
                const portrait = actor.posters?.[0] || null;
                return (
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
                    className="flex items-center gap-2 rounded-lg bg-white/[0.02] border border-white/8 hover:border-white/25 hover:bg-white/[0.04] p-2 transition text-left cursor-pointer"
                  >
                    {portrait ? (
                      <img
                        src={portrait}
                        alt={actor.name}
                        loading="lazy"
                        decoding="async"
                        className="w-8 h-10 rounded object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-10 rounded bg-zinc-900 border border-white/10 flex items-center justify-center font-mono text-[10px] font-bold text-zinc-300 shrink-0">
                        {getInitials(actor.name)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">
                        {actor.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate tabular-nums">
                        <span className="text-amber-300">×{actor.count}</span> ·{' '}
                        {actor.movies[0]}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Columna Derecha: Géneros + Geografía + Décadas Interactivas */}
        <div className={`${PANEL_SURFACE} lg:col-span-4 p-5 space-y-5`}>
          {/* Géneros */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Tags className="w-4 h-4 text-amber-400" />
                Géneros Más Mirados
              </h3>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                Frecuencia
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.topGenres.map((g, i) => (
                <div key={g.name} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-zinc-200">{g.name}</span>
                    <span className="text-zinc-400">
                      {g.count} ({g.pct}%) ·{' '}
                      <span className="text-amber-300">★ {g.avg}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        i === 0 ? 'bg-amber-400/85' : 'bg-cyan-400/75'
                      }`}
                      style={{ width: `${Math.min(100, g.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Geografía de Países */}
          <div className="pt-4 border-t border-white/8 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white tracking-tight flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-cyan-400" />
                Geografía · Países (TMDB)
              </h3>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                % Bóveda
              </span>
            </div>

            {stats.topCountries.length > 0 ? (
              <div className="space-y-2">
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
                      className="w-full text-left rounded-lg bg-white/[0.02] hover:bg-white/[0.045] border border-white/8 hover:border-white/20 p-2 transition space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 font-mono text-[10px] font-bold text-cyan-300 shrink-0">
                            {country.code}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {country.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                          <span className="text-zinc-200 font-semibold">
                            {country.pct}%
                          </span>
                          <span className="text-zinc-500 text-[10px]">
                            ({country.count})
                          </span>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cyan-400/75"
                          style={{ width: `${proportionalWidth}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg bg-white/[0.02] border border-white/8 p-3 space-y-1">
                <p className="font-mono text-[11px] text-zinc-300 font-semibold">
                  Sin datos de país en las películas cargadas
                </p>
                <p className="font-mono text-[10px] text-zinc-500 leading-relaxed">
                  Guarda <span className="text-cyan-300">origin_country</span> o{' '}
                  <span className="text-cyan-300">production_countries</span> desde TMDB para activar el mapa de países.
                </p>
              </div>
            )}
          </div>

          {/* Décadas interactivas + Ritmo de registro */}
          <div className="pt-4 border-t border-white/8 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Décadas en tu Bóveda ({stats.decadeData.length})
                </p>
                <span className="font-mono text-[10px] text-zinc-500">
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
                      className="rounded-lg bg-white/[0.02] hover:bg-white/[0.05] border border-white/8 hover:border-white/25 p-2 flex flex-col items-center justify-between h-18 transition cursor-pointer"
                    >
                      <span className="font-mono text-[11px] font-bold text-white tabular-nums">
                        {d.count}
                      </span>
                      <div className="w-full h-6 flex items-end justify-center px-1">
                        <div
                          className={`w-full rounded-t-xs ${
                            idx % 2 === 0 ? 'bg-amber-400/80' : 'bg-cyan-400/75'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                        {d.decade}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-white/8">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 font-semibold">
                Ritmo de Registro
              </p>
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-white/[0.025] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este mes</span>
                  <span className="text-cyan-300 font-bold">
                    {stats.thisMonthCount}
                  </span>
                </div>
                <div className="rounded-lg bg-white/[0.025] border border-white/8 px-3 py-2 flex items-center justify-between">
                  <span className="text-zinc-400">Este año</span>
                  <span className="text-amber-300 font-bold">
                    {stats.thisYearCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL PELÍCULAS DE ESTE AÑO (PROMEDIO Y LISTA INDEPENDIENTES) */}
      {yearModalOpen && (
        <div
          onClick={() => setYearModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[82vh] rounded-xl bg-[#090a0f] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-amber-300 font-semibold">
                  REGISTRO INDEPENDIENTE · {currentYearLabel} · NO SUMA A LOS{' '}
                  {stats.totalMovies} ROLLOS
                </p>
                <h3 className="text-base font-bold text-white tracking-tight tabular-nums">
                  Películas de este año ({yearStats.count}) · Promedio:{' '}
                  <span className="text-amber-300">
                    {yearStats.avgScore === '—'
                      ? '—'
                      : `${yearStats.avgScore}/10`}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setYearModalOpen(false)}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateYearEntry}
              className="p-5 border-b border-white/8 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
            >
              <input
                type="text"
                required
                value={yearTitle}
                onChange={(e) => setYearTitle(e.target.value)}
                placeholder="Título de la película vista este año..."
                className="sm:col-span-6 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/50"
              />
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                required
                value={yearRating}
                onChange={(e) => setYearRating(e.target.value)}
                placeholder="Nota 0-10"
                className="sm:col-span-2 rounded-lg bg-black/50 border border-white/10 px-2.5 py-2 text-xs font-mono text-white tabular-nums focus:outline-none focus:border-amber-400/50"
              />
              <select
                value={yearFormat}
                onChange={(e) => setYearFormat(e.target.value as WatchFormat)}
                className="sm:col-span-2 rounded-lg bg-black/50 border border-white/10 px-2 py-2 text-xs font-mono text-zinc-200 focus:outline-none focus:border-amber-400/50"
              >
                <option value="Smart TV">Smart TV</option>
                <option value="Cine">Cine</option>
                <option value="PC">PC</option>
                <option value="Móvil">Móvil</option>
              </select>
              <button
                type="submit"
                disabled={isSavingYear}
                className="sm:col-span-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-50 border border-amber-400/35 px-3 py-2 font-mono text-xs font-bold text-amber-300 transition cursor-pointer"
              >
                {isSavingYear ? '...' : '+ Añadir'}
              </button>
            </form>

            <div className="p-5 overflow-y-auto space-y-2">
              {yearStats.items.length === 0 ? (
                <p className="font-mono text-xs text-zinc-500 text-center py-6">
                  Aún no has agregado películas en {currentYearLabel}.
                </p>
              ) : (
                yearStats.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/8 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {item.movies?.title}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 mt-0.5 tabular-nums">
                        {item.watched_at} · {item.format}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-300 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-md shrink-0 tabular-nums">
                      {getYearEntryScore(item).toFixed(1)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL UNIFICADO: DÉCADA / DIRECTOR / INTÉRPRETE / PAÍS */}
      {archiveModal && (
        <div
          onClick={() => setArchiveModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[82vh] rounded-xl bg-[#090a0f] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-amber-300 font-semibold">
                  {archiveModal.eyebrow}
                </p>
                <h3 className="text-base font-bold text-white tracking-tight tabular-nums">
                  {archiveModal.title} · {archiveModal.items.length}{' '}
                  {archiveModal.items.length === 1 ? 'película' : 'películas'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setArchiveModal(null)}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {archiveModal.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg bg-white/[0.02] border border-white/8 p-2.5"
                >
                  {item.movies?.poster_url ? (
                    <img
                      src={item.movies.poster_url}
                      alt={item.movies.title}
                      loading="lazy"
                      decoding="async"
                      className="w-10 h-15 rounded object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-15 rounded bg-zinc-900 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                      SIN IMG
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">
                      {item.movies?.title}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                      {item.movies?.release_year} · {item.movies?.director}
                    </p>
                  </div>

                  <span className="font-mono text-xs font-bold text-amber-300 bg-white/[0.04] border border-white/10 px-2 py-1 rounded-md shrink-0 tabular-nums">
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