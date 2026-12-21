"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MediaGrid from "@/components/MediaGrid";
import EmptyState from "@/components/EmptyState";
import { pageHref } from "@/components/Pagination";
import { GENRE_OPTIONS } from "@/lib/media";
import { yearOptions } from "@/lib/discover";
import styles from "./search.module.css";

const IDLE = { key: null, status: "idle", results: [], totalPages: 1, totalResults: 0 };

export default function SearchResults({ query, page = 1, initialFilters }) {
  const [filters, setFilters] = useState(() => ({
    type: initialFilters?.type || "all",
    genre: initialFilters?.genre || "",
    year: initialFilters?.year || "",
  }));
  const [response, setResponse] = useState(IDLE);
  const [attempt, setAttempt] = useState(0);

  const type = filters.type || "all";
  const genre = filters.genre || "";
  const year = filters.year || "";

  const key = query ? `${query}|${page}|${type}|${genre}|${year}` : null;

  useEffect(() => {
    if (!query) return;

    const controller = new AbortController();
    const params = new URLSearchParams({ q: query, page: String(page) });
    if (type !== "all") params.set("type", type);
    if (genre) params.set("genre", genre);
    if (year) params.set("year", year);

    fetch(`/api/search?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Search failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setResponse({
          key: `${query}|${page}|${type}|${genre}|${year}`,
          status: "done",
          results: data.results || [],
          totalPages: data.totalPages || 1,
          totalResults: Number(data.totalResults) || (data.results || []).length,
        });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setResponse({
          key: `${query}|${page}|${type}|${genre}|${year}`,
          status: "error",
          results: [],
          totalPages: 1,
          totalResults: 0,
        });
      });

    return () => controller.abort();
  }, [query, page, type, genre, year, attempt]);

  // Sync filters to URL for shareability. Use history.replaceState so we do
  // not trigger a Next.js navigation/re-render loop (router.replace would
  // re-run the server page and reset client state).
  useEffect(() => {
    if (!query || typeof window === "undefined") return;
    const params = new URLSearchParams({ q: query });
    if (page > 1) params.set("page", String(page));
    if (type !== "all") params.set("type", type);
    if (genre) params.set("genre", genre);
    if (year) params.set("year", year);
    const target = `/search?${params.toString()}`;
    if (window.location.pathname + window.location.search !== target) {
      window.history.replaceState(null, "", target);
    }
  }, [query, page, type, genre, year]);

  const status = !query ? "idle" : response.key === key ? response.status : "loading";
  const results = response.key === key ? response.results : [];
  const totalPages = response.key === key ? response.totalPages : 1;
  const totalResults = response.key === key ? response.totalResults : 0;

  const retry = () => {
    setResponse(IDLE);
    setAttempt((value) => value + 1);
  };

  const updateFilter = (patch) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  const years = yearOptions();

  const filterHref = (nextPage) =>
    pageHref("/search", nextPage, {
      q: query,
      ...(type !== "all" ? { type } : {}),
      ...(genre ? { genre } : {}),
      ...(year ? { year } : {}),
    });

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

  return (
    <>
      <div className={styles.filters}>
        <label className={styles.filterField}>
          <span>Type</span>
          <select
            value={type}
            onChange={(e) => updateFilter({ type: e.target.value })}
            aria-label="Filter by media type"
          >
            <option value="all">All</option>
            <option value="movie">Movies</option>
            <option value="tv">TV Shows</option>
          </select>
        </label>

        <label className={styles.filterField}>
          <span>Genre</span>
          <select
            value={genre}
            onChange={(e) => updateFilter({ genre: e.target.value })}
            aria-label="Filter by genre"
          >
            <option value="">All genres</option>
            {GENRE_OPTIONS.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.filterField}>
          <span>Year</span>
          <select
            value={year}
            onChange={(e) => updateFilter({ year: e.target.value })}
            aria-label="Filter by release year"
          >
            <option value="">Any year</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title={page > 1 ? "No more results" : `No results for “${query}”`}
          message={
            page > 1
              ? "This was the last page. Try a different title or go back a page."
              : "Try a different title, or adjust the filters and search again."
          }
          action={
            page > 1 ? (
              <Link href={filterHref(page - 1)}>Previous page</Link>
            ) : null
          }
        />
      ) : (
        <>
          <p className={styles.count}>
            {totalResults > 0 ? totalResults : results.length}{" "}
            { (totalResults > 0 ? totalResults : results.length) === 1 ? "result" : "results" }{" "}
            {year || genre || type !== "all" ? "matching filters" : "found"}
            {page > 1 ? ` · page ${page}` : ""}
          </p>
          <MediaGrid items={results} />

          {totalPages > 1 && (
            <nav className={styles.pager} aria-label="Search result pages">
              {page > 1 ? (
                <Link href={filterHref(page - 1)} className={styles.step} rel="prev">
                  ← Previous
                </Link>
              ) : (
                <span className={`${styles.step} ${styles.off}`}>← Previous</span>
              )}

              <span className={styles.pageInfo}>
                Page {page} of {totalPages}
              </span>

              {page < totalPages ? (
                <Link href={filterHref(page + 1)} className={styles.step} rel="next">
                  Next →
                </Link>
              ) : (
                <span className={`${styles.step} ${styles.off}`}>Next →</span>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}