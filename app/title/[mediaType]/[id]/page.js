import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import EmptyState from "@/components/EmptyState";
import MovieRow from "@/components/MovieRow";
import TitleActions from "@/components/TitleActions";
import TvEpisodes from "@/components/TvEpisodes";
import ViewTracker from "@/components/ViewTracker";
import {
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
import { getTitleDetails, getTvSeason } from "@/lib/tmdb";
import styles from "./detail.module.css";

const BackIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

const StarIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.8l2.78 5.64 6.22.9-4.5 4.39 1.06 6.2L12 17.0l-5.56 2.93 1.06-6.2L3 9.34l6.22-.9z" />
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

function cleanEpisodes(episodes = []) {
  return episodes
    .filter((episode) => episode.episode_number > 0)
    .map((episode) => ({
      id: episode.id,
      episode_number: episode.episode_number,
      season_number: episode.season_number,
      name: episode.name || "",
      overview: episode.overview || "",
      still_path: episode.still_path || null,
      runtime: Number(episode.runtime) || 0,
      air_date: episode.air_date || "",
    }));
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

  const isTv = mediaType === "tv";

  let data;
  let loadFailed = false;

  try {
    data = await getTitleDetails(mediaType, numericId);
  } catch (error) {
    if (String(error.message).includes("404")) notFound();
    loadFailed = true;
  }

  if (loadFailed || !data) {
    return (
      <div className={styles.page}>
        <Navbar />
        <main className={styles.main}>
          <EmptyState
            title="Something went wrong"
            message="We couldn't load this page right now. Please check your connection and try again."
            action={<Link href="/">Back to home</Link>}
          />
        </main>
      </div>
    );
  }

  const title = titleOf(data);
  const year = yearOf(data);
  const releaseDate = formatDate(dateOf(data));
  const genres = (data.genres || []).map((genre) => genre.name);
  const trailer = findTrailer(data.videos);
  const cast = (data.credits?.cast || []).slice(0, 12);

  const seasons = isTv
    ? (data.seasons || []).filter(
        (season) => season.season_number > 0 && (season.episode_count || 0) > 0
      )
    : [];
  const initialSeason = seasons[0]?.season_number || 1;

  /* The first TV season loads with the page. Other seasons load on demand. */
  let initialEpisodes = [];
  if (isTv) {
    const seasonData = await getTvSeason(data.id, initialSeason).catch(
      () => null
    );
    initialEpisodes = cleanEpisodes(seasonData?.episodes);
  }

  const recommendations = (data.recommendations?.results || [])
    .map((item) => ({ ...item, media_type: item.media_type || mediaType }))
    .filter(
      (item) =>
        !(Number(item.id) === Number(data.id) && item.media_type === mediaType)
    );

  const runtime = isTv
    ? seasons.length > 0
      ? `${seasons.length} Season${seasons.length > 1 ? "s" : ""}`
      : data.number_of_seasons
        ? `${data.number_of_seasons} Season${data.number_of_seasons > 1 ? "s" : ""}`
        : null
    : runtimeLabel(data.runtime);

  const meta = [year, runtime].filter(Boolean);

  return (
    <div className={styles.page}>
      <Navbar />
      <ViewTracker
        item={{
          id: data.id,
          mediaType,
          title,
          posterPath: data.poster_path,
          releaseDate: dateOf(data),
          voteAverage: data.vote_average,
          genreIds: (data.genres || []).map((genre) => genre.id),
        }}
      />

      <div className={styles.heroFrame}>
        <section className={styles.hero} aria-labelledby="title-heading">
          {data.backdrop_path ? (
            <Image
              className={styles.media}
              src={imageUrl(data.backdrop_path, "original")}
              alt=""
              fill
              priority
              sizes="100vw"
            />
          ) : (
            <div className={styles.mediaFallback} aria-hidden="true" />
          )}

          <div className={styles.scrim} aria-hidden="true" />

          <div className={styles.inner}>
            <Link href="/" className={styles.back}>
              <BackIcon />
              Back to home
            </Link>

            <div className={styles.heroGrid}>
              <div className={styles.copy}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowMark} aria-hidden="true" />
                  {isTv ? "Series" : "Feature Film"}
                </p>

                <h1 className={styles.title} id="title-heading">
                  {title}
                </h1>

                {data.tagline && <p className={styles.tagline}>{data.tagline}</p>}

                <ul className={styles.metaList}>
                  {meta.map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                  <li>
                    <span className={styles.rating}>
                      <StarIcon />
                      {ratingLabel(data.vote_average)}
                    </span>
                  </li>
                </ul>

                {genres.length > 0 && (
                  <ul className={styles.genres} aria-label="Genres">
                    {genres.map((genre) => (
                      <li key={genre}>{genre}</li>
                    ))}
                  </ul>
                )}

                <TitleActions
                  item={data}
                  mediaType={mediaType}
                  showId={data.id}
                  firstSeason={initialSeason}
                  hasTrailer={Boolean(trailer)}
                />

                <p className={styles.overview}>
                  {data.overview || "No description is available for this title yet."}
                </p>

                {releaseDate && (
                  <p className={styles.released}>
                    {isTv ? "First aired" : "Released"} {releaseDate}
                  </p>
                )}
              </div>

              <aside className={styles.poster} aria-label={`${title} poster`}>
                {data.poster_path ? (
                  <Image
                    className={styles.posterImg}
                    src={posterUrl(data.poster_path)}
                    alt={`${title} poster`}
                    fill
                    priority
                    sizes="(max-width: 760px) 110px, 270px"
                  />
                ) : (
                  <span className={styles.posterFallback}>{title}</span>
                )}
              </aside>
            </div>
          </div>
        </section>
      </div>

      <main className={styles.body}>
        <div className={styles.container}>
          {isTv && (
            <TvEpisodes
              showId={data.id}
              seasons={seasons}
              initialSeason={initialSeason}
              initialEpisodes={initialEpisodes}
            />
          )}

          <section id="trailer" className={styles.trailerSection}>
            <div className={styles.trailerIntro}>
              <p className={styles.eyebrow}>Watch</p>
              <h2 className={styles.sectionTitle}>Trailer</h2>
              <p className={styles.sectionLead}>
                {trailer
                  ? `A first look at ${title}.`
                  : `No trailer is available for ${title} yet.`}
              </p>
            </div>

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
              <div className={styles.emptyPanel}>
                <p>No trailer is available for this title yet.</p>
              </div>
            )}
          </section>

          {cast.length > 0 && (
            <section className={styles.section} aria-labelledby="cast-heading">
              <header className={styles.sectionHead}>
                <p className={styles.eyebrow}>Starring</p>
                <h2 className={styles.sectionTitle} id="cast-heading">
                  Cast
                </h2>
              </header>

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
                          sizes="56px"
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

        </div>

        {recommendations.length > 0 && (
          <div className={styles.more}>
            <MovieRow title="More Like This" items={recommendations} />
          </div>
        )}
      </main>
    </div>
  );
}
