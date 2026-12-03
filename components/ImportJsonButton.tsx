'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ImportJsonButtonProps {
  existingTmdbIds: number[];
  onImported: () => void;
}

interface ListyAttribute {
  key: string;
  value: string;
}

interface ListyItem {
  title?: string;
  url?: string;
  dateAdded?: string;
  description?: string;
  attributes?: ListyAttribute[];
}

interface NormalizedListyMovie {
  tmdbId: number | null;
  title: string;
  releaseYear: number | null;
  director: string;
  posterUrl: string | null;
  overview: string;
  rating: number;
  watchedAt: string;
}

function parseListyDate(rawDate?: string): string {
  const today = new Date().toISOString().slice(0, 10);
  if (!rawDate) return today;

  // Formato Listy: "17/11/26 7:01:46 p. m." -> "2026-11-17"
  const match = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!match) return today;

  const day = match[1].padStart(2, '0');
  const month = match[2].padStart(2, '0');
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${month}-${day}`;
}

function extractTmdbIdFromUrl(url?: string): number | null {
  if (!url) return null;
  const match = url.match(/themoviedb\.org\/movie\/(\d+)/i);
  return match ? Number(match[1]) : null;
}

function parseListyExport(parsed: unknown): NormalizedListyMovie[] {
  if (!parsed || typeof parsed !== 'object') return [];
  const root = parsed as { lists?: { items?: ListyItem[] }[]; items?: ListyItem[] };

  const allItems: ListyItem[] = Array.isArray(root.lists)
    ? root.lists.flatMap((l) => (Array.isArray(l.items) ? l.items : []))
    : Array.isArray(root.items)
    ? root.items
    : [];

  return allItems
    .map((item): NormalizedListyMovie | null => {
      const title = (item.title || '').trim();
      if (!title) return null;

      const attrMap = new Map<string, string>();
      (item.attributes || []).forEach((attr) => {
        if (attr?.key) attrMap.set(attr.key.toUpperCase().trim(), attr.value || '');
      });

      const url = item.url || attrMap.get('URL') || '';
      const tmdbId = extractTmdbIdFromUrl(url);

      const yearNum = Number(attrMap.get('DATE'));
      const releaseYear =
        !Number.isNaN(yearNum) && yearNum > 1880 && yearNum < 2100 ? yearNum : null;

      const director = (attrMap.get('AUTHOR') || '').trim() || 'Desconocido';
      const posterUrl = (attrMap.get('COVER') || '').trim() || null;
      const overview = (
        item.description ||
        attrMap.get('DESCRIPTION') ||
        ''
      ).trim();

      const rawRating = Number(attrMap.get('RATING'));
      const rating =
        !Number.isNaN(rawRating) && rawRating > 0
          ? Math.min(10, Math.max(1, Math.round(rawRating)))
          : 8;

      return {
        tmdbId,
        title,
        releaseYear,
        director,
        posterUrl,
        overview,
        rating,
        watchedAt: parseListyDate(item.dateAdded),
      };
    })
    .filter((m): m is NormalizedListyMovie => m !== null);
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
    setProgress('Leyendo lista...');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const movies = parseListyExport(parsed);

      if (movies.length === 0) {
        alert('No se encontraron películas en lists[].items dentro del JSON.');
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
      let imported = 0;

      for (let i = 0; i < movies.length; i++) {
        const item = movies[i];
        setProgress(`${i + 1}/${movies.length}`);

        let resolvedTmdbId = item.tmdbId;

        // Si alguna película no traía URL de TMDB, la buscamos por título
        if (!resolvedTmdbId) {
          try {
            const searchRes = await fetch(
              `/api/tmdb?query=${encodeURIComponent(item.title)}`
            );
            if (searchRes.ok) {
              const searchData = await searchRes.json();
              const candidates: { id: number; release_date?: string }[] =
                searchData.results || [];
              const match =
                (item.releaseYear
                  ? candidates.find((c) =>
                      c.release_date?.startsWith(String(item.releaseYear))
                    )
                  : null) || candidates[0];
              if (match?.id) resolvedTmdbId = match.id;
            }
          } catch {
            // Continuar
          }
        }

        if (!resolvedTmdbId || existingSet.has(resolvedTmdbId)) {
          continue;
        }

        // Enriquecer con créditos completos desde /api/tmdb (DoP, géneros en español, elenco)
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
          const detailRes = await fetch(`/api/tmdb?id=${resolvedTmdbId}`);
          if (detailRes.ok) {
            details = await detailRes.json();
          }
        } catch {
          // Usar fallback de Listy si TMDB no responde
        }

        const moviePayload = details?.tmdb_id
          ? {
              tmdb_id: details.tmdb_id,
              title: details.title || item.title,
              release_year: details.release_year ?? item.releaseYear,
              director:
                details.director && details.director !== 'Desconocido'
                  ? details.director
                  : item.director,
              cinematographer: details.cinematographer || 'Desconocido',
              poster_url: details.poster_url || item.posterUrl,
              runtime: details.runtime || null,
              overview: details.overview || item.overview,
              genres: details.genres || [],
              cast_members: details.cast_members || [],
            }
          : {
              tmdb_id: resolvedTmdbId,
              title: item.title,
              release_year: item.releaseYear,
              director: item.director,
              cinematographer: 'Desconocido',
              poster_url: item.posterUrl,
              runtime: null,
              overview: item.overview,
              genres: [],
              cast_members: [],
            };

        const { data: movieRow, error: movieErr } = await supabase
          .from('movies')
          .upsert(moviePayload, { onConflict: 'tmdb_id' })
          .select('id')
          .single();

        if (movieErr || !movieRow) {
          console.error('Error upserting movie:', item.title, movieErr);
          continue;
        }

        const { error: logErr } = await supabase.from('watch_logs').insert({
          user_id: user.id,
          movie_id: movieRow.id,
          watched_at: item.watchedAt,
          format: 'PC',
          rewatch: false,
          cinematography: item.rating,
          screenplay: item.rating,
          sound: item.rating,
          direction: item.rating,
          pacing: item.rating,
          personal_note: null,
        });

        if (!logErr) {
          existingSet.add(resolvedTmdbId);
          imported++;
        } else {
          console.error('Error inserting watch_log:', item.title, logErr);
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