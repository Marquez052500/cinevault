'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ImportJsonButtonProps {
  existingTmdbIds: number[];
  onImported: () => void;
}

interface RawJsonMovie {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
  overview?: string;
  vote_average?: number;
  genres?: { id: number; name: string }[] | string[];
}

export default function ImportJsonButton({
  existingTmdbIds,
  onImported,
}: ImportJsonButtonProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState('');
  const [doneCount, setDoneCount] = useState<number | null>(null);

  const supabase = createClient();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setDoneCount(null);
    setProgress('Leyendo JSON...');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawList: RawJsonMovie[] = Array.isArray(parsed)
        ? parsed
        : parsed.results || parsed.movies || [];

      if (rawList.length === 0) {
        alert('El archivo JSON no contiene películas válidas.');
        setImporting(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        alert('Sesión expirada. Inicia sesión nuevamente.');
        setImporting(false);
        return;
      }

      const existingSet = new Set(existingTmdbIds);
      const toImport = rawList.filter((m) => m.id && !existingSet.has(m.id));

      if (toImport.length === 0) {
        alert('Todas las películas de este JSON ya están en tu bóveda.');
        setImporting(false);
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      let imported = 0;

      for (let i = 0; i < toImport.length; i++) {
        const item = toImport[i];
        setProgress(`${i + 1}/${toImport.length}`);

        // Intentar enriquecer con tu endpoint /api/tmdb (trae director, DoP y elenco)
        let details: {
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
        } | null = null;

        try {
          const res = await fetch(`/api/tmdb?id=${item.id}`);
          if (res.ok) {
            details = await res.json();
          }
        } catch {
          // Si falla TMDB, usamos fallback directo del JSON
        }

        const fallbackGenres = Array.isArray(item.genres)
          ? item.genres.map((g) => (typeof g === 'string' ? g : g.name))
          : [];

        const moviePayload = details?.tmdb_id
          ? {
              tmdb_id: details.tmdb_id,
              title: details.title || item.title,
              release_year: details.release_year,
              director: details.director || 'Desconocido',
              cinematographer: details.cinematographer || 'Desconocido',
              poster_url:
                details.poster_url ||
                (item.poster_path
                  ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
                  : null),
              runtime: details.runtime || null,
              overview: details.overview || item.overview || '',
              genres: details.genres?.length ? details.genres : fallbackGenres,
              cast_members: details.cast_members || [],
            }
          : {
              tmdb_id: item.id,
              title: item.title,
              release_year: item.release_date
                ? Number(item.release_date.slice(0, 4))
                : null,
              director: 'Desconocido',
              cinematographer: 'Desconocido',
              poster_url: item.poster_path
                ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
                : null,
              runtime: null,
              overview: item.overview || '',
              genres: fallbackGenres,
              cast_members: [],
            };

        const { data: movieRow, error: movieErr } = await supabase
          .from('movies')
          .upsert(moviePayload, { onConflict: 'tmdb_id' })
          .select('id')
          .single();

        if (movieErr || !movieRow) continue;

        // Nota base redondeada desde vote_average (1-10) o 8 por defecto
        const baseScore = item.vote_average
          ? Math.min(10, Math.max(1, Math.round(item.vote_average)))
          : 8;

        const { error: logErr } = await supabase.from('watch_logs').insert({
          user_id: user.id,
          movie_id: movieRow.id,
          watched_at: today,
          format: 'PC',
          rewatch: false,
          cinematography: baseScore,
          screenplay: baseScore,
          sound: baseScore,
          direction: baseScore,
          pacing: baseScore,
          personal_note: null,
        });

        if (!logErr) {
          imported++;
        }
      }

      cinemaAudio.playShutterEngage();
      setDoneCount(imported);
      onImported();
    } catch (err) {
      console.error(err);
      alert('Error procesando el archivo JSON.');
    } finally {
      setImporting(false);
      setProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <button
        type="button"
        disabled={importing}
        onClick={() => {
          cinemaAudio.playSprocketTick();
          fileInputRef.current?.click();
        }}
        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 font-mono font-bold text-xs tracking-wide transition cursor-pointer disabled:opacity-60"
      >
        {importing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Importando {progress}</span>
          </>
        ) : doneCount !== null ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>+{doneCount} cargadas</span>
          </>
        ) : (
          <>
            <Upload className="w-4 h-4" />
            <span>Importar JSON</span>
          </>
        )}
      </button>
    </>
  );
}