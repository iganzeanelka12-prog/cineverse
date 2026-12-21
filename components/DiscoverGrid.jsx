"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  imageUrl,
  posterUrl,
  ratingOf,
  titleHref,
  titleOf,
  yearOf,
} from "@/lib/media";
import { useWatchlist } from "./WatchlistProvider";
import styles from "./DiscoverGrid.module.css";

const HOVER_DELAY = 1000;
const CLOSE_DELAY = 140;
const EXPANDED_GROW = 1.85;
const trailerCache = new Map();

async function fetchTrailerKey(type, id) {
  const cacheKey = `${type}-${id}`;
  if (trailerCache.has(cacheKey)) return trailerCache.get(cacheKey);

  const response = await fetch(`/api/trailer?type=${type}&id=${id}`);
  if (!response.ok) throw new Error("Trailer request failed");

  const data = await response.json();
  const key = data.trailerKey || null;
  trailerCache.set(cacheKey, key);
  return key;
}

const MUTE_PREF_KEY = "cineverse:trailer-muted";
const YOUTUBE_ORIGINS = new Set([
  "https://www.youtube-nocookie.com",
  "https://www.youtube.com",
]);
const PLAYER_READY_TIMEOUT = 8000;
const AUTOPLAY_CHECK_DELAY = 1700;

function getSavedMuted() {
  try {
    return window.sessionStorage.getItem(MUTE_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

function saveMutedPreference(muted) {
  try {
    window.sessionStorage.setItem(MUTE_PREF_KEY, muted ? "1" : "0");
  } catch {
    /* storage may be blocked */
  }
}

/* Trailer src without an initial mute flag: playback tries to start with
   sound, and the browser decides whether autoplay with sound is allowed. */
function trailerSrc(key) {
  const params = new URLSearchParams({
    autoplay: "1",
    controls: "0",
    loop: "1",
    playlist: key,
    playsinline: "1",
    modestbranding: "1",
    rel: "0",
    iv_load_policy: "3",
    disablekb: "1",
    fs: "0",
    enablejsapi: "1",
  });

  if (typeof window !== "undefined" && window.location.origin) {
    params.set("origin", window.location.origin);
  }

  return `https://www.youtube-nocookie.com/embed/${key}?${params.toString()}`;
}

/* YouTube player wrapper with sound control, modelled on the homepage card. */
function TrailerFrame({ videoKey, title, onFail, onState, controlRef }) {
  const frameRef = useRef(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;

    const playerId = `cv-discover-${videoKey}`;
    let ready = false;
    let started = false;
    let failed = false;
    let autoplayTimer = null;
    let soundRetryTimer = null;

    const post = (payload) => {
      try {
        frame.contentWindow?.postMessage(
          JSON.stringify({ ...payload, id: playerId, channel: "widget" }),
          "https://www.youtube-nocookie.com"
        );
      } catch {
        /* The frame is not on YouTube yet. The handshake repeats. */
      }
    };

    const handshake = () => post({ event: "listening" });
    const command = (func, args = []) => post({ event: "command", func, args });

    const clearAutoplayTimer = () => {
      if (autoplayTimer) {
        window.clearTimeout(autoplayTimer);
        autoplayTimer = null;
      }
    };

    const checkAutoplay = () => {
      if (!started && !failed) {
        onState({ playing: false, blocked: true });
      }
    };

    controlRef.current = {
      play: () => command("playVideo"),
      pause: () => command("pauseVideo"),
      mute: () => {
        saveMutedPreference(true);
        command("mute");
      },
      unMute: () => {
        saveMutedPreference(false);
        command("unMute");
      },
      playWithSound: () => {
        saveMutedPreference(false);
        command("unMute");
        command("playVideo");
        onState({ playing: true, muted: false, blocked: false });
        if (soundRetryTimer) window.clearTimeout(soundRetryTimer);
        soundRetryTimer = window.setTimeout(() => {
          if (!started && !failed) onState({ playing: false, blocked: true });
        }, AUTOPLAY_CHECK_DELAY);
      },
    };

    const fail = () => {
      if (failed) return;
      failed = true;
      clearAutoplayTimer();
      if (soundRetryTimer) window.clearTimeout(soundRetryTimer);
      onFail();
    };

    const startPlayback = () => {
      const muted = getSavedMuted();
      if (muted) command("mute");
      else command("unMute");
      command("playVideo");
      onState({ playing: true, muted });
      clearAutoplayTimer();
      autoplayTimer = window.setTimeout(checkAutoplay, AUTOPLAY_CHECK_DELAY);
    };

    const onMessage = (event) => {
      if (event.source !== frame.contentWindow) return;
      if (event.origin && !YOUTUBE_ORIGINS.has(event.origin)) return;

      let data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || typeof data !== "object") return;

      if (data.event === "onReady") {
        ready = true;
        startPlayback();
        return;
      }

      if (data.event === "onError") {
        fail();
        return;
      }

      if (data.event === "infoDelivery" && data.info) {
        const { playerState, muted: playerMuted, videoData } = data.info;

        if (videoData && Number(videoData.errorCode) > 0) {
          fail();
          return;
        }

        if (typeof playerMuted === "boolean") {
          onState({ muted: playerMuted });
        }

        if (playerState === 1 || playerState === 3) {
          ready = true;
          started = true;
          clearAutoplayTimer();
          if (soundRetryTimer) {
            window.clearTimeout(soundRetryTimer);
            soundRetryTimer = null;
          }
          onState({ playing: true, blocked: false });
          return;
        }

        if (playerState === 2) {
          if (started) onState({ playing: false });
          return;
        }

        if (playerState === 0) {
          onState({ playing: false });
        }
      }
    };

    const handshakeId = window.setInterval(() => {
      if (ready || failed) {
        window.clearInterval(handshakeId);
        return;
      }
      handshake();
    }, 400);

    const readyTimer = window.setTimeout(() => {
      if (!ready) fail();
    }, PLAYER_READY_TIMEOUT);

    window.addEventListener("message", onMessage);
    frame.addEventListener("load", handshake);
    handshake();

    return () => {
      window.clearInterval(handshakeId);
      window.clearTimeout(readyTimer);
      clearAutoplayTimer();
      if (soundRetryTimer) window.clearTimeout(soundRetryTimer);
      window.removeEventListener("message", onMessage);
      frame.removeEventListener("load", handshake);
      if (controlRef.current) controlRef.current = null;
    };
  }, [videoKey, onFail, onState, controlRef]);

  return (
    <iframe
      ref={frameRef}
      className={styles.video}
      src={trailerSrc(videoKey)}
      title={`${title} trailer preview`}
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
      tabIndex={-1}
    />
  );
}

const PlayIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12-7.5z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

const VolumeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.6 7.6 0 010 11" />
  </svg>
);

const MutedIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </svg>
);

const SoundPromptIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.6 7.6 0 010 11" />
  </svg>
);

const PlusIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

function watchHref(item, type) {
  return type === "tv"
    ? `/watch/tv/${item.id}?season=1&episode=1`
    : `/watch/movie/${item.id}`;
}

function useTrailerKey(type, id) {
  const cacheKey = `${type}-${id}`;
  const [entry, setEntry] = useState({ key: null, value: null });

  useEffect(() => {
    let cancelled = false;

    fetchTrailerKey(type, id)
      .then((key) => {
        if (!cancelled) setEntry({ key: cacheKey, value: key });
      })
      .catch(() => {
        /* No trailer: the preview keeps the artwork. */
      });

    return () => {
      cancelled = true;
    };
  }, [type, id, cacheKey]);

  return entry.key === cacheKey ? entry.value : null;
}

function PreviewPanel({ item, type, onNavigate }) {
  const title = titleOf(item);
  const rating = ratingOf(item);
  const year = yearOf(item);
  const href = titleHref(item, type);
  const trailerKey = useTrailerKey(type, item.id);
  const { ready, has, toggle } = useWatchlist();
  const watchlistItem = { ...item, media_type: type };
  const saved = has(watchlistItem);
  const meta = [
    type === "tv" ? "TV Series" : "Film",
    year,
    rating > 0 ? `★ ${rating.toFixed(1)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const backdrop = item.backdrop_path
    ? imageUrl(item.backdrop_path, "w780")
    : null;

  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(() =>
    typeof window !== "undefined" ? getSavedMuted() : false
  );
  const [blocked, setBlocked] = useState(false);
  const controlRef = useRef(null);

  const handleTrailerFail = useCallback(() => {
    setFailed(true);
    setPlaying(false);
    setBlocked(false);
  }, []);

  const handlePlayerState = useCallback((next) => {
    if (typeof next.playing === "boolean") setPlaying(next.playing);
    if (typeof next.muted === "boolean") setMuted(next.muted);
    if (typeof next.blocked === "boolean") setBlocked(next.blocked);
  }, []);

  const handlePlayToggle = () => {
    const control = controlRef.current;
    if (!control) return;
    if (playing) {
      control.pause();
      setPlaying(false);
    } else {
      control.play();
      setPlaying(true);
      setBlocked(false);
    }
  };

  const handleMuteToggle = () => {
    const control = controlRef.current;
    if (!control) return;
    if (muted) {
      control.unMute();
      setMuted(false);
    } else {
      control.mute();
      setMuted(true);
    }
  };

  const handleSoundPrompt = () => {
    const control = controlRef.current;
    if (!control?.playWithSound) return;
    control.playWithSound();
  };

  const hasTrailer = Boolean(trailerKey && !failed);

  return (
    <div className={styles.panel}>
      <div className={styles.videoArea}>
        {hasTrailer ? (
          <TrailerFrame
            videoKey={trailerKey}
            title={title}
            onFail={handleTrailerFail}
            onState={handlePlayerState}
            controlRef={controlRef}
          />
        ) : backdrop || item.poster_path ? (
          <div className={styles.artwork}>
            <Image
              className={styles.artworkImg}
              src={backdrop || posterUrl(item.poster_path)}
              alt=""
              fill
              sizes="520px"
            />
          </div>
        ) : (
          <div className={styles.artwork}>
            <span className={styles.artworkFallback}>{title}</span>
          </div>
        )}

        {hasTrailer && blocked && (
          <button
            type="button"
            className={styles.soundPrompt}
            onClick={handleSoundPrompt}
            aria-label="Play trailer with sound"
          >
            <SoundPromptIcon />
            Play with sound
          </button>
        )}
      </div>

      <div className={styles.panelBody}>
        <div className={styles.panelHead}>
          <Link href={href} className={styles.panelTitle} onClick={onNavigate}>
            {title}
          </Link>
          <span className={styles.panelMeta}>{meta}</span>
          {item.overview && (
            <p className={styles.panelOverview}>{item.overview}</p>
          )}
        </div>

        <div className={styles.panelActions}>
          {hasTrailer && (
            <div className={styles.controls}>
              <button
                type="button"
                className={styles.control}
                onClick={handlePlayToggle}
                aria-label={playing ? "Pause trailer" : "Play trailer"}
              >
                {playing ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button
                type="button"
                className={styles.control}
                onClick={handleMuteToggle}
                aria-label={muted ? "Unmute trailer" : "Mute trailer"}
                aria-pressed={muted}
              >
                {muted ? <MutedIcon /> : <VolumeIcon />}
              </button>
            </div>
          )}

          <Link href={watchHref(item, type)} className={styles.playBtn} onClick={onNavigate}>
            <PlayIcon />
            <span>Play</span>
          </Link>

          <button
            type="button"
            className={`${styles.listBtn}${saved ? ` ${styles.listSaved}` : ""}`}
            onClick={() => toggle(watchlistItem)}
            disabled={!ready}
            aria-pressed={saved}
            aria-label={
              saved
                ? `Remove ${title} from watchlist`
                : `Add ${title} to watchlist`
            }
          >
            {saved ? <CheckIcon /> : <PlusIcon />}
            <span>{saved ? "Saved" : "My List"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function columnsForWidth(width) {
  if (width >= 1280) return 5;
  if (width >= 980) return 4;
  if (width >= 660) return 3;
  return 2;
}

export default function DiscoverGrid({ items = [], type = "movie" }) {
  const [cols, setCols] = useState(5);
  const [expandedKey, setExpandedKey] = useState(null);
  const [mobileItem, setMobileItem] = useState(null);

  const gridRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    const update = () => {
      const next = columnsForWidth(grid.clientWidth);
      setCols((current) => (current === next ? current : next));
    };

    update();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      clearHoverTimer();
      clearCloseTimer();
    },
    [clearHoverTimer, clearCloseTimer]
  );

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        clearHoverTimer();
        clearCloseTimer();
        setExpandedKey(null);
        setMobileItem(null);
      }
    };

    const onScroll = () => {
      if (!expandedKey && !hoverTimerRef.current) return;
      clearHoverTimer();
      clearCloseTimer();
      setExpandedKey(null);
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [expandedKey, clearHoverTimer, clearCloseTimer]);

  useEffect(() => {
    if (!mobileItem) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileItem]);

  const rows = useMemo(() => {
    const result = [];
    for (let start = 0; start < items.length; start += cols) {
      result.push(
        items.slice(start, start + cols).map((item, offset) => ({
          item,
          index: start + offset,
        }))
      );
    }
    return result;
  }, [items, cols]);

  const handleEnter = useCallback(
    (event, key) => {
      if (event.pointerType !== "mouse") return;

      clearHoverTimer();
      clearCloseTimer();
      if (expandedKey === key) return;

      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        setExpandedKey(key);
      }, HOVER_DELAY);
    },
    [expandedKey, clearHoverTimer, clearCloseTimer]
  );

  /* Closing is delayed so the pointer can cross the small gap between
     cards without the preview flashing shut. */
  const handleLeave = useCallback(
    (event) => {
      if (event.pointerType !== "mouse") return;

      clearHoverTimer();
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setExpandedKey(null);
      }, CLOSE_DELAY);
    },
    [clearHoverTimer, clearCloseTimer]
  );

  const handleCardClick = useCallback((event, item) => {
    const touch =
      typeof window !== "undefined" &&
      window.matchMedia("(hover: none)").matches;

    if (!touch) return;

    event.preventDefault();
    clearHoverTimer();
    clearCloseTimer();
    setExpandedKey(null);
    setMobileItem(item);
  }, [clearHoverTimer, clearCloseTimer]);

  const closeMobile = useCallback(() => setMobileItem(null), []);

  const mobileTitle = mobileItem ? titleOf(mobileItem) : "";

  return (
    <>
      <div
        ref={gridRef}
        className={styles.grid}
        style={{ "--cols": cols, "--expanded-grow": EXPANDED_GROW }}
      >
        {rows.map((row, rowIndex) => (
          <div className={styles.row} key={`row-${rowIndex}`}>
            {row.map(({ item, index }) => {
              const key = `${type}-${item.id}`;
              const expanded = expandedKey === key;
              const title = titleOf(item);
              const rating = ratingOf(item);
              const year = yearOf(item);
              const href = titleHref(item, type);

              return (
                <div
                  key={key}
                  className={`${styles.cell}${expanded ? ` ${styles.cellExpanded}` : ""}`}
                  onPointerEnter={(event) => handleEnter(event, key)}
                  onPointerLeave={handleLeave}
                >
                  <Link
                    href={href}
                    className={styles.card}
                    aria-label={`${title} details`}
                    aria-hidden={expanded ? "true" : undefined}
                    tabIndex={expanded ? -1 : undefined}
                    onClick={(event) => handleCardClick(event, item)}
                  >
                    <span className={styles.posterWrap}>
                      {item.poster_path ? (
                        <Image
                          className={styles.poster}
                          src={posterUrl(item.poster_path)}
                          alt=""
                          fill
                          priority={index < 10}
                          sizes="(max-width: 660px) 48vw, (max-width: 980px) 31vw, (max-width: 1280px) 23vw, 18vw"
                        />
                      ) : (
                        <span className={styles.fallback}>{title}</span>
                      )}

                      {rating > 0 && (
                        <span className={styles.rating}>
                          <span className={styles.star} aria-hidden="true">★</span>
                          {rating.toFixed(1)}
                        </span>
                      )}
                    </span>

                    <span className={styles.info}>
                      <span className={styles.name}>{title}</span>
                      <span className={styles.meta}>
                        {[type === "tv" ? "TV Series" : "Film", year]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Link>

                  {expanded && (
                    <div className={styles.expanded}>
                      <PreviewPanel
                        item={item}
                        type={type}
                        onNavigate={() => setExpandedKey(null)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {mobileItem && (
        <div className={styles.mobileSheet} onClick={closeMobile}>
          <div
            className={styles.sheetCard}
            role="dialog"
            aria-modal="true"
            aria-label={`${mobileTitle} preview`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={styles.sheetClose}
              onClick={closeMobile}
              aria-label="Close preview"
            >
              <CloseIcon />
            </button>
            <PreviewPanel
              item={mobileItem}
              type={type}
              onNavigate={closeMobile}
            />
          </div>
        </div>
      )}
    </>
  );
}
