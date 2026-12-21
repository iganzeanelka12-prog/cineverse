"use client";

import { useMemo } from "react";
import {
  DEFAULT_FILTERS,
  RATING_OPTIONS,
  SORT_OPTIONS,
  isDefaultFilters,
  yearOptions,
} from "@/lib/discover";
import styles from "./DiscoverFilters.module.css";

const Chevron = () => (
  <svg
    className={styles.chevron}
    width="11"
    height="11"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M2.5 4.25L6 7.75l3.5-3.5" />
  </svg>
);

const ResetIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 12a8 8 0 108-8 8 8 0 00-5.7 2.3L4 8.5" />
    <path d="M4 4v4.5h4.5" />
  </svg>
);

export default function DiscoverFilters({
  type,
  genres = [],
  filters,
  onChange,
  disabled = false,
}) {
  const years = useMemo(() => yearOptions(), []);
  const yearLabel = type === "tv" ? "First-air year" : "Release year";
  const active = !isDefaultFilters(filters);

  const update = (patch) => {
    const next = { ...filters, ...patch };

    /* Keep the year range valid: choosing a start after the end moves the
       end forward, and choosing an end before the start moves the start back. */
    if ("from" in patch && next.from && next.to && Number(next.from) > Number(next.to)) {
      next.to = next.from;
    }
    if ("to" in patch && next.from && next.to && Number(next.to) < Number(next.from)) {
      next.from = next.to;
    }

    onChange(next);
  };

  return (
    <div className={styles.bar} role="group" aria-label="Discovery filters">
      <label className={styles.field}>
        <span className={styles.label}>Genre</span>
        <span className={styles.control}>
          <select
            className={styles.select}
            value={filters.genre}
            onChange={(event) => update({ genre: event.target.value })}
            disabled={disabled}
            aria-label="Genre"
          >
            <option value="">All genres</option>
            {genres.map((genre) => (
              <option key={genre.id} value={String(genre.id)}>
                {genre.name}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>From</span>
        <span className={styles.control}>
          <select
            className={styles.select}
            value={filters.from}
            onChange={(event) => update({ from: event.target.value })}
            disabled={disabled}
            aria-label={`${yearLabel} from`}
          >
            <option value="">Any year</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>To</span>
        <span className={styles.control}>
          <select
            className={styles.select}
            value={filters.to}
            onChange={(event) => update({ to: event.target.value })}
            disabled={disabled}
            aria-label={`${yearLabel} to`}
          >
            <option value="">Any year</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Minimum rating</span>
        <span className={styles.control}>
          <select
            className={styles.select}
            value={filters.rating}
            onChange={(event) => update({ rating: event.target.value })}
            disabled={disabled}
            aria-label="Minimum rating"
          >
            {RATING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Sort by</span>
        <span className={styles.control}>
          <select
            className={styles.select}
            value={filters.sort}
            onChange={(event) => update({ sort: event.target.value })}
            disabled={disabled}
            aria-label="Sort by"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </label>

      <button
        type="button"
        className={styles.reset}
        onClick={() => onChange({ ...DEFAULT_FILTERS })}
        disabled={disabled || !active}
      >
        <ResetIcon />
        <span>Reset filters</span>
      </button>
    </div>
  );
}
