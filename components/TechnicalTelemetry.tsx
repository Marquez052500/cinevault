'use client';

import { useMemo } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { WatchLogEntry, getTechnicalScore } from '@/types/vault';
import {
  Film,
  Clock,
  Award,
  Repeat,
  Camera,
  Clapperboard,
  MonitorPlay,
  Activity,
} from 'lucide-react';

interface TechnicalTelemetryProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
}

export default function TechnicalTelemetry({
  logs,
  selectedLog,
}: TechnicalTelemetryProps) {
  const stats = useMemo(() => {
    if (logs.length === 0) {
      return null;
    }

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
    let rewatchCount = 0;
    let cinemaCount = 0;

    const directorMap = new Map<
      string,
      { count: number; totalScore: number; bestMovie: string; bestScore: number }
    >();
    const dopMap = new Map<
      string,
      { count: number; totalCinematography: number; bestMovie: string }
    >();
    const decadeMap = new Map<string, number>();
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

      if (log.rewatch) rewatchCount += 1;
      if (log.format === 'Cine') cinemaCount += 1;

      formatMap.set(log.format, (formatMap.get(log.format) || 0) + 1);

      const year = log.movies?.release_year;
      if (year) {
        const decade = `${Math.floor(year / 10) * 10}s`;
        decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
      }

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

    const topDops = Array.from(dopMap.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        avgPhoto: Number((val.totalCinematography / val.count).toFixed(2)),
        bestMovie: val.bestMovie,
      }))
      .sort((a, b) => b.avgPhoto - a.avgPhoto || b.count - a.count)
      .slice(0, 5);

    const decadeData = Array.from(decadeMap.entries())
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade.localeCompare(b.decade));

    const formatData = Array.from(formatMap.entries()).map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / n) * 100),
    }));

    return {
      totalMovies: n,
      totalHours,
      globalAvg,
      rewatchPct: Math.round((rewatchCount / n) * 100),
      cinemaPct: Math.round((cinemaCount / n) * 100),
      strongestAxis,
      radarData,
      topDirectors,
      topDops,
      decadeData,
      formatData,
    };
  }, [logs, selectedLog]);

  if (!stats) {
    return (
      <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-8 text-center">
        <Activity className="w-8 h-8 text-amber-400 mx-auto mb-3 opacity-80" />
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
          Sin registros técnicos aún · Registra tu primera película para activar la telemetría
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#090a0f] border border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Rollos Analizados
            </p>
            <p className="text-2xl font-black text-white mt-1">
              {stats.totalMovies}
            </p>
            <p className="font-mono text-[10px] text-cyan-300 mt-0.5">
              {stats.cinemaPct}% en sala de cine
            </p>
          </div>
          <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            <Film className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#090a0f] border border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Metraje Proyectado
            </p>
            <p className="text-2xl font-black text-white mt-1">
              {stats.totalHours}h
            </p>
            <p className="font-mono text-[10px] text-amber-300 mt-0.5">
              Tiempo neto de pantalla
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#090a0f] border border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Índice Técnico Global
            </p>
            <p className="text-2xl font-black text-white mt-1">
              {stats.globalAvg}
              <span className="text-xs font-mono text-zinc-500"> / 10</span>
            </p>
            <p className="font-mono text-[10px] text-emerald-300 mt-0.5">
              Pilar top: {stats.strongestAxis.axis} ({stats.strongestAxis.global})
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#090a0f] border border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Tasa de Revisionado
            </p>
            <p className="text-2xl font-black text-white mt-1">
              {stats.rewatchPct}%
            </p>
            <p className="font-mono text-[10px] text-rose-300 mt-0.5">
              Obras re-analizadas
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
            <Repeat className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#090a0f] border border-white/10 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h3 className="font-bold text-sm text-white">
                Radar de ADN Cinematográfico
              </h3>
              <p className="font-mono text-[10px] text-zinc-400">
                {selectedLog
                  ? `Comparando: ${selectedLog.movies.title} vs. Promedio Bóveda`
                  : 'Promedio técnico acumulado en 5 pilares'}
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

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="74%" data={stats.radarData}>
                <PolarGrid stroke="#27272a" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: '#d4d4d8', fontSize: 11, fontFamily: 'monospace' }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 10]}
                  tick={{ fill: '#71717a', fontSize: 9 }}
                />
                <Radar
                  name="Promedio Bóveda"
                  dataKey="global"
                  stroke="#22d3ee"
                  fill="#22d3ee"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                {selectedLog && (
                  <Radar
                    name={selectedLog.movies.title}
                    dataKey="selected"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.28}
                    strokeWidth={2}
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
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#090a0f] border border-white/10 p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Clapperboard className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm text-white">
                Top Directores (Índice Técnico)
              </h3>
            </div>
            <div className="space-y-2.5">
              {stats.topDirectors.map((dir, i) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/60 border border-white/5 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      <span className="font-mono text-[10px] text-amber-400 mr-1.5">
                        0{i + 1}
                      </span>
                      {dir.name}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate">
                      {dir.count} {dir.count === 1 ? 'obra' : 'obras'} · Top:{' '}
                      {dir.bestMovie}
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
                Top Directores de Fotografía (DoP)
              </h3>
            </div>
            <div className="space-y-2">
              {stats.topDops.slice(0, 3).map((dop) => (
                <div
                  key={dop.name}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/60 border border-white/5 px-3 py-2"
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

        <div className="lg:col-span-3 rounded-2xl bg-[#090a0f] border border-white/10 p-5 flex flex-col justify-between space-y-5">
          <div>
            <h3 className="font-bold text-sm text-white mb-1">
              Archivo por Década
            </h3>
            <p className="font-mono text-[10px] text-zinc-400 mb-3">
              Distribución histórica de visionado
            </p>
            <div className="h-[135px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.decadeData}>
                  <XAxis
                    dataKey="decade"
                    tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    contentStyle={{
                      backgroundColor: '#09090b',
                      borderColor: 'rgba(255,255,255,0.15)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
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

          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 mb-3">
              <MonitorPlay className="w-4 h-4 text-rose-400" />
              <h3 className="font-bold text-sm text-white">
                Medio de Exhibición
              </h3>
            </div>
            <div className="space-y-2.5">
              {stats.formatData.map((fmt) => (
                <div key={fmt.name} className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-zinc-300">{fmt.name}</span>
                    <span className="text-zinc-400">
                      {fmt.count} ({fmt.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-amber-400 to-rose-500 transition-all duration-500"
                      style={{ width: `${fmt.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}