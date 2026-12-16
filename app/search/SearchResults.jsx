"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MediaGrid from "@/components/MediaGrid";
import EmptyState from "@/components/EmptyState";
import { pageHref } from "@/components/Pagination";
import styles from "./search.module.css";

const IDLE = { key: null, status: "idle", results: [], totalPages: 1 };

export default function SearchResults({ query, page = 1 }) {
  const [response, setResponse] = useState(IDLE);
  const [attempt, setAttempt] = useState(0);
  const key = query ? `${query}|${page}` : null;

  useEffect(() => {
    if (!query) return;

    const controller = new AbortController();

    fetch(`/api/search?q=${encodeURIComponent(query)}&page=${page}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setResponse({
          key: `${query}|${page}`,
          status: "done",
          results: data.results || [],
          totalPages: data.totalPages || 1,
        });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setResponse({ key: `${query}|${page}`, status: "error", results: [], totalPages: 1 });
      });

    return () => controller.abort();
  }, [query, page, attempt]);

  // A response only applies to the query and page it was fetched for, so a new
  // pair renders as loading until its own response lands.
  const status = !query ? "idle" : response.key === key ? response.status : "loading";
  const results = response.key === key ? response.results : [];
  const totalPages = response.key === key ? response.totalPages : 1;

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
        title={page > 1 ? "No more results" : `No results for “${query}”`}
        message={
          page > 1
            ? "This was the last page. Try a different title or go back a page."
            : "Try a different title, or check the spelling and search again."
        }
        action={
          page > 1 ? (
            <Link href={pageHref("/search", page - 1, { q: query })}>Previous page</Link>
          ) : null
        }
      />
    );
  }

  return (
    <>
      <p className={styles.count}>
        {results.length} {results.length === 1 ? "result" : "results"} on this page
      </p>
      <MediaGrid items={results} />

      {totalPages > 1 && (
        <nav className={styles.pager} aria-label="Search result pages">
          {page > 1 ? (
            <Link
              href={pageHref("/search", page - 1, { q: query })}
              className={styles.step}
              rel="prev"
            >
              ← Previous
            </Link>
          ) : (
            <span className={`${styles.step} ${styles.off}`}>← Previous</span>
          )}

          <span className={styles.pageInfo}>
            Page {page} of {totalPages}
          </span>

          {page < totalPages ? (
            <Link
              href={pageHref("/search", page + 1, { q: query })}
              className={styles.step}
              rel="next"
            >
              Next →
            </Link>
          ) : (
            <span className={`${styles.step} ${styles.off}`}>Next →</span>
          )}
        </nav>
      )}
    </>
  );
}
