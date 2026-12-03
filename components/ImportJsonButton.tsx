'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cinemaAudio } from '@/lib/cinemaAudio';
import { Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ImportJsonButtonProps {
  existingTmdbIds: number[];
  onImported: () => void;
}

interface ParsedEntry {
  tmdbId: number | null;
  title: string;
  releaseYear: number | null;
  watchedAt: string;
}

function findArrayRecursively(node: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 4 || !node) return [];
  if (Array.isArray(node)) {
    const objects = node.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item)
    );
    if (objects.length > 0) return objects;
  }
  if (typeof node === 'object') {
    for (const val of Object.values(node as Record<string, unknown>)) {
      const found = findArrayRecursively(val, depth + 1);
      if (found.length > 0) return found;
    }
  }
  return [];
}

function extractEntriesFromJson(parsed: unknown): ParsedEntry[] {
  const today = new Date().toISOString().slice(0, 10);
  const rawItems = findArrayRecursively(parsed);

  return rawItems
    .map((entry): ParsedEntry | null => {
      const meta = (entry.metadata || entry.movie || entry.tmdb || entry) as Record<
        string,
        unknown
      >;

      // 1. Buscar ID numérico o extraerlo de alguna URL de TMDB si existe
      let tmdbId: number | null = null;
      const candidateId =
        meta.tmdb_id ??
        meta.tmdbId ??
        meta.id ??
        entry.tmdb_id ??
        entry.tmdbId ??
        entry.id;

      if (candidateId !== undefined && candidateId !== null) {
        const num = Number(candidateId);
        if (!Number.isNaN(num) && num > 0) {
          tmdbId = num;
        } else if (typeof candidateId === 'string') {
          const match = candidateId.match(/(\d+)/);
          if (match) tmdbId = Number(match[1]);
        }
      }

      if (!tmdbId) {
        const urlCandidate = String(
          meta.url || meta.link || entry.url || entry.link || ''
        );
        const urlMatch = urlCandidate.match(/themoviedb\.org\/movie\/(\d+)/i);
        if (urlMatch) tmdbId = Number(urlMatch[1]);
      }

      // 2. Extraer título (cubre cualquier nombre de clave en español o inglés)
      const rawTitle =
        meta.title ||
        meta.name ||
        meta.titulo ||
        meta.nombre ||
        entry.title ||
        entry.name ||
        entry.titulo ||
        entry.nombre ||
        '';

      const title = String(rawTitle).trim();
      if (!title) return null;

      // 3. Extraer año si viene en el JSON
      const rawYear =
        meta.release_year ||
        meta.year ||
        meta.año ||
        entry.release_year ||
        entry.year ||
        entry.año ||
        String(meta.release_date || entry.release_date || '').slice(0, 4);

      const yearNum = Number(rawYear);
      const releaseYear =
        !Number.isNaN(yearNum) && yearNum > 1880 && yearNum < 2100
          ? yearNum
          : null;

      // 4. Fecha de guardado en Listy (o hoy)
      const rawCreated = String(
        entry.created_at ||
          entry.createdAt ||
          entry.added_at ||
          entry.date ||
          entry.fecha ||
          ''
      );
      const watchedAt =
        rawCreated && /^\d{4}-\d{2}-\d{2}/.test(rawCreated)
          ? rawCreated.slice(0, 10)
          : today;

      return { tmdbId, title, releaseYear, watchedAt };
    })
    .filter((item): item is ParsedEntry => item !== null);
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
    setProgress('Analizando JSON...');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const entries = extractEntriesFromJson(parsed);

      if (entries.length === 0) {
        alert(
          'No se encontraron títulos de películas en el JSON. Abre el archivo y pégame las primeras 10 líneas para revisarlo.'
        );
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

      for (let i = 0; i < entries.length; i++) {
        const item = entries[i];
        setProgress(`${i + 1}/${entries.length}`);

        let resolvedTmdbId = item.tmdbId;

        // Si Listy no trajo ID de TMDB, lo buscamos por título en /api/tmdb
        if (!resolvedTmdbId) {
          try {
            const searchRes = await fetch(
              `/api/tmdb?query=${encodeURIComponent(item.title)}`
            );
            if (searchRes.ok) {
              const searchData = await searchRes.json();
              const candidates: {
                id: number;
                title?: string;
                release_date?: string;
              }[] = searchData.results || [];

              const exactMatch =
                (item.releaseYear
                  ? candidates.find((c) =>
                      c.release_date?.startsWith(String(item.releaseYear))
                    )
                  : null) || candidates[0];

              if (exactMatch?.id) {
                resolvedTmdbId = exactMatch.id;
              }
            }
          } catch {
            // Continuar si falla la búsqueda de este título
          }
        }

        if (!resolvedTmdbId || existingSet.has(resolvedTmdbId)) {
          continue;
        }

        // Obtener ficha técnica completa (director, DoP, géneros, reparto, póster)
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
          // Ignorar error puntual
        }

        if (!details?.tmdb_id) continue;

        const { data: movieRow, error: movieErr } = await supabase
          .from('movies')
          .upsert(
            {
              tmdb_id: details.tmdb_id,
              title: details.title || item.title,
              release_year: details.release_year ?? item.releaseYear,
              director: details.director || 'Desconocido',
              cinematographer: details.cinematographer || 'Desconocido',
              poster_url: details.poster_url || null,
              runtime: details.runtime || null,
              overview: details.overview || '',
              genres: details.genres || [],
              cast_members: details.cast_members || [],
            },
            { onConflict: 'tmdb_id' }
          )
          .select('id')
          .single();

        if (movieErr || !movieRow) continue;

        const { error: logErr } = await supabase.from('watch_logs').insert({
          user_id: user.id,
          movie_id: movieRow.id,
          watched_at: item.watchedAt,
          format: 'PC',
          rewatch: false,
          cinematography: 8,
          screenplay: 8,
          sound: 8,
          direction: 8,
          pacing: 8,
          personal_note: null,
        });

        if (!logErr) {
          existingSet.add(resolvedTmdbId);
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