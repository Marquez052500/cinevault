export type WatchFormat = 'Cine' | 'Smart TV' | 'PC' | 'Móvil';

export type ArchiveBucket = 'VAULT' | 'CYCLE_2027';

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
  archive_bucket?: ArchiveBucket;
  year_rating?: number | null;
}

export interface YearMovieInput {
  title: string;
  rating: number;
  watchedAt?: string;
  format?: WatchFormat;
  runtime?: number | null;
  posterUrl?: string | null;
  tmdbId?: number;
  releaseYear?: number | null;
  director?: string | null;
}

export function isCycle2027Entry(
  log: Pick<WatchLogEntry, 'archive_bucket'>
): boolean {
  return log.archive_bucket === 'CYCLE_2027';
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

export function getCycle2027Score(log: WatchLogEntry): number {
  if (typeof log.year_rating === 'number' && !Number.isNaN(log.year_rating)) {
    return Number(log.year_rating.toFixed(2));
  }
  return getTechnicalScore(log);
}

export function getDisplayScore(log: WatchLogEntry): number {
  if (isCycle2027Entry(log)) {
    return getCycle2027Score(log);
  }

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