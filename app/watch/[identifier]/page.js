import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import VideoPlayer from "@/components/VideoPlayer";
import ViewTracker from "@/components/ViewTracker";
import { getArchiveItem } from "@/lib/archive";
import { findMovieMatch, ratingLabel } from "@/lib/tmdb";
import styles from "./watch.module.css";

export async function generateMetadata({ params }) {
  const { identifier } = await params;

  try {
    const item = await getArchiveItem(identifier);

    return {
      title: item ? `${item.title} — Free on CineVerse` : "Free film — CineVerse",
      description: item?.description?.slice(0, 160) || undefined,
    };
  } catch {
    return { title: "Free film — CineVerse" };
  }
}

export default async function WatchPage({ params }) {
  const { identifier } = await params;
  const item = await getArchiveItem(identifier);

  if (!item) notFound();

  const match = await findMovieMatch(item.title, item.year).catch(() => null);
  const meta = [item.year, item.runtime, item.creator].filter(Boolean);

  return (
    <div className={styles.page}>
      <Navbar />
      {match && (
        <ViewTracker
          item={{
            id: match.id,
            mediaType: "movie",
            title: match.title,
            posterPath: match.poster_path,
            releaseDate: match.release_date,
            voteAverage: match.vote_average,
            genreIds: match.genre_ids || [],
          }}
        />
      )}

      <main className={styles.main}>
        <div className={styles.playerWrap}>
          <VideoPlayer
            id={item.identifier}
            src={item.videoUrl}
            streamType="mp4"
            poster={item.poster}
            title={item.title}
            fallbackUrl={item.itemUrl}
            fallbackLabel="Open on Internet Archive"
            meta={{
              mediaType: "archive",
              id: item.identifier,
              title: item.title,
              poster: item.poster,
              href: `/watch/${item.identifier}`,
            }}
          />
        </div>

        <div className={styles.info}>
          <div className={styles.head}>
            <span className={styles.badge}>Free · Legal</span>
            <h1 className={styles.title}>{item.title}</h1>
            {meta.length > 0 && <p className={styles.meta}>{meta.join(" · ")}</p>}
          </div>

          {item.description && (
            <p className={styles.overview}>{item.description}</p>
          )}

          <div className={styles.actions}>
            <a
              className={styles.secondary}
              href={item.itemUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              View on Internet Archive
            </a>

            {match && (
              <Link className={styles.secondary} href={`/title/movie/${match.id}`}>
                Cast, trailer &amp; more
              </Link>
            )}
          </div>

          {match && (
            <aside className={styles.match}>
              {match.poster_path && (
                <img
                  className={styles.matchPoster}
                  src={`https://image.tmdb.org/t/p/w200${match.poster_path}`}
                  alt=""
                  loading="lazy"
                />
              )}
              <div>
                <p className={styles.matchLabel}>Also in the CineVerse catalogue</p>
                <p className={styles.matchTitle}>{match.title}</p>
                <p className={styles.matchMeta}>
                  {ratingLabel(match.vote_average)}
                  {match.release_date ? ` · ${match.release_date.slice(0, 4)}` : ""}
                </p>
                <Link className={styles.matchLink} href={`/title/movie/${match.id}`}>
                  Open details
                </Link>
              </div>
            </aside>
          )}

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>About this film</h2>
            <p className={styles.legal}>
              CineVerse does not host this film. It is streamed from the Internet
              Archive, which offers it for free. Rights can differ per country and
              can change; check the licence on the{" "}
              <a href={item.itemUrl} target="_blank" rel="noreferrer noopener">
                item page
              </a>{" "}
              before you reuse the film.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
