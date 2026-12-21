"use client";

import { useState } from "react";
import { useSyncExternalStore } from "react";
import MovieRow from "./MovieRow";
import {
  historyServerSnapshot,
  historySnapshot,
  removeView,
  subscribeToHistory,
} from "@/lib/history";
import { removeProgressForTitle } from "@/lib/progress";
import styles from "./RecentlyWatched.module.css";

export default function RecentlyWatched() {
  const entries = useSyncExternalStore(
    subscribeToHistory,
    historySnapshot,
    historyServerSnapshot
  );

  const [pending, setPending] = useState(null);

  if (entries.length === 0 && !pending) return null;

  const items = entries.slice(0, 20).map((entry) => ({
    ...entry.item,
    media_type: entry.mediaType,
  }));

  const requestRemove = (item) => {
    setPending(item);
  };

  const confirmRemove = () => {
    if (!pending) return;
    const type = pending.media_type || pending.mediaType || "movie";
    removeView(`${type}:${pending.id}`);
    removeProgressForTitle(type, pending.id);
    setPending(null);
  };

  const cancelRemove = () => setPending(null);

  return (
    <div id="recently-watched">
      {entries.length > 0 && (
        <MovieRow
          title="Recently Watched"
          items={items}
          onRemove={requestRemove}
        />
      )}

      {pending && (
        <div
          className={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-confirm-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) cancelRemove();
          }}
        >
          <div className={styles.dialog}>
            <h3 id="remove-confirm-title" className={styles.title}>
              Are you sure?
            </h3>
            <p className={styles.text}>
              This will be removed, and all your progress will be lost.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className="cv-button cv-button--ghost"
                onClick={cancelRemove}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cv-button cv-button--primary"
                onClick={confirmRemove}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}