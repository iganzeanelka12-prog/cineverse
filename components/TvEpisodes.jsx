"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { imageUrl } from "@/lib/media";
import {
  formatProgressTime,
  progressServerSnapshot,
  progressSnapshot,
  subscribeToProgress,
  subscribeToWatched,
  watchedServerSnapshot,
  watchedSnapshot,
} from "@/lib/progress";
import { fetchTvSeason, primeTvSeason } from "@/lib/seasonClient";
import styles from "./TvEpisodes.module.css";

const PlayIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.6v14.8L19.4 12z" />
  </svg>
);

const CheckIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

const SKELETON_ROWS = [0, 1, 2, 3];

function airLabel(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function remainingLabel(entry) {
  if (!entry || !(entry.duration > 0)) return "Resume episode";
  return `Resume · ${formatProgressTime(Math.max(0, entry.duration - entry.position))} left`;
}

export default function TvEpisodes({
  showId,
  seasons = [],
  initialSeason,
  initialEpisodes = [],
}) {
  const usableSeasons = seasons.filter(
    (season) => season.season_number > 0 && (season.episode_count || 0) > 0
  );
  const fallbackSeason = usableSeasons[0]?.season_number || 1;
  const startSeason = usableSeasons.some(
    (season) => season.season_number === initialSeason
  )
    ? initialSeason
    : fallbackSeason;

  const [picked, setPicked] = useState(null);
  const [lookup, setLookup] = useState({
    season: startSeason,
    episodes: initialEpisodes,
    error: false,
    pending: false,
  });

  const [cache, setCache] = useState(
    () => new Map([[startSeason, initialEpisodes]])
  );
  const requestRef = useRef(0);
  const tabRefs = useRef({});
  const trackRef = useRef(null);

  const progress = useSyncExternalStore(
    subscribeToProgress,
    progressSnapshot,
    progressServerSnapshot
  );
  const watched = useSyncExternalStore(
    subscribeToWatched,
    watchedSnapshot,
    watchedServerSnapshot
  );

  useEffect(() => {
    primeTvSeason(showId, startSeason, initialEpisodes);
  }, [showId, startSeason, initialEpisodes]);

  /* Open the season of the last watched episode for this profile until the
     user picks another season. Server render has no progress yet. */
  const savedSeason = Number(
    progress.find(
      (entry) =>
        entry.mediaType === "tv" && Number(entry.tmdbId) === Number(showId)
    )?.season
  );
  const resumeSeason = usableSeasons.some(
    (item) => item.season_number === savedSeason
  )
    ? savedSeason
    : startSeason;
  const season = picked ?? resumeSeason;

  const cached = cache.get(season);
  const activeLookup = lookup.season === season ? lookup : null;
  const episodes = activeLookup ? activeLookup.episodes : cached ?? [];
  const error = activeLookup ? activeLookup.error : false;
  const loading = activeLookup ? activeLookup.pending : cached == null;

  /* Load a season when it is not in memory yet. */
  useEffect(() => {
    if (lookup.season === season && !lookup.pending) return;
    if (lookup.season !== season && cache.has(season)) return;

    const request = ++requestRef.current;

    fetchTvSeason(showId, season)
      .then((list) => {
        setCache((current) => {
          if (current.get(season) === list) return current;
          const next = new Map(current);
          next.set(season, list);
          return next;
        });
        if (request !== requestRef.current) return;
        setLookup({ season, episodes: list, error: false, pending: false });
      })
      .catch(() => {
        if (request !== requestRef.current) return;
        setLookup({ season, episodes: [], error: true, pending: false });
      });
  }, [season, lookup.season, lookup.pending, showId, cache]);

  const retry = () => {
    setLookup({ season, episodes: [], error: false, pending: true });
  };

  /* Keep the active season chip in view on small screens. */
  useEffect(() => {
    const track = trackRef.current;
    const tab = tabRefs.current[season];
    if (!track || !tab) return;

    const left = tab.offsetLeft - (track.clientWidth - tab.offsetWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }, [season]);

  const showEntries = progress.filter(
    (entry) =>
      entry.mediaType === "tv" && Number(entry.tmdbId) === Number(showId)
  );
  const latestKey = showEntries[0]?.key || null;
  const progressByKey = new Map(showEntries.map((entry) => [entry.key, entry]));
  const watchedKeys = new Set(watched.map((entry) => entry.key));

  return (
    <section className={styles.section} aria-labelledby="episodes-title">
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Episode guide</p>
          <h2 className={styles.title} id="episodes-title">
            Episodes
          </h2>
        </div>

        <p className={styles.count}>
          {loading
            ? "Loading episodes…"
            : `Season ${season} · ${episodes.length} ${
                episodes.length === 1 ? "episode" : "episodes"
              }`}
        </p>
      </div>

      {usableSeasons.length > 0 && (
        <div
          className={styles.seasons}
          ref={trackRef}
          role="group"
          aria-label="Choose a season"
        >
          {usableSeasons.map((item) => {
            const active = item.season_number === season;
            const count = item.episode_count || 0;

            return (
              <button
                key={item.season_number}
                type="button"
                ref={(node) => {
                  if (node) tabRefs.current[item.season_number] = node;
                }}
                className={`${styles.seasonTab}${active ? ` ${styles.seasonTabActive}` : ""}`}
                onClick={() => setPicked(item.season_number)}
                aria-pressed={active}
              >
                <span className={styles.seasonName}>
                  Season {item.season_number}
                </span>
                <span className={styles.seasonCount}>
                  {count} {count === 1 ? "episode" : "episodes"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div id="episode-panel" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <ul className={styles.list} aria-label="Loading episodes">
            {SKELETON_ROWS.map((row) => (
              <li className={styles.skeleton} key={row}>
                <span className={styles.skeletonStill} />
                <span className={styles.skeletonBody}>
                  <span className={styles.skeletonLine} />
                  <span className={`${styles.skeletonLine} ${styles.skeletonWide}`} />
                  <span className={styles.skeletonLine} />
                </span>
              </li>
            ))}
          </ul>
        ) : error ? (
          <div className={styles.message}>
            <p className={styles.messageTitle}>Episodes could not be loaded</p>
            <p className={styles.messageText}>
              The episode list is unavailable right now. Check your connection
              and try again.
            </p>
            <button
              type="button"
              className={styles.retry}
              onClick={retry}
            >
              Try again
            </button>
          </div>
        ) : episodes.length === 0 ? (
          <div className={styles.message}>
            <p className={styles.messageTitle}>No episodes listed yet</p>
            <p className={styles.messageText}>
              TMDB has no episode data for this season right now. Choose
              another season or try again later.
            </p>
          </div>
        ) : (
          <ol className={styles.list} key={season}>
            {episodes.map((episode) => {
              const number = episode.episode_number;
              const key = `tv:${showId}:s${season}e${number}`;
              const inProgress = progressByKey.get(key) || null;
              const isWatched = watchedKeys.has(key);
              const continueHere = latestKey === key && Boolean(inProgress);
              const percent =
                inProgress && inProgress.duration > 0
                  ? Math.min(100, Math.max(2, (inProgress.position / inProgress.duration) * 100))
                  : 0;
              const href = `/watch/tv/${showId}?season=${season}&episode=${number}`;
              const meta = [
                episode.runtime > 0 ? `${episode.runtime} min` : null,
                airLabel(episode.air_date),
              ].filter(Boolean);

              return (
                <li key={episode.id || number}>
                  <Link
                    href={href}
                    className={`${styles.card}${
                      inProgress ? ` ${styles.cardUnfinished}` : ""
                    }${isWatched && !inProgress ? ` ${styles.cardWatched}` : ""}${
                      continueHere ? ` ${styles.cardContinue}` : ""
                    }`}
                    aria-label={`${inProgress ? "Resume" : "Play"} season ${season}, episode ${number}: ${
                      episode.name || "Untitled episode"
                    }`}
                  >
                    <span className={styles.stillWrap}>
                      {episode.still_path ? (
                        <Image
                          className={styles.still}
                          src={imageUrl(episode.still_path, "w500")}
                          alt=""
                          fill
                          sizes="(max-width: 700px) 100vw, 260px"
                        />
                      ) : (
                        <span className={styles.stillFallback}>
                          S{season} E{number}
                        </span>
                      )}

                      <span className={styles.stillShade} aria-hidden="true" />

                      <span className={styles.playCircle} aria-hidden="true">
                        <PlayIcon />
                      </span>

                      {inProgress && (
                        <span className={styles.progressTrack} aria-hidden="true">
                          <span
                            className={styles.progressFill}
                            style={{ width: `${percent}%` }}
                          />
                        </span>
                      )}
                    </span>

                    <span className={styles.body}>
                      <span className={styles.cardTop}>
                        <span className={styles.episodeTag}>
                          S{season} · E{number}
                        </span>

                        {inProgress ? (
                          <span className={`${styles.badge} ${styles.badgeProgress}`}>
                            {continueHere ? "Continue" : "In progress"}
                          </span>
                        ) : isWatched ? (
                          <span className={`${styles.badge} ${styles.badgeWatched}`}>
                            <CheckIcon />
                            Watched
                          </span>
                        ) : null}
                      </span>

                      <span className={styles.episodeName}>
                        {episode.name || "Untitled episode"}
                      </span>

                      {meta.length > 0 && (
                        <span className={styles.episodeMeta}>{meta.join(" · ")}</span>
                      )}

                      <span className={styles.overview}>
                        {episode.overview || "No description is available for this episode yet."}
                      </span>

                      <span className={styles.actionRow}>
                        <span className={styles.action}>
                          <PlayIcon />
                          {inProgress
                            ? remainingLabel(inProgress)
                            : isWatched
                              ? "Watch again"
                              : "Play episode"}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
