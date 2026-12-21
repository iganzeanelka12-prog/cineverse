/* ------------------------------------------------------------------ */
/* Viewing progress, stored on this device only and scoped to the     */
/* local profile. Client side: reads localStorage; never import it    */
/* on a server.                                                        */
/* ------------------------------------------------------------------ */

import { getProfileId, subscribeProfile } from "./profile";

const STORAGE_KEY = "cineverse:progress";
const SYNC_EVENT = "cineverse:progress-change";
const MAX_ENTRIES = 40;
const MIN_SECONDS = 10;
const COMPLETE_RATIO = 0.97;

const EMPTY = [];

let cachedProfileId = null;
let cachedRaw = null;
let cachedItems = EMPTY;

function scopedKey() {
  const id = getProfileId();
  return id ? `${STORAGE_KEY}:${id}` : "";
}

function readStore() {
  try {
    const key = scopedKey();
    if (!key) return { key: "", raw: "" };

    let raw = window.localStorage.getItem(key);

    // Older versions saved one shared list. Move it to the current profile.
    if (raw == null) {
      const legacy = window.localStorage.getItem(STORAGE_KEY);
      if (legacy) {
        try {
          window.localStorage.setItem(key, legacy);
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* keep the old value if the copy fails */
        }
        raw = legacy;
      }
    }

    return { key, raw: raw ?? "" };
  } catch {
    return { key: "", raw: "" };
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
  const { key, raw } = readStore();
  const profileId = key.slice(STORAGE_KEY.length + 1);

  if (profileId !== cachedProfileId || raw !== cachedRaw) {
    cachedProfileId = profileId;
    cachedRaw = raw;
    cachedItems = parse(raw);
  }

  return cachedItems;
}

function write(entries) {
  try {
    const key = scopedKey();
    if (key) window.localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    /* storage may be full or blocked */
  }

  window.dispatchEvent(new Event(SYNC_EVENT));
}

function subscribe(onChange) {
  const stopProfile = subscribeProfile(onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(SYNC_EVENT, onChange);

  return () => {
    stopProfile();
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
    markWatched(meta);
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

/* Remove every progress entry for one title, across all episodes. Used when
   a title is removed from Recently Watched. */
export function removeProgressForTitle(mediaType, tmdbId) {
  const type = mediaType === "tv" ? "tv" : "movie";
  const id = Number(tmdbId);
  if (!Number.isFinite(id) || id <= 0) return;

  write(
    getSnapshot().filter(
      (entry) => !(entry.mediaType === type && Number(entry.tmdbId) === id)
    )
  );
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

/* ------------------------------------------------------------------ */
/* Watched episodes, stored per profile.                              */
/* Kept apart from Continue Watching: a finished episode leaves that  */
/* list, but it stays marked as watched on the show page.             */
/* ------------------------------------------------------------------ */

const WATCHED_KEY = "cineverse:watched";
const WATCHED_EVENT = "cineverse:watched-change";
const MAX_WATCHED = 400;

let watchedProfileId = null;
let watchedRaw = null;
let watchedItems = EMPTY;

function readWatchedStore() {
  try {
    const id = getProfileId();
    const key = id ? `${WATCHED_KEY}:${id}` : "";
    if (!key) return { id: "", raw: "" };
    return { id, raw: window.localStorage.getItem(key) ?? "" };
  } catch {
    return { id: "", raw: "" };
  }
}

function getWatchedSnapshot() {
  const { id, raw } = readWatchedStore();

  if (id !== watchedProfileId || raw !== watchedRaw) {
    watchedProfileId = id;
    watchedRaw = raw;

    try {
      const parsed = raw ? JSON.parse(raw) : EMPTY;
      watchedItems = Array.isArray(parsed)
        ? parsed.filter(
            (entry) =>
              entry &&
              typeof entry.key === "string" &&
              Number.isFinite(entry.watchedAt)
          )
        : EMPTY;
    } catch {
      watchedItems = EMPTY;
    }
  }

  return watchedItems;
}

function writeWatched(entries) {
  try {
    const { id } = readWatchedStore();
    if (id) {
      window.localStorage.setItem(
        `${WATCHED_KEY}:${id}`,
        JSON.stringify(entries)
      );
    }
  } catch {
    /* storage may be full or blocked */
  }

  window.dispatchEvent(new Event(WATCHED_EVENT));
}

function subscribeWatched(onChange) {
  const stopProfile = subscribeProfile(onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(WATCHED_EVENT, onChange);

  return () => {
    stopProfile();
    window.removeEventListener("storage", onChange);
    window.removeEventListener(WATCHED_EVENT, onChange);
  };
}

const noWatched = () => EMPTY;

/* Mark an episode as finished for the active profile. */
export function markWatched(meta = {}) {
  const key = progressKey(meta);
  if (!key) return;

  const current = getWatchedSnapshot();
  const entry = { key, watchedAt: Date.now() };

  writeWatched(
    [entry, ...current.filter((item) => item.key !== key)].slice(0, MAX_WATCHED)
  );
}

export const watchedSnapshot = getWatchedSnapshot;
export const watchedServerSnapshot = noWatched;
export const subscribeToWatched = subscribeWatched;
