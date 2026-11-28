"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { dateOf, mediaTypeOf, titleOf } from "@/lib/media";

const STORAGE_KEY = "cineverse:watchlist";
const SYNC_EVENT = "cineverse:watchlist-change";
const EMPTY = [];

/* ------------------------------------------------------------------ */
/* localStorage as an external store                                  */
/* ------------------------------------------------------------------ */

let cachedRaw = null;
let cachedItems = EMPTY;

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getItemsSnapshot() {
  const raw = readRaw();

  if (raw !== cachedRaw) {
    cachedRaw = raw;

    try {
      const parsed = raw ? JSON.parse(raw) : EMPTY;
      cachedItems = Array.isArray(parsed)
        ? parsed.filter((entry) => entry && entry.id && entry.mediaType)
        : EMPTY;
    } catch {
      cachedItems = EMPTY;
    }
  }

  return cachedItems;
}

function getServerSnapshot() {
  return EMPTY;
}

function subscribe(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SYNC_EVENT, onChange);

  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SYNC_EVENT, onChange);
  };
}

const clientReady = () => true;
const serverReady = () => false;

function writeItems(items) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage may be full or blocked */
  }

  window.dispatchEvent(new Event(SYNC_EVENT));
}

/* ------------------------------------------------------------------ */
/* Context                                                            */
/* ------------------------------------------------------------------ */

const WatchlistContext = createContext(null);

function toEntry(item) {
  return {
    id: item.id,
    mediaType: mediaTypeOf(item),
    title: titleOf(item),
    poster_path: item.poster_path || null,
    vote_average: typeof item.vote_average === "number" ? item.vote_average : 0,
    release_date: dateOf(item),
  };
}

function sameEntry(a, b) {
  return a.id === b.id && a.mediaType === b.mediaType;
}

export function WatchlistProvider({ children }) {
  const items = useSyncExternalStore(
    subscribe,
    getItemsSnapshot,
    getServerSnapshot
  );
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);

  const has = useCallback(
    (item) => {
      if (!item) return false;
      const type = item.mediaType || mediaTypeOf(item);
      return items.some(
        (entry) => entry.id === item.id && entry.mediaType === type
      );
    },
    [items]
  );

  const toggle = useCallback((item) => {
    if (!item) return;
    const entry = toEntry(item);
    const current = getItemsSnapshot();

    writeItems(
      current.some((saved) => sameEntry(saved, entry))
        ? current.filter((saved) => !sameEntry(saved, entry))
        : [entry, ...current]
    );
  }, []);

  const remove = useCallback((item) => {
    if (!item) return;
    const entry = toEntry(item);

    writeItems(
      getItemsSnapshot().filter((saved) => !sameEntry(saved, entry))
    );
  }, []);

  const value = useMemo(
    () => ({ items, ready, has, toggle, remove }),
    [items, ready, has, toggle, remove]
  );

  return (
    <WatchlistContext.Provider value={value}>
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist() {
  const context = useContext(WatchlistContext);

  if (!context) {
    throw new Error("useWatchlist must be used inside <WatchlistProvider>");
  }

  return context;
}
