'use client';

import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  Cell,
} from 'recharts';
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
  TrendingUp,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onOpenVault?: () => void;
}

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
    let cinemaCount = 0;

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
      if (log.format === 'Cine') cinemaCount += 1;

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

    const radarData = [
      {
        axis: 'Fotografía',
        global: Number((avgAxes.cinematography / n).toFixed(2)),
        selected: selectedLog ? selectedLog.cinematography : 0,
      },
      {
        axis: 'Guion',
        global: Number((avgAxes.screenplay / n).toFixed(2)),
        selected: selectedLog ? selectedLog.screenplay : 0,
      },
      {
        axis: 'Sonido',
        global: Number((avgAxes.sound / n).toFixed(2)),
        selected: selectedLog ? selectedLog.sound : 0,
      },
      {
        axis: 'Dirección',
        global: Number((avgAxes.direction / n).toFixed(2)),
        selected: selectedLog ? selectedLog.direction : 0,
      },
      {
        axis: 'Ritmo',
        global: Number((avgAxes.pacing / n).toFixed(2)),
        selected: selectedLog ? selectedLog.pacing : 0,
      },
    ];

    const strongestAxis = [...radarData].sort((a, b) => b.global - a.global)[0];

    const topDirectors = Array.from(directorMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avg: Number((val.totalScore / val.count).toFixed(2)),
        bestMovie: val.bestMovie,
      }))
      .sort((a, b) => b.avg - a.avg || b.count - a.count)
      .slice(0, 5);

    const favoriteDirector = topDirectors[0] || null;

    const topDops = Array.from(dopMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avgPhoto: Number((val.totalCinematography / val.count).toFixed(2)),
        bestMovie: val.bestMovie,
      }))
      .sort((a, b) => b.avgPhoto - a.avgPhoto || b.count - a.count)
      .slice(0, 4);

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
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade.localeCompare(b.decade));

    const monthlyTrend = Array.from(monthMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const formatData = Array.from(formatMap.entries()).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / n) * 100),
    }));

    return {
      totalMovies: n,
      totalHours,
      globalAvg,
      cinemaPct: Math.round((cinemaCount / n) * 100),
      strongestAxis,
      favoriteDirector,
      favoriteGenre,
      actorOfTheMonth,
      latestMonth,
      radarData,
      topDirectors,
      topDops,
      topGenres,
      topActors,
      decadeData,
      monthlyTrend,
      formatData,
    };
  }, [logs, selectedLog]);

  if (!stats) {
    return (
      <div className="rounded-3xl border border-white/10 bg-zinc-950/80 backdrop-blur-xl p-10 text-center">
        <Activity className="w-8 h-8 text-amber-400 mx-auto mb-3 animate-pulse" />
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Sin rollos cargados · Registra tu primera película para encender la cabina de telemetría
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* FILA 1: 4 TARJETAS DESTACADAS DE IDENTIDAD CINÉFILA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          whileHover={{ y: -3 }}
          onClick={onOpenVault}
          className="group relative overflow-hidden rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 hover:border-cyan-400/60 p-4.5 transition-colors cursor-pointer"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-cyan-500/10 blur-2xl" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Bóveda Activa
                </p>
                <span className="font-mono text-[9px] text-cyan-400 group-hover:translate-x-0.5 transition-transform">
                  ABRIR ▸
                </span>
              </div>
              <p className="text-2xl font-black text-white mt-1">
                {stats.totalMovies}{' '}
                <span className="text-xs font-mono font-normal text-zinc-400">
                  rollos · {stats.totalHours}h
                </span>
              </p>
              <p className="font-mono text-[10px] text-cyan-300 mt-1">
                Índice global: {stats.globalAvg}/10 · {stats.strongestAxis.axis}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
              <Film className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 hover:border-amber-400/40 p-4.5 transition-colors"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-amber-500/10 blur-2xl" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Director Favorito
              </p>
              <p className="text-lg font-black text-white mt-1 truncate">
                {stats.favoriteDirector?.name || 'Pendiente'}
              </p>
              <p className="font-mono text-[10px] text-amber-300 mt-1 truncate">
                {stats.favoriteDirector
                  ? `Nota ${stats.favoriteDirector.avg}/10 · ${stats.favoriteDirector.bestMovie}`
                  : 'Registra más obras'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
              <Clapperboard className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 hover:border-rose-400/40 p-4.5 transition-colors"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-rose-500/10 blur-2xl" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Actor del Mes ({stats.latestMonth || 'Actual'})
              </p>
              <p className="text-lg font-black text-white mt-1 truncate">
                {stats.actorOfTheMonth?.name || 'Sin datos de elenco'}
              </p>
              <p className="font-mono text-[10px] text-rose-300 mt-1 truncate">
                {stats.actorOfTheMonth
                  ? `${stats.actorOfTheMonth.count} aparición(es) · ${stats.actorOfTheMonth.movies[0]}`
                  : 'Registra una película nueva'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 hover:border-emerald-400/40 p-4.5 transition-colors"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-emerald-500/10 blur-2xl" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Género Dominante
              </p>
              <p className="text-lg font-black text-white mt-1 truncate">
                {stats.favoriteGenre?.name || 'Sin etiquetas'}
              </p>
              <p className="font-mono text-[10px] text-emerald-300 mt-1 truncate">
                {stats.favoriteGenre
                  ? `${stats.favoriteGenre.pct}% de tus visionados · Prom. ${stats.favoriteGenre.avg}`
                  : 'Se extrae automático de TMDB'}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0">
              <Tags className="w-5 h-5" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* FILA 2: RADAR DE ADN + RANKING DIRECTORES/DoP + GÉNEROS Y ELENCO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Radar de ADN Técnico
              </h3>
              <p className="font-mono text-[10px] text-zinc-400 truncate max-w-[230px]">
                {selectedLog
                  ? `${selectedLog.movies.title} vs. Bóveda`
                  : 'Promedio técnico en 5 ejes'}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 font-mono text-[9px]">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> BÓVEDA
              </span>
              {selectedLog && (
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> ACTIVA
                </span>
              )}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                cx="50%"
                cy="50%"
                outerRadius="68%"
                margin={{ top: 16, right: 28, bottom: 16, left: 28 }}
                data={stats.radarData}
              >
                <PolarGrid stroke="#27272a" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: '#e4e4e7', fontSize: 11, fontFamily: 'monospace' }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 10]}
                  tickCount={4}
                  tick={{ fill: '#71717a', fontSize: 9 }}
                />
                <Radar
                  name="Promedio Bóveda"
                  dataKey="global"
                  stroke="#22d3ee"
                  fill="#22d3ee"
                  fillOpacity={0.22}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                {selectedLog && (
                  <Radar
                    name={selectedLog.movies.title}
                    dataKey="selected"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.28}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                )}
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09090b',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase text-zinc-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Pulso Mensual
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                Obras / Mes
              </span>
            </div>
            <div className="h-[65px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.monthlyTrend}>
                  <defs>
                    <linearGradient id="pulseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" hide />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      fontSize: '10px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    fill="url(#pulseGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm text-white">
                Ranking de Directores
              </h3>
            </div>
            <div className="space-y-2">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/60 border border-white/5 hover:border-amber-400/30 px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      <span className="font-mono text-[10px] text-amber-400 mr-1.5">
                        0{i + 1}
                      </span>
                      {dir.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate">
                      {dir.count} {dir.count === 1 ? 'obra' : 'obras'} · {dir.bestMovie}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-lg shrink-0">
                    {dir.avg}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 mb-3">
              <Camera className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-sm text-white">
                Directores de Fotografía (DoP)
              </h3>
            </div>
            <div className="space-y-2">
              {stats.topDops.slice(0, 3).map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/60 border border-white/5 hover:border-cyan-400/30 px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {dop.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate">
                      {dop.bestMovie}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 rounded-lg shrink-0">
                    {dop.avgPhoto}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Tags className="w-4 h-4 text-emerald-400" />
                Géneros Más Mirados
              </h3>
              <span className="font-mono text-[10px] text-zinc-500">FRECUENCIA</span>
            </div>
            {stats.topGenres.length > 0 ? (
              <div className="space-y-2.5">
                {stats.topGenres.map((g) => (
                  <div key={g.name} className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-zinc-200 font-semibold">{g.name}</span>
                      <span className="text-zinc-400">
                        {g.count} ({g.pct}%) · ★ {g.avg}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-emerald-400 via-cyan-400 to-amber-400"
                        style={{ width: `${g.pct}%` }}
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

          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-rose-400" />
                Elenco Destacado
              </h3>
              <span className="font-mono text-[9px] text-rose-300">
                {stats.latestMonth}
              </span>
            </div>
            {stats.topActors.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {stats.topActors.map((actor) => (
                  <span
                    key={actor.name}
                    title={`Películas: ${actor.movies.join(', ')}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/70 border border-white/10 hover:border-rose-400/40 font-mono text-[10px] text-zinc-200 transition"
                  >
                    <span>{actor.name}</span>
                    <span className="text-rose-300 font-bold">×{actor.count}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="font-mono text-[10px] text-zinc-500">
                Aparecerá al registrar películas con elenco de TMDB.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-4 items-center">
            <div>
              <p className="font-mono text-[10px] uppercase text-zinc-400 mb-2">
                Décadas
              </p>
              <div className="h-[75px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.decadeData}>
                    <XAxis
                      dataKey="decade"
                      tick={{ fill: '#a1a1aa', fontSize: 9, fontFamily: 'monospace' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {stats.decadeData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={idx % 2 === 0 ? '#f59e0b' : '#22d3ee'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase text-zinc-400 mb-2 flex items-center gap-1">
                <MonitorPlay className="w-3 h-3 text-amber-400" /> Pantallas
              </p>
              <div className="space-y-1.5 font-mono text-[10px]">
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