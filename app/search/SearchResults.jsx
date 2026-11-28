"use client";

import { useEffect, useState } from "react";
import MediaGrid from "@/components/MediaGrid";
import EmptyState from "@/components/EmptyState";
import styles from "./search.module.css";

const IDLE = { query: null, status: "idle", results: [] };

export default function SearchResults({ query }) {
  const [response, setResponse] = useState(IDLE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!query) return;

    const controller = new AbortController();

    fetch(`/api/search?q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setResponse({ query, status: "done", results: data.results || [] });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setResponse({ query, status: "error", results: [] });
      });

    return () => controller.abort();
  }, [query, attempt]);

  // A response only applies to the query it was fetched for, so a new query
  // renders as loading until its own response lands.
  const status = !query
    ? "idle"
    : response.query === query
      ? response.status
      : "loading";
  const results = response.query === query ? response.results : [];

  const retry = () => {
    setResponse(IDLE);
    setAttempt((value) => value + 1);
  };

  if (status === "idle") {
    return (
      <EmptyState
        title="Search CineVerse"
        message="Use the search bar above to look up a movie or show by its title."
      />
    );
  }

  if (status === "loading") {
    return (
      <div className={styles.loading} role="status" aria-live="polite">
        <span className={styles.spinner} aria-hidden="true" />
        <p className={styles.loadingText}>Searching for “{query}”…</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <EmptyState
        title="Something went wrong"
        message="We couldn't load search results right now. Check your connection and try again."
        action={
          <button type="button" onClick={retry}>
            Try again
          </button>
        }
      />
    );
  }

  if (results.length === 0) {
    return (
      <EmptyState
        title={`No results for “${query}”`}
        message="Try a different title, or check the spelling and search again."
      />
    );
  }

  return (
    <>
      <p className={styles.count}>
        {results.length} {results.length === 1 ? "result" : "results"}
      </p>
      <MediaGrid items={results} />
    </>
  );
}
