import DiscoverBrowser from "@/components/DiscoverBrowser";
import { normaliseFilters } from "@/lib/discover";
import { discoverTitles, getDiscoverGenres } from "@/lib/tmdb";

export const metadata = {
  title: "Explore TV Shows — CineVerse",
  description: "Discover TV shows by genre, first-air year and rating.",
};

export default async function TvPage({ searchParams }) {
  const raw = (await searchParams) || {};
  const filters = normaliseFilters(raw);

  const [genres, initial] = await Promise.all([
    getDiscoverGenres("tv").catch(() => []),
    discoverTitles("tv", filters).catch(() => null),
  ]);

  return (
    <DiscoverBrowser
      type="tv"
      kicker="TV Shows"
      heading="Explore TV Shows"
      tagline="Discover something worth watching."
      pathname="/browse/tv"
      genres={genres}
      initial={initial}
      initialFilters={filters}
    />
  );
}
