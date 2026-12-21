"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Navbar from "./navbar";
import DiscoverFilters from "./DiscoverFilters";
import DiscoverGrid from "./DiscoverGrid";
import EmptyState from "./EmptyState";
import {
  DEFAULT_FILTERS,
  SORT_OPTIONS,
  filtersToSearch,
  filtersToUrl,
  isDefaultFilters,
  normaliseFilters,
} from "@/lib/discover";
import styles from "./DiscoverBrowser.module.css";

const MAX_PAGE = 500;

function keyOf(item, type) {
  return `${type}-${item.id}`;
}

/* Append new results and drop any title that is already shown. */
function appendUnique(existing, incoming, type) {
  const seen = new Set(existing.map((item) => keyOf(item, type)));
  const next = [...existing];

  for (const item of incoming || []) {
    if (!item || item.id == null) continue;
    const key = keyOf(item, type);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(item);
  }

  return next;
}

function clampPage(value, fallback = 1) {
  const page = Math.trunc(Number(value)) || fallback;
  return Math.min(Math.max(page, 1), MAX_PAGE);
}

function describeFilters(type, filters, genres) {
  const parts = [];
  const genre = genres.find((item) => String(item.id) === filters.genre);

  if (genre) parts.push(genre.name);
  if (filters.from && filters.to) {
    parts.push(
      filters.from === filters.to ? filters.from : `${filters.from} – ${filters.to}`
    );
  } else if (filters.from) {
    parts.push(`${type === "tv" ? "First aired" : "Released"} from ${filters.from}`);
  } else if (filters.to) {
    parts.push(`${type === "tv" ? "First aired" : "Released"} up to ${filters.to}`);
  }
  if (filters.rating) parts.push(`${filters.rating}+ rating`);

  const sort = SORT_OPTIONS.find((option) => option.value === filters.sort);
  if (sort && filters.sort !== DEFAULT_FILTERS.sort) parts.push(sort.label);

  return parts;
}

export default function DiscoverBrowser({
  type,
  kicker,
  heading,
  tagline,
  pathname,
  genres = [],
  initial = null,
  initialFilters,
}) {
  const [filters, setFilters] = useState(() => normaliseFilters(initialFilters));
  const [items, setItems] = useState(() =>
    initial ? appendUnique([], initial.items, type) : []
  );
  const [page, setPage] = useState(() =>
    initial ? clampPage(initial.page) : 1
  );
  const [totalPages, setTotalPages] = useState(() =>
    initial ? clampPage(initial.totalPages || 1) : 1
  );
  const [totalResults, setTotalResults] = useState(
    initial ? Number(initial.totalResults) || 0 : 0
  );
  const [status, setStatus] = useState(initial ? "ready" : "error");
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const requestRef = useRef(0);
  const listAbortRef = useRef(null);
  const moreAbortRef = useRef(null);

  useEffect(
    () => () => {
      listAbortRef.current?.abort();
      moreAbortRef.current?.abort();
    },
    []
  );

  const fetchFirstPage = useCallback(
    (nextFilters) => {
      listAbortRef.current?.abort();
      moreAbortRef.current?.abort();

      const request = ++requestRef.current;
      const controller = new AbortController();
      listAbortRef.current = controller;

      setStatus("loading");
      setLoadError(false);
      setLoadingMore(false);

      const query = filtersToSearch(nextFilters);
      const url = `/api/discover?type=${encodeURIComponent(type)}${
        query ? `&${query}` : ""
      }&page=1`;

      fetch(url, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Discovery failed: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          if (request !== requestRef.current) return;

          setItems(appendUnique([], data.results, type));
          setPage(clampPage(data.page, 1));
          setTotalPages(clampPage(data.totalPages || 1));
          setTotalResults(Number(data.totalResults) || 0);
          setStatus("ready");
        })
        .catch((error) => {
          if (error.name === "AbortError") return;
          if (request !== requestRef.current) return;
          setItems([]);
          setTotalResults(0);
          setPage(1);
          setTotalPages(1);
          setStatus("error");
        });
    },
    [type]
  );

  const applyFilters = useCallback(
    (next) => {
      const clean = normaliseFilters(next);
      setFilters(clean);

      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", filtersToUrl(pathname, clean));
      }

      fetchFirstPage(clean);
    },
    [fetchFirstPage, pathname]
  );

  const loadMore = useCallback(() => {
    if (loadingMore || status !== "ready") return;

    const current = filters;
    const nextPage = page + 1;

    if (nextPage > totalPages || nextPage > MAX_PAGE) return;

    moreAbortRef.current?.abort();
    const controller = new AbortController();
    moreAbortRef.current = controller;
    const request = requestRef.current;

    setLoadingMore(true);
    setLoadError(false);

    const query = filtersToSearch(current);
    const url = `/api/discover?type=${encodeURIComponent(type)}${
      query ? `&${query}` : ""
    }&page=${nextPage}`;

    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Discovery failed: ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        if (request !== requestRef.current) return;

        setItems((existing) => appendUnique(existing, data.results, type));
        setPage(clampPage(data.page, nextPage));
        setTotalPages(clampPage(data.totalPages || totalPages));
        if (data.totalResults != null) {
          setTotalResults(Number(data.totalResults) || 0);
        }
        setLoadingMore(false);
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        if (request !== requestRef.current) return;
        setLoadingMore(false);
        setLoadError(true);
      });
  }, [filters, loadingMore, page, status, totalPages, type]);

  const loading = status === "loading";
  const showGrid = status === "ready" && items.length > 0;
  const hasMore = page < totalPages && page < MAX_PAGE;
  const activeFilters = useMemo(
    () => describeFilters(type, filters, genres),
    [type, filters, genres]
  );

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <header className={styles.hero}>
          <p className={styles.kicker}>
            <span className={styles.kickerMark} aria-hidden="true" />
            {kicker}
          </p>
          <h1 className={styles.title}>{heading}</h1>
          <p className={styles.tagline}>{tagline}</p>
        </header>

        <section className={styles.controls} aria-label="Find titles">
          <DiscoverFilters
            type={type}
            genres={genres}
            filters={filters}
            onChange={applyFilters}
            disabled={loading}
          />
        </section>

        <section className={styles.results} aria-label="Results" aria-busy={loading}>
          {status === "ready" && items.length > 0 && (
            <div className={styles.summary}>
              <p className={styles.count}>
                {totalResults > 0
                  ? `${totalResults.toLocaleString("en-US")} ${
                      totalResults === 1 ? "title" : "titles"
                    }`
                  : `${items.length} ${items.length === 1 ? "title" : "titles"}`}
              </p>
              {activeFilters.length > 0 && (
                <p className={styles.active}>{activeFilters.join(" · ")}</p>
              )}
            </div>
          )}

          {loading && (
            <div className={styles.loading} role="status" aria-live="polite">
              <span className={styles.spinner} aria-hidden="true" />
              <p>Finding titles…</p>
            </div>
          )}

          {status === "error" && (
            <EmptyState
              title="Couldn't load these titles"
              message="Something went wrong while talking to TMDB. Try again to reload the results."
              action={
                <button type="button" onClick={() => fetchFirstPage(filters)}>
                  Try again
                </button>
              }
            />
          )}

          {status === "ready" && items.length === 0 && (
            <EmptyState
              title="No titles match these filters"
              message="Try a wider year range, another genre or a lower minimum rating."
              action={
                !isDefaultFilters(filters) ? (
                  <button
                    type="button"
                    onClick={() => applyFilters({ ...DEFAULT_FILTERS })}
                  >
                    Reset filters
                  </button>
                ) : (
                  <Link href="/">Back to home</Link>
                )
              }
            />
          )}

          {showGrid && (
            <>
              <DiscoverGrid items={items} type={type} />

              <div className={styles.footer}>
                {loadError ? (
                  <div className={styles.retryBox} role="alert">
                    <p className={styles.retryText}>
                      More titles could not be loaded. Your current results are
                      safe.
                    </p>
                    <button
                      type="button"
                      className={styles.loadButton}
                      onClick={loadMore}
                    >
                      Try again
                    </button>
                  </div>
                ) : hasMore ? (
                  <button
                    type="button"
                    className={styles.loadButton}
                    onClick={loadMore}
                    disabled={loadingMore}
                    aria-busy={loadingMore}
                  >
                    {loadingMore ? (
                      <>
                        <span className={styles.buttonSpinner} aria-hidden="true" />
                        Loading more…
                      </>
                    ) : (
                      "Load More"
                    )}
                  </button>
                ) : (
                  <p className={styles.endNote}>You have reached the end.</p>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
