"use client";

import { useRef } from "react";
import Link from "next/link";
import MediaCard from "./MediaCard";
import { isTitle } from "@/lib/media";
import styles from "./MovieRow.module.css";

const ChevronLeft = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

const ChevronRight = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export default function MovieRow({ title, items = [], href, mediaType }) {
  const trackRef = useRef(null);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;

    track.scrollBy({
      left: direction * Math.max(track.clientWidth * 0.9, 320),
      behavior: "smooth",
    });
  };

  const visible = items.filter((item) => isTitle(item) && item.poster_path);
  if (visible.length === 0) return null;

  return (
    <section className={styles.row} aria-label={title}>
      <h2 className={styles.heading}>
        {href ? <Link href={href}>{title}</Link> : title}
      </h2>

      <div className={styles.wrap}>
        <button
          type="button"
          className={`${styles.arrow} ${styles.left}`}
          onClick={() => scroll(-1)}
          aria-label={`Scroll ${title} left`}
        >
          <ChevronLeft />
        </button>

        <div className={styles.track} ref={trackRef}>
          {visible.map((item) => (
            <MediaCard
              key={`${item.media_type || mediaType || "movie"}-${item.id}`}
              item={item}
              mediaType={item.media_type || mediaType}
            />
          ))}
        </div>

        <button
          type="button"
          className={`${styles.arrow} ${styles.right}`}
          onClick={() => scroll(1)}
          aria-label={`Scroll ${title} right`}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
