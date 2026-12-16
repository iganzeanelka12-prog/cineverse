import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import MediaGrid from "@/components/MediaGrid";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import { BROWSE_CATEGORIES, getBrowsePage } from "@/lib/tmdb";
import styles from "./browse.module.css";

export async function generateMetadata({ params }) {
  const { category } = await params;
  const config = BROWSE_CATEGORIES[category];

  return {
    title: config ? `${config.title} — CineVerse` : "Browse — CineVerse",
  };
}

export default async function BrowsePage({ params, searchParams }) {
  const { category } = await params;
  const { page: pageParam } = await searchParams;
  const config = BROWSE_CATEGORIES[category];

  if (!config) notFound();

  const page = Math.max(1, Number(pageParam) || 1);

  let items = [];
  let totalPages = 1;
  let failed = false;

  try {
    const result = await getBrowsePage(category, page);
    items = result.items;
    totalPages = result.totalPages;
  } catch {
    failed = true;
  }

  return (
    <div className={styles.page}>
      <Navbar />

      <header className={styles.header}>
        <p className={styles.kicker}>Browse</p>
        <h1 className={styles.title}>{config.title}</h1>
        <p className={styles.subtitle}>{config.description}</p>
      </header>

      {failed ? (
        <EmptyState
          title="Couldn't load these titles"
          message="Something went wrong while talking to TMDB. Please refresh the page to try again."
        />
      ) : items.length > 0 ? (
        <>
          <MediaGrid items={items} mediaType={config.mediaType} />
          <Pagination
            page={page}
            totalPages={totalPages}
            basePath={`/browse/${category}`}
          />
        </>
      ) : (
        <EmptyState
          title="Nothing here yet"
          message="There are no titles in this category right now. Check back soon."
        />
      )}
    </div>
  );
}
