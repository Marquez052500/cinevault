'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import {
  WatchLogEntry,
  WatchFormat,
  getTechnicalScore,
} from '@/types/vault';
import TechnicalTelemetry from '@/components/TechnicalTelemetry';
import LogMovieModal from '@/components/LogMovieModal';
import {
  Clapperboard,
  Plus,
  LogOut,
  Search,
  Film,
  Calendar,
  MonitorPlay,
  Repeat,
  Camera,
  Trash2,
  SlidersHorizontal,
  Sparkles,
  FileText,
  Users,
} from 'lucide-react';

export default function DashboardPage() {
  const [logs, setLogs] = useState<WatchLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timecode, setTimecode] = useState('01:00:00:00');

  const [searchTerm, setSearchTerm] = useState('');
  const [formatFilter, setFormatFilter] = useState<'ALL' | WatchFormat>('ALL');
  const [sortBy, setSortBy] = useState<'date' | 'score'>('date');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

  // Reloj SMPTE vivo de cabina
  useEffect(() => {
    let frame = 0;
    const timer = setInterval(() => {
      frame = (frame + 1) % (24 * 60 * 60);
      const ff = String(frame % 24).padStart(2, '0');
      const totalSeconds = Math.floor(frame / 24);
      const ss = String(totalSeconds % 60).padStart(2, '0');
      const mm = String(Math.floor(totalSeconds / 60) % 60).padStart(2, '0');
      setTimecode(`01:${mm}:${ss}:${ff}`);
    }, 1000 / 24);
    return () => clearInterval(timer);
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('watch_logs')
      .select(
        `
        *,
        movies (*),
        scene_notes (*)
      `
      )
      .order('watched_at', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data) {
      const typed = data as unknown as WatchLogEntry[];
      setLogs(typed);
      setSelectedId((prev) =>
        prev && typed.some((item) => item.id === prev)
          ? prev
          : typed[0]?.id || null
      );
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleSignOut = async () => {
    cinemaAudio.playSlateSnap();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const handleDeleteLog = async (id: string) => {
    setDeletingId(id);
    const { error } = await supabase.from('watch_logs').delete().eq('id', id);
    if (!error) {
      cinemaAudio.playSlateSnap();
      setLogs((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id || null);
        }
        return next;
      });
    }
    setDeletingId(null);
  };

  const filteredLogs = useMemo(() => {
    return logs
      .filter((item) => {
        const matchesFormat =
          formatFilter === 'ALL' || item.format === formatFilter;
        const q = searchTerm.trim().toLowerCase();
        if (!q) return matchesFormat;
        const title = item.movies?.title?.toLowerCase() || '';
        const director = item.movies?.director?.toLowerCase() || '';
        const dop = item.movies?.cinematographer?.toLowerCase() || '';
        const genres = (item.movies?.genres || []).join(' ').toLowerCase();
        const cast = (item.movies?.cast_members || []).join(' ').toLowerCase();
        return (
          matchesFormat &&
          (title.includes(q) ||
            director.includes(q) ||
            dop.includes(q) ||
            genres.includes(q) ||
            cast.includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'score') {
          return getTechnicalScore(b) - getTechnicalScore(a);
        }
        return b.watched_at.localeCompare(a.watched_at);
      });
  }, [logs, formatFilter, searchTerm, sortBy]);

  const selectedLog = useMemo(
    () => logs.find((item) => item.id === selectedId) || null,
    [logs, selectedId]
  );

  return (
    <div className="relative min-h-screen bg-[#030306] text-zinc-100 selection:bg-amber-400 selection:text-zinc-950 overflow-x-hidden">
      {/* Atmósfera ambiental proyectada desde el póster activo */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <AnimatePresence mode="sync">
          {selectedLog?.movies?.poster_url && (
            <motion.img
              key={selectedLog.id}
              src={selectedLog.movies.poster_url}
              alt=""
              initial={{ opacity: 0, scale: 1.15 }}
              animate={{ opacity: 0.14, scale: 1.05 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full object-cover blur-3xl"
            />
          )}
        </AnimatePresence>
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="absolute inset-0 bg-linear-to-b from-[#030306]/70 via-[#030306]/85 to-[#030306]" />
      </div>

      {/* Barra Superior de Cabina */}
      <header className="sticky top-0 z-30 bg-[#05060a]/85 backdrop-blur-2xl border-b border-white/10">
        <div className="max-w-[1560px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <motion.div
              whileHover={{ rotate: 180 }}
              transition={{ type: 'spring', stiffness: 220, damping: 14 }}
              className="p-2 rounded-xl bg-linear-to-br from-amber-400 via-orange-500 to-rose-500 text-zinc-950 shadow-[0_0_24px_rgba(245,158,11,0.45)] cursor-pointer"
            >
              <Clapperboard className="w-5 h-5 stroke-[2.3]" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-black text-lg tracking-tight text-white">
                  CineVault
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 font-mono text-[10px] text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                  EDITING SUITE
                </span>
              </div>
              <p className="font-mono text-[10px] text-zinc-400 hidden sm:block">
                BITÁCORA TÉCNICA & TELEMETRÍA CINEMATOGRÁFICA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Timecode SMPTE vivo */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/70 border border-white/10 font-mono text-[11px]">
              <span className="text-zinc-500">TC</span>
              <span className="text-amber-300 font-bold tabular-nums">
                {timecode}
              </span>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                cinemaAudio.playSprocketTick();
                setModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-amber-400 via-orange-500 to-rose-500 text-zinc-950 font-extrabold text-xs tracking-wide shadow-[0_0_24px_rgba(245,158,11,0.4)] hover:brightness-110 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.6]" />
              <span>Registrar Película</span>
            </motion.button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Cerrar sesión"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-zinc-300 hover:text-rose-300 font-mono text-xs transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenido Principal */}
      <main className="relative z-10 max-w-[1560px] mx-auto px-4 sm:px-8 py-8 space-y-8">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl bg-zinc-900/60 border border-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <TechnicalTelemetry logs={logs} selectedLog={selectedLog} />
        )}

        {/* Bitácora + Inspector Técnico */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Lista de Rollos */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base text-white flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" />
                  Archivo de Visionados ({filteredLogs.length})
                </h2>
                <p className="font-mono text-[10px] text-zinc-400">
                  Selecciona un rollo para proyectarlo en el radar y en la atmósfera de cabina
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 bg-zinc-950/90 border border-white/10 rounded-xl p-1 font-mono text-[10px]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500 ml-1.5" />
                <button
                  type="button"
                  onClick={() => setSortBy('date')}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    sortBy === 'date'
                      ? 'bg-amber-400 text-zinc-950 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Recientes
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('score')}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    sortBy === 'score'
                      ? 'bg-cyan-400 text-zinc-950 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Mayor Nota
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrar por película, director, actor, género o DoP..."
                  className="w-full bg-[#090a10]/90 border border-white/10 focus:border-amber-400/60 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 bg-[#090a10]/90 border border-white/10 rounded-xl p-1 font-mono text-[10px] overflow-x-auto">
                {(['ALL', 'Cine', 'Smart TV', 'PC', 'Móvil'] as const).map(
                  (fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormatFilter(fmt)}
                      className={`px-2.5 py-1 rounded-lg whitespace-nowrap transition cursor-pointer ${
                        formatFilter === fmt
                          ? 'bg-white/15 text-white font-bold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {fmt === 'ALL' ? 'Todos' : fmt}
                    </button>
                  )
                )}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-2xl bg-zinc-900/50 border border-white/5 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="rounded-2xl bg-[#090a10]/90 border border-dashed border-white/15 p-10 text-center space-y-3">
                <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  {logs.length === 0
                    ? 'Tu bóveda está lista para el primer rollo'
                    : 'Ninguna película coincide con el filtro actual'}
                </p>
                {logs.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Registrar primera película
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLogs.map((item) => {
                  const score = getTechnicalScore(item);
                  const isSelected = item.id === selectedId;
                  return (
                    <motion.div
                      key={item.id}
                      layout
                      whileHover={{ x: 4 }}
                      onClick={() => {
                        setSelectedId(item.id);
                        cinemaAudio.playSprocketTick();
                      }}
                      className={`group rounded-2xl p-3.5 border backdrop-blur-xl transition-colors cursor-pointer flex items-center gap-4 ${
                        isSelected
                          ? 'bg-zinc-900/90 border-amber-400/70 shadow-[0_0_32px_rgba(245,158,11,0.16)]'
                          : 'bg-[#090a10]/85 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {item.movies?.poster_url ? (
                        <img
                          src={item.movies.poster_url}
                          alt={item.movies.title}
                          className="w-14 h-20 rounded-xl object-cover border border-white/15 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-20 rounded-xl bg-zinc-800 shrink-0" />
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm text-white truncate">
                              {item.movies?.title}{' '}
                              <span className="font-normal text-zinc-400">
                                ({item.movies?.release_year})
                              </span>
                            </h3>
                            <p className="font-mono text-[11px] text-cyan-300 truncate">
                              Dir. {item.movies?.director} · DoP:{' '}
                              {item.movies?.cinematographer}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono text-xs font-extrabold text-amber-300">
                              {score}
                            </span>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteLog(item.id);
                              }}
                              title="Eliminar registro"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-1.5 pt-0.5 font-mono text-[9px] text-zinc-400">
                          <span>FOT {item.cinematography}</span>
                          <span>GUI {item.screenplay}</span>
                          <span>SON {item.sound}</span>
                          <span>DIR {item.direction}</span>
                          <span>RIT {item.pacing}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-zinc-400 pt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-zinc-500" />
                            {item.watched_at}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MonitorPlay className="w-3 h-3 text-zinc-500" />
                            {item.format}
                          </span>
                          {item.rewatch && (
                            <span className="inline-flex items-center gap-1 text-rose-300">
                              <Repeat className="w-3 h-3" /> Rewatch
                            </span>
                          )}
                          {item.scene_notes?.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-cyan-300">
                              <Camera className="w-3 h-3" />{' '}
                              {item.scene_notes.length} plano(s)
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Inspector Técnico & Frame Vault */}
          <div className="lg:col-span-5 sticky top-24">
            <AnimatePresence mode="wait">
              {selectedLog ? (
                <motion.div
                  key={selectedLog.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-6 space-y-5 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
                >
                  <div className="flex items-start gap-4">
                    {selectedLog.movies?.poster_url && (
                      <img
                        src={selectedLog.movies.poster_url}
                        alt={selectedLog.movies.title}
                        className="w-20 h-28 rounded-xl object-cover border border-amber-400/40 shrink-0 shadow-lg"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                        ● FICHA DE INSPECCIÓN
                      </span>
                      <h3 className="text-lg font-extrabold text-white leading-tight">
                        {selectedLog.movies?.title}
                      </h3>
                      <p className="font-mono text-xs text-zinc-300">
                        {selectedLog.movies?.release_year} ·{' '}
                        {selectedLog.movies?.runtime
                          ? `${selectedLog.movies.runtime} min`
                          : 'Duración N/D'}
                      </p>
                      <p className="font-mono text-[11px] text-cyan-300">
                        Dir: {selectedLog.movies?.director}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-400">
                        DoP: {selectedLog.movies?.cinematographer}
                      </p>
                    </div>
                  </div>

                  {/* Géneros y Reparto */}
                  {(selectedLog.movies?.genres?.length ||
                    selectedLog.movies?.cast_members?.length) ? (
                    <div className="space-y-2.5 pt-3 border-t border-white/10">
                      {selectedLog.movies?.genres && selectedLog.movies.genres.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedLog.movies.genres.map((g) => (
                            <span
                              key={g}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 font-mono text-[10px] text-emerald-300"
                            >
                              {g}
                            </span>
                          ))}
                        </div>
                      )}
                      {selectedLog.movies?.cast_members &&
                        selectedLog.movies.cast_members.length > 0 && (
                          <p className="font-mono text-[10px] text-zinc-400 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="truncate">
                              {selectedLog.movies.cast_members.slice(0, 4).join(' · ')}
                            </span>
                          </p>
                        )}
                    </div>
                  ) : null}

                  {/* Barras de los 5 pilares */}
                  <div className="space-y-2.5 pt-3 border-t border-white/10">
                    {[
                      {
                        label: 'Fotografía & Iluminación',
                        val: selectedLog.cinematography,
                        color: 'bg-cyan-400',
                      },
                      {
                        label: 'Guion & Dramaturgia',
                        val: selectedLog.screenplay,
                        color: 'bg-amber-400',
                      },
                      {
                        label: 'Diseño Sonoro & Música',
                        val: selectedLog.sound,
                        color: 'bg-rose-400',
                      },
                      {
                        label: 'Dirección & Puesta en Escena',
                        val: selectedLog.direction,
                        color: 'bg-purple-400',
                      },
                      {
                        label: 'Montaje & Ritmo',
                        val: selectedLog.pacing,
                        color: 'bg-emerald-400',
                      },
                    ].map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex justify-between font-mono text-[11px]">
                          <span className="text-zinc-300">{bar.label}</span>
                          <span className="font-bold text-white">{bar.val}/10</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${bar.val * 10}%` }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            className={`h-full rounded-full ${bar.color}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedLog.personal_note && (
                    <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 space-y-1.5">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" /> Nota de Sala de Montaje
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        {selectedLog.personal_note}
                      </p>
                    </div>
                  )}

                  {selectedLog.scene_notes?.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" /> Frame Vault · Planos Analizados
                      </p>
                      {selectedLog.scene_notes.map((scene) => (
                        <div
                          key={scene.id}
                          className="rounded-xl bg-zinc-950 border border-cyan-500/25 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 font-mono text-[10px] text-cyan-300 font-semibold">
                              {scene.shot_type || 'Encuadre'}
                            </span>
                            {scene.color_palette && scene.color_palette.length > 0 && (
                              <div className="flex items-center gap-1">
                                {scene.color_palette.map((hex, idx) => (
                                  <span
                                    key={`${hex}-${idx}`}
                                    title={hex}
                                    className="w-4 h-4 rounded-full border border-white/30"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {scene.analysis_note}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ) : (
                <div className="rounded-2xl bg-[#090a10]/90 border border-white/10 p-8 text-center">
                  <p className="font-mono text-xs text-zinc-400">
                    Selecciona o registra una película para inspeccionar su ficha técnica y paletas de color.
                  </p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>

      <LogMovieModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={fetchLogs}
      />
    </div>
  );
}