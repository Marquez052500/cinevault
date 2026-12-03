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
    // 1. Obtener detalle completo + director si viene ?id=
    if (movieId) {
      const res = await fetch(
        `${TMDB_BASE}/movie/${movieId}?api_key=${apiKey}&language=es-ES&append_to_response=credits`,
        { next: { revalidate: 3600 } }
      );
      const data = await res.json();
      const director =
        data.credits?.crew?.find((c: { job: string; name: string }) => c.job === 'Director')?.name ||
        'Desconocido';

      return NextResponse.json({
        id: data.id,
        title: data.title,
        year: data.release_date ? data.release_date.slice(0, 4) : '',
        poster_path: data.poster_path,
        backdrop_path: data.backdrop_path,
        overview: data.overview,
        director,
      });
    }

    // 2. Buscar películas si viene ?query=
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