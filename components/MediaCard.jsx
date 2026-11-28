import Link from "next/link";
import Image from "next/image";
import {
  mediaTypeOf,
  posterUrl,
  ratingOf,
  titleHref,
  titleOf,
} from "@/lib/media";
import styles from "./MediaCard.module.css";

export default function MediaCard({ item, mediaType, priority = false }) {
  const type = mediaType || mediaTypeOf(item);
  const title = titleOf(item);
  const rating = ratingOf(item);

  return (
    <Link
      href={titleHref(item, type)}
      className={styles.card}
      aria-label={`${title} details`}
    >
      {item.poster_path ? (
        <Image
          className={styles.poster}
          src={posterUrl(item.poster_path)}
          alt={title}
          fill
          priority={priority}
          sizes="(max-width: 600px) 42vw, (max-width: 1100px) 24vw, 17vw"
        />
      ) : (
        <span className={styles.fallback}>{title}</span>
      )}

      <span className={styles.label}>
        <span className={styles.name}>{title}</span>
        {rating > 0 && (
          <span className={styles.rating}>{rating.toFixed(1)}</span>
        )}
      </span>
    </Link>
  );
}
