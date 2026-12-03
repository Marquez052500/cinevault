'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ImportJsonButtonProps {
  existingTmdbIds: number[];
  onImported: () => void;
}

interface NormalizedMovieItem {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  posterPath: string | null;
  overview: string;
  voteAverage: number | null;
  genres: string[];
  watchedAt: string;
}

function extractMoviesFromListyJson(parsed: unknown): NormalizedMovieItem[] {
  const today = new Date().toISOString().slice(0, 10);
  let rawItems: Record<string, unknown>[] = [];

  if (Array.isArray(parsed)) {
    rawItems = parsed as Record<string, unknown>[];
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.items)) rawItems = obj.items;
    else if (Array.isArray(obj.results)) rawItems = obj.results;
    else if (Array.isArray(obj.movies)) rawItems = obj.movies;
    else if (Array.isArray(obj.data)) rawItems = obj.data;
    else {
      // Listy a veces usa el nombre de la lista como llave principal (ej. "PELICULAS EN TOTAL": [...])
      const firstArray = Object.values(obj).find((v) => Array.isArray(v));
      if (Array.isArray(firstArray)) {
        rawItems = firstArray as Record<string, unknown>[];
      }
    }
  }

  return rawItems
    .map((entry): NormalizedMovieItem | null => {
      // Listy suele guardar los datos de TMDB dentro de `metadata`, `movie` o en la raíz
      const meta = (entry.metadata || entry.movie || entry.tmdb || entry) as Record<
        string,
        unknown
      >;

      const rawId =
        meta.tmdb_id ??
        meta.tmdbId ??
        meta.id ??
        entry.tmdb_id ??
        entry.tmdbId ??
        entry.id;

      const tmdbId = Number(rawId);
      if (!tmdbId || Number.isNaN(tmdbId)) return null;

      const title = String(
        meta.title || meta.name || entry.title || entry.name || 'Sin título'
      );

      const releaseDate = String(
        meta.release_date || meta.first_air_date || entry.release_date || ''
      );
      const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) : null;

      const posterPath =
        typeof meta.poster_path === 'string'
          ? meta.poster_path
          : typeof entry.poster_path === 'string'
          ? entry.poster_path
          : null;

      const overview = String(meta.overview || entry.overview || '');
      const voteAverage =
        typeof meta.vote_average === 'number'
          ? meta.vote_average
          : typeof entry.vote_average === 'number'
          ? entry.vote_average
          : null;

      const rawGenres = Array.isArray(meta.genres)
        ? meta.genres
        : Array.isArray(entry.genres)
        ? entry.genres
        : [];
      const genres = rawGenres
        .map((g) =>
          typeof g === 'string'
            ? g
            : g && typeof g === 'object' && 'name' in g
            ? String((g as { name: unknown }).name)
            : ''
        )
        .filter(Boolean);

      // Si Listy trae fecha de creación/guardado, la aprovechamos; si no, usamos hoy
      const rawCreated = String(
        entry.created_at || entry.createdAt || entry.added_at || ''
      );
      const watchedAt =
        rawCreated && /^\d{4}-\d{2}-\d{2}/.test(rawCreated)
          ? rawCreated.slice(0, 10)
          : today;

      return {
        tmdbId,
        title,
        releaseYear: releaseYear && !Number.isNaN(releaseYear) ? releaseYear : null,
        posterPath,
        overview,
        voteAverage,
        genres,
        watchedAt,
      };
    })
    .filter((item): item is NormalizedMovieItem => item !== null);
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
      const normalizedList = extractMoviesFromListyJson(parsed);

      if (normalizedList.length === 0) {
        alert('No se encontraron IDs de TMDB válidos en el archivo de Listy.');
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
      const toImport = normalizedList.filter((m) => !existingSet.has(m.tmdbId));

      if (toImport.length === 0) {
        alert('Todas las películas de este JSON ya están en tu bóveda.');
        setImporting(false);
        return;
      }

      let imported = 0;

      for (let i = 0; i < toImport.length; i++) {
        const item = toImport[i];
        setProgress(`${i + 1}/${toImport.length}`);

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
          const res = await fetch(`/api/tmdb?id=${item.tmdbId}`);
          if (res.ok) {
            details = await res.json();
          }
        } catch {
          // Fallback directo con los datos de Listy si TMDB tarda
        }

        const moviePayload = details?.tmdb_id
          ? {
              tmdb_id: details.tmdb_id,
              title: details.title || item.title,
              release_year: details.release_year ?? item.releaseYear,
              director: details.director || 'Desconocido',
              cinematographer: details.cinematographer || 'Desconocido',
              poster_url:
                details.poster_url ||
                (item.posterPath
                  ? `https://image.tmdb.org/t/p/w500${item.posterPath}`
                  : null),
              runtime: details.runtime || null,
              overview: details.overview || item.overview,
              genres: details.genres?.length ? details.genres : item.genres,
              cast_members: details.cast_members || [],
            }
          : {
              tmdb_id: item.tmdbId,
              title: item.title,
              release_year: item.releaseYear,
              director: 'Desconocido',
              cinematographer: 'Desconocido',
              poster_url: item.posterPath
                ? `https://image.tmdb.org/t/p/w500${item.posterPath}`
                : null,
              runtime: null,
              overview: item.overview,
              genres: item.genres,
              cast_members: [],
            };

        const { data: movieRow, error: movieErr } = await supabase
          .from('movies')
          .upsert(moviePayload, { onConflict: 'tmdb_id' })
          .select('id')
          .single();

        if (movieErr || !movieRow) continue;

        const baseScore = item.voteAverage
          ? Math.min(10, Math.max(1, Math.round(item.voteAverage)))
          : 8;

        const { error: logErr } = await supabase.from('watch_logs').insert({
          user_id: user.id,
          movie_id: movieRow.id,
          watched_at: item.watchedAt,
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