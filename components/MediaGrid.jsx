import MediaCard from "./MediaCard";
import { isTitle } from "@/lib/media";
import styles from "./MediaGrid.module.css";

export default function MediaGrid({ items = [], mediaType }) {
  const visible = items.filter(isTitle);

  return (
    <div className={styles.grid}>
      {visible.map((item, index) => (
        <MediaCard
          key={`${item.media_type || mediaType || "movie"}-${item.id}`}
          item={item}
          mediaType={item.media_type || mediaType}
          priority={index < 6}
        />
      ))}
    </div>
  );
}
