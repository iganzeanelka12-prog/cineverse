"use client";

import { useSyncExternalStore } from "react";
import MovieRow from "./MovieRow";
import {
  historyServerSnapshot,
  historySnapshot,
  removeView,
  subscribeToHistory,
} from "@/lib/history";
import { removeProgressForTitle } from "@/lib/progress";

export default function RecentlyWatched() {
  const entries = useSyncExternalStore(
    subscribeToHistory,
    historySnapshot,
    historyServerSnapshot
  );

  if (entries.length === 0) return null;

  const items = entries.slice(0, 20).map((entry) => ({
    ...entry.item,
    media_type: entry.mediaType,
  }));

  const handleRemove = (item) => {
    const type = item.media_type || item.mediaType || "movie";
    removeView(`${type}:${item.id}`);
    removeProgressForTitle(type, item.id);
  };

  return (
    <div id="recently-watched">
      <MovieRow title="Recently Watched" items={items} onRemove={handleRemove} />
    </div>
  );
}