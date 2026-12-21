"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  mediaTypeOf,
  posterUrl,
  ratingOf,
  titleHref,
  titleOf,
  yearOf,
} from "@/lib/media";
import { useWatchlist } from "./WatchlistProvider";
import styles from "./MediaCard.module.css";

const trailerCache = new Map();
const HOVER_DELAY = 1000;
const CLOSE_DELAY = 180;
const COLLAPSE_MS = 560;
const MUTE_PREF_KEY = "cineverse:trailer-muted";
const YOUTUBE_ORIGINS = new Set([
  "https://www.youtube-nocookie.com",
  "https://www.youtube.com",
]);
const PLAYER_READY_TIMEOUT = 8000;
const AUTOPLAY_CHECK_DELAY = 1700;

/* Sound preference for this browsing session. Default: sound on. */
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

async function fetchTrailer(type, id) {
  const cacheKey = `${type}-${id}`;
  if (trailerCache.has(cacheKey)) return trailerCache.get(cacheKey);

  const response = await fetch(`/api/trailer?type=${type}&id=${id}`);
  if (!response.ok) throw new Error("Trailer request failed");

  const data = await response.json();
  trailerCache.set(cacheKey, data);
  return data;
}

/* The origin tells YouTube which page embeds the player. YouTube needs this
   identity (the HTTP Referer or the equivalent origin parameter) and shows
   Error 153 without it when a Referer is stripped. */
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

const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5v15l12-7.5z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

const VolumeIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.6 7.6 0 010 11" />
  </svg>
);

const MutedIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </svg>
);

const SoundPromptIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.6 7.6 0 010 11" />
  </svg>
);

const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/* Loads the trailer iframe and talks to the YouTube player with its
   postMessage protocol. Playback tries to start with sound. If the browser
   blocks sound autoplay, the card shows a one-click sound prompt. */
function TrailerFrame({ videoKey, title, onFail, onState, controlRef }) {
  const frameRef = useRef(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;

    const playerId = `cv-trailer-${videoKey}`;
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
        const { playerState, muted, videoData } = data.info;

        if (videoData && Number(videoData.errorCode) > 0) {
          fail();
          return;
        }

        if (typeof muted === "boolean") {
          onState({ muted });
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

export default function MediaCard({
  item,
  mediaType,
  priority = false,
  expanded = false,
  onExpand,
  onCollapse,
  compact = false,
  active = false,
}) {
  const type = mediaType || mediaTypeOf(item);
  const title = titleOf(item);
  const rating = ratingOf(item);
  const year = yearOf(item);
  const cardKey = `${type}-${item.id}`;
  const href = titleHref(item, type);

  const { ready: watchlistReady, has, toggle } = useWatchlist();
  const watchlistItem = { ...item, media_type: type };
  const saved = has(watchlistItem);

  const [trailerKey, setTrailerKey] = useState(null);
  const [trailerUnavailable, setTrailerUnavailable] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [closing, setClosing] = useState(false);

  const activeRef = useRef(false);
  const hoverTimerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const collapseTimerRef = useRef(null);
  const pointerTypeRef = useRef("mouse");
  const rootRef = useRef(null);
  const controlRef = useRef(null);

  const clearHoverTimer = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const clearCollapseTimer = () => {
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  };

  const closePreview = useCallback(() => {
    const wasActive = activeRef.current;
    activeRef.current = false;
    clearHoverTimer();
    clearCloseTimer();
    controlRef.current?.pause?.();
    controlRef.current = null;

    if (wasActive) {
      // Keep the expanded view mounted while the card shrinks, then clean up.
      clearCollapseTimer();
      setClosing(true);
      collapseTimerRef.current = setTimeout(() => {
        collapseTimerRef.current = null;
        setClosing(false);
        setTrailerKey(null);
        setTrailerUnavailable(false);
        setPlaying(true);
        setBlocked(false);
        setMuted(getSavedMuted());
      }, COLLAPSE_MS);
    } else if (!collapseTimerRef.current) {
      setTrailerKey(null);
      setTrailerUnavailable(false);
      setPlaying(true);
      setBlocked(false);
      setMuted(getSavedMuted());
    }

    onCollapse?.(cardKey);
  }, [cardKey, onCollapse]);

  const handleTrailerFail = useCallback(() => {
    if (activeRef.current) {
      setTrailerUnavailable(true);
      setPlaying(false);
      setBlocked(false);
    }
  }, []);

  const handlePlayerState = useCallback((next) => {
    if (!activeRef.current) return;
    if (typeof next.playing === "boolean") setPlaying(next.playing);
    if (typeof next.muted === "boolean") setMuted(next.muted);
    if (typeof next.blocked === "boolean") setBlocked(next.blocked);
  }, []);

  const openPreview = useCallback(() => {
    clearCloseTimer();
    clearCollapseTimer();
    setClosing(false);
    if (activeRef.current) return;
    activeRef.current = true;
    setTrailerKey(null);
    setTrailerUnavailable(false);
    setPlaying(true);
    setBlocked(false);
    setMuted(getSavedMuted());
    onExpand?.(cardKey);
    window.dispatchEvent(new CustomEvent("cv:card-open", { detail: cardKey }));

    fetchTrailer(type, item.id)
      .then((data) => {
        if (!activeRef.current) return;
        if (data.trailerKey) setTrailerKey(data.trailerKey);
      })
      .catch(() => {
        /* No trailer: the expanded card keeps the artwork. */
      });
  }, [cardKey, type, item.id, onExpand]);

  const scheduleClose = useCallback(() => {
    if (!activeRef.current) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      closePreview();
    }, CLOSE_DELAY);
  }, [closePreview]);

  // If the row closes this card from outside, drop the active flag and timers.
  useEffect(() => {
    if (!expanded && activeRef.current) {
      activeRef.current = false;
      clearHoverTimer();
      clearCloseTimer();
      controlRef.current = null;
    }
  }, [expanded]);

  useEffect(() => {
    const onOtherOpen = (event) => {
      if (event.detail === cardKey) return;
      if (activeRef.current || hoverTimerRef.current) closePreview();
    };
    const onScroll = (event) => {
      const target = event.target;
      // The row's own reveal scroll must not close the expanded card.
      if (target instanceof Element && target.dataset?.cvAutoScroll === "1") {
        return;
      }
      if (activeRef.current || hoverTimerRef.current) closePreview();
    };
    const onKey = (event) => {
      if (event.key === "Escape" && activeRef.current) closePreview();
    };

    window.addEventListener("cv:card-open", onOtherOpen);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("cv:card-open", onOtherOpen);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKey);
      clearHoverTimer();
      clearCloseTimer();
      clearCollapseTimer();
    };
  }, [cardKey, closePreview]);

  useEffect(() => {
    if (!expanded) return undefined;
    const onDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        closePreview();
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [expanded, closePreview]);

  const handlePointerEnter = (event) => {
    if (event.pointerType !== "mouse") return;
    clearCloseTimer();
    if (activeRef.current) return;
    // Wait a moment before opening, so quick passes over a row do not flash
    // previews. Leaving the card cancels this timer.
    clearHoverTimer();
    hoverTimerRef.current = setTimeout(() => {
      hoverTimerRef.current = null;
      openPreview();
    }, HOVER_DELAY);
  };

  const handlePointerLeave = (event) => {
    if (event.pointerType !== "mouse") return;
    clearHoverTimer();
    scheduleClose();
  };

  const handlePointerDown = (event) => {
    pointerTypeRef.current = event.pointerType;
  };

  const handleClick = (event) => {
    const isTouch =
      pointerTypeRef.current !== "mouse" &&
      window.matchMedia("(hover: none)").matches;

    if (isTouch && !activeRef.current) {
      event.preventDefault();
      clearHoverTimer();
      openPreview();
    }
  };

  const handleCardFocus = (event) => {
    // Open for keyboard focus only. Touch focus must wait for the first tap.
    if (event.target.matches(":focus-visible")) {
      openPreview();
    }
  };

  const handleBlur = (event) => {
    if (!rootRef.current?.contains(event.relatedTarget)) {
      closePreview();
    }
  };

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

  const handleWatchlist = () => {
    toggle(watchlistItem);
  };

  const hasTrailer = Boolean(trailerKey && !trailerUnavailable);
  const showExpanded = expanded || closing;
  const isClosing = closing && !expanded;

  return (
    <div
      ref={rootRef}
      className={`${styles.shell}${expanded ? ` ${styles.shellExpanded}` : ""}${isClosing ? ` ${styles.shellClosing}` : ""}${compact ? ` ${styles.shellCompact}` : ""}${compact && active ? ` ${styles.shellActive}` : ""}`}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onBlur={handleBlur}
    >
      <div className={styles.posterView}>
        <Link
          href={href}
          className={`${styles.card}${compact && active ? ` ${styles.cardActive}` : ""}`}
          aria-label={`${title} details`}
          aria-hidden={expanded ? "true" : undefined}
          tabIndex={expanded ? -1 : undefined}
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          onFocus={handleCardFocus}
        >
          <span className={`${styles.posterWrap}${compact && active ? ` ${styles.posterWrapActive}` : ""}`}>
            {item.poster_path ? (
              <Image
                className={styles.poster}
                src={posterUrl(item.poster_path)}
                alt=""
                fill
                priority={priority}
                sizes="(max-width: 600px) 42vw, (max-width: 1100px) 24vw, 15vw"
              />
            ) : (
              <span className={styles.fallback}>{title}</span>
            )}

            {!compact && rating > 0 && (
              <span className={styles.rating}>
                <span className={styles.star} aria-hidden="true">
                  ★
                </span>
                {rating.toFixed(1)}
              </span>
            )}

            {compact && (
              <>
                <span className={styles.captionShade} aria-hidden="true" />
                <span className={styles.caption}>{title}</span>
              </>
            )}
          </span>

          {!compact && (
            <span className={styles.info}>
              <span className={styles.name}>{title}</span>
              <span className={styles.meta}>
                {[type === "tv" ? "TV Series" : "Film", year].filter(Boolean).join(" · ")}
              </span>
            </span>
          )}
        </Link>
      </div>

      {showExpanded && (
        <div
          className={`${styles.expandedView}${isClosing ? ` ${styles.expandedViewClosing}` : ""}`}
          role="group"
          aria-label={`${title} preview`}
          aria-hidden={isClosing ? "true" : undefined}
        >
          <div className={styles.videoArea}>
            {hasTrailer ? (
              <TrailerFrame
                videoKey={trailerKey}
                title={title}
                onFail={handleTrailerFail}
                onState={handlePlayerState}
                controlRef={controlRef}
              />
            ) : (
              <div className={styles.artwork}>
                {item.poster_path ? (
                  <Image
                    className={styles.artworkImg}
                    src={posterUrl(item.poster_path)}
                    alt=""
                    fill
                    sizes="480px"
                  />
                ) : (
                  <span className={styles.artworkFallback}>{title}</span>
                )}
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

            <button
              type="button"
              className={styles.close}
              onClick={closePreview}
              aria-label="Close preview"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
          </div>

          <div className={styles.panelBar}>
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

            <Link href={href} className={styles.panelTitle} onClick={closePreview}>
              {title}
            </Link>

            <button
              type="button"
              className={`${styles.watchBtn}${saved ? ` ${styles.watchSaved}` : ""}`}
              onClick={handleWatchlist}
              disabled={!watchlistReady}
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
      )}
    </div>
  );
}
