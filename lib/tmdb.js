import { cache } from "react";
import { buildDiscoveryParams, normaliseFilters } from "./discover";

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
/* Homepage discovery collections                                      */
/* ------------------------------------------------------------------ */

function mapMovies(data) {
  return (data?.results || []).map((item) => ({ ...item, media_type: "movie" }));
}

export async function getAnimeMovies() {
  const data = await tmdb(
    "/discover/movie?with_genres=16&with_original_language=ja&sort_by=popularity.desc&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getCartoonMovies() {
  const data = await tmdb(
    "/discover/movie?with_genres=16&with_original_language=en&sort_by=popularity.desc&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getFantasyMovies() {
  const data = await tmdb(
    "/discover/movie?with_genres=14&sort_by=popularity.desc&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getActionAdventureMovies() {
  const data = await tmdb(
    "/discover/movie?with_genres=28|12&sort_by=popularity.desc&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getMysterySuspenseMovies() {
  const data = await tmdb(
    "/discover/movie?with_genres=9648|53&sort_by=popularity.desc&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getHighlyRatedMovies() {
  const data = await tmdb(
    "/discover/movie?sort_by=vote_average.desc&vote_count.gte=300&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
}

export async function getHiddenGemsMovies() {
  const data = await tmdb(
    "/discover/movie?sort_by=vote_average.desc&vote_average.gte=7&vote_count.gte=50&vote_count.lte=500&include_adult=false&language=en-US&page=1"
  );
  return mapMovies(data);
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

  return {
    ...result,
    items: result.items.filter(isTitleResult),
    totalResults: Number(data.total_results) || 0,
  };
}

/* ------------------------------------------------------------------ */
/* Recommendations                                                     */
/* ------------------------------------------------------------------ */

/* TMDB's own recommendations for one title. */
export const getTitleRecommendations = cache(async (mediaType, id) => {
  const type = mediaType === "tv" ? "tv" : "movie";
  const data = await getTitleDetails(type, id);

  return (data.recommendations?.results || []).map((item) => ({
    ...item,
    media_type: item.media_type || type,
  }));
});

/* Popular movies and shows that match the given TMDB genre ids. */
export async function getRecommendationsByGenres(genreIds = []) {
  const genres = genreIds
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0)
    .slice(0, 3);

  if (genres.length === 0) return [];

  const withGenres = encodeURIComponent(genres.join("|"));
  const query = `with_genres=${withGenres}&sort_by=popularity.desc&include_adult=false&language=en-US&vote_count.gte=40&page=1`;

  const [movies, shows] = await Promise.all([
    tmdb(`/discover/movie?${query}&vote_average.gte=6&vote_count.gte=100`),
    tmdb(`/discover/tv?${query}&vote_average.gte=6&vote_count.gte=100`),
  ]);

  const movieItems = (movies.results || []).map((item) => ({
    ...item,
    media_type: "movie",
  }));
  const tvItems = (shows.results || []).map((item) => ({
    ...item,
    media_type: "tv",
  }));

  return [...movieItems, ...tvItems]
    .filter((item) => item.poster_path)
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 20);
}

/* ------------------------------------------------------------------ */
/* Discovery                                                          */
/* ------------------------------------------------------------------ */

/* Real genre lists from TMDB. Movie and TV ids are different, so each
   media type uses its own endpoint. */
export async function getDiscoverGenres(mediaType) {
  const type = mediaType === "tv" ? "tv" : "movie";
  const data = await tmdb(`/genre/${type}/list?language=en-US`, 86400);

  return Array.isArray(data.genres) ? data.genres : [];
}

/* Validated discover results for one media type. The page is capped at
   TMDB's 500-page limit and unknown genre ids are ignored. */
export async function discoverTitles(mediaType, rawFilters = {}, rawPage = 1) {
  const type = mediaType === "tv" ? "tv" : "movie";
  const filters = normaliseFilters(rawFilters);
  const page = Math.min(Math.max(Math.trunc(Number(rawPage)) || 1, 1), 500);

  if (filters.genre) {
    const genres = await getDiscoverGenres(type).catch(() => []);
    const known =
      genres.length === 0 ||
      genres.some((genre) => String(genre.id) === filters.genre);

    if (!known) filters.genre = "";
  }

  const query = new URLSearchParams(buildDiscoveryParams(type, filters, page));
  const data = await tmdb(`/discover/${type}?${query.toString()}`);
  const result = pageResult(data, page);

  return {
    items: result.items.map((item) => ({ ...item, media_type: type })),
    page: Math.min(result.page || page, 500),
    totalPages: result.totalPages,
    totalResults: Number(data.total_results) || 0,
  };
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
