"use client";

import { useSyncExternalStore } from "react";
import styles from "./SeasonalDecor.module.css";

/* Temporary New Year decoration.
   To remove it: delete this file, delete SeasonalDecor.module.css,
   and remove the <SeasonalDecor /> line in navbar.jsx. */
const SEASON_START = Date.parse("2026-12-20T00:00:00Z");
const SEASON_END = Date.parse("2027-01-16T00:00:00Z");

const subscribe = () => () => {};

function inSeason() {
  const now = Date.now();
  return now >= SEASON_START && now < SEASON_END;
}

export default function SeasonalDecor() {
  /* Server render stays empty, so the clock on the server cannot cause a
     hydration mismatch. The decoration appears after mount. */
  const show = useSyncExternalStore(subscribe, inSeason, () => false);

  if (!show) return null;

  return (
    <span className={styles.hat} aria-hidden="true">
      <svg viewBox="0 0 20 16" width="100%" height="100%" fill="none">
        <path
          d="M14.2 1.8C10.6 2.8 6.3 7.3 3.6 12.2h12.8c-.8-3.6-1.4-7.3-2.2-10.4z"
          fill="#e50914"
        />
        <path
          d="M14.2 1.8C10.6 2.8 6.3 7.3 3.6 12.2h3.1c2.1-4 4.7-7.5 7.5-10.4z"
          fill="#fff"
          fillOpacity="0.16"
        />
        <rect x="2.6" y="11.4" width="14.8" height="3.2" rx="1.6" fill="#fff" />
        <circle cx="14.5" cy="1.9" r="1.7" fill="#fff" />
      </svg>
    </span>
  );
}
