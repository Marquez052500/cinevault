'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import ImportJsonButton from '@/components/ImportJsonButton';
import EditingSuiteLab from '@/components/EditingSuiteLab';
import FilmstripReel from '@/components/FilmstripReel';
import AmbientScorePlayer from '@/components/AmbientScorePlayer';
import {
  WatchLogEntry,
  YearMovieInput,
  getTechnicalScore,
  isCycle2027Entry,
} from '@/types/vault';
import TechnicalTelemetry from '@/components/TechnicalTelemetry';
import VaultCatalog from '@/components/VaultCatalog';
import LogMovieModal from '@/components/LogMovieModal';
import {
  Clapperboard,
  Plus,
  LogOut,
  Film,
  Calendar,
  MonitorPlay,
  ArrowRight,
  Activity,
  Library,
  Camera,
  FileText,
  Users,
  Pencil,
} from 'lucide-react';

function isCycle2027Record(entry: WatchLogEntry): boolean {
  return (
    isCycle2027Entry(entry) ||
    Boolean(entry.personal_note?.startsWith('[CYCLE_2027]'))
  );
}

function hydrateCycle2027Log(entry: WatchLogEntry): WatchLogEntry {
  if (!entry.personal_note?.startsWith('[CYCLE_2027]')) {
    return entry;
  }
  const noteMatch = entry.personal_note.match(/Nota:\s*([0-9]+(?:\.[0-9]+)?)/i);
  const parsedRating = noteMatch ? Number(noteMatch[1]) : entry.cinematography;
  return {
    ...entry,
    archive_bucket: 'CYCLE_2027',
    year_rating: Number.isNaN(parsedRating) ? entry.cinematography : parsedRating,
  };
}

function normalizeTitleKey(title?: string | null, year?: number | null): string {
  const cleanTitle = (title || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${cleanTitle}::${year ?? ''}`;
}

export default function DashboardPage() {
  const [logs, setLogs] = useState<WatchLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<WatchLogEntry | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'telemetry' | 'vault'>('telemetry');
  const [timecode, setTimecode] = useState('01:00:00:00');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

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
      const typed = (data as unknown as WatchLogEntry[]).map(hydrateCycle2027Log);
      setLogs(typed);
      const mainVault = typed.filter((item) => !isCycle2027Record(item));
      setSelectedId((prev) =>
        prev && mainVault.some((item) => item.id === prev)
          ? prev
          : mainVault[0]?.id || null
      );
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const vaultLogs = useMemo(
    () => logs.filter((item) => !isCycle2027Record(item)),
    [logs]
  );

  const existingTmdbIds = useMemo(
    () =>
      vaultLogs
        .map((l) => l.movies?.tmdb_id)
        .filter((id): id is number => typeof id === 'number'),
    [vaultLogs]
  );

  const existingMovieKeys = useMemo(
    () =>
      vaultLogs.map((l) =>
        normalizeTitleKey(l.movies?.title, l.movies?.release_year)
      ),
    [vaultLogs]
  );

  const isMovieAlreadyInVault = useCallback(
    (tmdbId?: number | null, title?: string | null, year?: number | null) => {
      if (typeof tmdbId === 'number' && existingTmdbIds.includes(tmdbId)) {
        return true;
      }
      const key = normalizeTitleKey(title, year);
      return Boolean(title?.trim()) && existingMovieKeys.includes(key);
    },
    [existingTmdbIds, existingMovieKeys]
  );

  const handleAddYearMovie = useCallback(
    async (input: YearMovieInput) => {
      const rawRating = Number(input.rating);
      const safeFloatRating = Number.isNaN(rawRating)
        ? 8.0
        : Number(Math.min(10, Math.max(1, rawRating)).toFixed(1));
      const axisInt = Math.min(10, Math.max(1, Math.round(safeFloatRating)));

      const watchedDate =
        input.watchedAt || `2027-${new Date().toISOString().slice(5, 10)}`;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.id) {
        console.error('[CYCLE_2027] No hay sesión activa en Supabase.');
        return;
      }

      let movieId: string | null = null;
      const validTmdbId =
        typeof input.tmdbId === 'number' && input.tmdbId > 0
          ? input.tmdbId
          : -Math.floor((Date.now() % 900000000) + 100000000);

      const { data: existingMovie } = await supabase
        .from('movies')
        .select('id, runtime')
        .eq('tmdb_id', validTmdbId)
        .maybeSingle();

      if (existingMovie?.id) {
        movieId = existingMovie.id;
        if (
          input.runtime &&
          input.runtime > 0 &&
          existingMovie.runtime !== input.runtime
        ) {
          await supabase
            .from('movies')
            .update({ runtime: input.runtime })
            .eq('id', existingMovie.id);
        }
      } else {
        const { data: insertedMovie, error: movieError } = await supabase
          .from('movies')
          .insert({
            tmdb_id: validTmdbId,
            title: input.title.trim(),
            release_year: input.releaseYear ?? 2027,
            director: input.director ?? 'Desconocido',
            cinematographer: 'No acreditado',
            poster_url: input.posterUrl ?? null,
            runtime: input.runtime ?? null,
          })
          .select('id')
          .single();

        if (movieError || !insertedMovie?.id) {
          console.error('[CYCLE_2027] Error en movies:', {
            message: movieError?.message,
            details: movieError?.details,
            code: movieError?.code,
          });
          return;
        }
        movieId = insertedMovie.id;
      }

      const { error: logError } = await supabase.from('watch_logs').insert({
        user_id: user.id,
        movie_id: movieId,
        watched_at: watchedDate,
        format: input.format || 'Cine',
        rewatch: false,
        cinematography: axisInt,
        screenplay: axisInt,
        sound: axisInt,
        direction: axisInt,
        pacing: axisInt,
        personal_note: `[CYCLE_2027] Nota: ${safeFloatRating.toFixed(1)}`,
      });

      if (logError) {
        console.error('[CYCLE_2027] Error en watch_logs:', {
          message: logError.message,
          details: logError.details,
          code: logError.code,
        });
        return;
      }

      cinemaAudio.playSprocketTick();
      await fetchLogs();
    },
    [supabase, fetchLogs]
  );

  const handleDeleteYearMovie = useCallback(
    async (entryId: string) => {
      const { error } = await supabase
        .from('watch_logs')
        .delete()
        .eq('id', entryId);

      if (!error) {
        cinemaAudio.playSlateSnap();
        setLogs((prev) => prev.filter((item) => item.id !== entryId));
      } else {
        console.error('[CYCLE_2027] Error eliminando en watch_logs:', error.message);
      }
    },
    [supabase]
  );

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
          const nextMain = next.filter((item) => !isCycle2027Record(item));
          setSelectedId(nextMain[0]?.id || null);
        }
        return next;
      });
    }
    setDeletingId(null);
  };

  const switchTab = (tab: 'telemetry' | 'vault') => {
    cinemaAudio.playSprocketTick();
    setActiveTab(tab);
  };

  const selectedLog = useMemo(
    () => vaultLogs.find((item) => item.id === selectedId) || null,
    [vaultLogs, selectedId]
  );

  const recentLogs = useMemo(() => vaultLogs.slice(0, 4), [vaultLogs]);

  const openRegisterModal = () => {
    cinemaAudio.playSprocketTick();
    setDuplicateNotice(null);
    setEditingLog(null);
    setModalOpen(true);
  };

  const openEditModal = (log: WatchLogEntry) => {
    cinemaAudio.playSprocketTick();
    setDuplicateNotice(null);
    setEditingLog(log);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingLog(null);
  };

  return (
    <div className="relative min-h-screen bg-[#030306] text-zinc-100 selection:bg-amber-400 selection:text-zinc-950 overflow-x-hidden pb-24 md:pb-0">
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

      {/* Barra Superior de Cabina con Pestañas */}
      <header className="sticky top-0 z-30 bg-[#05060a]/85 backdrop-blur-2xl border-b border-white/10">
        <div className="max-w-[1560px] mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <div
              onClick={() => switchTab('telemetry')}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
            >
              <motion.div
                whileHover={{ rotate: 180 }}
                transition={{ type: 'spring', stiffness: 220, damping: 14 }}
                className="p-2 rounded-xl bg-linear-to-br from-amber-400 via-orange-500 to-rose-500 text-zinc-950 shadow-[0_0_24px_rgba(245,158,11,0.45)]"
              >
                <Clapperboard className="w-5 h-5 stroke-[2.3]" />
              </motion.div>
              <div>
                <span className="font-black text-base sm:text-lg tracking-tight text-white block leading-none">
                  CineVault
                </span>
                <span className="hidden sm:block font-mono text-[9px] text-cyan-300 tracking-widest">
                  EDITING SUITE
                </span>
              </div>
            </div>

            <nav className="flex items-center gap-1 bg-black/80 border border-white/10 p-1 rounded-xl font-mono text-xs shrink-0">
              <button
                type="button"
                onClick={() => switchTab('telemetry')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg transition cursor-pointer ${
                  activeTab === 'telemetry'
                    ? 'bg-amber-400 text-zinc-950 font-bold shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Sala de Telemetría</span>
                <span className="sm:hidden text-[11px]">Radar</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('vault')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg transition cursor-pointer ${
                  activeTab === 'vault'
                    ? 'bg-cyan-400 text-zinc-950 font-bold shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Library className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Bóveda Activa</span>
                <span className="sm:hidden text-[11px]">Bóveda</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] tabular-nums ${
                    activeTab === 'vault'
                      ? 'bg-zinc-950/20 text-zinc-950'
                      : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  {vaultLogs.length}
                </span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <AmbientScorePlayer />

            <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/70 border border-white/10 font-mono text-[11px]">
              <span className="text-zinc-500">TC</span>
              <span className="text-amber-300 font-bold tabular-nums">
                {timecode}
              </span>
            </div>

            <div className="hidden sm:block">
              <ImportJsonButton
                existingTmdbIds={existingTmdbIds}
                onImported={fetchLogs}
              />
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={openRegisterModal}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-linear-to-r from-amber-400 via-orange-500 to-rose-500 text-zinc-950 font-extrabold text-xs tracking-wide shadow-[0_0_24px_rgba(245,158,11,0.4)] hover:brightness-110 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.6] shrink-0" />
              <span className="sm:hidden">Nueva</span>
              <span className="hidden sm:inline">Registrar Película</span>
            </motion.button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Cerrar sesión"
              className="flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-zinc-300 hover:text-rose-300 font-mono text-xs transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenido Dinámico según Pestaña */}
      <main className="relative z-10 max-w-[1560px] mx-auto px-4 sm:px-8 py-8">
        {duplicateNotice && (
          <div className="mb-6 rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 font-mono text-xs text-amber-200 flex items-center justify-between gap-4">
            <span>{duplicateNotice}</span>
            <button
              type="button"
              onClick={() => setDuplicateNotice(null)}
              className="text-amber-300 hover:text-white underline cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl bg-zinc-900/60 border border-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'vault' ? (
          <VaultCatalog
            logs={vaultLogs}
            selectedId={selectedId}
            onSelectLog={setSelectedId}
            onEditLog={openEditModal}
            onDeleteLog={handleDeleteLog}
            deletingId={deletingId}
          />
        ) : (
          <div className="space-y-8">
            <TechnicalTelemetry
              logs={logs}
              selectedLog={selectedLog}
              onOpenVault={() => switchTab('vault')}
              onAddYearMovie={handleAddYearMovie}
              onDeleteYearMovie={handleDeleteYearMovie}
            />

            <FilmstripReel
              logs={vaultLogs}
              selectedId={selectedId}
              onSelectLog={setSelectedId}
            />

            <EditingSuiteLab
              logs={vaultLogs}
              selectedLog={selectedLog}
              onSelectLog={setSelectedId}
            />

            {vaultLogs.length > 0 && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-base text-white flex items-center gap-2">
                        <Film className="w-4 h-4 text-amber-400" />
                        Últimos Rollos Proyectados
                      </h2>
                      <p className="font-mono text-[10px] text-zinc-400">
                        Mostrando los {recentLogs.length} más recientes · Haz clic para proyectar en el radar
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => switchTab('vault')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 font-mono text-xs text-cyan-300 font-semibold transition cursor-pointer"
                    >
                      <span>Ver todos en Bóveda ({vaultLogs.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {recentLogs.map((item) => {
                      const score = getTechnicalScore(item);
                      const isSelected = item.id === selectedId;
                      return (
                        <motion.div
                          key={item.id}
                          whileHover={{ x: 4 }}
                          onClick={() => {
                            setSelectedId(item.id);
                            cinemaAudio.playSprocketTick();
                          }}
                          className={`rounded-2xl p-3.5 border backdrop-blur-xl transition-colors cursor-pointer flex items-center gap-4 ${
                            isSelected
                              ? 'bg-zinc-900/90 border-amber-400/70 shadow-[0_0_32px_rgba(245,158,11,0.16)]'
                              : 'bg-[#090a10]/85 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {item.movies?.poster_url ? (
                            <img
                              src={item.movies.poster_url}
                              alt={item.movies.title}
                              className="w-12 h-18 rounded-xl object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-18 rounded-xl bg-zinc-800 shrink-0" />
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-bold text-sm text-white truncate">
                                {item.movies?.title}{' '}
                                <span className="font-normal text-zinc-400">
                                  ({item.movies?.release_year})
                                </span>
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono text-xs font-extrabold text-amber-300">
                                {score}
                              </span>
                            </div>

                            <p className="font-mono text-[11px] text-cyan-300 truncate">
                              Dir. {item.movies?.director} · DoP:{' '}
                              {item.movies?.cinematographer}
                            </p>

                            <div className="flex items-center gap-3 font-mono text-[10px] text-zinc-400">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" /> {item.watched_at}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MonitorPlay className="w-3 h-3" /> {item.format}
                              </span>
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
                </div>

                {/* Inspector Rápido Lateral */}
                <div className="lg:col-span-5 sticky top-24">
                  {selectedLog && (
                    <div className="rounded-2xl bg-[#090a10]/90 backdrop-blur-xl border border-white/10 p-6 space-y-4">
                      <div className="flex items-start gap-4">
                        {selectedLog.movies?.poster_url && (
                          <img
                            src={selectedLog.movies.poster_url}
                            alt={selectedLog.movies.title}
                            className="w-20 h-28 rounded-xl object-cover border border-amber-400/40 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                              ● FICHA DE INSPECCIÓN
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditModal(selectedLog)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 font-mono text-[10px] font-bold text-cyan-300 transition cursor-pointer"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                              <span>Calificar</span>
                            </button>
                          </div>
                          <h3 className="text-lg font-extrabold text-white leading-tight">
                            {selectedLog.movies?.title}
                          </h3>
                          <p className="font-mono text-[11px] text-cyan-300">
                            Dir: {selectedLog.movies?.director}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-400">
                            DoP: {selectedLog.movies?.cinematographer}
                          </p>
                        </div>
                      </div>

                      {selectedLog.movies?.cast_members &&
                        selectedLog.movies.cast_members.length > 0 && (
                          <p className="font-mono text-[10px] text-zinc-400 flex items-center gap-1.5 pt-2 border-t border-white/10">
                            <Users className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="truncate">
                              {selectedLog.movies.cast_members.slice(0, 4).join(' · ')}
                            </span>
                          </p>
                        )}

                      <div className="space-y-2 pt-2 border-t border-white/10">
                        {[
                          { label: 'Fotografía & Iluminación', val: selectedLog.cinematography, color: 'bg-cyan-400' },
                          { label: 'Guion & Dramaturgia', val: selectedLog.screenplay, color: 'bg-amber-400' },
                          { label: 'Diseño Sonoro & Música', val: selectedLog.sound, color: 'bg-rose-400' },
                          { label: 'Dirección & Puesta en Escena', val: selectedLog.direction, color: 'bg-purple-400' },
                          { label: 'Montaje & Ritmo', val: selectedLog.pacing, color: 'bg-emerald-400' },
                        ].map((bar) => (
                          <div key={bar.label} className="space-y-1">
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className="text-zinc-300">{bar.label}</span>
                              <span className="font-bold text-white">{bar.val}/10</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${bar.color}`}
                                style={{ width: `${bar.val * 10}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {selectedLog.personal_note && (
                        <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 space-y-1">
                          <p className="font-mono text-[10px] uppercase text-amber-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" /> Nota de Sala de Montaje
                          </p>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {selectedLog.personal_note}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Botón flotante rápido para móvil */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={openRegisterModal}
        aria-label="Registrar película"
        className="md:hidden fixed bottom-5 right-5 z-40 flex items-center gap-1.5 px-4 py-3.5 rounded-full bg-linear-to-r from-amber-400 via-orange-500 to-rose-500 text-zinc-950 font-black text-xs uppercase tracking-wider shadow-[0_10px_28px_rgba(245,158,11,0.45)] border border-white/25 cursor-pointer"
      >
        <Plus className="w-4 h-4 stroke-[2.8]" />
        <span>Registrar</span>
      </motion.button>

      <LogMovieModal
        open={modalOpen}
        editingLog={editingLog}
        existingTmdbIds={existingTmdbIds}
        existingMovieKeys={existingMovieKeys}
        onClose={closeModal}
        onSaved={() => {
          setDuplicateNotice(null);
          fetchLogs();
        }}
      />
    </div>
  );
}