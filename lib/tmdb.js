import { cache } from "react";

const BASE_URL = "https://api.themoviedb.org/3";
const ACCESS_TOKEN = process.env.TMDB_ACCESS_TOKEN;

/* Cache every TMDB response for an hour. One call per URL per hour instead of
   one call per visitor keeps us far below TMDB's rate limit. */
const REVALIDATE = 3600;

/* Re-export the pure helpers so server code can import everything here. */
export * from "./media";

async function tmdb(path, revalidate = REVALIDATE) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      accept: "application/json",
    },
    next: { revalidate },
  });

  if (!response.ok) {
    const error = await response.text();

    console.error("TMDB ERROR:", response.status, error);

    throw new Error(`TMDB Error: ${response.status}`);
  }

  return response.json();
}

/* TMDB caps paged results at 500 pages. */
function pageResult(data, page) {
  const totalPages = Math.min(Math.max(data.total_pages || 1, 1), 500);

  return {
    items: data.results || [],
    page: data.page || page,
    totalPages,
  };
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

/* One season with its episode list: titles, descriptions and stills. */
export const getTvSeason = cache(async (id, seasonNumber) => {
  return tmdb(`/tv/${id}/season/${seasonNumber}`);
});

/* Legal streaming availability per country, sourced from JustWatch via TMDB. */
export const getWatchProviders = cache(async (mediaType, id) => {
  const type = mediaType === "tv" ? "tv" : "movie";
  const data = await tmdb(`/${type}/${id}/watch/providers`);

  return data.results || {};
});

/* ------------------------------------------------------------------ */
/* Search                                                             */
/* ------------------------------------------------------------------ */

function isTitleResult(item) {
  return item.media_type === "movie" || item.media_type === "tv";
}

export async function searchTitles(query) {
  const data = await tmdb(
    `/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`
  );

  return (data.results || []).filter(isTitleResult);
}

export async function getSearchPage(query, page = 1) {
  const data = await tmdb(
    `/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=${page}`
  );

  const result = pageResult(data, page);

  return { ...result, items: result.items.filter(isTitleResult) };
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

export async function getBrowsePage(category, page = 1) {
  const config = BROWSE_CATEGORIES[category];

  if (!config) return { items: [], page: 1, totalPages: 1 };

  const separator = config.path.includes("?") ? "&" : "?";
  const data = await tmdb(`${config.path}${separator}page=${page}`);

  return pageResult(data, page);
}

export async function getBrowseItems(category) {
  const { items } = await getBrowsePage(category);

  return items;
}

/* ------------------------------------------------------------------ */
/* Matching an Internet Archive film to a TMDB movie                  */
/* ------------------------------------------------------------------ */

function normaliseTitle(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/\s*\(\d{4}\)\s*/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/* Used on the free-film watch page: find the TMDB entry so we can show the
   rating, poster and a link into the normal details page. */
export async function findMovieMatch(title, year) {
  if (!title) return null;

  const numericYear = Number(year);
  const yearFilter = numericYear ? `&year=${numericYear}` : "";
  const data = await tmdb(
    `/search/movie?query=${encodeURIComponent(title)}&include_adult=false${yearFilter}`,
    86400
  );

  const wanted = normaliseTitle(title);
  if (!wanted) return null;

  const match = (data.results || []).find((movie) => {
    const name = normaliseTitle(movie.title);

    if (!name) return false;

    const sameName =
      name === wanted ||
      name.startsWith(`${wanted} `) ||
      wanted.startsWith(`${name} `);

    if (!sameName) return false;
    if (!numericYear) return true;

    const released = Number((movie.release_date || "").slice(0, 4));

    return !released || Math.abs(released - numericYear) <= 1;
  });

  return match || null;
}
