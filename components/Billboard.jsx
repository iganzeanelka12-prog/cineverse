import Link from "next/link";
import Image from "next/image";
import {
  backdropUrl,
  genreNames,
  mediaTypeOf,
  titleHref,
  titleOf,
  yearOf,
} from "@/lib/media";
import styles from "./Billboard.module.css";

const PlayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

const InfoIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8v.01" strokeLinecap="round" />
  </svg>
);

export default function Billboard({ item }) {
  if (!item) return null;

  const type = mediaTypeOf(item);
  const href = titleHref(item, type);
  const title = titleOf(item);
  const year = yearOf(item);
  const genre = genreNames(item.genre_ids)[0];
  const maturity = item.adult ? "18+" : type === "tv" ? "16+" : "13+";

  const meta = [type === "tv" ? "Show" : "Movie", genre, year, maturity].filter(
    Boolean
  );

  return (
    <section className={styles.billboard}>
      {item.backdrop_path && (
        <Image
          className={styles.media}
          src={backdropUrl(item.backdrop_path)}
          alt=""
          fill
          priority
          sizes="100vw"
        />
      )}

      <div className={styles.gradient} />

      <div className={styles.content}>
        <h1 className={styles.title}>{title}</h1>

        <ul className={styles.meta}>
          {meta.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>

        <div className={styles.actions}>
          <Link href={`${href}#trailer`} className={styles.play}>
            <PlayIcon />
            Play
          </Link>
          <Link href={href} className={styles.info}>
            <InfoIcon />
            More Info
          </Link>
        </div>
      </div>
    </section>
  );
}
