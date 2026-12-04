'use client';

import { memo } from 'react';
import { motion } from 'framer-motion';
import { WatchLogEntry, getDisplayScore } from '@/types/vault';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { Film, Palette } from 'lucide-react';

interface FilmstripReelProps {
  logs: WatchLogEntry[];
  selectedId: string | null;
  onSelectLog: (id: string) => void;
}

function FilmstripReelComponent({
  logs,
  selectedId,
  onSelectLog,
}: FilmstripReelProps) {
  const reelItems = logs.slice(0, 14);
  if (reelItems.length === 0) return null;

  return (
    <section className="rounded-2xl bg-[#06070b] border border-white/12 p-4 sm:p-5 space-y-3 shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
          <Film className="w-4 h-4 text-amber-400" />
          Carrete de Proyección 35mm · Últimos {reelItems.length} Rollos
        </h3>
        <span className="font-mono text-[10px] text-zinc-400 hidden sm:inline">
          DESLIZA Y SELECCIONA PARA INSPECCIONAR
        </span>
      </div>

      {/* Cinta de celuloide con perforaciones */}
      <div className="relative rounded-xl bg-black/90 border-y-2 border-zinc-800 py-2.5 px-3 overflow-x-auto">
        <div className="flex items-stretch gap-3 min-w-max">
          {reelItems.map((item, index) => {
            const isSelected = item.id === selectedId;
            const palette =
              item.scene_notes?.flatMap((n) => n.color_palette || []).slice(0, 4) || [];

            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ y: -3 }}
                onClick={() => {
                  cinemaAudio.playSprocketTick();
                  onSelectLog(item.id);
                }}
                className={`group w-36 rounded-xl border p-2 text-left transition flex flex-col justify-between cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-amber-400/12 border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.24)]'
                    : 'bg-zinc-950/90 border-white/10 hover:border-white/30'
                }`}
              >
                {/* Perforaciones superiores 35mm */}
                <div className="flex justify-between px-1 mb-1.5 opacity-45">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-2.5 h-1.5 rounded-[2px] bg-zinc-700"
                    />
                  ))}
                </div>

                <div className="relative">
                  {item.movies?.poster_url ? (
                    <img
                      src={item.movies.poster_url}
                      alt={item.movies.title}
                      loading="lazy"
                      className="w-full h-40 rounded-lg object-cover border border-white/10"
                    />
                  ) : (
                    <div className="w-full h-40 rounded-lg bg-zinc-900" />
                  )}

                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[9px] text-zinc-300">
                    #{String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950 font-mono text-[10px] font-black">
                    {getDisplayScore(item)}
                  </span>
                </div>

                <div className="mt-2 space-y-1">
                  <p className="text-xs font-extrabold text-white truncate">
                    {item.movies?.title}
                  </p>
                  <p className="font-mono text-[10px] text-cyan-300 truncate">
                    {item.movies?.release_year} · {item.format}
                  </p>

                  {/* Swatches cromáticos si existen notas de plano */}
                  {palette.length > 0 ? (
                    <div className="flex items-center gap-1 pt-0.5">
                      <Palette className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                      {palette.map((hex, idx) => (
                        <span
                          key={`${hex}-${idx}`}
                          className="w-3 h-3 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Perforaciones inferiores 35mm */}
                <div className="flex justify-between px-1 mt-2 opacity-45">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-2.5 h-1.5 rounded-[2px] bg-zinc-700"
                    />
                  ))}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const FilmstripReel = memo(FilmstripReelComponent);
export default FilmstripReel;