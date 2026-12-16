/* ------------------------------------------------------------------ */
/* Viewing progress, stored on this device only.                      */
/* Client side: it reads localStorage, so never import it on a server. */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "cineverse:progress";
const SYNC_EVENT = "cineverse:progress-change";
const MAX_ENTRIES = 40;
const MIN_SECONDS = 10;
const COMPLETE_RATIO = 0.97;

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
        typeof entry.key === "string" &&
        typeof entry.href === "string" &&
        Number.isFinite(entry.position) &&
        entry.position > 0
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

/* One key per film or episode: a new episode gets its own position. */
export function progressKey(meta = {}) {
  if (meta.mediaType === "archive" && meta.id) return `archive:${meta.id}`;

  if (meta.mediaType === "tv" && meta.tmdbId) {
    return `tv:${meta.tmdbId}:s${meta.season || 1}e${meta.episode || 1}`;
  }

  if (meta.mediaType === "movie" && meta.tmdbId) return `movie:${meta.tmdbId}`;

  return "";
}

export function readProgressEntry(key) {
  if (!key) return null;

  return getSnapshot().find((entry) => entry.key === key) || null;
}

/* Call this from the player. A position under ten seconds is noise, and
   a finished film leaves the list. */
export function saveProgressEntry(meta = {}, position, duration) {
  const key = progressKey(meta);

  if (!key || !meta.href) return;

  const seconds = Number(position) || 0;
  const total = Number(duration) || 0;

  if (seconds < MIN_SECONDS) return;

  const others = getSnapshot().filter((entry) => entry.key !== key);

  if (total > 0 && seconds / total >= COMPLETE_RATIO) {
    write(others);
    return;
  }

  const entry = {
    key,
    mediaType: meta.mediaType || "movie",
    tmdbId: meta.tmdbId || null,
    season: meta.season || null,
    episode: meta.episode || null,
    title: meta.title || "Untitled",
    poster: meta.poster || null,
    href: meta.href,
    position: Math.round(seconds),
    duration: Math.round(total),
    updatedAt: Date.now(),
  };

  write([entry, ...others].slice(0, MAX_ENTRIES));
}

export function removeProgressEntry(key) {
  if (!key) return;

  write(getSnapshot().filter((entry) => entry.key !== key));
}

export function formatProgressTime(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;
  }

  return `${minutes}:${rest}`;
}

/* Hooks for Continue Watching. */
export const progressSnapshot = getSnapshot;
export const progressServerSnapshot = noItems;
export const subscribeToProgress = subscribe;
