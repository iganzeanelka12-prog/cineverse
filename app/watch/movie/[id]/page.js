import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import EmbedPlayer from "@/components/EmbedPlayer";
import VideoPlayer from "@/components/VideoPlayer";
import ViewTracker from "@/components/ViewTracker";
import {
  backdropUrl,
  findTrailer,
  imageUrl,
  posterUrl,
  ratingLabel,
  runtimeLabel,
  titleOf,
  yearOf,
} from "@/lib/media";
import { getTitleDetails } from "@/lib/tmdb";
import { getMovieStream, getPlaybackStatus } from "@/lib/streaming";
import styles from "../../watchpage.module.css";

export async function generateMetadata({ params }) {
  const { id } = await params;

  try {
    const movie = await getTitleDetails("movie", id);

    return {
      title: `Watch ${titleOf(movie)} — CineVerse`,
      description: movie.overview?.slice(0, 160) || undefined,
    };
  } catch {
    return { title: "Watch a movie — CineVerse" };
  }
}

export default async function MovieWatchPage({ params }) {
  const { id } = await params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId) || numericId <= 0) notFound();

  let movie;

  try {
    movie = await getTitleDetails("movie", numericId);
  } catch (error) {
    if (String(error.message).includes("404")) notFound();
    throw error;
  }

  const title = titleOf(movie);
  const year = yearOf(movie);
  const poster = posterUrl(movie.poster_path);
  const trailer = findTrailer(movie.videos);
  const status = getPlaybackStatus();

  /* A provider outage must not stop the page from opening. */
  const stream = await getMovieStream({
    tmdbId: movie.id,
    title,
    year,
  }).catch((error) => {
    console.error("Playback lookup failed:", error.message);
    return null;
  });

  const meta = [
    year,
    runtimeLabel(movie.runtime),
    ratingLabel(movie.vote_average),
  ].filter(Boolean);

  const playerMeta = {
    mediaType: "movie",
    tmdbId: movie.id,
    title,
    poster: imageUrl(movie.backdrop_path, "w780") || poster,
    href: `/watch/movie/${movie.id}`,
  };
  const playerPoster = backdropUrl(movie.backdrop_path) || poster;

  return (
    <div className={styles.page}>
      <Navbar />
      <ViewTracker
        item={{
          id: movie.id,
          mediaType: "movie",
          title,
          posterPath: movie.poster_path,
          releaseDate: movie.release_date,
          voteAverage: movie.vote_average,
          genreIds: (movie.genres || []).map((genre) => genre.id),
        }}
      />

      <main className={styles.main}>
        <Link className={styles.back} href={`/title/movie/${movie.id}`}>
          ← Back to details
        </Link>

        {stream ? (
          <div className={styles.playerWrap}>
            {stream.kind === "iframe" ? (
              <EmbedPlayer
                src={stream.url}
                title={title}
                poster={playerPoster}
                meta={playerMeta}
              />
            ) : (
              <VideoPlayer
                id={`movie-${movie.id}`}
                src={stream.url}
                streamType={stream.type}
                poster={playerPoster}
                title={title}
                fallbackUrl={stream.fallbackUrl}
                fallbackLabel="Open on Internet Archive"
                meta={playerMeta}
              />
            )}
          </div>
        ) : (
          <div className={`${styles.playerWrap} ${styles.noPlayer}`}>
            <div className={styles.notice}>
              <p className={styles.noticeTitle}>This film is not ready to play</p>
              <p className={styles.noticeText}>
                {status.configured
                  ? `${status.name} did not return a stream for this film. Try again later.`
                  : "CineVerse plays a film only when a licensed provider or a free copy with cleared rights is available. This title has neither right now."}
              </p>
              <div className={styles.noticeActions}>
                <Link
                  className={styles.primary}
                  href={`/title/movie/${movie.id}`}
                >
                  View details
                </Link>
                {trailer && (
                  <Link
                    className={styles.secondary}
                    href={`/title/movie/${movie.id}#trailer`}
                  >
                    Watch the trailer
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {stream?.note && (
          <p className={styles.sourceNote}>
            {stream.note}{" "}
            {stream.noteUrl && (
              <a href={stream.noteUrl} target="_blank" rel="noreferrer noopener">
                Check the licence
              </a>
            )}
          </p>
        )}

        <header className={styles.head}>
          <p className={styles.kicker}>{stream ? "Now playing" : "Movie"}</p>
          <h1 className={styles.title}>{title}</h1>

          {meta.length > 0 && (
            <ul className={styles.meta}>
              {meta.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>
          )}
        </header>

        <p className={styles.overview}>
          {movie.overview || "No description is available for this movie yet."}
        </p>

        <div className={styles.actions}>
          <Link className={styles.secondary} href={`/title/movie/${movie.id}`}>
            Cast, trailer and more
          </Link>
          {trailer && (
            <Link
              className={styles.secondary}
              href={`/title/movie/${movie.id}#trailer`}
            >
              Watch the trailer
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
