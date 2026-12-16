import Navbar from "@/components/navbar";
import Billboard from "@/components/Billboard";
import ContinueWatching from "@/components/ContinueWatching";
import MovieRow from "@/components/MovieRow";
import {
  getTrendingAll,
  getPopularMovies,
  getNowPlayingMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  getPopularTVShows,
} from "@/lib/tmdb";
import { isTitle } from "@/lib/media";
import styles from "./page.module.css";

export const metadata = {
  title: "CineVerse — Home",
};

export default async function Home() {
  const [trending, popularMovies, nowPlaying, topRated, upcoming, popularTV] =
    await Promise.all([
      getTrendingAll(),
      getPopularMovies(),
      getNowPlayingMovies(),
      getTopRatedMovies(),
      getUpcomingMovies(),
      getPopularTVShows(),
    ]);

  const featured =
    trending
      .filter(isTitle)
      .find((item) => item.backdrop_path && item.overview) ??
    trending.filter(isTitle)[0];

  return (
    <div className={styles.page}>
      <Navbar />

      <Billboard item={featured} />

      <main className={styles.rows}>
        <ContinueWatching />
        <MovieRow title="Trending Now" items={trending} href="/browse/trending" />
        <MovieRow
          title="Popular Movies"
          items={popularMovies}
          href="/browse/popular"
          mediaType="movie"
        />
        <MovieRow
          title="New Releases"
          items={nowPlaying}
          href="/browse/now-playing"
          mediaType="movie"
        />
        <MovieRow
          title="Top Rated"
          items={topRated}
          href="/browse/top-rated"
          mediaType="movie"
        />
        <MovieRow
          title="Upcoming"
          items={upcoming}
          href="/browse/upcoming"
          mediaType="movie"
        />
        <MovieRow
          title="Popular TV Shows"
          items={popularTV}
          href="/browse/tv"
          mediaType="tv"
        />
      </main>
    </div>
  );
}
