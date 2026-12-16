import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import EmbedPlayer from "@/components/EmbedPlayer";
import VideoPlayer from "@/components/VideoPlayer";
import SeasonSelect from "@/components/SeasonSelect";
import { imageUrl, posterUrl, ratingLabel, titleOf, yearOf } from "@/lib/media";
import { getTitleDetails, getTvSeason } from "@/lib/tmdb";
import { getEpisodeStream, getPlaybackStatus } from "@/lib/streaming";
import styles from "../../watchpage.module.css";

function episodeHref(showId, season, episode) {
  return `/watch/tv/${showId}?season=${season}&episode=${episode}`;
}

/* A season break moves to the first or the last episode of the next or
   the previous season. */
function neighbour(seasons, seasonNumber, episodeNumber, direction) {
  const index = seasons.findIndex(
    (season) => season.season_number === seasonNumber
  );

  if (index === -1) return null;

  const current = seasons[index];

  if (direction > 0) {
    if (episodeNumber < current.episode_count) {
      return { season: seasonNumber, episode: episodeNumber + 1 };
    }

    const next = seasons[index + 1];

    return next ? { season: next.season_number, episode: 1 } : null;
  }

  if (episodeNumber > 1) {
    return { season: seasonNumber, episode: episodeNumber - 1 };
  }

  const previous = seasons[index - 1];

  return previous
    ? { season: previous.season_number, episode: previous.episode_count }
    : null;
}

export async function generateMetadata({ params }) {
  const { id } = await params;

  try {
    const show = await getTitleDetails("tv", id);

    return {
      title: `Watch ${titleOf(show)} — CineVerse`,
      description: show.overview?.slice(0, 160) || undefined,
    };
  } catch {
    return { title: "Watch a show — CineVerse" };
  }
}

export default async function TvWatchPage({ params, searchParams }) {
  const { id } = await params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId) || numericId <= 0) notFound();

  let show;

  try {
    show = await getTitleDetails("tv", numericId);
  } catch (error) {
    if (String(error.message).includes("404")) notFound();
    throw error;
  }

  const seasons = (show.seasons || []).filter(
    (season) => season.season_number > 0 && (season.episode_count || 0) > 0
  );

  const { season: seasonParam, episode: episodeParam } = await searchParams;
  const requestedSeason = Number(seasonParam);
  const seasonNumber = seasons.some(
    (season) => season.season_number === requestedSeason
  )
    ? requestedSeason
    : seasons[0]?.season_number || 1;

  let episodes = [];

  try {
    const seasonData = await getTvSeason(show.id, seasonNumber);
    episodes = (seasonData.episodes || []).filter(
      (episode) => episode.episode_number > 0
    );
  } catch {
    episodes = [];
  }

  const requestedEpisode = Number(episodeParam);
  const episode =
    episodes.find((item) => item.episode_number === requestedEpisode) ||
    episodes[0] ||
    null;

  const stream = episode
    ? await getEpisodeStream({
        tmdbId: show.id,
        season: seasonNumber,
        episode: episode.episode_number,
      }).catch(() => null)
    : null;

  const status = getPlaybackStatus();
  const previous = episode
    ? neighbour(seasons, seasonNumber, episode.episode_number, -1)
    : null;
  const next = episode
    ? neighbour(seasons, seasonNumber, episode.episode_number, 1)
    : null;

  const poster = posterUrl(show.poster_path);
  const still = episode?.still_path
    ? imageUrl(episode.still_path, "w300")
    : poster;

  const meta = [
    yearOf(show),
    ratingLabel(show.vote_average),
    seasons.length > 0
      ? `${seasons.length} Season${seasons.length > 1 ? "s" : ""}`
      : null,
  ].filter(Boolean);

  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <Link className={styles.back} href={`/title/tv/${show.id}`}>
          ← Back to details
        </Link>

        {episode && stream ? (
          <div className={styles.playerWrap}>
            {stream.kind === "iframe" ? (
              <EmbedPlayer
                src={stream.url}
                poster={poster}
                title={`${titleOf(show)} ${episode.name || ""}`.trim()}
                meta={{
                  mediaType: "tv",
                  tmdbId: show.id,
                  season: seasonNumber,
                  episode: episode.episode_number,
                  title: `${titleOf(show)} — S${seasonNumber} E${episode.episode_number}`,
                  poster: still,
                  href: episodeHref(
                    show.id,
                    seasonNumber,
                    episode.episode_number
                  ),
                }}
              />
            ) : (
              <VideoPlayer
                id={`tv-${show.id}-${seasonNumber}-${episode.episode_number}`}
                src={stream.url}
                streamType={stream.type}
                poster={poster}
                title={`${titleOf(show)} ${episode.name || ""}`.trim()}
                fallbackUrl={stream.fallbackUrl}
                meta={{
                  mediaType: "tv",
                  tmdbId: show.id,
                  season: seasonNumber,
                  episode: episode.episode_number,
                  title: `${titleOf(show)} — S${seasonNumber} E${episode.episode_number}`,
                  poster: still,
                  href: episodeHref(
                    show.id,
                    seasonNumber,
                    episode.episode_number
                  ),
                }}
              />
            )}
          </div>
        ) : (
          <div className={`${styles.playerWrap} ${styles.noPlayer}`}>
            <div className={styles.notice}>
              <p className={styles.noticeTitle}>
                {episode
                  ? "This episode is not ready to play"
                  : "No episodes are listed yet"}
              </p>
              <p className={styles.noticeText}>
                {episode
                  ? status.configured
                    ? `${status.name} did not return a stream for this episode. Check Where to Watch on the details page.`
                    : "CineVerse plays episodes only from a licensed provider. No provider is connected yet, so this episode has no stream."
                  : "TMDB has no episode data for this show right now. Please try again later."}
              </p>
              <div className={styles.noticeActions}>
                <Link
                  className={styles.primary}
                  href={`/title/tv/${show.id}`}
                >
                  Where to watch
                </Link>
              </div>
            </div>
          </div>
        )}

        <header className={styles.head}>
          <p className={styles.kicker}>
            {episode && stream ? "Now playing" : "Series"}
          </p>
          <h1 className={styles.title}>{titleOf(show)}</h1>

          {episode && (
            <p className={styles.episodeLine}>
              S{seasonNumber} E{episode.episode_number} ·{" "}
              {episode.name || "Untitled episode"}
            </p>
          )}

          {meta.length > 0 && (
            <ul className={styles.meta}>
              {meta.map((part) => (
                <li key={part}>{part}</li>
              ))}
            </ul>
          )}
        </header>

        {(episode?.overview || show.overview) && (
          <p className={styles.overview}>
            {episode?.overview || show.overview}
          </p>
        )}

        {episode && (
          <nav className={styles.episodeNav} aria-label="Episode navigation">
            {previous ? (
              <Link
                className={styles.navButton}
                href={episodeHref(show.id, previous.season, previous.episode)}
                rel="prev"
              >
                ← Previous Episode
              </Link>
            ) : (
              <span className={`${styles.navButton} ${styles.navDisabled}`}>
                ← Previous Episode
              </span>
            )}

            {next ? (
              <Link
                className={styles.navButton}
                href={episodeHref(show.id, next.season, next.episode)}
                rel="next"
              >
                Next Episode →
              </Link>
            ) : (
              <span className={`${styles.navButton} ${styles.navDisabled}`}>
                Next Episode →
              </span>
            )}
          </nav>
        )}

        <div className={styles.picker}>
          <h2 className={styles.pickerTitle}>Episodes</h2>

          <div className={styles.pickerCount}>
            {seasons.length > 0 && (
              <SeasonSelect
                showId={show.id}
                seasons={seasons}
                value={seasonNumber}
              />
            )}
          </div>
        </div>

        {episodes.length > 0 ? (
          <ul className={styles.episodeList}>
            {episodes.map((item) => {
              const active = item.episode_number === episode?.episode_number;

              return (
                <li key={item.id || item.episode_number}>
                  <Link
                    className={`${styles.episodeItem} ${
                      active ? styles.episodeActive : ""
                    }`}
                    href={episodeHref(show.id, seasonNumber, item.episode_number)}
                    aria-current={active ? "true" : undefined}
                  >
                    <span className={styles.stillWrap}>
                      {item.still_path ? (
                        <img
                          className={styles.still}
                          src={imageUrl(item.still_path, "w300")}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span className={styles.stillFallback} />
                      )}

                      {active && (
                        <span className={styles.playingBadge}>Playing</span>
                      )}
                    </span>

                    <span className={styles.episodeText}>
                      <span className={styles.episodeName}>
                        {item.episode_number}. {item.name || "Untitled"}
                      </span>

                      {item.runtime > 0 && (
                        <span className={styles.episodeMeta}>
                          {item.runtime} min
                        </span>
                      )}

                      {item.overview && (
                        <span className={styles.episodeOverview}>
                          {item.overview}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.empty}>
            No episodes are listed for this season. Choose another season.
          </p>
        )}
      </main>
    </div>
  );
}
