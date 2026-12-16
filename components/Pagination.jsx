import Link from "next/link";
import styles from "./Pagination.module.css";

export function pageHref(basePath, page, params) {
  const search = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value) search.set(key, String(value));
  });

  if (page > 1) search.set("page", String(page));

  const query = search.toString();

  return query ? `${basePath}?${query}` : basePath;
}

export default function Pagination({ page = 1, totalPages = 1, basePath, params }) {
  if (!Number.isFinite(totalPages) || totalPages <= 1) return null;

  const current = Math.min(Math.max(page, 1), totalPages);
  const start = Math.max(1, Math.min(current - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);

  const numbers = [];
  for (let index = start; index <= end; index += 1) numbers.push(index);

  return (
    <nav className={styles.pager} aria-label="Pagination">
      {current > 1 ? (
        <Link
          href={pageHref(basePath, current - 1, params)}
          className={styles.step}
          rel="prev"
        >
          ← Previous
        </Link>
      ) : (
        <span className={`${styles.step} ${styles.off}`}>← Previous</span>
      )}

      <ol className={styles.pages}>
        {start > 1 && (
          <li>
            <Link href={pageHref(basePath, 1, params)} className={styles.page}>
              1
            </Link>
          </li>
        )}

        {start > 2 && <li className={styles.gap}>…</li>}

        {numbers.map((number) =>
          number === current ? (
            <li key={number}>
              <span className={`${styles.page} ${styles.current}`} aria-current="page">
                {number}
              </span>
            </li>
          ) : (
            <li key={number}>
              <Link
                href={pageHref(basePath, number, params)}
                className={styles.page}
                aria-label={`Page ${number}`}
              >
                {number}
              </Link>
            </li>
          )
        )}

        {end < totalPages - 1 && <li className={styles.gap}>…</li>}

        {end < totalPages && (
          <li>
            <Link
              href={pageHref(basePath, totalPages, params)}
              className={styles.page}
              aria-label={`Page ${totalPages}`}
            >
              {totalPages}
            </Link>
          </li>
        )}
      </ol>

      {current < totalPages ? (
        <Link
          href={pageHref(basePath, current + 1, params)}
          className={styles.step}
          rel="next"
        >
          Next →
        </Link>
      ) : (
        <span className={`${styles.step} ${styles.off}`}>Next →</span>
      )}
    </nav>
  );
}
