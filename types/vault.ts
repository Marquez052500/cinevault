export type WatchFormat = 'Cine' | 'Smart TV' | 'PC' | 'Móvil';

export interface MovieRecord {
  id: string;
  tmdb_id: number;
  title: string;
  release_year: number | null;
  director: string | null;
  cinematographer: string | null;
  poster_url: string | null;
  runtime: number | null;
  overview: string | null;
  tmdb_vote_average?: number | null;
  genres?: string[] | null;
  cast_members?: string[] | null;
}

export interface SceneNoteRecord {
  id: string;
  log_id: string;
  shot_type: string | null;
  color_palette: string[] | null;
  analysis_note: string;
  created_at: string;
}

export interface WatchLogEntry {
  id: string;
  user_id: string;
  movie_id: string;
  watched_at: string;
  format: WatchFormat;
  rewatch: boolean;
  cinematography: number;
  screenplay: number;
  sound: number;
  direction: number;
  pacing: number;
  personal_note: string | null;
  created_at: string;
  movies: MovieRecord;
  scene_notes: SceneNoteRecord[];
}

export function getTechnicalScore(
  log: Pick<
    WatchLogEntry,
    'cinematography' | 'screenplay' | 'sound' | 'direction' | 'pacing'
  >
): number {
  return Number(
    (
      (log.cinematography +
        log.screenplay +
        log.sound +
        log.direction +
        log.pacing) /
      5
    ).toFixed(2)
  );
}

export function getDisplayScore(log: WatchLogEntry): number {
  const tmdbScore = log.movies?.tmdb_vote_average;
  if (
    typeof tmdbScore === 'number' &&
    !Number.isNaN(tmdbScore) &&
    tmdbScore > 0
  ) {
    return Number(tmdbScore.toFixed(1));
  }
  return getTechnicalScore(log);
}