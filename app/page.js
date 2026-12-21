import Navbar from "@/components/navbar";
import Billboard from "@/components/Billboard";
import ContinueWatching from "@/components/ContinueWatching";
import RecommendedRow from "@/components/RecommendedRow";
import RecentlyWatched from "@/components/RecentlyWatched";
import MovieRow from "@/components/MovieRow";
import {
  getTrendingAll,
  getPopularMovies,
  getNowPlayingMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  getPopularTVShows,
  getTitleDetails,
  getAnimeMovies,
  getCartoonMovies,
  getFantasyMovies,
  getActionAdventureMovies,
  getMysterySuspenseMovies,
  getHighlyRatedMovies,
  getHiddenGemsMovies,
} from "@/lib/tmdb";
import { findTrailer, isTitle, mediaTypeOf } from "@/lib/media";
import styles from "./page.module.css";

const FEATURED_LIMIT = 5;
const ROW_LIMIT = 15;

function itemKey(item) {
  return `${item.media_type || mediaTypeOf(item)}-${item.id}`;
}

async function buildFeatured(trending, popularMovies, popularTV) {
  const pool = trending.filter(
    (item) => isTitle(item) && item.backdrop_path && item.overview
  );
  const picks = pool.slice(0, FEATURED_LIMIT);
  if (picks.length === 0) return [];

  const hasTv = picks.some((item) => mediaTypeOf(item) === "tv");
  const hasMovie = picks.some((item) => mediaTypeOf(item) === "movie");

  if (!hasTv) {
    const tv = popularTV.find((item) => item.backdrop_path && item.overview);
    if (tv) picks[picks.length - 1] = { ...tv, media_type: "tv" };
  }
  if (!hasMovie) {
    const movie = popularMovies.find((item) => item.backdrop_path && item.overview);
    if (movie) picks[picks.length - 1] = { ...movie, media_type: "movie" };
  }

  return picks.map((item) => ({
    ...item,
    media_type: mediaTypeOf(item),
  }));
}

/* Remove titles already used by an earlier row so the homepage does not repeat
   the same film in several collections. */
function dedupeRow(items, seen) {
  const result = [];
  for (const item of items || []) {
    if (!isTitle(item) || !item.poster_path) continue;
    const key = itemKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...item, media_type: item.media_type || mediaTypeOf(item) });
    if (result.length >= ROW_LIMIT) break;
  }
  return result;
}

export const metadata = {
  title: "CineVerse — Home",
};

export default async function Home() {
  const [
    trending,
    popularMovies,
    nowPlaying,
    topRated,
    upcoming,
    popularTV,
    anime,
    cartoons,
    fantasy,
    actionAdventure,
    mysterySuspense,
    highlyRated,
    hiddenGems,
  ] = await Promise.all([
    getTrendingAll(),
    getPopularMovies(),
    getNowPlayingMovies(),
    getTopRatedMovies(),
    getUpcomingMovies(),
    getPopularTVShows(),
    getAnimeMovies().catch(() => []),
    getCartoonMovies().catch(() => []),
    getFantasyMovies().catch(() => []),
    getActionAdventureMovies().catch(() => []),
    getMysterySuspenseMovies().catch(() => []),
    getHighlyRatedMovies().catch(() => []),
    getHiddenGemsMovies().catch(() => []),
  ]);

  const featured = await buildFeatured(trending, popularMovies, popularTV);

  const recommendationFallback = trending
    .filter((item) => isTitle(item) && item.poster_path)
    .map((item) => ({
      ...item,
      media_type: mediaTypeOf(item),
    }));

  const seen = new Set();
  const trendingRow = dedupeRow(trending, seen);
  const popularMoviesRow = dedupeRow(popularMovies, seen);
  const nowPlayingRow = dedupeRow(nowPlaying, seen);
  const topRatedRow = dedupeRow(topRated, seen);
  const upcomingRow = dedupeRow(upcoming, seen);
  const popularTVRow = dedupeRow(popularTV, seen);
  const animeRow = dedupeRow(anime, seen);
  const cartoonRow = dedupeRow(cartoons, seen);
  const fantasyRow = dedupeRow(fantasy, seen);
  const actionRow = dedupeRow(actionAdventure, seen);
  const mysteryRow = dedupeRow(mysterySuspense, seen);
  const highlyRatedRow = dedupeRow(highlyRated, seen);
  const hiddenGemsRow = dedupeRow(hiddenGems, seen);

  return (
    <div className={styles.page}>
      <Navbar />

      <Billboard items={featured} cards={trending} />

      <main className={styles.content}>
        <ContinueWatching />
        <RecentlyWatched />
        <RecommendedRow fallbackItems={recommendationFallback} />
        {trendingRow.length > 0 && (
          <MovieRow title="Trending Now" items={trendingRow} href="/browse/trending" />
        )}
        {popularMoviesRow.length > 0 && (
          <MovieRow
            title="Popular Movies"
            items={popularMoviesRow}
            href="/browse/popular"
            mediaType="movie"
          />
        )}
        {nowPlayingRow.length > 0 && (
          <MovieRow
            title="Now Playing"
            items={nowPlayingRow}
            href="/browse/now-playing"
            mediaType="movie"
          />
        )}
        {topRatedRow.length > 0 && (
          <MovieRow
            title="Top Rated"
            items={topRatedRow}
            href="/browse/top-rated"
            mediaType="movie"
          />
        )}
        {upcomingRow.length > 0 && (
          <MovieRow
            title="Upcoming Movies"
            items={upcomingRow}
            href="/browse/upcoming"
            mediaType="movie"
          />
        )}
        {popularTVRow.length > 0 && (
          <MovieRow
            title="Popular TV Shows"
            items={popularTVRow}
            href="/browse/tv"
            mediaType="tv"
          />
        )}
        {animeRow.length > 0 && (
          <MovieRow title="Anime & Animation" items={animeRow} mediaType="movie" />
        )}
        {cartoonRow.length > 0 && (
          <MovieRow title="Cartoon Favourites" items={cartoonRow} mediaType="movie" />
        )}
        {fantasyRow.length > 0 && (
          <MovieRow title="Fantasy Worlds" items={fantasyRow} mediaType="movie" />
        )}
        {actionRow.length > 0 && (
          <MovieRow title="Action & Adventure" items={actionRow} mediaType="movie" />
        )}
        {mysteryRow.length > 0 && (
          <MovieRow title="Mystery & Suspense" items={mysteryRow} mediaType="movie" />
        )}
        {highlyRatedRow.length > 0 && (
          <MovieRow title="Highly Rated Movies" items={highlyRatedRow} mediaType="movie" />
        )}
        {hiddenGemsRow.length > 0 && (
          <MovieRow title="Hidden Gems" items={hiddenGemsRow} mediaType="movie" />
        )}
      </main>
    </div>
  );
}