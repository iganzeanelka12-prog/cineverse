import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import MovieRow from "@/components/MovieRow";
import WatchlistButton from "@/components/WatchlistButton";
import WatchProviders from "@/components/WatchProviders";
import Subtitles from "@/components/Subtitles";
import VideoPlayer from "@/components/VideoPlayer";
import {
  backdropUrl,
  dateOf,
  findTrailer,
  formatDate,
  imageUrl,
  posterUrl,
  ratingLabel,
  runtimeLabel,
  titleOf,
  yearOf,
} from "@/lib/media";
import { getTitleDetails, getWatchProviders } from "@/lib/tmdb";
import { findFreeCopy } from "@/lib/archive";
import styles from "./detail.module.css";

const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

export async function generateMetadata({ params }) {
  const { mediaType, id } = await params;

  if (mediaType !== "movie" && mediaType !== "tv") {
    return { title: "Title — CineVerse" };
  }

  try {
    const data = await getTitleDetails(mediaType, id);

    return {
      title: `${titleOf(data)} — CineVerse`,
      description: data.overview?.slice(0, 160) || undefined,
    };
  } catch {
    return { title: "Title — CineVerse" };
  }
}

export default async function TitlePage({ params }) {
  const { mediaType, id } = await params;

  if (mediaType !== "movie" && mediaType !== "tv") notFound();

  const numericId = Number(id);
  if (!Number.isFinite(numericId) || numericId <= 0) notFound();

  let data;

  try {
    data = await getTitleDetails(mediaType, numericId);
  } catch (error) {
    if (String(error.message).includes("404")) notFound();
    throw error;
  }

  /* Availability is a bonus: a provider outage must not break the page. */
  const providers = await getWatchProviders(mediaType, numericId).catch(
    () => ({})
  );

  const title = titleOf(data);
  const year = yearOf(data);
  const releaseDate = formatDate(dateOf(data));
  const genres = (data.genres || []).map((genre) => genre.name);
  const trailer = findTrailer(data.videos);

  /* A full film is offered only when the Internet Archive states a free
     licence for the same title. A failure must not break the page. */
  const freeCopy =
    mediaType === "movie"
      ? await findFreeCopy({ title, year }).catch(() => null)
      : null;
  const cast = (data.credits?.cast || []).slice(0, 12);
  const recommendations = data.recommendations?.results || [];

  const runtime =
    mediaType === "tv"
      ? data.number_of_seasons
        ? `${data.number_of_seasons} Season${data.number_of_seasons > 1 ? "s" : ""}`
        : null
      : runtimeLabel(data.runtime);

  const meta = [
    year,
    runtime,
    ratingLabel(data.vote_average),
    mediaType === "tv" ? "Series" : "Movie",
  ].filter(Boolean);

  return (
    <div className={styles.page}>
      <Navbar />

      <section className={styles.hero}>
        {data.backdrop_path && (
          <Image
            className={styles.media}
            src={backdropUrl(data.backdrop_path)}
            alt=""
            fill
            priority
            sizes="100vw"
          />
        )}

        <div className={styles.gradient} />

        <div className={styles.inner}>
          <div className={styles.poster}>
            {data.poster_path ? (
              <Image
                src={posterUrl(data.poster_path)}
                alt={`${title} poster`}
                fill
                priority
                sizes="(max-width: 640px) 40vw, 260px"
              />
            ) : (
              <span className={styles.posterFallback}>{title}</span>
            )}
          </div>

          <div className={styles.info}>
            <Link href="/" className={styles.back}>
              ← Back to home
            </Link>

            <h1 className={styles.title}>{title}</h1>
            {data.tagline && <p className={styles.tagline}>{data.tagline}</p>}

            <ul className={styles.meta}>
              {meta.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>

            {genres.length > 0 && (
              <ul className={styles.genres}>
                {genres.map((genre) => (
                  <li key={genre}>{genre}</li>
                ))}
              </ul>
            )}

            <div className={styles.actions}>
              <WatchlistButton item={data} />
              <Link
                href={`/watch/${mediaType}/${data.id}`}
                className={styles.watchNow}
              >
                <PlayIcon />
                Watch Now
              </Link>
              {freeCopy && (
                <a href="#watch" className={styles.watch}>
                  <PlayIcon />
                  Watch Free
                </a>
              )}
              {trailer && (
                <a
                  href="#trailer"
                  className={`${styles.trailer}${freeCopy ? ` ${styles.trailerAlt}` : ""}`}
                >
                  <PlayIcon />
                  Watch Trailer
                </a>
              )}
            </div>

            <p className={styles.overview}>
              {data.overview || "No description is available for this title yet."}
            </p>

            {releaseDate && (
              <p className={styles.released}>Released {releaseDate}</p>
            )}
          </div>
        </div>
      </section>

      <main className={styles.body}>
        {freeCopy && (
          <section id="watch" className={styles.section}>
            <h2 className={styles.sectionTitle}>Watch Free</h2>

            <div className={styles.videoWrap}>
              <VideoPlayer
                id={`archive-${freeCopy.identifier}`}
                src={freeCopy.videoUrl}
                streamType="mp4"
                poster={freeCopy.poster}
                title={title}
                fallbackUrl={freeCopy.itemUrl}
                fallbackLabel="Open on Internet Archive"
                meta={{
                  mediaType: "archive",
                  id: freeCopy.identifier,
                  title,
                  poster: freeCopy.poster,
                  href: `/watch/${freeCopy.identifier}`,
                }}
              />
            </div>

            <p className={styles.watchNote}>
              Full film from the Internet Archive, which offers it under a
              public-domain or Creative Commons licence.{" "}
              <a href={freeCopy.itemUrl} target="_blank" rel="noreferrer noopener">
                Check the licence
              </a>
              .
            </p>
          </section>
        )}

        <section id="trailer" className={styles.section}>
          <h2 className={styles.sectionTitle}>Trailer</h2>

          {trailer ? (
            <div className={styles.videoWrap}>
              <iframe
                className={styles.video}
                src={`https://www.youtube.com/embed/${trailer.key}`}
                title={`${title} trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
              />
            </div>
          ) : (
            <p className={styles.noTrailer}>
              No trailer is available for this title yet.
            </p>
          )}
        </section>

        {cast.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Cast</h2>

            <ul className={styles.castList}>
              {cast.map((person) => (
                <li key={person.credit_id || person.id} className={styles.cast}>
                  <span className={styles.avatar}>
                    {person.profile_path ? (
                      <Image
                        className={styles.avatarImg}
                        src={imageUrl(person.profile_path, "w185")}
                        alt=""
                        fill
                        sizes="60px"
                      />
                    ) : (
                      <span className={styles.initials}>
                        {initials(person.name)}
                      </span>
                    )}
                  </span>

                  <span className={styles.castText}>
                    <span className={styles.castName}>{person.name}</span>
                    {person.character && (
                      <span className={styles.castRole}>{person.character}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <WatchProviders providers={providers} />

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Subtitles</h2>
          <Subtitles
            tmdbId={data.id}
            mediaType={mediaType}
            query={title}
            season={mediaType === "tv" ? 1 : undefined}
            episode={mediaType === "tv" ? 1 : undefined}
          />
        </section>

        {recommendations.length > 0 && (
          <MovieRow
            title="More Like This"
            items={recommendations}
            mediaType={mediaType}
          />
        )}
      </main>
    </div>
  );
}
