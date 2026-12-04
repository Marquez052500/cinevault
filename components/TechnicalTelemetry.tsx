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

const RADAR_ANGLE_TICK = {
  fill: '#f4f4f5',
  fontSize: 11,
  fontWeight: 600,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

const RADAR_RADIUS_TICK = {
  fill: '#a1a1aa',
  fontSize: 9,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

const STUDIO_TOOLTIP_STYLE = {
  backgroundColor: '#07080e',
  borderColor: 'rgba(251, 191, 36, 0.28)',
  borderRadius: '12px',
  color: '#f4f4f5',
  fontSize: '11px',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
};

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
        {/* KPI 1: Volumen & Metraje */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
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
                Índice <span className="text-cyan-300 font-bold">{stats.globalAvg}/10</span> · {stats.strongestAxis.axis}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-400/12 border border-cyan-400/30 text-cyan-300 shrink-0">
              <Film className="w-5 h-5" />
            </div>
          </div>
        </motion.div>

        {/* KPI 2: Director Favorito */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.04 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#141009] to-[#07080e] border border-amber-400/25 hover:border-amber-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-amber-400 via-orange-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-amber-300/90 font-semibold">
                Director Favorito
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug">
                {stats.favoriteDirector?.name || 'Pendiente'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate">
                {stats.favoriteDirector ? (
                  <>
                    <span className="text-amber-300 font-bold">{stats.favoriteDirector.avg}/10</span> · {stats.favoriteDirector.bestMovie}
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

        {/* KPI 3: Actor del Mes */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#160b12] to-[#07080e] border border-rose-400/25 hover:border-rose-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-rose-400 via-pink-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-rose-300/90 font-semibold">
                Actor del Mes · {stats.latestMonth || 'Actual'}
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug">
                {stats.actorOfTheMonth?.name || 'Sin datos de elenco'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate">
                {stats.actorOfTheMonth ? (
                  <>
                    <span className="text-rose-300 font-bold">{stats.actorOfTheMonth.count}x</span> · {stats.actorOfTheMonth.movies[0]}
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

        {/* KPI 4: Género Dominante */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12 }}
          whileHover={{ y: -3 }}
          className="relative overflow-hidden rounded-2xl bg-linear-to-b from-[#091512] to-[#07080e] border border-emerald-400/25 hover:border-emerald-400/60 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-emerald-400 via-teal-400 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300/90 font-semibold">
                Género Dominante
              </p>
              <p className="text-xl font-extrabold text-white mt-1.5 tracking-tight leading-snug">
                {stats.favoriteGenre?.name || 'Sin etiquetas'}
              </p>
              <p className="font-mono text-[11px] text-zinc-300 mt-1.5 truncate tabular-nums">
                {stats.favoriteGenre ? (
                  <>
                    <span className="text-emerald-300 font-bold">{stats.favoriteGenre.pct}%</span> del archivo · ★ {stats.favoriteGenre.avg}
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

      {/* FILA 2: RADAR DE ADN + RANKING DIRECTORES/DoP + GÉNEROS Y ELENCO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: Radar + Pulso Mensual */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080e]/95 border border-white/12 p-5 flex flex-col justify-between shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-white tracking-tight flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                Radar de ADN Técnico
              </h3>
              <p className="font-mono text-[10px] text-zinc-400 mt-0.5 truncate">
                {selectedLog
                  ? `${selectedLog.movies.title} vs. Bóveda`
                  : 'Promedio técnico en 5 ejes'}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 font-mono text-[9px] shrink-0">
              <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> BÓVEDA
              </span>
              {selectedLog && (
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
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
                <PolarGrid stroke="rgba(255,255,255,0.12)" />
                <PolarAngleAxis dataKey="axis" tick={RADAR_ANGLE_TICK} />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 10]}
                  tickCount={4}
                  tick={RADAR_RADIUS_TICK}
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
                <Tooltip contentStyle={STUDIO_TOOLTIP_STYLE} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3.5 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-300 flex items-center gap-1.5 font-semibold">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Pulso Mensual
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                Obras / Mes
              </span>
            </div>
            <div className="h-[68px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.monthlyTrend}>
                  <defs>
                    <linearGradient id="pulseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" hide />
                  <Tooltip contentStyle={STUDIO_TOOLTIP_STYLE} />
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
              <span className="font-mono text-[9px] text-zinc-400 uppercase">TOP 5</span>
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
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">
                      {dir.count} {dir.count === 1 ? 'obra' : 'obras'} · {dir.bestMovie}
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
                  Directores de Fotografía (DoP)
                </h3>
              </div>
              <span className="font-mono text-[9px] text-zinc-400 uppercase">FOTO</span>
            </div>
            <div className="space-y-2">
              {stats.topDops.slice(0, 3).map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-white/[0.025] border border-white/8 hover:border-cyan-400/35 px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {dop.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">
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
              <span className="font-mono text-[9px] text-zinc-400 uppercase">FRECUENCIA</span>
            </div>
            {stats.topGenres.length > 0 ? (
              <div className="space-y-2.5">
                {stats.topGenres.map((g) => (
                  <div key={g.name} className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px] tabular-nums">
                      <span className="text-zinc-100 font-semibold">{g.name}</span>
                      <span className="text-zinc-400">
                        {g.count} ({g.pct}%) · <span className="text-amber-300">★ {g.avg}</span>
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
                    <span className="text-rose-300 font-extrabold tabular-nums">×{actor.count}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="font-mono text-[10px] text-zinc-500">
                Aparecerá al registrar películas con elenco de TMDB.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 items-center">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 font-semibold">
                Décadas
              </p>
              <div className="h-[76px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.decadeData}>
                    <XAxis
                      dataKey="decade"
                      tick={{ fill: '#d4d4d8', fontSize: 9, fontFamily: 'monospace' }}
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