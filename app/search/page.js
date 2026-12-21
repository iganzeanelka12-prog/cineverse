import Navbar from "@/components/navbar";
import SearchResults from "./SearchResults";
import styles from "./search.module.css";

export const metadata = {
  title: "Search — CineVerse",
};

export default async function SearchPage({ searchParams }) {
  const { q, page, type, genre, year } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const currentPage = Math.max(1, Number(page) || 1);
  const initialFilters = {
    type: typeof type === "string" ? type : "all",
    genre: typeof genre === "string" ? genre : "",
    year: typeof year === "string" ? year : "",
  };

  return (
    <div className={styles.page}>
      <Navbar />

      <header className={styles.header}>
        <p className={styles.kicker}>Search</p>
        <h1 className={styles.title}>
          {query ? `Results for “${query}”` : "Find something to watch"}
        </h1>
      </header>

      <SearchResults query={query} page={currentPage} initialFilters={initialFilters} />
    </div>
  );
}
