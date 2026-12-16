import Link from "next/link";
import styles from "./ArchiveCard.module.css";

const PlayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

export default function ArchiveCard({ item, priority = false }) {
  return (
    <Link
      href={item.href}
      className={styles.card}
      aria-label={`Watch ${item.title} for free`}
    >
      <span className={styles.thumb}>
        <img
          className={styles.poster}
          src={item.poster}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
        />
        <span className={styles.badge}>Free</span>
        <span className={styles.play} aria-hidden="true">
          <PlayIcon />
        </span>
      </span>

      <span className={styles.name}>{item.title}</span>
      <span className={styles.meta}>
        {item.year || "Classic"}
        {item.creator ? ` · ${item.creator}` : ""}
      </span>
    </Link>
  );
}
