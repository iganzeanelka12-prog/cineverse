"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import MediaCard from "./MediaCard";
import { isTitle } from "@/lib/media";
import styles from "./MovieRow.module.css";

const ChevronLeft = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

const ChevronRight = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

const MOTION_MS = 560;
const MOTION_EASE_POWER = 4;
const AUTO_SCROLL_FLAG_MS = 900;

/* Matches the --expanded-w value in MovieRow.module.css. */
function expandedCardWidth() {
  const vw = window.innerWidth;
  if (vw <= 600 || window.matchMedia("(hover: none)").matches) {
    return Math.min(340, vw - 32);
  }
  return Math.min(480, Math.max(360, vw * 0.34));
}

// Width of one card plus the gap between cards. The expanded card is skipped
// so the arrows still move by the normal card width.
function stepSize(track) {
  const items = Array.from(track.querySelectorAll("[data-card-item]"));
  const first =
    items.find((item) => item.dataset.expanded !== "true") || items[0];
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  return (first ? first.getBoundingClientRect().width : 180) + gap;
}

export default function MovieRow({
  title,
  items = [],
  href,
  mediaType,
  priority = false,
  variant = "row",
  activeKey = null,
  onRemove,
}) {
  const isRail = variant === "rail";
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [expandedKey, setExpandedKey] = useState(null);
  const [settling, setSettling] = useState(false);
  const expandedKeyRef = useRef(null);
  const settleTimerRef = useRef(null);
  const scrollBeforeRef = useRef(null);
  const lastExpandedRef = useRef(null);
  const autoScrollTimerRef = useRef(null);
  const scrollAnimRef = useRef(null);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearSettleTimer(), [clearSettleTimer]);

  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setEdges({
      start: track.scrollLeft <= 2,
      end: track.scrollLeft >= max - 2,
    });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges, items.length]);

  const stopScroll = useCallback((track) => {
    if (scrollAnimRef.current) {
      window.cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }
    if (autoScrollTimerRef.current) {
      window.clearTimeout(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
    if (track) {
      track.style.scrollBehavior = "";
      delete track.dataset.cvAutoScroll;
    }
  }, []);

  /* Moves the track with the same easing and timing as the card width
     transition, so the neighbouring cards glide instead of jumping. */
  const animateScrollTo = useCallback(
    (track, left) => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const target = Math.max(0, Math.min(left, max));
      const start = track.scrollLeft;
      const delta = target - start;

      stopScroll(track);

      const markAutoScroll = (delay) => {
        track.dataset.cvAutoScroll = "1";
        if (autoScrollTimerRef.current) {
          window.clearTimeout(autoScrollTimerRef.current);
        }
        autoScrollTimerRef.current = window.setTimeout(() => {
          delete track.dataset.cvAutoScroll;
          autoScrollTimerRef.current = null;
        }, delay);
      };

      if (reduce || Math.abs(delta) < 0.5) {
        markAutoScroll(160);
        track.scrollLeft = target;
        return;
      }

      markAutoScroll(AUTO_SCROLL_FLAG_MS);
      track.style.scrollBehavior = "auto";
      const begin = performance.now();

      const step = (now) => {
        const t = Math.min(1, (now - begin) / MOTION_MS);
        const eased = 1 - Math.pow(1 - t, MOTION_EASE_POWER);
        track.scrollLeft = start + delta * eased;

        if (t < 1) {
          scrollAnimRef.current = window.requestAnimationFrame(step);
          return;
        }

        scrollAnimRef.current = null;
        track.style.scrollBehavior = "";
        markAutoScroll(220);
      };

      scrollAnimRef.current = window.requestAnimationFrame(step);
    },
    [stopScroll]
  );

  /* A wheel or touch scroll by the user takes over from the animation. */
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const cancel = () => stopScroll(track);
    track.addEventListener("wheel", cancel, { passive: true });
    track.addEventListener("touchmove", cancel, { passive: true });

    return () => {
      track.removeEventListener("wheel", cancel);
      track.removeEventListener("touchmove", cancel);
      stopScroll(track);
    };
  }, [stopScroll]);

  const openCard = useCallback(
    (key) => {
      expandedKeyRef.current = key;
      clearSettleTimer();
      setSettling(false);
      setExpandedKey((current) => (current === key ? current : key));
    },
    [clearSettleTimer]
  );

  /* Keep scroll snap off until the closing glide has finished. */
  const collapseCard = useCallback(
    (key) => {
      if (expandedKeyRef.current !== key) return;
      expandedKeyRef.current = null;
      setExpandedKey(null);
      setSettling(true);
      clearSettleTimer();
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setSettling(false);
      }, MOTION_MS + 80);
    },
    [clearSettleTimer]
  );

  /* Keep the expanded card fully inside the row. When there is room, the
     row scrolls by half the growth so both neighbours move aside. Scroll
     positions are restored when the card closes. */
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const previous = lastExpandedRef.current;
    lastExpandedRef.current = expandedKey;

    if (expandedKey) {
      if (previous === null) scrollBeforeRef.current = track.scrollLeft;

      const frame = window.requestAnimationFrame(() => {
        const selector = `[data-card-key="${expandedKey.replace(/"/g, '\\"')}"]`;
        const item = track.querySelector(selector);
        if (!item) return;

        const targetW = expandedCardWidth();
        const rect = item.getBoundingClientRect();
        const trackRect = track.getBoundingClientRect();
        const oldScroll = track.scrollLeft;
        const margin = 12;
        const minLeft = trackRect.left + margin;
        const maxRight = trackRect.right - margin;

        // Start with a symmetric expansion around the card centre.
        let shift = (targetW - rect.width) / 2;
        // Then keep both edges inside the visible row.
        shift = Math.max(shift, rect.left + targetW - maxRight);
        shift = Math.min(shift, rect.left - minLeft);

        const maxNew =
          track.scrollWidth -
          track.clientWidth +
          Math.max(0, targetW - rect.width);
        shift = Math.max(-oldScroll, Math.min(shift, Math.max(0, maxNew - oldScroll)));

        if (Math.abs(shift) > 1) animateScrollTo(track, oldScroll + shift);
      });

      return () => window.cancelAnimationFrame(frame);
    }

    if (previous !== null) {
      const target = scrollBeforeRef.current;
      scrollBeforeRef.current = null;
      if (target != null && Math.abs(track.scrollLeft - target) > 1) {
        animateScrollTo(track, target);
      }
    }

    return undefined;
  }, [expandedKey, animateScrollTo]);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;

    const step = stepSize(track);
    const visible = Math.max(track.clientWidth - step, step);
    // Move a whole number of cards, so nothing stops half cut off.
    const count = Math.max(1, Math.floor((visible * 0.9) / step));
    const amount = Math.min(track.clientWidth * 0.9, count * step);

    track.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  const visible = items.filter((item) => isTitle(item) && item.poster_path);
  if (visible.length === 0) return null;

  return (
    <section
      className={`${styles.row}${isRail ? ` ${styles.rowRail}` : ""}`}
      aria-label={title}
    >
      {!isRail && (
        <div className={styles.head}>
          <h2 className={styles.heading}>
            {href ? <Link href={href}>{title}</Link> : title}
          </h2>

          {href && (
            <Link href={href} className={styles.more} aria-label={`Explore all ${title}`}>
              Explore all
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}

      <div className={styles.wrap}>
        <button
          type="button"
          className={`${styles.arrow} ${styles.left}`}
          onClick={() => scroll(-1)}
          disabled={edges.start}
          aria-label={`Scroll ${title} left`}
        >
          <ChevronLeft />
        </button>

        <div
          className={`${styles.track}${expandedKey || settling ? ` ${styles.trackExpanded}` : ""}`}
          ref={trackRef}
          onScroll={updateEdges}
          data-card-track={isRail ? "rail" : undefined}
        >
          {visible.map((item, index) => {
            const key = `${item.media_type || mediaType || "movie"}-${item.id}`;
            const isExpanded = expandedKey === key;

            return (
              <div
                className={`${styles.item}${isExpanded ? ` ${styles.itemExpanded}` : ""}`}
                key={key}
                data-card-item
                data-card-key={key}
                data-expanded={isExpanded ? "true" : "false"}
              >
                {onRemove && (
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onRemove(item);
                    }}
                    aria-label={`Remove ${item.title || item.name || "title"} from Recently Watched`}
                  >
                    ×
                  </button>
                )}
                <MediaCard
                  item={item}
                  mediaType={item.media_type || mediaType}
                  priority={priority && index < 5}
                  expanded={isExpanded}
                  onExpand={openCard}
                  onCollapse={collapseCard}
                  compact={isRail}
                  active={isRail && activeKey === key}
                />
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className={`${styles.arrow} ${styles.right}`}
          onClick={() => scroll(1)}
          disabled={edges.end}
          aria-label={`Scroll ${title} right`}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
