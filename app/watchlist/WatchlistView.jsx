"use client";

import Link from "next/link";
import Navbar from "@/components/navbar";
import MediaCard from "@/components/MediaCard";
import EmptyState from "@/components/EmptyState";
import { useWatchlist } from "@/components/WatchlistProvider";
import styles from "./watchlist.module.css";

export default function WatchlistView() {
  const { items, ready, remove } = useWatchlist();

  return (
    <div className={styles.page}>
      <Navbar />

      <header className={styles.header}>
        <p className={styles.kicker}>Your list</p>
        <h1 className={styles.title}>My Watchlist</h1>
        <p className={styles.subtitle}>
          {ready
            ? `${items.length} saved ${items.length === 1 ? "title" : "titles"}`
            : "Loading your saved titles…"}
        </p>
      </header>

      {!ready ? (
        <div className={styles.loading} role="status" aria-live="polite">
          <span className={styles.spinner} aria-hidden="true" />
          <p className={styles.loadingText}>Loading your watchlist…</p>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Your watchlist is empty"
          message="Open any movie or show and tap Add to Watchlist to save it here."
          action={<Link href="/">Browse titles</Link>}
        />
      ) : (
        <div className={styles.grid}>
          {items.map((item) => (
            <div className={styles.item} key={`${item.mediaType}-${item.id}`}>
              <MediaCard item={item} mediaType={item.mediaType} />

              <button
                type="button"
                className={styles.remove}
                onClick={() => remove(item)}
                aria-label={`Remove ${item.title} from watchlist`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
