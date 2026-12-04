'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { WatchLogEntry, getTechnicalScore } from '@/types/vault';
import {
  Radar,
  Flame,
  Users,
  Columns2,
  History,
  X,
  Film,
  Sparkles,
} from 'lucide-react';

interface EditingSuiteLabProps {
  logs: WatchLogEntry[];
  selectedLog: WatchLogEntry | null;
  onSelectLog: (id: string) => void;
}

interface DuoPair {
  key: string;
  title: string;
  subtitle: string;
  type: 'DoP' | 'Reparto';
  logs: WatchLogEntry[];
}

const DECADE_RANGES = [
  { id: 'ALL', label: 'Todas' },
  { id: '1970s', label: '70s', min: 1970, max: 1979 },
  { id: '1980s', label: '80s', min: 1980, max: 1989 },
  { id: '1990s', label: '90s', min: 1990, max: 1999 },
  { id: '2000s', label: '00s', min: 2000, max: 2009 },
  { id: '2010s', label: '10s', min: 2010, max: 2019 },
  { id: '2020s', label: '20s', min: 2020, max: 2029 },
] as const;

export default function EditingSuiteLab({
  logs,
  selectedLog,
  onSelectLog,
}: EditingSuiteLabProps) {
  const activeLog = selectedLog || logs[0] || null;

  const [compareAId, setCompareAId] = useState<string>('');
  const [compareBId, setCompareBId] = useState<string>('');
  const [selectedEra, setSelectedEra] = useState<string>('ALL');
  const [activeDuoModal, setActiveDuoModal] = useState<DuoPair | null>(null);

  useEffect(() => {
    if (logs.length === 0) return;
    setCompareAId((prev) =>
      prev && logs.some((l) => l.id === prev)
        ? prev
        : activeLog?.id || logs[0].id
    );
    setCompareBId((prev) => {
      if (prev && logs.some((l) => l.id === prev)) return prev;
      const fallback = logs.find((l) => l.id !== (activeLog?.id || logs[0].id));
      return fallback?.id || logs[0].id;
    });
  }, [logs, activeLog?.id]);

  // 1. Promedios técnicos de toda la bóveda
  const vaultAverages = useMemo(() => {
    if (logs.length === 0) {
      return {
        cinematography: 0,
        screenplay: 0,
        sound: 0,
        direction: 0,
        pacing: 0,
      };
    }
    const totals = logs.reduce(
      (acc, item) => {
        acc.cinematography += item.cinematography || 0;
        acc.screenplay += item.screenplay || 0;
        acc.sound += item.sound || 0;
        acc.direction += item.direction || 0;
        acc.pacing += item.pacing || 0;
        return acc;
      },
      {
        cinematography: 0,
        screenplay: 0,
        sound: 0,
        direction: 0,
        pacing: 0,
      }
    );

    const n = logs.length;
    return {
      cinematography: totals.cinematography / n,
      screenplay: totals.screenplay / n,
      sound: totals.sound / n,
      direction: totals.direction / n,
      pacing: totals.pacing / n,
    };
  }, [logs]);

  // 2. Heatmap de 16 semanas (112 días)
  const heatmapData = useMemo(() => {
    const countsByDate = new Map<string, number>();
    logs.forEach((item) => {
      if (!item.watched_at) return;
      const dayKey = item.watched_at.slice(0, 10);
      countsByDate.set(dayKey, (countsByDate.get(dayKey) || 0) + 1);
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalDays = 16 * 7;
    const cells: {
      dateStr: string;
      count: number;
      label: string;
    }[] = [];

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      cells.push({
        dateStr,
        count: countsByDate.get(dateStr) || 0,
        label: d.toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
        }),
      });
    }

    const activeDays = cells.filter((c) => c.count > 0).length;
    const totalInWindow = cells.reduce((sum, c) => sum + c.count, 0);

    return { cells, activeDays, totalInWindow };
  }, [logs]);

  // 3. Duplas Cinematográficas (Director + DoP y Director + Actor)
  const topDuos = useMemo(() => {
    const dopMap = new Map<string, DuoPair>();
    const actorMap = new Map<string, DuoPair>();

    logs.forEach((item) => {
      const dir = item.movies?.director?.trim();
      if (!dir || dir === 'Desconocido') return;

      const dop = item.movies?.cinematographer?.trim();
      if (dop && dop !== 'Desconocido') {
        const key = `dop:${dir}__${dop}`;
        const existing = dopMap.get(key);
        if (existing) {
          existing.logs.push(item);
        } else {
          dopMap.set(key, {
            key,
            title: `${dir} × ${dop}`,
            subtitle: 'Dirección + Fotografía',
            type: 'DoP',
            logs: [item],
          });
        }
      }

      const cast = item.movies?.cast_members || [];
      cast.slice(0, 4).forEach((actor) => {
        const cleanActor = actor?.trim();
        if (!cleanActor) return;
        const key = `cast:${dir}__${cleanActor}`;
        const existing = actorMap.get(key);
        if (existing) {
          existing.logs.push(item);
        } else {
          actorMap.set(key, {
            key,
            title: `${dir} × ${cleanActor}`,
            subtitle: 'Dirección + Reparto',
            type: 'Reparto',
            logs: [item],
          });
        }
      });
    });

    const combined = [
      ...Array.from(dopMap.values()).filter((d) => d.logs.length >= 2),
      ...Array.from(actorMap.values()).filter((d) => d.logs.length >= 2),
    ];

    return combined
      .sort((a, b) => b.logs.length - a.logs.length)
      .slice(0, 6);
  }, [logs]);

  // 4. Comparador Split-Screen A / B
  const logA = useMemo(
    () => logs.find((l) => l.id === compareAId) || activeLog,
    [logs, compareAId, activeLog]
  );
  const logB = useMemo(
    () => logs.find((l) => l.id === compareBId) || logs[1] || activeLog,
    [logs, compareBId, activeLog]
  );

  // 5. Scrubber / Timeline por Eras
  const eraStats = useMemo(() => {
    return DECADE_RANGES.filter((d) => d.id !== 'ALL').map((decade) => {
      const items = logs.filter((l) => {
        const y = l.movies?.release_year;
        return typeof y === 'number' && y >= decade.min && y <= decade.max;
      });
      const avg =
        items.length > 0
          ? items.reduce((acc, cur) => acc + getTechnicalScore(cur), 0) /
            items.length
          : 0;
      return {
        id: decade.id,
        label: decade.label,
        count: items.length,
        avg,
      };
    });
  }, [logs]);

  const eraFilteredLogs = useMemo(() => {
    if (selectedEra === 'ALL') return logs;
    const range = DECADE_RANGES.find((d) => d.id === selectedEra);
    if (!range || range.id === 'ALL') return logs;
    return logs.filter((l) => {
      const y = l.movies?.release_year;
      return typeof y === 'number' && y >= range.min && y <= range.max;
    });
  }, [logs, selectedEra]);

  if (logs.length === 0) return null;

  const getHeatmapColor = (count: number) => {
    if (count === 0) return 'bg-zinc-900/90 border-white/5';
    if (count === 1) return 'bg-amber-500/35 border-amber-400/40';
    if (count === 2) return 'bg-amber-400/65 border-amber-300/60';
    return 'bg-amber-300 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.5)]';
  };

  return (
    <section className="space-y-6">
      {/* FILA 1: Radar Técnico vs Bóveda + Heatmap + Duplas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Radar SVG de 5 ejes con valores numéricos y escala */}
        <div className="lg:col-span-5 rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <Radar className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="font-bold text-sm text-white truncate">
                Radar Técnico vs. Bóveda
              </h3>
            </div>
            {activeLog && (
              <span className="font-mono text-[10px] text-amber-300 truncate max-w-[160px]">
                {activeLog.movies?.title}
              </span>
            )}
          </div>

          <div className="flex-1 flex items-center justify-center py-2">
            <svg
              viewBox="0 0 320 270"
              className="w-full max-w-[340px] h-auto overflow-visible"
            >
              {/* Anillos concéntricos (2, 4, 6, 8, 10) */}
              {[2, 4, 6, 8, 10].map((level) => {
                const r = (level / 10) * 82;
                const pts = Array.from({ length: 5 })
                  .map((_, idx) => {
                    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                    return `${160 + r * Math.cos(angle)},${138 + r * Math.sin(angle)}`;
                  })
                  .join(' ');
                return (
                  <g key={level}>
                    <polygon
                      points={pts}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="1"
                    />
                    <text
                      x={163}
                      y={138 - r + 3}
                      fill="rgba(161,161,170,0.45)"
                      fontSize="7"
                      fontFamily="monospace"
                    >
                      {level}
                    </text>
                  </g>
                );
              })}

              {/* Ejes radiales */}
              {Array.from({ length: 5 }).map((_, idx) => {
                const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                return (
                  <line
                    key={idx}
                    x1={160}
                    y1={138}
                    x2={160 + 82 * Math.cos(angle)}
                    y2={138 + 82 * Math.sin(angle)}
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Polígono Promedio Bóveda (Cian punteado) */}
              <polygon
                points={[
                  vaultAverages.cinematography,
                  vaultAverages.screenplay,
                  vaultAverages.sound,
                  vaultAverages.direction,
                  vaultAverages.pacing,
                ]
                  .map((val, idx) => {
                    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                    const r = (val / 10) * 82;
                    return `${160 + r * Math.cos(angle)},${138 + r * Math.sin(angle)}`;
                  })
                  .join(' ')}
                fill="rgba(34,211,238,0.08)"
                stroke="#22d3ee"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />

              {/* Polígono Rollo Activo (Ámbar sólido) */}
              {activeLog && (
                <polygon
                  points={[
                    activeLog.cinematography,
                    activeLog.screenplay,
                    activeLog.sound,
                    activeLog.direction,
                    activeLog.pacing,
                  ]
                    .map((val, idx) => {
                      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                      const r = (val / 10) * 82;
                      return `${160 + r * Math.cos(angle)},${138 + r * Math.sin(angle)}`;
                    })
                    .join(' ')}
                  fill="rgba(251,191,36,0.22)"
                  stroke="#fbbf24"
                  strokeWidth="2.2"
                />
              )}

              {/* Etiquetas + Puntajes exactos en cada esquina */}
              {[
                {
                  label: 'FOTO',
                  color: '#22d3ee',
                  activeVal: activeLog?.cinematography ?? 0,
                  avgVal: vaultAverages.cinematography,
                  x: 160,
                  y: 26,
                  anchor: 'middle' as const,
                },
                {
                  label: 'GUION',
                  color: '#fbbf24',
                  activeVal: activeLog?.screenplay ?? 0,
                  avgVal: vaultAverages.screenplay,
                  x: 256,
                  y: 96,
                  anchor: 'start' as const,
                },
                {
                  label: 'SONIDO',
                  color: '#fb7185',
                  activeVal: activeLog?.sound ?? 0,
                  avgVal: vaultAverages.sound,
                  x: 224,
                  y: 222,
                  anchor: 'start' as const,
                },
                {
                  label: 'DIR',
                  color: '#c084fc',
                  activeVal: activeLog?.direction ?? 0,
                  avgVal: vaultAverages.direction,
                  x: 96,
                  y: 222,
                  anchor: 'end' as const,
                },
                {
                  label: 'RITMO',
                  color: '#34d399',
                  activeVal: activeLog?.pacing ?? 0,
                  avgVal: vaultAverages.pacing,
                  x: 64,
                  y: 96,
                  anchor: 'end' as const,
                },
              ].map((axis) => (
                <g key={axis.label}>
                  <text
                    x={axis.x}
                    y={axis.y}
                    textAnchor={axis.anchor}
                    fill={axis.color}
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {axis.label}
                  </text>
                  <text
                    x={axis.x}
                    y={axis.y + 13}
                    textAnchor={axis.anchor}
                    fill="#f4f4f5"
                    fontSize="9.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {axis.activeVal}
                    <tspan fill="#71717a" fontWeight="normal">
                      {' '}
                      / {axis.avgVal.toFixed(1)}
                    </tspan>
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400/40 border border-amber-400" />
              Rollo Activo
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400/20 border border-dashed border-cyan-400" />
              Promedio ({logs.length})
            </span>
          </div>
        </div>

        {/* Heatmap de 16 semanas + Duplas Cinematográficas */}
        <div className="lg:col-span-7 space-y-6">
          {/* Heatmap */}
          <div className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-400" />
                <h3 className="font-bold text-sm text-white">
                  Mapa de Calor de Proyecciones (16 Semanas)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-400">
                {heatmapData.totalInWindow} rollos en {heatmapData.activeDays} días activos
              </span>
            </div>

            <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
              {heatmapData.cells.map((cell) => (
                <div
                  key={cell.dateStr}
                  title={`${cell.label} (${cell.dateStr}): ${cell.count} película(s)`}
                  className={`w-3.5 h-3.5 rounded-[3px] border transition-transform hover:scale-125 ${getHeatmapColor(
                    cell.count
                  )}`}
                />
              ))}
            </div>

            <div className="flex items-center justify-end gap-1.5 font-mono text-[9px] text-zinc-500">
              <span>Menos</span>
              <span className="w-2.5 h-2.5 rounded-[2px] bg-zinc-900 border border-white/5" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-500/35 border border-amber-400/40" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-400/65 border border-amber-300/60" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-300 border border-amber-200" />
              <span>Más</span>
            </div>
          </div>

          {/* Duplas Recurrentes */}
          <div className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-rose-400" />
                <h3 className="font-bold text-sm text-white">
                  Duplas Cinematográficas Recurrentes
                </h3>
              </div>
              <span className="font-mono text-[10px] text-zinc-400">
                Clic para ver filmografía en bóveda
              </span>
            </div>

            {topDuos.length === 0 ? (
              <p className="font-mono text-xs text-zinc-500 py-4 text-center">
                Aún no hay duplas con 2 o más registros en la bóveda.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {topDuos.map((duo) => (
                  <button
                    key={duo.key}
                    type="button"
                    onClick={() => {
                      cinemaAudio.playSprocketTick();
                      setActiveDuoModal(duo);
                    }}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/90 hover:bg-zinc-900 border border-white/10 hover:border-amber-400/40 text-left transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {duo.title}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400">
                        {duo.subtitle}
                      </p>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/30 font-mono text-[11px] font-extrabold text-amber-300 shrink-0">
                      {duo.logs.length}x
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FILA 2: Comparador Split-Screen A / B */}
      {logA && logB && (
        <div className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Columns2 className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm text-white">
                Comparador Split-Screen A / B
              </h3>
            </div>
            <span className="font-mono text-[10px] text-cyan-300">
              CARA A CARA TÉCNICO
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={logA.id}
              onChange={(e) => setCompareAId(e.target.value)}
              className="w-full bg-zinc-950 border border-amber-400/40 rounded-xl px-3 py-2 font-mono text-xs text-amber-200 focus:outline-none"
            >
              {logs.map((item) => (
                <option key={item.id} value={item.id}>
                  A · {item.movies?.title} ({item.movies?.release_year || 'S/F'})
                </option>
              ))}
            </select>

            <select
              value={logB.id}
              onChange={(e) => setCompareBId(e.target.value)}
              className="w-full bg-zinc-950 border border-cyan-400/40 rounded-xl px-3 py-2 font-mono text-xs text-cyan-200 focus:outline-none"
            >
              {logs.map((item) => (
                <option key={item.id} value={item.id}>
                  B · {item.movies?.title} ({item.movies?.release_year || 'S/F'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-zinc-950 border border-amber-400/25">
              {logA.movies?.poster_url && (
                <img
                  src={logA.movies.poster_url}
                  alt={logA.movies.title}
                  className="w-12 h-18 rounded-lg object-cover shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="font-mono text-[10px] text-amber-400 font-bold">
                  ROLLO A · ★ {getTechnicalScore(logA)}
                </p>
                <p className="font-bold text-sm text-white truncate">
                  {logA.movies?.title}
                </p>
                <p className="font-mono text-[10px] text-zinc-400 truncate">
                  {logA.movies?.director} · {logA.movies?.runtime || '?'} min
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-zinc-950 border border-cyan-400/25">
              {logB.movies?.poster_url && (
                <img
                  src={logB.movies.poster_url}
                  alt={logB.movies.title}
                  className="w-12 h-18 rounded-lg object-cover shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="font-mono text-[10px] text-cyan-400 font-bold">
                  ROLLO B · ★ {getTechnicalScore(logB)}
                </p>
                <p className="font-bold text-sm text-white truncate">
                  {logB.movies?.title}
                </p>
                <p className="font-mono text-[10px] text-zinc-400 truncate">
                  {logB.movies?.director} · {logB.movies?.runtime || '?'} min
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                label: 'Fotografía',
                a: logA.cinematography,
                b: logB.cinematography,
              },
              { label: 'Guion', a: logA.screenplay, b: logB.screenplay },
              { label: 'Sonido', a: logA.sound, b: logB.sound },
              { label: 'Dirección', a: logA.direction, b: logB.direction },
              { label: 'Ritmo', a: logA.pacing, b: logB.pacing },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span
                    className={`font-bold ${
                      row.a >= row.b ? 'text-amber-300' : 'text-zinc-400'
                    }`}
                  >
                    {row.a}/10
                  </span>
                  <span className="text-zinc-300">{row.label}</span>
                  <span
                    className={`font-bold ${
                      row.b >= row.a ? 'text-cyan-300' : 'text-zinc-400'
                    }`}
                  >
                    {row.b}/10
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-2 rounded-full bg-zinc-900 overflow-hidden flex justify-end">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${row.a * 10}%` }}
                    />
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 rounded-full"
                      style={{ width: `${row.b * 10}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FILA 3: Timeline / Scrubber por Eras */}
      <div className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-purple-400" />
            <h3 className="font-bold text-sm text-white">
              Timeline / Scrubber de Eras Cinematográficas
            </h3>
          </div>
          <span className="font-mono text-[10px] text-zinc-400">
            {eraFilteredLogs.length} rollos en selección
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <button
            type="button"
            onClick={() => {
              cinemaAudio.playSprocketTick();
              setSelectedEra('ALL');
            }}
            className={`p-2.5 rounded-xl border text-left font-mono transition cursor-pointer ${
              selectedEra === 'ALL'
                ? 'bg-amber-400 text-zinc-950 border-amber-300 font-bold'
                : 'bg-zinc-950 text-zinc-300 border-white/10 hover:border-white/25'
            }`}
          >
            <p className="text-xs font-extrabold">Todas</p>
            <p className="text-[10px] opacity-80">{logs.length} rollos</p>
          </button>

          {eraStats.map((era) => {
            const active = selectedEra === era.id;
            return (
              <button
                key={era.id}
                type="button"
                onClick={() => {
                  cinemaAudio.playSprocketTick();
                  setSelectedEra(era.id);
                }}
                className={`p-2.5 rounded-xl border text-left font-mono transition cursor-pointer ${
                  active
                    ? 'bg-cyan-400 text-zinc-950 border-cyan-300 font-bold'
                    : 'bg-zinc-950 text-zinc-300 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{era.label}</span>
                  <span className="text-[10px]">
                    {era.count > 0 ? `★${era.avg.toFixed(1)}` : '—'}
                  </span>
                </div>
                <p className="text-[10px] opacity-80">{era.count} rollos</p>
              </button>
            );
          })}
        </div>

        {selectedEra !== 'ALL' && eraFilteredLogs.length > 0 && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
            {eraFilteredLogs.slice(0, 12).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  cinemaAudio.playSprocketTick();
                  onSelectLog(item.id);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border shrink-0 text-left transition cursor-pointer ${
                  activeLog?.id === item.id
                    ? 'bg-zinc-800 border-amber-400 text-white'
                    : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-mono text-[11px] truncate max-w-[160px]">
                  {item.movies?.title} ({item.movies?.release_year})
                </span>
                <span className="font-mono text-[10px] text-amber-300 font-bold">
                  {getTechnicalScore(item)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Filmografía por Dupla */}
      <AnimatePresence>
        {activeDuoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveDuoModal(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-[#090a10] border border-white/15 p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> {activeDuoModal.subtitle}
                  </span>
                  <h4 className="text-base font-extrabold text-white mt-0.5">
                    {activeDuoModal.title} ({activeDuoModal.logs.length} películas)
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDuoModal(null)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {activeDuoModal.logs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectLog(item.id);
                      setActiveDuoModal(null);
                    }}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-white/10 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.movies?.poster_url && (
                        <img
                          src={item.movies.poster_url}
                          alt={item.movies.title}
                          className="w-9 h-13 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {item.movies?.title}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-400">
                          {item.movies?.release_year || 'S/F'} · {item.watched_at}
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/30 font-mono text-xs font-bold text-amber-300 shrink-0">
                      {getTechnicalScore(item)}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}