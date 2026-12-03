import { NextResponse } from 'next/server';

const TMDB_BASE = 'https://api.themoviedb.org/3';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('query');
  const movieId = searchParams.get('id');
  const apiKey = process.env.TMDB_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: 'TMDB_API_KEY no configurada' }, { status: 500 });
  }

  try {
    if (movieId) {
      const res = await fetch(
        `${TMDB_BASE}/movie/${movieId}?api_key=${apiKey}&language=es-ES&append_to_response=credits`,
        { next: { revalidate: 3600 } }
      );
      const data = await res.json();
      const crew: Array<{ job: string; name: string }> = data.credits?.crew || [];
      const cast: Array<{ name: string }> = data.credits?.cast || [];

      const director =
        crew.find((c) => c.job === 'Director')?.name || 'Desconocido';
      const cinematographer =
        crew.find((c) => c.job === 'Director of Photography')?.name || 'No acreditado';
      const genres: string[] = Array.isArray(data.genres)
        ? data.genres.map((g: { name: string }) => g.name)
        : [];
      const cast_members: string[] = cast.slice(0, 6).map((c) => c.name);

      return NextResponse.json({
        tmdb_id: data.id,
        title: data.title,
        release_year: data.release_date ? Number(data.release_date.slice(0, 4)) : null,
        director,
        cinematographer,
        poster_url: data.poster_path
          ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
          : null,
        runtime: data.runtime || null,
        overview: data.overview || '',
        genres,
        cast_members,
      });
    }

    if (query) {
      const res = await fetch(
        `${TMDB_BASE}/search/movie?api_key=${apiKey}&language=es-ES&query=${encodeURIComponent(query)}&include_adult=false`,
        { next: { revalidate: 3600 } }
      );
      const data = await res.json();
      return NextResponse.json({ results: data.results || [] });
    }

    return NextResponse.json({ results: [] });
  } catch {
    return NextResponse.json({ error: 'Error consultando TMDB' }, { status: 500 });
  }
}