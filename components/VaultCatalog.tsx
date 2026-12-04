'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cinemaAudio } from '@/lib/cinemaAudio';
import {
  WatchLogEntry,
  WatchFormat,
  getDisplayScore,
} from '@/types/vault';
import {
  Search,
  RotateCcw,
  Film,
  Calendar,
  MonitorPlay,
  Repeat,
  Camera,
  Trash2,
  Users,
  FileText,
  SlidersHorizontal,
  ChevronDown,
  X,
  Pencil,
} from 'lucide-react';

interface VaultCatalogProps {
  logs: WatchLogEntry[];
  selectedId: string | null;
  onSelectLog: (id: string) => void;
  onEditLog?: (log: WatchLogEntry) => void;
  onDeleteLog: (id: string) => void;
  deletingId: string | null;
}

const STANDARD_TMDB_GENRES = [
  'Acción',
  'Animación',
  'Aventura',
  'Bélica',
  'Ciencia ficción',
  'Comedia',
  'Crimen',
  'Documental',
  'Drama',
  'Familia',
  'Fantasía',
  'Historia',
  'Misterio',
  'Música',
  'Película de TV',
  'Romance',
  'Suspense',
  'Terror',
  'Western',
];

const PAGE_SIZE = 36;

export default function VaultCatalog({
  logs,
  selectedId,
  onSelectLog,
  onEditLog,
  onDeleteLog,
  deletingId,
}: VaultCatalogProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('ALL');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedDirector, setSelectedDirector] = useState('ALL');
  const [selectedActor, setSelectedActor] = useState('ALL');
  const [selectedFormat, setSelectedFormat] = useState<'ALL' | WatchFormat>('ALL');
  const [sortBy, setSortBy] = useState<'date' | 'score' | 'year'>('date');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    searchTerm,
    selectedGenre,
    selectedYear,
    selectedDirector,
    selectedActor,
    selectedFormat,
    sortBy,
  ]);

  const filterOptions = useMemo(() => {
    const genreCounts = new Map<string, number>();
    STANDARD_TMDB_GENRES.forEach((g) => genreCounts.set(g, 0));

    const years = new Set<number>();
    const directors = new Set<string>();
    const actors = new Set<string>();

    logs.forEach((item) => {
      item.movies?.genres?.forEach((g) => {
        genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
      });
      if (item.movies?.release_year) years.add(item.movies.release_year);
      if (item.movies?.director && item.movies.director !== 'Desconocido') {
        directors.add(item.movies.director);
      }
      item.movies?.cast_members?.forEach((a) => actors.add(a));
    });

    const genres = Array.from(genreCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      genres,
      years: Array.from(years).sort((a, b) => b - a),
      directors: Array.from(directors).sort((a, b) => a.localeCompare(b)),
      actors: Array.from(actors).sort((a, b) => a.localeCompare(b)),
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return logs
      .filter((item) => {
        if (selectedFormat !== 'ALL' && item.format !== selectedFormat) return false;
        if (
          selectedGenre !== 'ALL' &&
          !(item.movies?.genres || []).includes(selectedGenre)
        ) {
          return false;
        }
        if (
          selectedYear !== 'ALL' &&
          String(item.movies?.release_year) !== selectedYear
        ) {
          return false;
        }
        if (
          selectedDirector !== 'ALL' &&
          item.movies?.director !== selectedDirector
        ) {
          return false;
        }
        if (
          selectedActor !== 'ALL' &&
          !(item.movies?.cast_members || []).includes(selectedActor)
        ) {
          return false;
        }

        if (!q) return true;
        const title = item.movies?.title?.toLowerCase() || '';
        const director = item.movies?.director?.toLowerCase() || '';
        const dop = item.movies?.cinematographer?.toLowerCase() || '';
        const genres = (item.movies?.genres || []).join(' ').toLowerCase();
        const cast = (item.movies?.cast_members || []).join(' ').toLowerCase();

        return (
          title.includes(q) ||
          director.includes(q) ||
          dop.includes(q) ||
          genres.includes(q) ||
          cast.includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'score') return getDisplayScore(b) - getDisplayScore(a);
        if (sortBy === 'year') {
          return (b.movies?.release_year || 0) - (a.movies?.release_year || 0);
        }
        return b.watched_at.localeCompare(a.watched_at);
      });
  }, [
    logs,
    searchTerm,
    selectedGenre,
    selectedYear,
    selectedDirector,
    selectedActor,
    selectedFormat,
    sortBy,
  ]);

  const visibleLogs = useMemo(
    () => filteredLogs.slice(0, visibleCount),
    [filteredLogs, visibleCount]
  );

  const hasMore = visibleCount < filteredLogs.length;
  const remainingCount = filteredLogs.length - visibleCount;

  const hasActiveFilters =
    searchTerm !== '' ||
    selectedGenre !== 'ALL' ||
    selectedYear !== 'ALL' ||
    selectedDirector !== 'ALL' ||
    selectedActor !== 'ALL' ||
    selectedFormat !== 'ALL';

  const resetFilters = () => {
    cinemaAudio.playSprocketTick();
    setSearchTerm('');
    setSelectedGenre('ALL');
    setSelectedYear('ALL');
    setSelectedDirector('ALL');
    setSelectedActor('ALL');
    setSelectedFormat('ALL');
  };

  const selectedLog = useMemo(
    () =>
      filteredLogs.find((item) => item.id === selectedId) ||
      filteredLogs[0] ||
      null,
    [filteredLogs, selectedId]
  );

  return (
    <section className="space-y-6">
      {/* Barra de Filtros */}
      <div className="rounded-2xl bg-[#090a10]/90 md:backdrop-blur-xl border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-amber-400" />
              Catálogo Completo de Bóveda ({filteredLogs.length} de {logs.length})
            </h2>
            <p className="font-mono text-[10px] text-zinc-400">
              Haz clic en cualquier póster para abrir su Ficha Técnica · Filtra por género, año, director o actor
            </p>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 font-mono text-[10px] text-rose-300 hover:bg-rose-500/25 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Limpiar filtros
              </button>
            )}

            <div className="inline-flex items-center gap-1 bg-zinc-950 border border-white/10 rounded-xl p-1 font-mono text-[10px]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500 ml-1.5" />
              {[
                { id: 'date', label: 'Recientes' },
                { id: 'score', label: 'Nota TMDB' },
                { id: 'year', label: 'Año' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id as 'date' | 'score' | 'year')}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    sortBy === opt.id
                      ? 'bg-amber-400 text-zinc-950 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar título, DoP, palabra clave..."
              className="w-full bg-zinc-950 border border-white/15 focus:border-amber-400/70 rounded-xl pl-10 pr-3 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          <select
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="md:col-span-2 bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-emerald-400/60"
          >
            <option value="ALL">Género: Todos</option>
            {filterOptions.genres.map((g) => (
              <option key={g.name} value={g.name}>
                {g.name} ({g.count})
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="md:col-span-1 bg-zinc-950 border border-white/15 rounded-xl px-2.5 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-cyan-400/60"
          >
            <option value="ALL">Año</option>
            {filterOptions.years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedDirector}
            onChange={(e) => setSelectedDirector(e.target.value)}
            className="md:col-span-2 bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-amber-400/60"
          >
            <option value="ALL">Director: Todos</option>
            {filterOptions.directors.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={selectedActor}
            onChange={(e) => setSelectedActor(e.target.value)}
            className="md:col-span-2 bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-rose-400/60"
          >
            <option value="ALL">Actor: Todos</option>
            {filterOptions.actors.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={selectedFormat}
            onChange={(e) =>
              setSelectedFormat(e.target.value as 'ALL' | WatchFormat)
            }
            className="md:col-span-1 bg-zinc-950 border border-white/15 rounded-xl px-2.5 py-2 font-mono text-xs text-zinc-200 focus:outline-none"
          >
            <option value="ALL">Pantalla</option>
            <option value="Cine">Cine</option>
            <option value="Smart TV">Smart TV</option>
            <option value="PC">PC</option>
            <option value="Móvil">Móvil</option>
          </select>
        </div>
      </div>

      {/* Grilla Full-Width */}
      <div className="space-y-6">
        {filteredLogs.length === 0 ? (
          <div className="rounded-2xl bg-[#090a10]/90 border border-dashed border-white/15 p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-white">
              No hay películas que coincidan con esa combinación de filtros
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {visibleLogs.map((item) => {
                const score = getDisplayScore(item);
                const isSelected = inspectorOpen && selectedLog?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelectLog(item.id);
                      setInspectorOpen(true);
                      cinemaAudio.playSprocketTick();
                    }}
                    className={`group relative rounded-2xl overflow-hidden border-2 bg-zinc-950 cursor-pointer transition-transform duration-200 hover:-translate-y-1 ${
                      isSelected
                        ? 'border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="relative aspect-2/3 bg-zinc-900 overflow-hidden">
                      {item.movies?.poster_url ? (
                        <img
                          src={item.movies.poster_url}
                          alt={item.movies.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover md:group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600 font-mono text-xs">
                          SIN PÓSTER
                        </div>
                      )}

                      <div className="absolute inset-0 bg-linear-to-t from-black via-black/30 to-transparent" />

                      <span
                        title="Puntuación TMDB"
                        className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-black/85 border border-amber-400/50 font-mono text-xs font-extrabold text-amber-300"
                      >
                        {score}
                      </span>

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLog(item.id);
                        }}
                        title="Eliminar registro"
                        className="absolute top-2.5 left-2.5 p-1.5 rounded-lg bg-black/80 text-zinc-400 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="absolute bottom-2.5 left-3 right-3 space-y-0.5">
                        <p className="font-bold text-xs text-white truncate">
                          {item.movies?.title}
                        </p>
                        <p className="font-mono text-[10px] text-cyan-300 truncate">
                          {item.movies?.release_year} · {item.movies?.director}
                        </p>
                      </div>
                    </div>

                    <div className="px-2.5 py-2 bg-[#07080c] border-t border-white/10 flex items-center justify-between font-mono text-[9px] text-zinc-400">
                      <span>F:{item.cinematography}</span>
                      <span>G:{item.screenplay}</span>
                      <span>S:{item.sound}</span>
                      <span>D:{item.direction}</span>
                      <span>R:{item.pacing}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    cinemaAudio.playSprocketTick();
                    setVisibleCount((prev) => prev + PAGE_SIZE);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-mono text-xs font-bold transition cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>
                    Cargar más rollos ({Math.min(PAGE_SIZE, remainingCount)} de{' '}
                    {remainingCount} restantes)
                  </span>
                </button>
                <span className="font-mono text-[10px] text-zinc-500">
                  Mostrando {visibleLogs.length} de {filteredLogs.length}
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Drawer Lateral Flotante de Ficha Técnica */}
      <AnimatePresence>
        {inspectorOpen && selectedLog && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectorOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-[#08090f] border-l border-white/15 shadow-[0_0_60px_rgba(0,0,0,0.9)] overflow-y-auto p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                  ● FICHA DE INSPECCIÓN TÉCNICA
                </span>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-start gap-4">
                {selectedLog.movies?.poster_url && (
                  <img
                    src={selectedLog.movies.poster_url}
                    alt={selectedLog.movies.title}
                    className="w-24 h-36 rounded-xl object-cover border border-amber-400/40 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h3 className="text-lg font-extrabold text-white leading-tight">
                    {selectedLog.movies?.title}{' '}
                    {selectedLog.movies?.release_year && (
                      <span className="text-zinc-400 font-normal">
                        ({selectedLog.movies.release_year})
                      </span>
                    )}
                  </h3>
                  <p className="font-mono text-xs text-cyan-300">
                    Dir. {selectedLog.movies?.director}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-400">
                    DoP: {selectedLog.movies?.cinematographer}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono text-xs font-extrabold text-amber-300">
                      Nota TMDB: {getDisplayScore(selectedLog)} / 10
                    </span>

                    {onEditLog && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectorOpen(false);
                          onEditLog(selectedLog);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 font-mono text-xs font-bold text-cyan-300 transition cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Editar calificación</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {selectedLog.movies?.genres && selectedLog.movies.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/10">
                  {selectedLog.movies.genres.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setSelectedGenre(g);
                        setInspectorOpen(false);
                      }}
                      title="Filtrar por este género"
                      className="px-2 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 font-mono text-[10px] text-emerald-300 cursor-pointer"
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}

              {selectedLog.movies?.cast_members &&
                selectedLog.movies.cast_members.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    {selectedLog.movies.cast_members.slice(0, 6).map((actor) => (
                      <button
                        key={actor}
                        type="button"
                        onClick={() => {
                          setSelectedActor(actor);
                          setInspectorOpen(false);
                        }}
                        title="Filtrar por este actor"
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-rose-500/15 border border-white/10 font-mono text-[9px] text-zinc-300 cursor-pointer"
                      >
                        {actor}
                      </button>
                    ))}
                  </div>
                )}

              <div className="flex flex-wrap gap-3 font-mono text-[10px] text-zinc-400 pt-3 border-t border-white/10">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {selectedLog.watched_at}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MonitorPlay className="w-3 h-3" /> {selectedLog.format}
                </span>
                {selectedLog.rewatch && (
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Repeat className="w-3 h-3" /> Rewatch
                  </span>
                )}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-white/10">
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
                    <FileText className="w-3.5 h-3.5" /> Apunte Crítico
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {selectedLog.personal_note}
                  </p>
                </div>
              )}

              {selectedLog.scene_notes?.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <p className="font-mono text-[10px] uppercase text-cyan-300 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" /> Frame Vault ({selectedLog.scene_notes.length})
                  </p>
                  {selectedLog.scene_notes.map((scene) => (
                    <div
                      key={scene.id}
                      className="rounded-xl bg-zinc-950 border border-cyan-500/25 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-cyan-300 font-semibold">
                          {scene.shot_type}
                        </span>
                        <div className="flex gap-1">
                          {(scene.color_palette || []).map((hex, i) => (
                            <span
                              key={`${hex}-${i}`}
                              className="w-3.5 h-3.5 rounded-full border border-white/30"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-zinc-300">
                        {scene.analysis_note}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </section>
  );
}