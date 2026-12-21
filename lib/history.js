/* ------------------------------------------------------------------ */
/* Recently watched, stored on this device only.                      */
/* Client side: it reads localStorage, so never import it on a server. */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "cineverse:history";
const SYNC_EVENT = "cineverse:history-change";
const MAX_ENTRIES = 30;
const EMPTY = [];

let cachedRaw = null;
let cachedItems = EMPTY;

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function parse(raw) {
  if (!raw) return EMPTY;

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;

    return parsed.filter(
      (entry) =>
        entry &&
        entry.item &&
        entry.item.id &&
        (entry.mediaType === "movie" || entry.mediaType === "tv")
    );
  } catch {
    return EMPTY;
  }
}

function getSnapshot() {
  const raw = readRaw();

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedItems = parse(raw);
  }

  return cachedItems;
}

function write(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* storage may be full or blocked */
  }

  window.dispatchEvent(new Event(SYNC_EVENT));
}

function subscribe(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SYNC_EVENT, onChange);

  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SYNC_EVENT, onChange);
  };
}

const noItems = () => EMPTY;

/* Record a title the user opened. One entry per title, newest first. */
export function recordView(meta = {}) {
  const type = meta.mediaType === "tv" ? "tv" : meta.mediaType === "movie" ? "movie" : null;
  const id = Number(meta.id);
  if (!type || !Number.isFinite(id) || id <= 0) return;
  if (!meta.title) return;

  const key = `${type}:${id}`;
  const genreIds = Array.isArray(meta.genreIds)
    ? meta.genreIds.filter((value) => Number.isFinite(Number(value)))
    : [];

  const entry = {
    key,
    mediaType: type,
    genreIds,
    updatedAt: Date.now(),
    item: {
      id,
      media_type: type,
      title: type === "movie" ? meta.title : undefined,
      name: type === "tv" ? meta.title : undefined,
      poster_path: meta.posterPath || null,
      release_date: type === "movie" ? meta.releaseDate || "" : undefined,
      first_air_date: type === "tv" ? meta.releaseDate || "" : undefined,
      vote_average: typeof meta.voteAverage === "number" ? meta.voteAverage : 0,
      genre_ids: genreIds,
    },
  };

  const others = getSnapshot().filter((saved) => saved.key !== key);
  write([entry, ...others].slice(0, MAX_ENTRIES));
}

export function removeView(keyOrMeta) {
  const key =
    typeof keyOrMeta === "string"
      ? keyOrMeta
      : `${keyOrMeta?.mediaType || keyOrMeta?.media_type}:${keyOrMeta?.id}`;
  if (!key || key === "undefined:undefined") return;
  write(getSnapshot().filter((saved) => saved.key !== key));
}

export function clearHistory() {
  write(EMPTY);
}

export const historySnapshot = getSnapshot;
export const historyServerSnapshot = noItems;
export const subscribeToHistory = subscribe;
