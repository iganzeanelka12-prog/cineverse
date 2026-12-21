/* ------------------------------------------------------------------ */
/* Discovery filters. Pure helpers, safe to import from client code.   */
/* ------------------------------------------------------------------ */

export const SORT_OPTIONS = [
  { value: "popular", label: "Most Popular" },
  { value: "rating", label: "Highest Rated" },
  { value: "newest", label: "Newest First" },
];

export const RATING_OPTIONS = [
  { value: "", label: "Any rating" },
  { value: "9", label: "9.0+" },
  { value: "8", label: "8.0+" },
  { value: "7", label: "7.0+" },
  { value: "6", label: "6.0+" },
];

export const MIN_YEAR = 1920;

export const DEFAULT_FILTERS = {
  genre: "",
  from: "",
  to: "",
  rating: "",
  sort: "popular",
};

const SORT_VALUES = new Set(SORT_OPTIONS.map((option) => option.value));
const MIN_RATING_VOTES = 300;

function read(source, key) {
  if (!source) return "";
  if (typeof source.get === "function") return source.get(key) || "";
  const value = source[key];
  return value == null ? "" : String(value);
}

function maxYear() {
  return new Date().getFullYear() + 1;
}

function validYear(value) {
  const year = Number(value);
  if (!Number.isInteger(year)) return "";
  if (year < MIN_YEAR || year > maxYear()) return "";
  return String(year);
}

function validRating(value) {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating <= 0 || rating > 10) return "";
  return String(Math.round(rating * 10) / 10);
}

/* Reads filters from URL search params or any plain object and returns a
   clean, consistent set of string values. Unknown or bad values are
   dropped so the same rules apply on the server and in the browser. */
export function normaliseFilters(source) {
  const rawGenre = String(read(source, "genre")).trim();
  const genreNumber = Number(rawGenre);
  const genre =
    /^\d+$/.test(rawGenre) && Number.isInteger(genreNumber) && genreNumber > 0
      ? String(genreNumber)
      : "";

  let from = validYear(read(source, "from"));
  let to = validYear(read(source, "to"));

  if (from && to && Number(from) > Number(to)) {
    const swap = from;
    from = to;
    to = swap;
  }

  const rawSort = String(read(source, "sort")).trim();
  const sort = SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_FILTERS.sort;

  return {
    genre,
    from,
    to,
    rating: validRating(read(source, "rating")),
    sort,
  };
}

export function isDefaultFilters(filters) {
  const clean = normaliseFilters(filters);
  return (
    !clean.genre &&
    !clean.from &&
    !clean.to &&
    !clean.rating &&
    clean.sort === DEFAULT_FILTERS.sort
  );
}

/* Query string for /api/discover, without the leading "?". */
export function filtersToSearch(filters) {
  const clean = normaliseFilters(filters);
  const params = new URLSearchParams();

  if (clean.genre) params.set("genre", clean.genre);
  if (clean.from) params.set("from", clean.from);
  if (clean.to) params.set("to", clean.to);
  if (clean.rating) params.set("rating", clean.rating);
  if (clean.sort !== DEFAULT_FILTERS.sort) params.set("sort", clean.sort);

  return params.toString();
}

/* Clean public URL for a discovery page. Default filters give the bare path. */
export function filtersToUrl(pathname, filters) {
  const query = filtersToSearch(filters);
  return query ? `${pathname}?${query}` : pathname;
}

export function sortTmdbValue(mediaType, sort) {
  if (sort === "rating") return "vote_average.desc";
  if (sort === "newest") {
    return mediaType === "tv" ? "first_air_date.desc" : "primary_release_date.desc";
  }
  return "popularity.desc";
}

/* TMDB /discover query parameters for one media type and page. */
export function buildDiscoveryParams(mediaType, filters, page = 1) {
  const type = mediaType === "tv" ? "tv" : "movie";
  const clean = normaliseFilters(filters);
  const safePage = Math.min(Math.max(Math.trunc(Number(page)) || 1, 1), 500);
  const dateFrom = type === "tv" ? "first_air_date.gte" : "primary_release_date.gte";
  const dateTo = type === "tv" ? "first_air_date.lte" : "primary_release_date.lte";

  const params = {
    include_adult: "false",
    language: "en-US",
    page: String(safePage),
    sort_by: sortTmdbValue(type, clean.sort),
  };

  if (clean.genre) params.with_genres = clean.genre;
  if (clean.from) params[dateFrom] = `${clean.from}-01-01`;
  if (clean.to) params[dateTo] = `${clean.to}-12-31`;
  if (clean.rating) params["vote_average.gte"] = clean.rating;

  /* Highest-rated sorts would otherwise show titles with a handful of
     votes. Require a solid vote count for that sort only. */
  if (clean.sort === "rating") params["vote_count.gte"] = String(MIN_RATING_VOTES);

  return params;
}

/* Year choices for the filter selects, newest first. */
export function yearOptions() {
  const years = [];
  for (let year = maxYear(); year >= MIN_YEAR; year -= 1) {
    years.push(String(year));
  }
  return years;
}
