'use client';

import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { WatchLogEntry, getTechnicalScore } from '@/types/vault';
import {
  Film,
  Award,
  Camera,
  Clapperboard,
  MonitorPlay,
  Activity,
  UserCheck,
  Tags,
  Sparkles,
  Calendar,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onOpenVault?: () => void;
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
  selectedLog,
  onOpenVault,
}: TechnicalTelemetryProps) {
  const stats = useMemo(() => {
    if (logs.length === 0) return null;

    const totalMinutes = logs.reduce(
      (acc, item) => acc + (item.movies?.runtime || 0),
      0
    );
    const totalHours = (totalMinutes / 60).toFixed(1);

    const avgAxes = {
      cinematography: 0,
      screenplay: 0,
      sound: 0,
      direction: 0,
      pacing: 0,
    };

    let sumGlobal = 0;
    const latestMonth = logs[0]?.watched_at?.slice(0, 7) || '';

    const directorMap = new Map<
      string,
      {
        count: number;
        totalScore: number;
        bestMovie: string;
        bestPoster: string | null;
        bestScore: number;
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
    const actorMonthMap = new Map<
      string,
      { count: number; totalScore: number; movies: string[]; posters: (string | null)[] }
    >();
    const actorGlobalMap = new Map<
      string,
      { count: number; totalScore: number; movies: string[]; posters: (string | null)[] }
    >();
    const decadeMap = new Map<string, number>();
    const monthMap = new Map<
      string,
      { month: string; count: number; avg: number; sum: number }
    >();
    const formatMap = new Map<string, number>([
      ['Cine', 0],
      ['Smart TV', 0],
      ['PC', 0],
      ['Móvil', 0],
    ]);

    logs.forEach((log) => {
      avgAxes.cinematography += log.cinematography;
      avgAxes.screenplay += log.screenplay;
      avgAxes.sound += log.sound;
      avgAxes.direction += log.direction;
      avgAxes.pacing += log.pacing;

      const score = getTechnicalScore(log);
      sumGlobal += score;

      formatMap.set(log.format, (formatMap.get(log.format) || 0) + 1);

      const ym = log.watched_at?.slice(0, 7);
      if (ym) {
        const prevM = monthMap.get(ym) || { month: ym, count: 0, avg: 0, sum: 0 };
        const nextCount = prevM.count + 1;
        const nextSum = prevM.sum + score;
        monthMap.set(ym, {
          month: ym,
          count: nextCount,
          sum: nextSum,
          avg: Number((nextSum / nextCount).toFixed(2)),
        });
      }

      const year = log.movies?.release_year;
      if (year) {
        const decade = `${Math.floor(year / 10) * 10}s`;
        decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
      }

      const genres = log.movies?.genres || [];
      genres.forEach((g) => {
        const prevG = genreMap.get(g) || { count: 0, totalScore: 0 };
        genreMap.set(g, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
        });
      });

      const poster = log.movies?.poster_url || null;
      const cast = log.movies?.cast_members || [];
      const isLatestMonth = ym === latestMonth;

      cast.forEach((actor) => {
        const prevG = actorGlobalMap.get(actor) || {
          count: 0,
          totalScore: 0,
          movies: [],
          posters: [],
        };
        const alreadyInGlobal = prevG.movies.includes(log.movies.title);
        actorGlobalMap.set(actor, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
          movies: alreadyInGlobal ? prevG.movies : [...prevG.movies, log.movies.title],
          posters:
            !alreadyInGlobal && poster ? [...prevG.posters, poster] : prevG.posters,
        });

        if (isLatestMonth) {
          const prevM = actorMonthMap.get(actor) || {
            count: 0,
            totalScore: 0,
            movies: [],
            posters: [],
          };
          const alreadyInMonth = prevM.movies.includes(log.movies.title);
          actorMonthMap.set(actor, {
            count: prevM.count + 1,
            totalScore: prevM.totalScore + score,
            movies: alreadyInMonth ? prevM.movies : [...prevM.movies, log.movies.title],
            posters:
              !alreadyInMonth && poster ? [...prevM.posters, poster] : prevM.posters,
          });
        }
      });

      const dir = log.movies?.director;
      if (dir && dir !== 'Desconocido') {
        const prev = directorMap.get(dir) || {
          count: 0,
          totalScore: 0,
          bestMovie: log.movies.title,
          bestPoster: poster,
          bestScore: score,
        };
        const isBetter = score >= prev.bestScore;
        directorMap.set(dir, {
          count: prev.count + 1,
          totalScore: prev.totalScore + score,
          bestMovie: isBetter ? log.movies.title : prev.bestMovie,
          bestPoster: isBetter ? poster || prev.bestPoster : prev.bestPoster,
          bestScore: Math.max(prev.bestScore, score),
        });
      }

      const dop = log.movies?.cinematographer;
      if (dop && dop !== 'No acreditado') {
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

    const n = logs.length;
    const globalAvg = (sumGlobal / n).toFixed(2);

    const spotlightLog = selectedLog || logs[0] || null;

    const axisComparison = AXIS_CONFIG.map((cfg) => {
      const vaultAvg = Number((avgAxes[cfg.key] / n).toFixed(2));
      const activeScore = spotlightLog ? spotlightLog[cfg.key] : null;
      return {
        ...cfg,
        vaultAvg,
        activeScore,
      };
    });

    const strongestAxis = [...axisComparison].sort(
      (a, b) => b.vaultAvg - a.vaultAvg
    )[0];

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

    const favoriteDirector = topDirectors[0] || null;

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

    const actorSource = actorMonthMap.size > 0 ? actorMonthMap : actorGlobalMap;
    const topActors = Array.from(actorSource.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avg: Number((val.totalScore / val.count).toFixed(2)),
        movies: val.movies,
        posters: val.posters,
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 4);

    const actorOfTheMonth = topActors[0] || null;

    const featuredPosters = logs
      .map((l) => l.movies?.poster_url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 6);

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade.localeCompare(b.decade))
      .slice(-6);

    const maxDecadeCount = Math.max(...decadeData.map((d) => d.count), 1);

    const monthlyTrend = Array.from(monthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8);

    const maxMonthCount = Math.max(...monthlyTrend.map((m) => m.count), 1);

    const formatData = Array.from(formatMap.entries()).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / n) * 100),
    }));

    return {
      totalMovies: n,
      totalHours,
      globalAvg,
      strongestAxis,
      spotlightLog,
      favoriteDirector,
      favoriteGenre,
      actorOfTheMonth,
      latestMonth,
      axisComparison,
      topDirectors,
      topDops,
      topGenres,
      topActors,
      featuredPosters,
      decadeData,
      maxDecadeCount,
      monthlyTrend,
      maxMonthCount,
      formatData,
    };
  }, [logs, selectedLog]);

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

  return (
    <section className="space-y-6">
      {/* FILA 1: 4 TARJETAS EDITORIALES CON MINIATURA DE PÓSTER */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Bóveda Activa con tira de pósteres */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          whileHover={{ y: -3 }}
          onClick={onOpenVault}
          className="group relative overflow-hidden rounded-2xl bg-linear-to-br from-[#0c1320] via-[#080a10] to-[#06070b] border border-cyan-400/30 hover:border-cyan-400/75 p-4.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-300 font-bold">
                  Bóveda Activa
                </p>
                <span className="font-mono text-[10px] text-cyan-300 group-hover:translate-x-0.5 transition-transform">
                  ABRIR ▸
                </span>
              </div>
              <p className="text-3xl font-black text-white mt-1 tracking-tight tabular-nums leading-none">
                {stats.totalMovies}{' '}
                <span className="text-xs font-mono font-normal text-zinc-400">
                  rollos · {stats.totalHours}h
                </span>
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-2 tabular-nums">
                Promedio{' '}
                <span className="text-cyan-300 font-extrabold">
                  {stats.globalAvg}/10
                </span>{' '}
                · {stats.strongestAxis.label}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-400/12 border border-cyan-400/30 text-cyan-300 shrink-0">
              <Film className="w-5 h-5" />
            </div>
          </div>

          {stats.featuredPosters.length > 0 && (
            <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center gap-1.5">
              {stats.featuredPosters.slice(0, 5).map((url, idx) => (
                <img
                  key={`${url}-${idx}`}
                  src={url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-7 h-10 rounded-md object-cover border border-white/15 shrink-0"
                />
              ))}
              <span className="ml-auto font-mono text-[9px] text-zinc-400">
                Archivo vivo
              </span>
            </div>
          )}
        </motion.div>

        {/* KPI 2: Director Principal con póster de su mejor obra */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.04 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#181209] via-[#09090d] to-[#06070b] border border-amber-400/30 hover:border-amber-400/70 p-4.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all"
        >
          <div className="flex items-start gap-3.5">
            {stats.favoriteDirector?.bestPoster ? (
              <img
                src={stats.favoriteDirector.bestPoster}
                alt={stats.favoriteDirector.bestMovie}
                loading="lazy"
                decoding="async"
                className="w-14 h-20 rounded-lg object-cover border border-amber-400/40 shrink-0 shadow-md"
              />
            ) : (
              <div className="p-2.5 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 shrink-0">
                <Clapperboard className="w-5 h-5" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold">
                Director Principal
              </p>
              <p className="text-lg font-black text-white mt-1 tracking-tight leading-snug truncate">
                {stats.favoriteDirector?.name || 'Pendiente'}
              </p>
              <p className="font-mono text-[11px] text-amber-300 font-bold mt-1 tabular-nums">
                {stats.favoriteDirector
                  ? `${stats.favoriteDirector.avg}/10 · ${stats.favoriteDirector.count} obras`
                  : 'Registra más obras'}
              </p>
              <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">
                {stats.favoriteDirector?.bestMovie || ''}
              </p>
            </div>
          </div>
        </motion.div>

        {/* KPI 3: Actor del Mes con póster */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.08 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#190b13] via-[#09090d] to-[#06070b] border border-rose-400/30 hover:border-rose-400/70 p-4.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all"
        >
          <div className="flex items-start gap-3.5">
            {stats.actorOfTheMonth?.posters?.[0] ? (
              <img
                src={stats.actorOfTheMonth.posters[0]!}
                alt={stats.actorOfTheMonth.name}
                loading="lazy"
                decoding="async"
                className="w-14 h-20 rounded-lg object-cover border border-rose-400/40 shrink-0 shadow-md"
              />
            ) : (
              <div className="p-2.5 rounded-xl bg-rose-400/12 border border-rose-400/30 text-rose-300 shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-rose-300 font-bold">
                Actor · {stats.latestMonth || 'Actual'}
              </p>
              <p className="text-lg font-black text-white mt-1 tracking-tight leading-snug truncate">
                {stats.actorOfTheMonth?.name || 'Sin datos de elenco'}
              </p>
              <p className="font-mono text-[11px] text-rose-300 font-bold mt-1 tabular-nums">
                {stats.actorOfTheMonth
                  ? `${stats.actorOfTheMonth.count} apariciones`
                  : 'Registra una película nueva'}
              </p>
              <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">
                {stats.actorOfTheMonth?.movies?.[0] || ''}
              </p>
            </div>
          </div>
        </motion.div>

        {/* KPI 4: Género Dominante */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#0a1713] via-[#09090d] to-[#06070b] border border-emerald-400/30 hover:border-emerald-400/70 p-4.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300 font-bold">
                Género Dominante
              </p>
              <p className="text-2xl font-black text-white mt-1 tracking-tight leading-snug truncate">
                {stats.favoriteGenre?.name || 'Sin etiquetas'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-2 tabular-nums">
                <span className="text-emerald-300 font-extrabold">
                  {stats.favoriteGenre?.pct ?? 0}%
                </span>{' '}
                del catálogo · ★ {stats.favoriteGenre?.avg ?? '—'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-400/12 border border-emerald-400/30 text-emerald-300 shrink-0">
              <Tags className="w-5 h-5" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* FILA 2: FICHA TÉCNICA CON PÓSTER ACTIVO + RANKING VISUAL + GÉNEROS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: Tarjeta Cinematográfica de Película Activa vs. Promedio */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-5 flex flex-col justify-between shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Perfil Técnico de Obra
              </span>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                Bóveda vs. Activa
              </span>
            </div>

            {stats.spotlightLog && (
              <div className="flex items-center gap-3.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                {stats.spotlightLog.movies?.poster_url && (
                  <img
                    src={stats.spotlightLog.movies.poster_url}
                    alt={stats.spotlightLog.movies.title}
                    loading="lazy"
                    decoding="async"
                    className="w-14 h-20 rounded-lg object-cover border border-amber-400/40 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-white tracking-tight truncate">
                    {stats.spotlightLog.movies?.title}
                  </p>
                  <p className="font-mono text-[10px] text-cyan-300 truncate mt-0.5">
                    {stats.spotlightLog.movies?.release_year} ·{' '}
                    {stats.spotlightLog.movies?.director}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-zinc-500" />
                      {stats.spotlightLog.watched_at}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 font-bold">
                      {getTechnicalScore(stats.spotlightLog)}/10
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3 pt-1">
              {stats.axisComparison.map((axis) => (
                <div key={axis.key} className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-zinc-200 font-semibold">
                      {axis.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-400 text-[10px]">
                        Prom {axis.vaultAvg.toFixed(1)}
                      </span>
                      {axis.activeScore !== null && (
                        <span
                          className={`font-extrabold ${axis.textClass}`}
                        >
                          {axis.activeScore}/10
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${axis.barClass} transition-all duration-300`}
                      style={{
                        width: `${Math.min(
                          100,
                          ((axis.activeScore ?? axis.vaultAvg) / 10) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Actividad por Mes
              </span>
              <span className="font-mono text-[10px] text-cyan-300 tabular-nums">
                Últimos {stats.monthlyTrend.length} meses
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 items-end h-14">
              {stats.monthlyTrend.map((m) => {
                const heightPct = Math.max(
                  15,
                  Math.round((m.count / stats.maxMonthCount) * 100)
                );
                return (
                  <div
                    key={m.month}
                    title={`${m.month}: ${m.count} rollos`}
                    className="flex flex-col items-center gap-1 h-full justify-end"
                  >
                    <div
                      className="w-full rounded-t-sm bg-cyan-400/80"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="font-mono text-[8px] text-zinc-500">
                      {m.month.slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Columna Central: Ranking de Directores y DoP con Pósteres */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-5 space-y-5 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-extrabold text-sm text-white tracking-tight">
                  Directores Destacados
                </h3>
              </div>
              <span className="font-mono text-[9px] text-zinc-400 uppercase">
                PONDERADO
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] border border-white/8 hover:border-amber-400/35 p-2 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dir.bestPoster ? (
                      <img
                        src={dir.bestPoster}
                        alt={dir.bestMovie}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-12 rounded-md object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-12 rounded-md bg-zinc-900 flex items-center justify-center font-mono text-[10px] text-zinc-500 shrink-0">
                        0{i + 1}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        <span className="font-mono text-[10px] text-amber-400 mr-1.5 tabular-nums">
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
              <span className="font-mono text-[9px] text-zinc-400 uppercase">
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
                        className="w-8 h-11 rounded-md object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {dop.name}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">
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
        </div>

        {/* Columna Derecha: Géneros + Elenco con Pósteres + Décadas/Pantallas */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-white/12 p-5 space-y-5 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <Tags className="w-4 h-4 text-emerald-400" />
                Géneros Más Mirados
              </h3>
              <span className="font-mono text-[9px] text-zinc-400 uppercase">
                FRECUENCIA
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.topGenres.map((g) => (
                <div key={g.name} className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px] tabular-nums">
                    <span className="text-zinc-100 font-semibold">{g.name}</span>
                    <span className="text-zinc-400">
                      {g.count} ({g.pct}%) ·{' '}
                      <span className="text-amber-300">★ {g.avg}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-emerald-400 via-cyan-400 to-amber-400"
                      style={{ width: `${Math.min(100, g.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-rose-400" />
                Elenco del Periodo
              </h3>
              <span className="font-mono text-[10px] text-rose-300 tabular-nums">
                {stats.latestMonth}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stats.topActors.map((actor) => (
                <div
                  key={actor.name}
                  title={`Películas: ${actor.movies.join(', ')}`}
                  className="flex items-center gap-2 rounded-xl bg-white/[0.025] border border-white/8 hover:border-rose-400/35 p-1.5 transition"
                >
                  {actor.posters?.[0] && (
                    <img
                      src={actor.posters[0]!}
                      alt={actor.name}
                      loading="lazy"
                      decoding="async"
                      className="w-7 h-10 rounded object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-white truncate">
                      {actor.name}
                    </p>
                    <p className="font-mono text-[9px] text-rose-300 font-bold tabular-nums">
                      ×{actor.count} · {actor.movies[0]}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 font-semibold">
                Décadas
              </p>
              <div className="grid grid-cols-6 gap-1 items-end h-14">
                {stats.decadeData.map((d, idx) => {
                  const barHeight = Math.max(
                    15,
                    Math.round((d.count / stats.maxDecadeCount) * 100)
                  );
                  return (
                    <div
                      key={d.decade}
                      title={`${d.decade}: ${d.count} películas`}
                      className="flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <div
                        className={`w-full rounded-t-sm ${
                          idx % 2 === 0 ? 'bg-amber-400/85' : 'bg-cyan-400/85'
                        }`}
                        style={{ height: `${barHeight}%` }}
                      />
                      <span className="font-mono text-[8px] text-zinc-400">
                        {d.decade.slice(0, 3)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1 font-semibold">
                <MonitorPlay className="w-3 h-3 text-amber-400" /> Pantallas
              </p>
              <div className="space-y-1.5 font-mono text-[10px] tabular-nums">
                {stats.formatData.map((f) => (
                  <div key={f.name} className="flex justify-between text-zinc-300">
                    <span>{f.name}</span>
                    <span className="text-amber-300 font-bold">{f.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const TechnicalTelemetry = memo(TechnicalTelemetryComponent);
export default TechnicalTelemetry;