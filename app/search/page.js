import Navbar from "@/components/navbar";
import SearchResults from "./SearchResults";
import styles from "./search.module.css";

export const metadata = {
  title: "Search — CineVerse",
};

export default async function SearchPage({ searchParams }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";

  return (
    <div className={styles.page}>
      <Navbar />

      <header className={styles.header}>
        <p className={styles.kicker}>Search</p>
        <h1 className={styles.title}>
          {query ? `Results for “${query}”` : "Find something to watch"}
        </h1>
      </header>

      <SearchResults query={query} />
    </div>
  );
}
