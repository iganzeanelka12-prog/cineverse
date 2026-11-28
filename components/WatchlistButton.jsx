"use client";

import { useWatchlist } from "./WatchlistProvider";
import styles from "./WatchlistButton.module.css";

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CheckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

export default function WatchlistButton({ item }) {
  const { ready, has, toggle } = useWatchlist();
  const saved = has(item);

  return (
    <button
      type="button"
      className={`${styles.button}${saved ? ` ${styles.saved}` : ""}`}
      onClick={() => toggle(item)}
      disabled={!ready}
      aria-pressed={saved}
    >
      {saved ? <CheckIcon /> : <PlusIcon />}
      {saved ? "In Watchlist" : "Add to Watchlist"}
    </button>
  );
}
