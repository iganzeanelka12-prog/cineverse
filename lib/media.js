/* ------------------------------------------------------------------ */
/* Pure helpers. Safe to import from client components: no env access. */
/* ------------------------------------------------------------------ */

const IMAGE_BASE = "https://image.tmdb.org/t/p";

export function imageUrl(path, size = "w500") {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

export function posterUrl(path) {
  return imageUrl(path, "w500");
}

export function backdropUrl(path) {
  return imageUrl(path, "original");
}

/* ------------------------------------------------------------------ */
/* Normalising mixed movie / TV items from TMDB                        */
/* ------------------------------------------------------------------ */

export function mediaTypeOf(item) {
  if (!item) return "movie";
  if (item.mediaType === "tv" || item.mediaType === "movie") return item.mediaType;
  if (item.media_type === "tv" || item.media_type === "movie") return item.media_type;
  if (item.first_air_date && !item.release_date) return "tv";
  if (item.title) return "movie";
  return item.name ? "tv" : "movie";
}

export function isTitle(item) {
  if (!item || item.media_type === "person") return false;
  return Boolean(item.id) && Boolean(item.title || item.name);
}

export function titleOf(item) {
  return item?.title || item?.name || "Untitled";
}

export function dateOf(item) {
  return item?.release_date || item?.first_air_date || "";
}

export function yearOf(item) {
  return dateOf(item).slice(0, 4);
}

export function titleHref(item, mediaType) {
  return `/title/${mediaType || mediaTypeOf(item)}/${item.id}`;
}

export function ratingOf(item) {
  return typeof item?.vote_average === "number" ? item.vote_average : 0;
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function runtimeLabel(minutes) {
  if (!minutes || Number.isNaN(Number(minutes))) return null;

  const total = Number(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;

  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

export function ratingLabel(vote) {
  return vote > 0 ? `${Number(vote).toFixed(1)}/10` : "Not rated";
}

/* ------------------------------------------------------------------ */
/* Genre labels                                                        */
/* ------------------------------------------------------------------ */

const GENRES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

export function genreNames(ids = []) {
  return ids.map((id) => GENRES[id]).filter(Boolean);
}

export const GENRE_OPTIONS = Object.entries(GENRES)
  .map(([id, name]) => ({ id: Number(id), name }))
  .sort((a, b) => a.name.localeCompare(b.name));

/* ------------------------------------------------------------------ */
/* Trailer                                                             */
/* ------------------------------------------------------------------ */

export function findTrailer(videos) {
  const list = (videos?.results || []).filter(
    (video) => video.site === "YouTube" && video.key
  );

  return (
    list.find((video) => video.type === "Trailer" && video.official) ||
    list.find((video) => video.type === "Trailer") ||
    list.find((video) => video.type === "Teaser") ||
    null
  );
}
