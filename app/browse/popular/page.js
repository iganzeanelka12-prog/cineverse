import DiscoverBrowser from "@/components/DiscoverBrowser";
import { normaliseFilters } from "@/lib/discover";
import { discoverTitles, getDiscoverGenres } from "@/lib/tmdb";

export const metadata = {
  title: "Explore Movies — CineVerse",
  description: "Discover movies by genre, year and rating.",
};

export default async function MoviesPage({ searchParams }) {
  const raw = (await searchParams) || {};
  const filters = normaliseFilters(raw);

  const [genres, initial] = await Promise.all([
    getDiscoverGenres("movie").catch(() => []),
    discoverTitles("movie", filters).catch(() => null),
  ]);

  return (
    <DiscoverBrowser
      type="movie"
      kicker="Movies"
      heading="Explore Movies"
      tagline="Discover something worth watching."
      pathname="/browse/popular"
      genres={genres}
      initial={initial}
      initialFilters={filters}
    />
  );
}
