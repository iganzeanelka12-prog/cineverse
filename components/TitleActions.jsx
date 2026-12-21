"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import WatchlistButton from "./WatchlistButton";
import {
  formatProgressTime,
  progressServerSnapshot,
  progressSnapshot,
  subscribeToProgress,
} from "@/lib/progress";
import styles from "./TitleActions.module.css";

const PlayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.6v14.8L19.4 12z" />
  </svg>
);

const TrailerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M10.2 9.2l4.8 2.8-4.8 2.8z" fill="currentColor" stroke="none" />
  </svg>
);

function leftLabel(entry) {
  if (!entry || !(entry.duration > 0)) return "Resume";
  return `${formatProgressTime(Math.max(0, entry.duration - entry.position))} left`;
}

export default function TitleActions({
  item,
  mediaType,
  showId,
  firstSeason = 1,
  hasTrailer = false,
}) {
  const entries = useSyncExternalStore(
    subscribeToProgress,
    progressSnapshot,
    progressServerSnapshot
  );

  const isTv = mediaType === "tv";
  const entry =
    entries.find(
      (saved) =>
        saved.mediaType === mediaType && Number(saved.tmdbId) === Number(showId)
    ) || null;

  let primaryHref;
  let primaryLabel;
  let hint = null;

  if (isTv) {
    primaryHref = entry?.href || `/watch/tv/${showId}?season=${firstSeason}&episode=1`;
    primaryLabel = entry
      ? `Resume S${entry.season || 1} E${entry.episode || 1}`
      : "Watch Now";

    if (entry) {
      hint = `Last watched: S${entry.season || 1} E${entry.episode || 1} · ${leftLabel(entry)}`;
    }
  } else {
    primaryHref = `/watch/movie/${showId}`;
    primaryLabel = entry ? "Resume Movie" : "Watch Now";

    if (entry) {
      hint = `Resume from ${formatProgressTime(entry.position)}${
        entry.duration > 0 ? ` of ${formatProgressTime(entry.duration)}` : ""
      }`;
    }
  }

  return (
    <div className={styles.actionsWrap}>
      <div className={styles.actions}>
        <Link href={primaryHref} className={styles.primary}>
          <PlayIcon />
          <span>{primaryLabel}</span>
        </Link>

        <WatchlistButton item={{ ...item, media_type: mediaType }} />

        {hasTrailer && (
          <a href="#trailer" className={styles.trailer}>
            <TrailerIcon />
            <span>Watch Trailer</span>
          </a>
        )}
      </div>

      {hint && (
        <p className={styles.hint} aria-live="polite">
          {hint}
        </p>
      )}
    </div>
  );
}
