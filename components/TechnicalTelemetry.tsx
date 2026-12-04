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
  Sliders,
  TrendingUp,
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
    badgeClass: 'text-cyan-300',
  },
  {
    key: 'screenplay' as const,
    label: 'Guion',
    barClass: 'bg-amber-400',
    badgeClass: 'text-amber-300',
  },
  {
    key: 'sound' as const,
    label: 'Sonido',
    barClass: 'bg-rose-400',
    badgeClass: 'text-rose-300',
  },
  {
    key: 'direction' as const,
    label: 'Dirección',
    barClass: 'bg-violet-400',
    badgeClass: 'text-violet-300',
  },
  {
    key: 'pacing' as const,
    label: 'Ritmo',
    barClass: 'bg-emerald-400',
    badgeClass: 'text-emerald-300',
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
      { count: number; totalScore: number; bestMovie: string; bestScore: number }
    >();
    const dopMap = new Map<
      string,
      { count: number; totalCinematography: number; bestMovie: string }
    >();
    const genreMap = new Map<string, { count: number; totalScore: number }>();
    const actorMonthMap = new Map<
      string,
      { count: number; totalScore: number; movies: string[] }
    >();
    const actorGlobalMap = new Map<
      string,
      { count: number; totalScore: number; movies: string[] }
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

      const cast = log.movies?.cast_members || [];
      const isLatestMonth = ym === latestMonth;
      cast.forEach((actor) => {
        const prevG = actorGlobalMap.get(actor) || {
          count: 0,
          totalScore: 0,
          movies: [],
        };
        actorGlobalMap.set(actor, {
          count: prevG.count + 1,
          totalScore: prevG.totalScore + score,
          movies: prevG.movies.includes(log.movies.title)
            ? prevG.movies
            : [...prevG.movies, log.movies.title],
        });

        if (isLatestMonth) {
          const prevM = actorMonthMap.get(actor) || {
            count: 0,
            totalScore: 0,
            movies: [],
          };
          actorMonthMap.set(actor, {
            count: prevM.count + 1,
            totalScore: prevM.totalScore + score,
            movies: prevM.movies.includes(log.movies.title)
              ? prevM.movies
              : [...prevM.movies, log.movies.title],
          });
        }
      });

      const dir = log.movies?.director;
      if (dir && dir !== 'Desconocido') {
        const prev = directorMap.get(dir) || {
          count: 0,
          totalScore: 0,
          bestMovie: log.movies.title,
          bestScore: score,
        };
        directorMap.set(dir, {
          count: prev.count + 1,
          totalScore: prev.totalScore + score,
          bestMovie: score >= prev.bestScore ? log.movies.title : prev.bestMovie,
          bestScore: Math.max(prev.bestScore, score),
        });
      }

      const dop = log.movies?.cinematographer;
      if (dop && dop !== 'No acreditado') {
        const prev = dopMap.get(dop) || {
          count: 0,
          totalCinematography: 0,
          bestMovie: log.movies.title,
        };
        dopMap.set(dop, {
          count: prev.count + 1,
          totalCinematography: prev.totalCinematography + log.cinematography,
          bestMovie: log.movies.title,
        });
      }
    });

    const n = logs.length;
    const globalAvg = (sumGlobal / n).toFixed(2);

    const axisComparison = AXIS_CONFIG.map((cfg) => {
      const vaultAvg = Number((avgAxes[cfg.key] / n).toFixed(2));
      const activeScore = selectedLog ? selectedLog[cfg.key] : null;
      return {
        ...cfg,
        vaultAvg,
        activeScore,
      };
    });

    const strongestAxis = [...axisComparison].sort(
      (a, b) => b.vaultAvg - a.vaultAvg
    )[0];

    // Puntaje ponderado para que directores con más recorrido no queden tapados por un solo 9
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
      }))
      .sort((a, b) => b.count - a.count || b.avg - a.avg)
      .slice(0, 4);

    const actorOfTheMonth = topActors[0] || null;

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, count]) => ({
        decade,
        count,
        pct: Math.max(8, Math.round((count / n) * 100)),
      }))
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
      favoriteDirector,
      favoriteGenre,
      actorOfTheMonth,
      latestMonth,
      axisComparison,
      topDirectors,
      topDops,
      topGenres,
      topActors,
      decadeData,
      maxDecadeCount,
      monthlyTrend,
      maxMonthCount,
      formatData,
    };
  }, [logs, selectedLog]);

  if (!stats) {
    return (
      <div className="rounded-3xl border border-amber-400/20 bg-[#07080e]/90 p-10 text-center">
        <Activity className="w-8 h-8 text-amber-400 mx-auto mb-3 animate-pulse" />
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Sin rollos cargados · Registra tu primera película para encender la cabina de telemetría
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* FILA 1: 4 TARJETAS MASTER DE IDENTIDAD CINÉFILA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          whileHover={{ y: -3 }}
          onClick={onOpenVault}
          className="group relative overflow-hidden rounded-2xl bg-linear-to-b from-[#0c111d] to-[#07080e] border border-cyan-400/25 hover:border-cyan-400/70 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-cyan-400 via-sky-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-300/90 font-semibold">
                  Bóveda Activa
                </p>
                <span className="font-mono text-[10px] text-cyan-300 group-hover:translate-x-0.5 transition-transform">
                  ABRIR ▸
                </span>
              </div>
              <p className="text-3xl font-black text-white mt-1.5 tracking-tight tabular-nums">
                {stats.totalMovies}{' '}
                <span className="text-xs font-mono font-medium text-zinc-400">
                  rollos · {stats.totalHours}h
                </span>
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 tabular-nums">
                Índice{' '}
                <span className="text-cyan-300 font-bold">{stats.globalAvg}/10</span>{' '}
                · {stats.strongestAxis.label}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-400/12 border border-cyan-400/30 text-cyan-300 shrink-0">
              <Film className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.04 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#141009] to-[#07080e] border border-amber-400/25 hover:border-amber-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-amber-400 via-orange-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-300/90 font-semibold">
                Director Principal
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug truncate">
                {stats.favoriteDirector?.name || 'Pendiente'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate tabular-nums">
                {stats.favoriteDirector ? (
                  <>
                    <span className="text-amber-300 font-bold">
                      {stats.favoriteDirector.avg}/10
                    </span>{' '}
                    ({stats.favoriteDirector.count} obras) ·{' '}
                    {stats.favoriteDirector.bestMovie}
                  </>
                ) : (
                  'Registra más obras'
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 shrink-0">
              <Clapperboard className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.08 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#160b12] to-[#07080e] border border-rose-400/25 hover:border-rose-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-rose-400 via-pink-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-rose-300/90 font-semibold">
                Actor del Mes · {stats.latestMonth || 'Actual'}
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug truncate">
                {stats.actorOfTheMonth?.name || 'Sin datos de elenco'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate">
                {stats.actorOfTheMonth ? (
                  <>
                    <span className="text-rose-300 font-bold">
                      {stats.actorOfTheMonth.count}x
                    </span>{' '}
                    · {stats.actorOfTheMonth.movies[0]}
                  </>
                ) : (
                  'Registra una película nueva'
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-400/12 border border-rose-400/30 text-rose-300 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#091512] to-[#07080e] border border-emerald-400/25 hover:border-emerald-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-emerald-400 via-teal-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300/90 font-semibold">
                Género Dominante
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug truncate">
                {stats.favoriteGenre?.name || 'Sin etiquetas'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate tabular-nums">
                {stats.favoriteGenre ? (
                  <>
                    <span className="text-emerald-300 font-bold">
                      {stats.favoriteGenre.pct}%
                    </span>{' '}
                    del archivo · ★ {stats.favoriteGenre.avg}
                  </>
                ) : (
                  'Se extrae automático de TMDB'
                )}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-400/12 border border-emerald-400/30 text-emerald-300 shrink-0">
              <Tags className="w-5 h-5" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* FILA 2: PERFIL TÉCNICO COMPARATIVO + RANKING DIRECTORES/DoP + GÉNEROS Y ELENCO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: Perfil Técnico en 5 Ejes (Sin Radar) + Pulso Mensual */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080e]/95 border border-white/12 p-5 flex flex-col justify-between shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
                  Balance Técnico de Bóveda
                </h3>
                <p className="font-mono text-[10px] text-zinc-400 mt-0.5 truncate">
                  {selectedLog
                    ? `Bóveda vs. ${selectedLog.movies.title}`
                    : `Promedio en ${stats.totalMovies} películas`}
                </p>
              </div>

              <div className="flex items-center gap-2.5 font-mono text-[9px] shrink-0">
                <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                  <span className="w-2 h-2 rounded-xs bg-cyan-400" /> BÓVEDA
                </span>
                {selectedLog && (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                    <span className="w-2 h-2 rounded-xs bg-amber-400" /> ACTIVA
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              {stats.axisComparison.map((axis) => (
                <div key={axis.key} className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-zinc-200 font-semibold">
                      {axis.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-300 font-bold">
                        {axis.vaultAvg.toFixed(1)}
                      </span>
                      {axis.activeScore !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-400/15 border border-amber-400/35 text-amber-300 font-extrabold text-[10px]">
                          {axis.activeScore}/10
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Barra base de la bóveda */}
                  <div className="relative h-2 w-full rounded-full bg-zinc-900 overflow-hidden border border-white/5">
                    <div
                      className={`h-full rounded-full ${axis.barClass} opacity-85 transition-all duration-300`}
                      style={{ width: `${Math.min(100, axis.vaultAvg * 10)}%` }}
                    />
                  </div>

                  {/* Marcador de la película activa cuando hay una seleccionada */}
                  {axis.activeScore !== null && (
                    <div className="relative h-1 w-full rounded-full bg-white/[0.04] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, axis.activeScore * 10)}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pulso Mensual Limpio */}
          <div className="pt-4 mt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-300 flex items-center gap-1.5 font-semibold">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Ritmo Mensual
              </span>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                Últimos {stats.monthlyTrend.length} meses
              </span>
            </div>

            <div className="grid grid-cols-8 gap-1.5 items-end h-16 pt-2">
              {stats.monthlyTrend.map((m) => {
                const heightPct = Math.max(
                  14,
                  Math.round((m.count / stats.maxMonthCount) * 100)
                );
                return (
                  <div
                    key={m.month}
                    title={`${m.month}: ${m.count} películas (Prom. ${m.avg})`}
                    className="flex flex-col items-center gap-1 h-full justify-end group"
                  >
                    <div
                      className="w-full rounded-t-md bg-cyan-400/75 group-hover:bg-amber-400 transition-colors"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="font-mono text-[8px] text-zinc-500 truncate w-full text-center">
                      {m.month.slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Columna Central: Ranking Directores + DoP */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080e]/95 border border-white/12 p-5 space-y-5 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-extrabold text-sm text-white tracking-tight">
                  Ranking de Directores
                </h3>
              </div>
              <span className="font-mono text-[9px] text-zinc-400 uppercase">
                PONDERADO
              </span>
            </div>
            <div className="space-y-2">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-white/[0.025] border border-white/8 hover:border-amber-400/35 px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      <span className="font-mono text-[10px] text-amber-400 mr-1.5 tabular-nums">
                        0{i + 1}
                      </span>
                      {dir.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                      {dir.count} {dir.count === 1 ? 'obra' : 'obras'} ·{' '}
                      {dir.bestMovie}
                    </p>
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
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-white/[0.025] border border-white/8 hover:border-cyan-400/35 px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {dop.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                      {dop.count} {dop.count === 1 ? 'obra' : 'obras'} ·{' '}
                      {dop.bestMovie}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-cyan-300 bg-cyan-400/12 border border-cyan-400/30 px-2.5 py-1 rounded-lg shrink-0 tabular-nums">
                    {dop.avgPhoto}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Columna Derecha: Géneros + Elenco + Décadas y Pantallas */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080e]/95 border border-white/12 p-5 space-y-5 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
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
            {stats.topGenres.length > 0 ? (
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
            ) : (
              <p className="font-mono text-[10px] text-zinc-500">
                Registra películas nuevas para mapear tus géneros favoritos.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-rose-400" />
                Elenco Destacado
              </h3>
              <span className="font-mono text-[10px] text-rose-300 tabular-nums">
                {stats.latestMonth}
              </span>
            </div>
            {stats.topActors.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {stats.topActors.map((actor) => (
                  <span
                    key={actor.name}
                    title={`Películas: ${actor.movies.join(', ')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.03] border border-white/10 hover:border-rose-400/40 font-mono text-[10px] text-zinc-200 transition"
                  >
                    <span className="font-medium">{actor.name}</span>
                    <span className="text-rose-300 font-extrabold tabular-nums">
                      ×{actor.count}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="font-mono text-[10px] text-zinc-500">
                Aparecerá al registrar películas con elenco de TMDB.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 font-semibold">
                Décadas
              </p>
              <div className="grid grid-cols-6 gap-1 items-end h-16">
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