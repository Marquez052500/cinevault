'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { WatchFormat, WatchLogEntry } from '@/types/vault';
import {
  X,
  Search,
  Film,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Camera,
  Pencil,
  AlertTriangle,
} from 'lucide-react';

interface LogMovieModalProps {
  open: boolean;
  editingLog?: WatchLogEntry | null;
  existingTmdbIds?: number[];
  existingMovieKeys?: string[];
  onClose: () => void;
  onSaved: () => void;
}

interface TmdbSearchResult {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
}

interface SelectedMovieDetails {
  tmdb_id: number;
  title: string;
  release_year: number | null;
  director: string;
  cinematographer: string;
  poster_url: string | null;
  runtime: number | null;
  overview: string;
  genres: string[];
  cast_members: string[];
}

function normalizeTitleKey(title?: string | null, year?: number | null): string {
  const cleanTitle = (title || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${cleanTitle}::${year ?? ''}`;
}

export default function LogMovieModal({
  open,
  editingLog = null,
  existingTmdbIds = [],
  existingMovieKeys = [],
  onClose,
  onSaved,
}: LogMovieModalProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<TmdbSearchResult[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<SelectedMovieDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [watchedAt, setWatchedAt] = useState('');
  const [format, setFormat] = useState<WatchFormat>('PC');
  const [rewatch, setRewatch] = useState(false);
  const [cinematography, setCinematography] = useState(7);
  const [screenplay, setScreenplay] = useState(7);
  const [sound, setSound] = useState(7);
  const [direction, setDirection] = useState(7);
  const [pacing, setPacing] = useState(7);
  const [personalNote, setPersonalNote] = useState('');

  const [addSceneNote, setAddSceneNote] = useState(false);
  const [shotType, setShotType] = useState('Plano Secuencia');
  const [palette, setPalette] = useState<string[]>(['#0f172a', '#f59e0b', '#06b6d4']);
  const [colorDraft, setColorDraft] = useState('#e11d48');
  const [analysisNote, setAnalysisNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();
  const isEditing = Boolean(editingLog);

  useEffect(() => {
    setError(null);
    if (editingLog) {
      setSelectedMovie(null);
      setResults([]);
      setWatchedAt(editingLog.watched_at || new Date().toISOString().slice(0, 10));
      setFormat(editingLog.format || 'PC');
      setRewatch(Boolean(editingLog.rewatch));
      setCinematography(editingLog.cinematography ?? 7);
      setScreenplay(editingLog.screenplay ?? 7);
      setSound(editingLog.sound ?? 7);
      setDirection(editingLog.direction ?? 7);
      setPacing(editingLog.pacing ?? 7);
      setPersonalNote(editingLog.personal_note || '');
      setAddSceneNote(false);
      setAnalysisNote('');
    } else {
      setSelectedMovie(null);
      setResults([]);
      setQuery('');
      setWatchedAt(new Date().toISOString().slice(0, 10));
      setFormat('PC');
      setRewatch(false);
      setCinematography(7);
      setScreenplay(7);
      setSound(7);
      setDirection(7);
      setPacing(7);
      setPersonalNote('');
      setAddSceneNote(false);
      setAnalysisNote('');
    }
  }, [editingLog, open]);

  const isDuplicateSelection = useMemo(() => {
    if (isEditing || !selectedMovie) return false;
    const byTmdb = existingTmdbIds.includes(selectedMovie.tmdb_id);
    const byTitleYear = existingMovieKeys.includes(
      normalizeTitleKey(selectedMovie.title, selectedMovie.release_year)
    );
    return byTmdb || byTitleYear;
  }, [isEditing, selectedMovie, existingTmdbIds, existingMovieKeys]);

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/tmdb?query=${encodeURIComponent(query)}`);
      const data = await res.json();
      setResults(data.results?.slice(0, 6) || []);
    } catch {
      setError('No se pudo conectar con TMDB');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = async (tmdbId: number) => {
    cinemaAudio.playSprocketTick();
    setLoadingDetails(true);
    setError(null);
    try {
      const res = await fetch(`/api/tmdb?id=${tmdbId}`);
      const data: SelectedMovieDetails = await res.json();
      setSelectedMovie(data);
      setResults([]);

      const existsInVault =
        existingTmdbIds.includes(data.tmdb_id) ||
        existingMovieKeys.includes(normalizeTitleKey(data.title, data.release_year));

      if (existsInVault) {
        setError(
          `"${data.title}" ya está registrada en la Bóveda Activa. No se puede añadir por duplicado; edítala desde el catálogo si quieres cambiar su nota.`
        );
      }
    } catch {
      setError('Error cargando ficha técnica de TMDB');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing && !selectedMovie) return;

    if (!isEditing && selectedMovie && isDuplicateSelection) {
      setError(
        `"${selectedMovie.title}" ya está registrada en la Bóveda Activa. Edítala desde el catálogo en lugar de crear un duplicado.`
      );
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError('Sesión expirada. Inicia sesión nuevamente.');
        setSaving(false);
        return;
      }

      if (isEditing && editingLog) {
        const { error: updateErr } = await supabase
          .from('watch_logs')
          .update({
            watched_at: watchedAt || new Date().toISOString().slice(0, 10),
            format,
            rewatch,
            cinematography,
            screenplay,
            sound,
            direction,
            pacing,
            personal_note: personalNote.trim() || null,
          })
          .eq('id', editingLog.id);

        if (updateErr) {
          throw new Error(updateErr.message || 'Error actualizando calificación');
        }

        if (addSceneNote && analysisNote.trim()) {
          const { error: sceneErr } = await supabase.from('scene_notes').insert({
            log_id: editingLog.id,
            user_id: user.id,
            shot_type: shotType,
            color_palette: palette,
            analysis_note: analysisNote.trim(),
          });

          if (sceneErr) {
            throw new Error(sceneErr.message);
          }
        }
      } else if (selectedMovie) {
        const { data: existingLogForMovie } = await supabase
          .from('watch_logs')
          .select('id, movies!inner(tmdb_id)')
          .eq('user_id', user.id)
          .eq('movies.tmdb_id', selectedMovie.tmdb_id)
          .maybeSingle();

        if (existingLogForMovie?.id) {
          setError(
            `"${selectedMovie.title}" ya está registrada en tu Bóveda Activa.`
          );
          setSaving(false);
          return;
        }

        const { data: movieRow, error: movieErr } = await supabase
          .from('movies')
          .upsert(
            {
              tmdb_id: selectedMovie.tmdb_id,
              title: selectedMovie.title,
              release_year: selectedMovie.release_year,
              director: selectedMovie.director,
              cinematographer: selectedMovie.cinematographer,
              poster_url: selectedMovie.poster_url,
              runtime: selectedMovie.runtime,
              overview: selectedMovie.overview,
              genres: selectedMovie.genres || [],
              cast_members: selectedMovie.cast_members || [],
            },
            { onConflict: 'tmdb_id' }
          )
          .select('id')
          .single();

        if (movieErr || !movieRow) {
          throw new Error(movieErr?.message || 'Error guardando película');
        }

        const { data: logRow, error: logErr } = await supabase
          .from('watch_logs')
          .insert({
            user_id: user.id,
            movie_id: movieRow.id,
            watched_at: watchedAt || new Date().toISOString().slice(0, 10),
            format,
            rewatch,
            cinematography,
            screenplay,
            sound,
            direction,
            pacing,
            personal_note: personalNote.trim() || null,
          })
          .select('id')
          .single();

        if (logErr || !logRow) {
          throw new Error(logErr?.message || 'Error guardando registro técnico');
        }

        if (addSceneNote && analysisNote.trim()) {
          const { error: sceneErr } = await supabase.from('scene_notes').insert({
            log_id: logRow.id,
            user_id: user.id,
            shot_type: shotType,
            color_palette: palette,
            analysis_note: analysisNote.trim(),
          });

          if (sceneErr) {
            throw new Error(sceneErr.message);
          }
        }
      }

      cinemaAudio.playShutterEngage();
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setSaving(false);
    }
  };

  const avgPreview = (
    (cinematography + screenplay + sound + direction + pacing) /
    5
  ).toFixed(2);

  const showForm = isEditing || Boolean(selectedMovie);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#08090e] border border-white/15 shadow-[0_30px_120px_rgba(0,0,0,0.95)] overflow-hidden my-auto">
        <div className="px-6 py-4 bg-zinc-950 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {isEditing ? (
              <Pencil className="w-5 h-5 text-cyan-400" />
            ) : (
              <Film className="w-5 h-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-bold text-base text-white">
                {isEditing
                  ? 'Editar Calificación de Rollo'
                  : 'Registrar Nuevo Rollo en Bóveda'}
              </h2>
              <p className="font-mono text-[10px] text-zinc-400">
                {isEditing
                  ? 'AJUSTA LOS 5 EJES TÉCNICOS · FECHA · PANTALLA · APUNTES'
                  : 'METADATOS TMDB + GÉNEROS + ELENCO + TELEMETRÍA'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-6">
          {!isEditing && (
            <div>
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar película en TMDB (ej. Blade Runner 2049, Parasite...)"
                    className="w-full bg-zinc-950 border border-white/15 focus:border-amber-400/70 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs font-mono uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
                >
                  {searching ? 'BUSCANDO...' : 'BUSCAR'}
                </button>
              </form>

              {results.length > 0 && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {results.map((item) => {
                    const alreadyInVault = existingTmdbIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectResult(item.id)}
                        className="flex items-center gap-3 p-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/10 hover:border-amber-400/50 text-left transition cursor-pointer"
                      >
                        {item.poster_path ? (
                          <img
                            src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                            alt={item.title}
                            className="w-9 h-13 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-13 rounded-lg bg-zinc-800 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-zinc-400">
                              {item.release_date?.slice(0, 4) || 'S/F'}
                            </span>
                            {alreadyInVault && (
                              <span className="font-mono text-[9px] px-1.5 py-0.2 rounded bg-amber-400/15 border border-amber-400/40 text-amber-300">
                                EN BÓVEDA
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {loadingDetails && (
                <p className="mt-3 font-mono text-xs text-amber-300 animate-pulse">
                  Extrayendo créditos de dirección, fotografía, géneros y reparto...
                </p>
              )}
            </div>
          )}

          {showForm && (
            <form onSubmit={handleSaveLog} className="space-y-6">
              {isEditing && editingLog?.movies ? (
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-950 border border-cyan-400/30">
                  {editingLog.movies.poster_url && (
                    <img
                      src={editingLog.movies.poster_url}
                      alt={editingLog.movies.title}
                      className="w-16 h-24 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-base text-white truncate">
                        {editingLog.movies.title}{' '}
                        {editingLog.movies.release_year && (
                          <span className="text-zinc-400 font-normal">
                            ({editingLog.movies.release_year})
                          </span>
                        )}
                      </h3>
                      <span className="px-2.5 py-1 rounded-lg bg-cyan-400/15 border border-cyan-400/40 font-mono text-xs font-bold text-cyan-300">
                        Prom. {avgPreview} / 10
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-cyan-300">
                      Dir. {editingLog.movies.director} · DoP:{' '}
                      {editingLog.movies.cinematographer}
                    </p>
                  </div>
                </div>
              ) : (
                selectedMovie && (
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-950 border border-amber-400/30">
                    {selectedMovie.poster_url && (
                      <img
                        src={selectedMovie.poster_url}
                        alt={selectedMovie.title}
                        className="w-16 h-24 rounded-xl object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-extrabold text-base text-white truncate">
                          {selectedMovie.title}{' '}
                          <span className="text-zinc-400 font-normal">
                            ({selectedMovie.release_year})
                          </span>
                        </h3>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono text-xs font-bold text-amber-300">
                          {avgPreview} / 10
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-cyan-300">
                        Dir. {selectedMovie.director} · DoP: {selectedMovie.cinematographer}
                      </p>
                      {selectedMovie.genres?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {selectedMovie.genres.map((g) => (
                            <span
                              key={g}
                              className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[9px] text-zinc-300"
                            >
                              {g}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              {isDuplicateSelection && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 p-3 font-mono text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Esta película ya está en la Bóveda Activa. No se permite añadir duplicados.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1">
                    Fecha de Visionado
                  </label>
                  <input
                    type="date"
                    value={watchedAt}
                    onChange={(e) => setWatchedAt(e.target.value)}
                    className="w-full bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1">
                    Formato de Pantalla
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as WatchFormat)}
                    className="w-full bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-white"
                  >
                    <option value="Cine">Cine (Sala)</option>
                    <option value="Smart TV">Smart TV</option>
                    <option value="PC">PC / Monitor</option>
                    <option value="Móvil">Móvil</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setRewatch(!rewatch)}
                    className={`w-full py-2 px-3 rounded-xl border font-mono text-xs transition cursor-pointer ${
                      rewatch
                        ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 font-bold'
                        : 'bg-zinc-950 border-white/15 text-zinc-400'
                    }`}
                  >
                    {rewatch ? '✓ REVISIONADO (REWATCH)' : 'PRIMERA VEZ'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-zinc-950/90 border border-white/10 p-4 space-y-3.5">
                <p className="font-mono text-[10px] uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Desglose Técnico (1 a 10)
                </p>

                {[
                  { label: '01 · Dirección de Fotografía', val: cinematography, set: setCinematography },
                  { label: '02 · Guion y Estructura', val: screenplay, set: setScreenplay },
                  { label: '03 · Diseño Sonoro y Banda Sonora', val: sound, set: setSound },
                  { label: '04 · Puesta en Escena y Dirección', val: direction, set: setDirection },
                  { label: '05 · Montaje y Ritmo', val: pacing, set: setPacing },
                ].map((axis) => (
                  <div key={axis.label} className="space-y-1">
                    <div className="flex justify-between font-mono text-xs">
                      <span className="text-zinc-300">{axis.label}</span>
                      <span className="font-bold text-cyan-300">{axis.val} / 10</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={axis.val}
                      onChange={(e) => axis.set(Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-zinc-400 mb-1.5">
                  Apunte de Sala de Montaje (Opcional)
                </label>
                <textarea
                  rows={3}
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="Notas sobre iluminación, bloqueos de cámara, uso del fuera de campo..."
                  className="w-full bg-zinc-950 border border-white/15 rounded-xl p-3 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400/60"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-zinc-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-cyan-300 flex items-center gap-2">
                    <Camera className="w-4 h-4" /> Frame Vault · Analizar Plano Clave
                  </span>
                  <button
                    type="button"
                    onClick={() => setAddSceneNote(!addSceneNote)}
                    className="font-mono text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 cursor-pointer"
                  >
                    {addSceneNote ? 'Ocultar' : '+ Añadir Plano'}
                  </button>
                </div>

                {addSceneNote && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                          Encuadre / Movimiento
                        </label>
                        <select
                          value={shotType}
                          onChange={(e) => setShotType(e.target.value)}
                          className="w-full bg-zinc-900 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-white"
                        >
                          <option>Plano Secuencia</option>
                          <option>Gran Plano General</option>
                          <option>Primer Plano / Insert</option>
                          <option>Contrapicado</option>
                          <option>Travelling / Dolly Zoom</option>
                          <option>Plano Cenital</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                          Paleta Cromática del Fotograma
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={colorDraft}
                            onChange={(e) => setColorDraft(e.target.value)}
                            className="w-9 h-9 rounded-lg bg-transparent cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (palette.length < 6) setPalette([...palette, colorDraft]);
                            }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {palette.map((hex, i) => (
                              <button
                                key={`${hex}-${i}`}
                                type="button"
                                onClick={() =>
                                  setPalette(palette.filter((_, idx) => idx !== i))
                                }
                                title="Clic para quitar color"
                                className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center group cursor-pointer"
                                style={{ backgroundColor: hex }}
                              >
                                <Trash2 className="w-3 h-3 text-white opacity-0 group-hover:opacity-100 drop-shadow" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={analysisNote}
                      onChange={(e) => setAnalysisNote(e.target.value)}
                      placeholder="Describe la composición, contraste de luz o simbolismo de este plano..."
                      className="w-full bg-zinc-900 border border-white/15 rounded-xl p-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {error && (
                <p className="font-mono text-xs text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-xl p-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving || isDuplicateSelection}
                className="w-full py-3.5 rounded-2xl bg-linear-to-r from-amber-400 via-orange-500 to-rose-500 text-zinc-950 font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 shadow-[0_0_30px_rgba(245,158,11,0.4)] hover:brightness-110 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                {isDuplicateSelection
                  ? 'YA REGISTRADA EN BÓVEDA'
                  : saving
                  ? isEditing
                    ? 'ACTUALIZANDO EN SUPABASE...'
                    : 'ARCHIVANDO EN SUPABASE...'
                  : isEditing
                  ? 'GUARDAR CAMBIOS DE CALIFICACIÓN'
                  : 'GUARDAR ANÁLISIS EN BÓVEDA'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}