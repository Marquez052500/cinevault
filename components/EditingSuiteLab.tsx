'use client';

import { memo, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { WatchLogEntry, getDisplayScore } from '@/types/vault';
import { cinemaAudio } from '@/lib/cinemaAudio';
import {
  Radar,
  SplitSquareHorizontal,
  Flame,
  Network,
  SlidersHorizontal,
  Sparkles,
  Clock,
  Camera,
  Award,
  X,
} from 'lucide-react';

interface EditingSuiteLabProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onSelectLog: (id: string) => void;
}

const AXES = [
  { key: 'cinematography' as const, label: 'Fotografía', short: 'FOTO', color: '#22d3ee' },
  { key: 'screenplay' as const, label: 'Guion', short: 'GUION', color: '#fbbf24' },
  { key: 'sound' as const, label: 'Sonido', short: 'SONIDO', color: '#fb7185' },
  { key: 'direction' as const, label: 'Dirección', short: 'DIR', color: '#c084fc' },
  { key: 'pacing' as const, label: 'Ritmo', short: 'RITMO', color: '#34d399' },
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildPolygonPoints(values: number[], cx: number, cy: number, maxRadius: number) {
  return values
    .map((val, idx) => {
      const angle = (360 / values.length) * idx;
      const r = (Math.max(0, Math.min(10, val)) / 10) * maxRadius;
      const pt = polarToCartesian(cx, cy, r, angle);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

function EditingSuiteLabComponent({
  logs,
  selectedLog,
  onSelectLog,
}: EditingSuiteLabProps) {
  const [movieAId, setMovieAId] = useState<string>('');
  const [movieBId, setMovieBId] = useState<string>('');
  const [selectedEra, setSelectedEra] = useState<string>('ALL');
  const [collabModal, setCollabModal] = useState<{
    title: string;
    subtitle: string;
    items: WatchLogEntry[];
  } | null>(null);

  useEffect(() => {
    if (logs.length === 0) return;
    setMovieAId((prev) =>
      prev && logs.some((l) => l.id === prev) ? prev : selectedLog?.id || logs[0].id
    );
    setMovieBId((prev) => {
      if (prev && logs.some((l) => l.id === prev)) return prev;
      return logs[1]?.id || logs[0].id;
    });
  }, [logs, selectedLog]);

  // 1. Promedios globales para el Radar
  const vaultAverages = useMemo(() => {
    if (logs.length === 0) return [0, 0, 0, 0, 0];
    const sums = [0, 0, 0, 0, 0];
    logs.forEach((l) => {
      sums[0] += l.cinematography;
      sums[1] += l.screenplay;
      sums[2] += l.sound;
      sums[3] += l.direction;
      sums[4] += l.pacing;
    });
    return sums.map((s) => Number((s / logs.length).toFixed(2)));
  }, [logs]);

  const activeValues = useMemo(() => {
    if (!selectedLog) return [0, 0, 0, 0, 0];
    return [
      selectedLog.cinematography,
      selectedLog.screenplay,
      selectedLog.sound,
      selectedLog.direction,
      selectedLog.pacing,
    ];
  }, [selectedLog]);

  // 2. Películas A y B para el Split-Screen
  const movieA = useMemo(
    () => logs.find((l) => l.id === movieAId) || logs[0] || null,
    [logs, movieAId]
  );
  const movieB = useMemo(
    () => logs.find((l) => l.id === movieBId) || logs[1] || logs[0] || null,
    [logs, movieBId]
  );

  // 3. Heatmap de actividad (últimas 16 semanas = 112 días)
  const heatmapData = useMemo(() => {
    const countsByDay = new Map<string, number>();
    logs.forEach((l) => {
      if (!l.watched_at) return;
      const day = l.watched_at.slice(0, 10);
      countsByDay.set(day, (countsByDay.get(day) || 0) + 1);
    });

    const today = new Date();
    const totalDays = 16 * 7;
    const days: { date: string; count: number }[] = [];

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      days.push({ date: iso, count: countsByDay.get(iso) || 0 });
    }

    const weeks: { date: string; count: number }[][] = [];
    for (let w = 0; w < 16; w++) {
      weeks.push(days.slice(w * 7, w * 7 + 7));
    }

    const activeDaysCount = days.filter((d) => d.count > 0).length;
    return { weeks, activeDaysCount };
  }, [logs]);

  // 4. Matriz de colaboraciones (Director + DoP y Director + Actor)
  const collaborations = useMemo(() => {
    const dirDopMap = new Map<
      string,
      { director: string; partner: string; role: string; items: WatchLogEntry[] }
    >();

    logs.forEach((log) => {
      const dir = log.movies?.director;
      const dop = log.movies?.cinematographer;
      if (
        dir &&
        dir !== 'Desconocido' &&
        dop &&
        dop !== 'No acreditado' &&
        dop !== 'Desconocido'
      ) {
        const key = `DOP::${dir}::${dop}`;
        const prev = dirDopMap.get(key) || {
          director: dir,
          partner: dop,
          role: 'DoP',
          items: [],
        };
        prev.items.push(log);
        dirDopMap.set(key, prev);
      }

      const cast = log.movies?.cast_members?.slice(0, 3) || [];
      cast.forEach((actor) => {
        if (!dir || dir === 'Desconocido') return;
        const key = `ACT::${dir}::${actor}`;
        const prev = dirDopMap.get(key) || {
          director: dir,
          partner: actor,
          role: 'Elenco',
          items: [],
        };
        prev.items.push(log);
        dirDopMap.set(key, prev);
      });
    });

    return Array.from(dirDopMap.values())
      .filter((c) => c.items.length >= 2)
      .sort((a, b) => b.items.length - a.items.length)
      .slice(0, 6);
  }, [logs]);

  // 5. Scrubber / Timeline de Décadas
  const eraStats = useMemo(() => {
    const eras = ['ALL', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'];
    return eras.map((era) => {
      if (era === 'ALL') {
        const avg =
          logs.length > 0
            ? (
                logs.reduce((acc, l) => acc + getDisplayScore(l), 0) / logs.length
              ).toFixed(2)
            : '0.00';
        return { era, count: logs.length, avg, topMovies: logs.slice(0, 4) };
      }
      const start = Number(era.replace('s', ''));
      const filtered = logs
        .filter((l) => {
          const y = l.movies?.release_year;
          return typeof y === 'number' && y >= start && y <= start + 9;
        })
        .sort((a, b) => getDisplayScore(b) - getDisplayScore(a));
      const avg =
        filtered.length > 0
          ? (
              filtered.reduce((acc, l) => acc + getDisplayScore(l), 0) /
              filtered.length
            ).toFixed(2)
          : '—';
      return { era, count: filtered.length, avg, topMovies: filtered.slice(0, 4) };
    });
  }, [logs]);

  const activeEraData = useMemo(
    () => eraStats.find((e) => e.era === selectedEra) || eraStats[0],
    [eraStats, selectedEra]
  );

  if (logs.length === 0) return null;

  const cx = 135;
  const cy = 125;
  const maxR = 82;

  return (
    <section className="space-y-6">
      {/* Encabezado de Sección */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-300 font-black">
            ● MÓDULO AVANZADO DE ANÁLISIS
          </span>
          <h2 className="text-lg font-black text-white tracking-tight">
            Laboratorio de Montaje & Telemetría Profunda
          </h2>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          Radar · Split-Screen A/B · Heatmap · Duplas · Línea de Tiempo
        </span>
      </div>

      {/* FILA A: RADAR TÉCNICO + HEATMAP + DUPLAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 1. RADAR POLIGONAL DE 5 EJES */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-cyan-400/25 p-5 flex flex-col justify-between shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
              <Radar className="w-4 h-4 text-cyan-400" />
              Radar Técnico vs. Bóveda
            </h3>
            <span className="font-mono text-[10px] text-amber-300 font-bold truncate max-w-[140px]">
              {selectedLog?.movies?.title || 'Selecciona rollo'}
            </span>
          </div>

          <div className="my-2 flex items-center justify-center">
            <svg viewBox="0 0 270 250" className="w-full max-w-[270px] h-auto overflow-visible">
              {/* Anillos concéntricos */}
              {[2, 4, 6, 8, 10].map((level) => (
                <polygon
                  key={level}
                  points={buildPolygonPoints(
                    [level, level, level, level, level],
                    cx,
                    cy,
                    maxR
                  )}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                />
              ))}

              {/* Líneas radiales */}
              {AXES.map((axis, idx) => {
                const angle = (360 / AXES.length) * idx;
                const outer = polarToCartesian(cx, cy, maxR, angle);
                const labelPt = polarToCartesian(cx, cy, maxR + 22, angle);
                return (
                  <g key={axis.key}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="1"
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={axis.color}
                      fontSize="9"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {axis.short}
                    </text>
                  </g>
                );
              })}

              {/* Polígono Promedio Global Bóveda */}
              <polygon
                points={buildPolygonPoints(vaultAverages, cx, cy, maxR)}
                fill="rgba(34, 211, 238, 0.14)"
                stroke="#22d3ee"
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />

              {/* Polígono Película Seleccionada */}
              {selectedLog && (
                <polygon
                  points={buildPolygonPoints(activeValues, cx, cy, maxR)}
                  fill="rgba(251, 191, 36, 0.24)"
                  stroke="#fbbf24"
                  strokeWidth="2.2"
                />
              )}
            </svg>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400/50 border border-amber-300" />
              Rollo Activo
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-300 font-bold">
              <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400/30 border border-dashed border-cyan-300" />
              Promedio ({logs.length})
            </span>
          </div>
        </div>

        {/* 2. HEATMAP DE VISIONADO (16 SEMANAS) */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-emerald-400/25 p-5 flex flex-col justify-between shadow-[0_14px_36px_rgba(0,0,0,0.55)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-emerald-400" />
              Mapa de Calor · Proyecciones
            </h3>
            <span className="font-mono text-[10px] text-emerald-300 font-bold">
              16 SEMANAS
            </span>
          </div>

          <div className="overflow-x-auto py-1">
            <div className="grid grid-flow-col auto-cols-fr gap-1.5 min-w-[260px]">
              {heatmapData.weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((day) => {
                    const intensity =
                      day.count === 0
                        ? 'bg-zinc-900/90 border-white/5'
                        : day.count === 1
                        ? 'bg-emerald-500/35 border-emerald-400/40'
                        : day.count === 2
                        ? 'bg-emerald-400/70 border-emerald-300/70'
                        : 'bg-amber-400 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.6)]';
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} ${
                          day.count === 1 ? 'película' : 'películas'
                        }`}
                        className={`aspect-square rounded-[4px] border transition-transform hover:scale-125 ${intensity}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10 font-mono text-[10px] text-zinc-400">
            <span>
              <strong className="text-emerald-300">{heatmapData.activeDaysCount}</strong>{' '}
              días con sesión
            </span>
            <div className="flex items-center gap-1">
              <span>Menos</span>
              <span className="w-2.5 h-2.5 rounded-[2px] bg-zinc-900 border border-white/10" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/35" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400/70" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-400" />
              <span>Más</span>
            </div>
          </div>
        </div>

        {/* 3. MATRIZ DE COLABORACIONES (DIRECTOR ↔ DOP / ELENCO) */}
        <div className="lg:col-span-4 rounded-2xl bg-[#07080d] border border-rose-400/25 p-5 flex flex-col justify-between shadow-[0_14px_36px_rgba(0,0,0,0.55)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
              <Network className="w-4 h-4 text-rose-400" />
              Duplas Cinematográficas
            </h3>
            <span className="font-mono text-[10px] text-rose-300 font-bold">
              SINERGIA
            </span>
          </div>

          {collaborations.length > 0 ? (
            <div className="space-y-2">
              {collaborations.map((c) => (
                <button
                  key={`${c.role}-${c.director}-${c.partner}`}
                  type="button"
                  onClick={() => {
                    cinemaAudio.playSprocketTick();
                    setCollabModal({
                      title: `${c.director} + ${c.partner}`,
                      subtitle: `COLABORACIÓN (${c.role.toUpperCase()})`,
                      items: c.items,
                    });
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl bg-white/[0.025] hover:bg-rose-400/10 border border-white/8 hover:border-rose-400/40 px-3 py-2 text-left transition cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-white truncate">
                      {c.director}{' '}
                      <span className="text-rose-400 font-mono">×</span> {c.partner}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400 truncate">
                      {c.items.map((i) => i.movies?.title).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-white/8 font-mono text-[9px] text-zinc-300">
                      {c.role}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-rose-400/15 border border-rose-400/35 font-mono text-[11px] font-black text-rose-300">
                      {c.items.length}x
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="font-mono text-xs text-zinc-400 py-8 text-center">
              Registra más obras de tus directores favoritos para detectar duplas recurrentes.
            </p>
          )}
        </div>
      </div>

      {/* FILA B: COMPARADOR SPLIT-SCREEN A / B + SCRUBBER DE ERAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COMPARADOR SPLIT-SCREEN A / B */}
        <div className="lg:col-span-7 rounded-2xl bg-[#07080d] border border-amber-400/25 p-5 space-y-4 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
              <SplitSquareHorizontal className="w-4 h-4 text-amber-400" />
              Comparador Split-Screen A / B
            </h3>
            <span className="font-mono text-[10px] text-amber-300 font-bold">
              CARA A CARA TÉCNICO
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={movieA?.id || ''}
              onChange={(e) => setMovieAId(e.target.value)}
              className="w-full rounded-xl bg-black/80 border border-amber-400/35 px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-amber-300"
            >
              {logs.map((l) => (
                <option key={l.id} value={l.id}>
                  A · {l.movies?.title} ({l.movies?.release_year})
                </option>
              ))}
            </select>

            <select
              value={movieB?.id || ''}
              onChange={(e) => setMovieBId(e.target.value)}
              className="w-full rounded-xl bg-black/80 border border-cyan-400/35 px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-cyan-300"
            >
              {logs.map((l) => (
                <option key={l.id} value={l.id}>
                  B · {l.movies?.title} ({l.movies?.release_year})
                </option>
              ))}
            </select>
          </div>

          {movieA && movieB && (
            <div className="space-y-4">
              {/* Cabecera visual A vs B */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { item: movieA, tag: 'ROLLO A', accent: 'border-amber-400/40 text-amber-300' },
                  { item: movieB, tag: 'ROLLO B', accent: 'border-cyan-400/40 text-cyan-300' },
                ].map(({ item, tag, accent }) => (
                  <div
                    key={item.id}
                    onClick={() => onSelectLog(item.id)}
                    className={`flex items-center gap-3 rounded-xl bg-white/[0.025] border ${accent} p-2.5 cursor-pointer hover:bg-white/[0.05] transition`}
                  >
                    {item.movies?.poster_url && (
                      <img
                        src={item.movies.poster_url}
                        alt={item.movies.title}
                        className="w-11 h-16 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-[9px] font-black tracking-widest block">
                        {tag} · ★ {getDisplayScore(item)}
                      </span>
                      <p className="text-xs font-extrabold text-white truncate">
                        {item.movies?.title}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400 truncate">
                        {item.movies?.director} · {item.movies?.runtime || '—'} min
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Barras enfrentadas eje por eje */}
              <div className="space-y-2.5 pt-1">
                {AXES.map((axis) => {
                  const valA = movieA[axis.key];
                  const valB = movieB[axis.key];
                  return (
                    <div key={axis.key} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                        <span
                          className={`font-black ${
                            valA >= valB ? 'text-amber-300' : 'text-zinc-400'
                          }`}
                        >
                          {valA}/10
                        </span>
                        <span className="text-zinc-300 font-semibold">
                          {axis.label}
                        </span>
                        <span
                          className={`font-black ${
                            valB >= valA ? 'text-cyan-300' : 'text-zinc-400'
                          }`}
                        >
                          {valB}/10
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 h-2">
                        <div className="bg-zinc-900 rounded-l-full overflow-hidden flex justify-end">
                          <div
                            className="h-full bg-amber-400 rounded-l-full"
                            style={{ width: `${valA * 10}%` }}
                          />
                        </div>
                        <div className="bg-zinc-900 rounded-r-full overflow-hidden">
                          <div
                            className="h-full bg-cyan-400 rounded-r-full"
                            style={{ width: `${valB * 10}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* TIMELINE / SCRUBBER DE ERAS CINEMATOGRÁFICAS */}
        <div className="lg:col-span-5 rounded-2xl bg-[#07080d] border border-purple-400/25 p-5 flex flex-col justify-between space-y-4 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-purple-400" />
                Timeline / Scrubber de Eras
              </h3>
              <span className="font-mono text-[10px] text-purple-300 font-bold">
                {activeEraData.count} ROLLOS · ★ {activeEraData.avg}
              </span>
            </div>

            {/* Selector tipo mesa de tiempo */}
            <div className="flex flex-wrap gap-1.5 bg-black/75 border border-white/10 p-1.5 rounded-xl">
              {eraStats.map((item) => (
                <button
                  key={item.era}
                  type="button"
                  onClick={() => {
                    cinemaAudio.playSprocketTick();
                    setSelectedEra(item.era);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer ${
                    selectedEra === item.era
                      ? 'bg-purple-400 text-zinc-950 shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.era === 'ALL' ? 'Todas' : item.era}
                </button>
              ))}
            </div>
          </div>

          {/* Joyas destacadas de la era seleccionada */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-300" />
              Destacadas de {selectedEra === 'ALL' ? 'toda la bóveda' : selectedEra}
            </p>

            {activeEraData.topMovies.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5">
                {activeEraData.topMovies.map((m) => (
                  <motion.button
                    key={m.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    onClick={() => {
                      cinemaAudio.playSprocketTick();
                      onSelectLog(m.id);
                    }}
                    className="flex items-center gap-2.5 rounded-xl bg-white/[0.025] hover:bg-purple-400/10 border border-white/10 hover:border-purple-400/40 p-2 text-left transition cursor-pointer"
                  >
                    {m.movies?.poster_url && (
                      <img
                        src={m.movies.poster_url}
                        alt={m.movies.title}
                        className="w-9 h-13 rounded-md object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-white truncate">
                        {m.movies?.title}
                      </p>
                      <p className="font-mono text-[10px] text-purple-300">
                        {m.movies?.release_year} · ★ {getDisplayScore(m)}
                      </p>
                    </div>
                  </motion.button>
                ))}
              </div>
            ) : (
              <p className="font-mono text-xs text-zinc-500 py-6 text-center">
                Sin títulos registrados en esta década todavía.
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between font-mono text-[10px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-purple-300" /> Clic en una obra para cargarla al radar
            </span>
            <span className="inline-flex items-center gap-1 text-purple-300">
              <Award className="w-3 h-3" /> Top Score
            </span>
          </div>
        </div>
      </div>

      {/* MODAL PARA DUPLAS CINEMATOGRÁFICAS */}
      {collabModal && (
        <div
          onClick={() => setCollabModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[80vh] rounded-2xl bg-[#07080e] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-rose-400 font-bold">
                  {collabModal.subtitle}
                </p>
                <h3 className="text-base font-black text-white">
                  {collabModal.title} · {collabModal.items.length} películas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCollabModal(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {collabModal.items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    onSelectLog(item.id);
                    setCollabModal(null);
                  }}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 p-2.5 cursor-pointer"
                >
                  {item.movies?.poster_url && (
                    <img
                      src={item.movies.poster_url}
                      alt={item.movies.title}
                      className="w-10 h-14 rounded-md object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-white truncate">
                      {item.movies?.title}
                    </p>
                    <p className="font-mono text-[10px] text-cyan-300">
                      {item.movies?.release_year} · ★ {getDisplayScore(item)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const EditingSuiteLab = memo(EditingSuiteLabComponent);
export default EditingSuiteLab;