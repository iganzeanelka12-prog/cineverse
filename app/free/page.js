import Navbar from "@/components/navbar";
import ArchiveCard from "@/components/ArchiveCard";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import { searchArchive } from "@/lib/archive";
import styles from "./free.module.css";

export const metadata = {
  title: "Free to Watch — CineVerse",
  description:
    "Stream public-domain and Creative Commons feature films for free, legally, on CineVerse.",
};

export default async function FreePage({ searchParams }) {
  const { q, page: pageParam } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const page = Math.max(1, Number(pageParam) || 1);

  let result = { items: [], totalPages: 1, total: 0 };
  let failed = false;

  try {
    result = await searchArchive({ query, page });
  } catch {
    failed = true;
  }

  return (
    <div className={styles.page}>
      <Navbar />

      <header className={styles.header}>
        <p className={styles.kicker}>Free to Watch</p>
        <h1 className={styles.title}>Free Films</h1>
        <p className={styles.subtitle}>
          Full-length films you can stream here, legally and free. These titles
          come from the Internet Archive and are public domain or released under
          Creative Commons terms.
        </p>

        <form className={styles.search} action="/free" method="get" role="search">
          <input
            className={styles.input}
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search free films by title"
            aria-label="Search free films by title"
          />
          <button className={styles.submit} type="submit">
            Search
          </button>
        </form>
      </header>

      {failed ? (
        <EmptyState
          title="Couldn't load the free film library"
          message="The Internet Archive did not answer. Please refresh the page to try again."
        />
      ) : result.items.length === 0 ? (
        <EmptyState
          title={query ? `No free films match “${query}”` : "No free films found"}
          message={
            query
              ? "Try a shorter title or a different spelling."
              : "The archive returned no playable titles. Please try again later."
          }
        />
      ) : (
        <>
                    <p className={styles.count}>
            Page {page} of {result.totalPages} · free films from the Internet
            Archive
          </p>

          <div className={styles.grid}>
            {result.items.map((item, index) => (
              <ArchiveCard key={item.identifier} item={item} priority={index < 6} />
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={result.totalPages}
            basePath="/free"
            params={{ q: query }}
          />
        </>
      )}

      <p className={styles.legal}>
        Rights differ per film and per country. Check the licence shown on the
        Internet Archive item page before you reuse a film. CineVerse only links
        to sources that offer the film for free.
      </p>
    </div>
  );
}
