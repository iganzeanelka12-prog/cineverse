"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  backdropUrl,
  isTitle,
  mediaTypeOf,
  ratingOf,
  titleOf,
  yearOf,
} from "@/lib/media";
import MovieRow from "./MovieRow";
import styles from "./Billboard.module.css";

const ROTATE_MS = 8000;
const TICK_MS = 100;
const RAIL_LIMIT = 16;
const RAIL_REVEAL_PAD = 28;

const PlayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

const ChevronLeft = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

const ChevronRight = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

function slideKey(item) {
  return `${item.media_type || item.mediaType || "movie"}-${item.id}`;
}

/* Featured titles come first, then the rest of the poster pool. The rail
   keeps card dimensions even and never repeats a title. */
function buildRailCards(slides, cards) {
  const seen = new Set();
  const list = [];

  for (const entry of [...slides, ...cards]) {
    if (!isTitle(entry) || !entry.poster_path) continue;
    const type = mediaTypeOf(entry);
    const key = `${type}-${entry.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ ...entry, media_type: type });
    if (list.length >= RAIL_LIMIT) break;
  }

  return list;
}

export default function Billboard({ items = [], cards = [] }) {
  const slides = items.filter((item) => item && item.backdrop_path);
  const count = slides.length;
  const railCards = buildRailCards(slides, cards);

  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);

  // Time left before the next automatic slide change. It is kept in a ref so
  // that pausing and resuming continues from the same point instead of
  // restarting the full interval.
  const remainingRef = useRef(ROTATE_MS);
  const lastTickRef = useRef(0);
  const sectionRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  const paused = userPaused || focusPaused || hidden || reduced;
  const activeIndex = count > 0 ? Math.min(Math.max(index, 0), count - 1) : 0;
  const activeItem = count > 0 ? slides[activeIndex] || slides[0] : null;
  const activeKey = activeItem ? slideKey(activeItem) : null;

  // Every slide change goes through one place. Functional updates prevent
  // stale state when a user clicks quickly, and the remaining time resets so
  // the new slide gets a full rotation period.
  const changeSlide = useCallback(
    (resolve) => {
      if (count === 0) return;
      remainingRef.current = ROTATE_MS;
      setIndex((current) => {
        const safe = current >= 0 && current < count ? current : 0;
        return ((resolve(safe) % count) + count) % count;
      });
      setTick((value) => value + 1);
    },
    [count]
  );

  const goTo = useCallback(
    (next) =>
      changeSlide((current) =>
        typeof next === "function" ? next(current) : next
      ),
    [changeSlide]
  );

  const step = useCallback(
    (delta) => changeSlide((current) => current + delta),
    [changeSlide]
  );

  // One interval owns automatic rotation while it is running. The timer
  // effect only depends on the pause state and the slide count, so slide
  // changes never create a second timer. Elapsed time is measured on each
  // tick, so pausing keeps the remaining time and resuming continues it.
  useEffect(() => {
    if (paused || count < 2) return undefined;

    lastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;
      remainingRef.current -= elapsed;

      if (remainingRef.current <= 0) {
        remainingRef.current = ROTATE_MS;
        setIndex((value) =>
          value >= 0 && value < count ? (value + 1) % count : 0
        );
        setTick((value) => value + 1);
      }
    }, TICK_MS);

    return () => window.clearInterval(id);
  }, [paused, count]);

  // When the featured title changes, bring its rail card into view if the
  // rail has been scrolled away from it. The page itself never scrolls.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !activeKey) return;

    const track = section.querySelector('[data-card-track="rail"]');
    const card = track?.querySelector(`[data-card-key="${activeKey}"]`);
    if (!track || !card) return;

    const trackRect = track.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const fullyVisible =
      cardRect.left >= trackRect.left + RAIL_REVEAL_PAD - 1 &&
      cardRect.right <= trackRect.right - RAIL_REVEAL_PAD + 1;
    if (fullyVisible) return;

    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    const target = Math.max(
      0,
      Math.min(
        track.scrollLeft + (cardRect.left - trackRect.left) - RAIL_REVEAL_PAD,
        max
      )
    );

    track.scrollTo({ left: target, behavior: reduced ? "auto" : "smooth" });
  }, [activeKey, reduced, railCards.length]);

  if (count === 0) return null;

  const item = activeItem;
  const type = mediaTypeOf(item);
  const title = titleOf(item);
  const watchHref = `/watch/${type}/${item.id}`;
  const year = yearOf(item);
  const rating = ratingOf(item);
  const ratingText = rating > 0 ? rating.toFixed(1) : null;

  return (
    <section
      ref={sectionRef}
      className={styles.billboard}
      aria-roledescription="carousel"
      aria-label="Featured titles"
      onFocusCapture={(event) => {
        // Pause for keyboard focus only. Mouse hover never pauses rotation.
        if (event.target.matches(":focus-visible")) setFocusPaused(true);
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocusPaused(false);
        }
      }}
    >
      <div className={styles.hero}>
        <div className={styles.stage} aria-hidden="true">
          {slides.map((slide, slideIndex) => (
            <div
              key={slideKey(slide)}
              className={`${styles.slide}${slideIndex === activeIndex ? ` ${styles.active}` : ""}`}
            >
              <Image
                className={styles.media}
                src={backdropUrl(slide.backdrop_path)}
                alt=""
                fill
                priority={slideIndex === 0}
                sizes="100vw"
              />
            </div>
          ))}
        </div>

        <div className={styles.scrim} aria-hidden="true" />

        <div className={styles.contentWrap}>
          <div className={styles.inner} aria-live="polite">
            <div className={styles.copy} key={`${slideKey(item)}-${tick}`}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowMark} aria-hidden="true" />
                Featured {type === "tv" ? "Series" : "Film"}
              </p>

              <h1 className={styles.title}>{title}</h1>

              {(year || ratingText) && (
                <p className={styles.meta}>
                  {year && <span>{year}</span>}
                  {ratingText && (
                    <span className={styles.rating}>
                      <span className={styles.star} aria-hidden="true">
                        ★
                      </span>
                      {ratingText}
                    </span>
                  )}
                </p>
              )}

              {item.overview && (
                <p className={styles.overview}>{item.overview}</p>
              )}

              <div className={styles.actions}>
                <Link
                  href={watchHref}
                  className={`${styles.watchBtn} cv-button cv-button--primary cv-button--lg`}
                >
                  <PlayIcon />
                  Watch Now
                </Link>
              </div>
            </div>

            {count > 1 && (
              <div className={styles.controls}>
                <div
                  className={styles.dots}
                  role="tablist"
                  aria-label="Choose featured title"
                >
                  {slides.map((slide, slideIndex) => {
                    const isActive = slideIndex === activeIndex;
                    return (
                      <button
                        key={slideKey(slide)}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show featured: ${titleOf(slide)}`}
                        className={`${styles.dot}${isActive ? ` ${styles.dotActive}` : ""}`}
                        onClick={() => goTo(slideIndex)}
                      >
                        {isActive && (
                          <span
                            key={`${activeIndex}-${tick}`}
                            className={styles.dotFill}
                            style={{
                              animationDuration: `${ROTATE_MS}ms`,
                              animationPlayState: paused
                                ? "paused"
                                : "running",
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className={styles.nav}>
                  {!reduced && (
                    <button
                      type="button"
                      className={styles.navBtn}
                      onClick={() => setUserPaused((value) => !value)}
                      aria-label={
                        userPaused
                          ? "Resume automatic rotation"
                          : "Pause automatic rotation"
                      }
                      aria-pressed={userPaused}
                    >
                      {userPaused ? <PlayIcon /> : <PauseIcon />}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.navBtn}
                    onClick={() => step(-1)}
                    aria-label="Previous featured title"
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    type="button"
                    className={styles.navBtn}
                    onClick={() => step(1)}
                    aria-label="Next featured title"
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {railCards.length > 0 && (
        <div className={styles.railWrap}>
          <MovieRow
            title="Featured movie cards"
            items={railCards}
            variant="rail"
            activeKey={activeKey}
            priority
          />
        </div>
      )}
    </section>
  );
}
