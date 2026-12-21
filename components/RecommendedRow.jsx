"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import MovieRow from "./MovieRow";
import { useWatchlist } from "./WatchlistProvider";
import {
  historyServerSnapshot,
  historySnapshot,
  subscribeToHistory,
} from "@/lib/history";

const cache = new Map();

function itemKey(item) {
  const type = item.media_type || item.mediaType || "movie";
  return `${type}:${item.id}`;
}

export default function RecommendedRow({ fallbackItems = [] }) {
  const history = useSyncExternalStore(
    subscribeToHistory,
    historySnapshot,
    historyServerSnapshot
  );
  const { items: watchlist } = useWatchlist();

  const { seeds, genreKey } = useMemo(() => {
    const topSeeds = history
      .slice(0, 3)
      .map((entry) => `${entry.mediaType}:${entry.item.id}`)
      .join(",");

    const scores = new Map();
    for (const entry of history) {
      for (const id of entry.genreIds || []) {
        scores.set(id, (scores.get(id) || 0) + 1);
      }
    }
    const topGenres = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([id]) => id)
      .join(",");

    return { seeds: topSeeds, genreKey: topGenres };
  }, [history]);

  const queryKey = `${seeds}|${genreKey}`;
  const [remote, setRemote] = useState({ key: "", status: "idle", items: [] });

  useEffect(() => {
    if (!seeds && !genreKey) return undefined;
    if (cache.has(queryKey)) return undefined;

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (seeds) params.set("seeds", seeds);
    if (genreKey) params.set("genres", genreKey);

    fetch(`/api/recommendations?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const items = Array.isArray(data.results) ? data.results : [];
        cache.set(queryKey, items);
        setRemote({ key: queryKey, status: "done", items });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setRemote({ key: queryKey, status: "error", items: [] });
      });

    return () => controller.abort();
  }, [queryKey, seeds, genreKey]);

  const excluded = useMemo(() => {
    const set = new Set();
    for (const entry of history) set.add(entry.key);
    for (const item of watchlist) set.add(itemKey(item));
    return set;
  }, [history, watchlist]);

  const personalized = useMemo(() => {
    if (!seeds && !genreKey) return [];
    if (cache.has(queryKey)) return cache.get(queryKey);
    return remote.key === queryKey && remote.status === "done" ? remote.items : [];
  }, [seeds, genreKey, queryKey, remote]);

  const items = useMemo(() => {
    const filter = (list) =>
      list.filter(
        (item) =>
          item &&
          item.poster_path &&
          (item.media_type === "movie" || item.media_type === "tv") &&
          !excluded.has(itemKey(item))
      );

    const picks = filter(personalized);
    if (picks.length >= 4) return picks.slice(0, 20);

    const general = filter(fallbackItems);
    if (picks.length > 0) {
      const seen = new Set(picks.map(itemKey));
      return [...picks, ...general.filter((item) => !seen.has(itemKey(item)))].slice(0, 20);
    }
    return general;
  }, [personalized, fallbackItems, excluded]);

  if (items.length === 0) return null;

  return (
    <div id="recommended-for-you">
      <MovieRow title="Recommended For You" items={items} />
    </div>
  );
}
