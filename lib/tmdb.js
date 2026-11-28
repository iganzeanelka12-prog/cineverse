import { cache } from "react";

const BASE_URL = "https://api.themoviedb.org/3";
const ACCESS_TOKEN = process.env.TMDB_ACCESS_TOKEN;

/* Re-export the pure helpers so server code can import everything here. */
export * from "./media";

async function tmdb(path) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.text();

    console.error("TMDB ERROR:", response.status, error);

    throw new Error(`TMDB Error: ${response.status}`);
  }

  return response.json();
}

/* ------------------------------------------------------------------ */
/* Home page collections                                              */
/* ------------------------------------------------------------------ */

// Fetch popular movies from TMDB
export async function getPopularMovies() {
  const data = await tmdb("/movie/popular");
  return data.results;
}

// Fetch trending movies
export async function getTrendingMovies() {
  const data = await tmdb("/trending/movie/week");
  return data.results;
}

// Fetch movie details
export async function getMovieDetails(movieId) {
  return tmdb(`/movie/${movieId}`);
}

export async function getTrendingAll() {
  const data = await tmdb("/trending/all/week");
  return data.results;
}

export async function getNowPlayingMovies() {
  const data = await tmdb("/movie/now_playing");
  return data.results;
}

export async function getTopRatedMovies() {
  const data = await tmdb("/movie/top_rated");
  return data.results;
}

export async function getUpcomingMovies() {
  const data = await tmdb("/movie/upcoming");
  return data.results;
}

export async function getPopularTVShows() {
  const data = await tmdb("/tv/popular");
  return data.results;
}

/* ------------------------------------------------------------------ */
/* Details                                                            */
/* ------------------------------------------------------------------ */

export const getTitleDetails = cache(async (mediaType, id) => {
  const type = mediaType === "tv" ? "tv" : "movie";
  const data = await tmdb(
    `/${type}/${id}?append_to_response=videos,credits,recommendations`
  );

  return { ...data, mediaType: type };
});

/* ------------------------------------------------------------------ */
/* Search                                                             */
/* ------------------------------------------------------------------ */

export async function searchTitles(query) {
  const data = await tmdb(
    `/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`
  );

  return (data.results || []).filter(
    (item) => item.media_type === "movie" || item.media_type === "tv"
  );
}

/* ------------------------------------------------------------------ */
/* Category pages                                                     */
/* ------------------------------------------------------------------ */

export const BROWSE_CATEGORIES = {
  trending: {
    title: "Trending Now",
    description: "What everyone is watching this week.",
    path: "/trending/all/week",
  },
  popular: {
    title: "Popular Movies",
    description: "The most popular movies right now.",
    path: "/movie/popular",
    mediaType: "movie",
  },
  "top-rated": {
    title: "Top Rated",
    description: "The highest rated movies of all time.",
    path: "/movie/top_rated",
    mediaType: "movie",
  },
  upcoming: {
    title: "Upcoming",
    description: "Movies arriving in theaters soon.",
    path: "/movie/upcoming",
    mediaType: "movie",
  },
  "now-playing": {
    title: "Now Playing",
    description: "Movies currently in theaters.",
    path: "/movie/now_playing",
    mediaType: "movie",
  },
  tv: {
    title: "TV Shows",
    description: "Popular series to binge next.",
    path: "/tv/popular",
    mediaType: "tv",
  },
};

export async function getBrowseItems(category) {
  const config = BROWSE_CATEGORIES[category];

  if (!config) return [];

  const data = await tmdb(config.path);

  return data.results || [];
}
