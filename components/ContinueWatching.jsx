"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  formatProgressTime,
  progressServerSnapshot,
  progressSnapshot,
  removeProgressEntry,
  subscribeToProgress,
} from "@/lib/progress";
import styles from "./ContinueWatching.module.css";

const PlayIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

function label(entry) {
  const left =
    entry.duration > 0
      ? `${formatProgressTime(entry.duration - entry.position)} left`
      : "Resume";

  if (entry.mediaType === "tv") {
    return `S${entry.season || 1} E${entry.episode || 1} · ${left}`;
  }

  if (entry.mediaType === "archive") return `Free film · ${left}`;

  return `Movie · ${left}`;
}

export default function ContinueWatching() {
  const items = useSyncExternalStore(
    subscribeToProgress,
    progressSnapshot,
    progressServerSnapshot
  );

  if (items.length === 0) return null;

  return (
    <section className={styles.row} aria-label="Continue Watching">
      <h2 className={styles.heading}>Continue Watching</h2>

      <div className={styles.track}>
        {items.map((entry) => {
          const percent =
            entry.duration > 0
              ? Math.min(100, (entry.position / entry.duration) * 100)
              : 0;

          return (
            <article className={styles.card} key={entry.key}>
              <Link
                href={entry.href}
                className={styles.link}
                aria-label={`Resume ${entry.title}, ${label(entry)}`}
              >
                <span className={styles.thumb}>
                  {entry.poster ? (
                    <img
                      className={styles.thumbImg}
                      src={entry.poster}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.fallback}>{entry.title}</span>
                  )}

                  <span className={styles.playBadge}>
                    <span className={styles.playCircle}>
                      <PlayIcon />
                    </span>
                  </span>

                  <span className={styles.progress}>
                    <span
                      className={styles.progressFill}
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </span>

                <span className={styles.text}>
                  <span className={styles.title}>{entry.title}</span>
                  <span className={styles.meta}>{label(entry)}</span>
                </span>
              </Link>

              <button
                type="button"
                className={styles.remove}
                onClick={() => removeProgressEntry(entry.key)}
                aria-label={`Remove ${entry.title} from Continue Watching`}
              >
                ×
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
