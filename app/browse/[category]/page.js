import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import MediaGrid from "@/components/MediaGrid";
import EmptyState from "@/components/EmptyState";
import { BROWSE_CATEGORIES, getBrowseItems } from "@/lib/tmdb";
import styles from "./browse.module.css";

export async function generateMetadata({ params }) {
  const { category } = await params;
  const config = BROWSE_CATEGORIES[category];

  return {
    title: config ? `${config.title} — CineVerse` : "Browse — CineVerse",
  };
}

export default async function BrowsePage({ params }) {
  const { category } = await params;
  const config = BROWSE_CATEGORIES[category];

  if (!config) notFound();

  let items = [];
  let failed = false;

  try {
    items = await getBrowseItems(category);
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
        <MediaGrid items={items} mediaType={config.mediaType} />
      ) : (
        <EmptyState
          title="Nothing here yet"
          message="There are no titles in this category right now. Check back soon."
        />
      )}
    </div>
  );
}
