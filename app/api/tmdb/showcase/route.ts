import { NextResponse } from 'next/server';

const SHOWCASE_IDS = [
  // Columna 1 (8)
  335984, // Blade Runner 2049
  496243, // Parasite
  567,    // Rear Window
  24,     // Kill Bill: Vol. 1
  603,    // The Matrix
  1091,   // The Thing (1982)
  807,    // Se7en
  693134, // Dune: Part Two

  // Columna 2 (8)
  157336, // Interstellar
  680,    // Pulp Fiction
  120467, // The Grand Budapest Hotel
  872585, // Oppenheimer
  62,     // 2001: A Space Odyssey
  244786, // Whiplash
  16869,  // Inglourious Basterds
  238,    // The Godfather

  // Columna 3 (8)
  376867, // Moonlight
  6977,   // No Country for Old Men
  550,    // Fight Club
  769,    // GoodFellas
  27205,  // Inception
  76341,  // Mad Max: Fury Road
  103,    // Taxi Driver
  273481, // Sicario
];

export async function GET() {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json([]);
  }

  try {
    const movies = await Promise.all(
      SHOWCASE_IDS.map(async (id) => {
        const res = await fetch(
          `https://api.themoviedb.org/3/movie/${id}?api_key=${apiKey}&language=es-ES&append_to_response=credits`,
          { next: { revalidate: 86400 } }
        );
        if (!res.ok) return null;
        const data = await res.json();
        const director =
          data.credits?.crew?.find(
            (c: { job: string; name: string }) => c.job === 'Director'
          )?.name || 'Masterwork';

        return {
          id: data.id,
          title: data.title,
          year: data.release_date?.slice(0, 4) || '',
          director,
          rating: data.vote_average ? Number(data.vote_average).toFixed(1) : '8.5',
          poster: data.poster_path
            ? `https://image.tmdb.org/t/p/w500${data.poster_path}`
            : null,
          backdrop: data.backdrop_path
            ? `https://image.tmdb.org/t/p/original${data.backdrop_path}`
            : null,
        };
      })
    );

    return NextResponse.json(movies.filter((m) => m && m.poster));
  } catch {
    return NextResponse.json([]);
  }
}