"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  markWatched,
  progressKey,
  readProgressEntry,
  removeProgressEntry,
  saveProgressEntry,
} from "@/lib/progress";
import styles from "./VideoPlayer.module.css";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function fullscreenElement() {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

/* iPhone Safari has no element fullscreen. Only the video element can go
   fullscreen, and the call must run directly inside the tap gesture. */
function needsVideoFullscreen() {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPod/.test(navigator.userAgent || "");
}

function clock(value) {
  if (!Number.isFinite(value) || value < 0) return "0:00";

  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;
  }

  return `${minutes}:${seconds}`;
}

const PlayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4.5v15l13-7.5z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
  </svg>
);

const BackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

const ForwardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 11-9-9 9 9 0 016.4 2.6L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);

const VolumeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4 9h3l5-4v14l-5-4H4z" />
    <path d="M16 8.5a5 5 0 010 7M18.5 6a8 8 0 010 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const MuteIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4 9h3l5-4v14l-5-4H4z" />
    <path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const ExpandIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

const ShrinkIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </svg>
);

export default function VideoPlayer({
  id,
  src,
  poster,
  title,
  fallbackUrl,
  fallbackLabel = "Open the source",
  meta = null,
  streamType = "auto",
  autoPlay = false,
}) {
  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const barRef = useRef(null);
  const hlsRef = useRef(null);
  const hideTimer = useRef(null);
  const lastSaved = useRef(0);
  const seeking = useRef(false);
  const [reloadToken, setReloadToken] = useState(0);

  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState(false);
  const [resumeAt, setResumeAt] = useState(null);

  /* Without meta, an Archive film keeps its own key. */
  const entry = meta ? { ...meta, id } : { mediaType: "archive", id };
  const storageKey = progressKey(entry);
  const metaRef = useRef(entry);
  const lastKnownRef = useRef({ time: 0, duration: 0, ended: false });
  const nearEndDispatchedRef = useRef(false);

  /* Credits timing is not supplied by the provider, so we use a
     configurable lead time before the end of the episode. */
  const CREDITS_LEAD_SECONDS = 90;

  useEffect(() => {
    metaRef.current = entry;
  });

  /* Save the last known position when the page is hidden or the player
     closes. This catches pauses and fast exits that the interval misses. */
  useEffect(() => {
    const flush = () => {
      const savedMeta = metaRef.current;
      const known = lastKnownRef.current;
      if (!savedMeta || !progressKey(savedMeta)) return;
      if (known.ended) return;
      if (!Number.isFinite(known.time) || known.time <= 0) return;
      if (!Number.isFinite(known.duration) || known.duration <= 0) return;
      saveProgressEntry(savedMeta, known.time, known.duration);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, []);

  const scheduleHide = useCallback(() => {
    setControls(true);
    clearTimeout(hideTimer.current);

    hideTimer.current = setTimeout(() => {
      const video = videoRef.current;

      if (video && !video.paused) setControls(false);
    }, 2800);
  }, []);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  /* Track fullscreen state across browsers, including the prefixed
     APIs and iOS native video fullscreen. */
  useEffect(() => {
    const sync = () => {
      const element = fullscreenElement();

      if (element) {
        setFullscreen(element === stageRef.current || element === videoRef.current);
        return;
      }

      const video = videoRef.current;
      setFullscreen(Boolean(video && video.webkitDisplayingFullscreen));
    };

    const events = [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange",
    ];

    events.forEach((event) => document.addEventListener(event, sync));

    const video = videoRef.current;

    if (video) {
      video.addEventListener("webkitbeginfullscreen", sync);
      video.addEventListener("webkitendfullscreen", sync);
    }

    sync();

    return () => {
      events.forEach((event) => document.removeEventListener(event, sync));

      if (video) {
        video.removeEventListener("webkitbeginfullscreen", sync);
        video.removeEventListener("webkitendfullscreen", sync);
      }
    };
  }, []);

  /* Exit fullscreen on ESC without disturbing other keyboard controls. */
  useEffect(() => {
    if (!fullscreen) return undefined;

    const onKey = (event) => {
      if (event.key !== "Escape") return;

      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const stage = stageRef.current;
      const video = videoRef.current;
      const current = fullscreenElement();

      if (current === stage) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      } else if (video?.webkitDisplayingFullscreen) {
        /* Preserve native iOS video fullscreen exit behaviour. */
        video.webkitExitFullscreen?.();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  /* Attach the source. HLS needs hls.js in browsers that cannot play it
     natively, which is most desktop browsers. */
  useEffect(() => {
    const video = videoRef.current;

    if (!video || !src) return undefined;

    setError(false);
    setSlow(false);
    setStarted(false);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setBuffered(0);
    setResumeAt(null);
    lastSaved.current = 0;
    lastKnownRef.current = { time: 0, duration: 0, ended: false };
    nearEndDispatchedRef.current = false;

    const isHls = streamType === "hls" || /\.m3u8(\?|#|$)/i.test(src);

    if (!isHls || video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      video.load();
      return undefined;
    }

    let cancelled = false;

    import("hls.js")
      .then(({ default: Hls }) => {
        if (cancelled) return;

        if (!Hls.isSupported()) {
          setError(true);
          return;
        }

        const hls = new Hls();
        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (event, data) => {
          if (!data?.fatal) return;

          setError(true);
          setSlow(false);
          hls.destroy();
          hlsRef.current = null;
        });
      })
      .catch(() => setError(true));

    return () => {
      cancelled = true;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [src, streamType, reloadToken]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;

    if (!video) return;

    if (video.paused) {
      video.play().catch(() => setError(true));
    } else {
      video.pause();
    }
  }, []);

  const skip = (seconds) => {
    const video = videoRef.current;

    if (!video) return;

    video.currentTime = Math.min(
      Math.max(video.currentTime + seconds, 0),
      video.duration || 0
    );
    setCurrent(video.currentTime);
    lastKnownRef.current = {
      time: video.currentTime,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      ended: false,
    };
  };

  /* Keep the call synchronous inside the tap or click gesture. An await
     before the iOS video fallback would cancel the gesture permission. */
  const toggleFullscreen = useCallback(() => {
    const stage = stageRef.current;
    const video = videoRef.current;

    if (!stage) return;

    const current = fullscreenElement();

    if (current || video?.webkitDisplayingFullscreen) {
      try {
        if (current === stage && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (current === stage && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (current === stage && document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (current === stage && document.msExitFullscreen) {
          document.msExitFullscreen();
        }

        if (video?.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
          video.webkitExitFullscreen();
        }
      } catch {
        /* fullscreen is not available */
      }
      return;
    }

    if (needsVideoFullscreen() && video?.webkitEnterFullscreen) {
      try {
        video.webkitEnterFullscreen();
        return;
      } catch {
        /* fall through to element fullscreen */
      }
    }

    const request =
      stage.requestFullscreen ||
      stage.webkitRequestFullscreen ||
      stage.mozRequestFullScreen ||
      stage.msRequestFullscreen;

    if (request) {
      try {
        const result = request.call(stage);

        if (result && typeof result.catch === "function") {
          result.catch(() => {
            /* Element fullscreen was refused; try the media element. */
            try {
              video?.webkitEnterFullscreen?.();
            } catch {
              /* fullscreen is not available */
            }
          });
        }
        return;
      } catch {
        /* fall through to the media element */
      }
    }

    try {
      video?.webkitEnterFullscreen?.();
    } catch {
      /* fullscreen is not available */
    }
  }, []);

  const rememberPosition = (video, force = false) => {
    if (!storageKey) return;

    const total = Number(video.duration);
    if (!Number.isFinite(total) || total <= 0 || video.ended) return;

    const now = Date.now();

    if (!force && now - lastSaved.current < 5000) return;

    lastSaved.current = now;
    lastKnownRef.current = {
      time: video.currentTime,
      duration: total,
      ended: false,
    };
    saveProgressEntry(entry, video.currentTime, total);
  };

  /* A new source or a retry starts from a clean state. */
  const retry = () => {
    setError(false);
    setSlow(true);
    setReloadToken((value) => value + 1);

    window.setTimeout(() => {
      videoRef.current?.play().catch(() => {});
    }, 500);
  };

  const onLoadedMetadata = () => {
    const video = videoRef.current;

    if (!video) return;

    const total = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(total);
    lastKnownRef.current = {
      time: video.currentTime || 0,
      duration: total,
      ended: false,
    };

    const saved = readProgressEntry(storageKey);

    if (saved && saved.position > 5 && total > 0 && saved.position < total - 20) {
      video.currentTime = saved.position;
      setCurrent(saved.position);
      setResumeAt(saved.position);
      lastKnownRef.current = {
        time: saved.position,
        duration: total,
        ended: false,
      };
    }

    if (autoPlay) {
      video.play().catch(() => {});
    }
  };

  const startOver = () => {
    const video = videoRef.current;

    if (!video) return;

    video.currentTime = 0;
    setCurrent(0);
    setResumeAt(null);
    lastKnownRef.current = {
      time: 0,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      ended: false,
    };
    removeProgressEntry(storageKey);
  };

  const seekTo = (clientX) => {
    const bar = barRef.current;
    const video = videoRef.current;

    if (!bar || !video || !video.duration) return;

    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    const time = ratio * video.duration;

    video.currentTime = time;
    setCurrent(time);
    lastKnownRef.current = {
      time,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      ended: false,
    };

    if (video.paused && storageKey) {
      lastSaved.current = Date.now();
      saveProgressEntry(entry, time, video.duration);
    }
  };

  const onBarPointerDown = (event) => {
    seeking.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    seekTo(event.clientX);
    scheduleHide();
  };

  const onBarPointerMove = (event) => {
    if (seeking.current) seekTo(event.clientX);
  };

  const onBarPointerUp = (event) => {
    seeking.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const onBarKeyDown = (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      skip(event.key === "ArrowRight" ? 5 : -5);
    }
  };

  const onKeyDown = (event) => {
    const tag = event.target.tagName;

    if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") return;

    switch (event.key) {
      case " ":
      case "k":
        event.preventDefault();
        togglePlay();
        break;
      case "ArrowLeft":
        event.preventDefault();
        skip(-10);
        break;
      case "ArrowRight":
        event.preventDefault();
        skip(10);
        break;
      case "ArrowUp": {
        event.preventDefault();
        const video = videoRef.current;
        if (video) video.volume = Math.min(1, video.volume + 0.1);
        break;
      }
      case "ArrowDown": {
        event.preventDefault();
        const video = videoRef.current;
        if (video) video.volume = Math.max(0, video.volume - 0.1);
        break;
      }
      case "m": {
        const video = videoRef.current;
        if (video) video.muted = !video.muted;
        break;
      }
      case "f":
        toggleFullscreen();
        break;
      default:
        break;
    }

    scheduleHide();
  };

  const changeSpeed = (value) => {
    const video = videoRef.current;

    if (video) video.playbackRate = value;

    setSpeed(value);
    setSpeedOpen(false);
  };

  const playedPercent = duration > 0 ? (current / duration) * 100 : 0;
  const bufferedPercent =
    duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;
  const showBar = controls || !playing || error || speedOpen;

  return (
    <div
      className={`${styles.stage} ${showBar ? "" : styles.idle}`}
      ref={stageRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={scheduleHide}
      onMouseMove={scheduleHide}
      onMouseLeave={() => {
        if (playing) setControls(false);
      }}
      aria-label={`${title} video player`}
    >
              <video
        ref={videoRef}
        className={styles.video}
        poster={poster}
        preload="metadata"
        playsInline
        autoPlay={autoPlay}
        onClick={togglePlay}
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          lastKnownRef.current.ended = false;
          scheduleHide();
        }}
        onPause={(event) => {
          setPlaying(false);
          setControls(true);
          rememberPosition(event.currentTarget, true);
        }}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          setCurrent(video.currentTime);
          lastKnownRef.current = {
            time: video.currentTime,
            duration: Number.isFinite(video.duration) ? video.duration : 0,
            ended: false,
          };

          /* Near the end of a TV episode, signal that credits have begun.
             The provider does not supply credits timestamps, so this uses
             a configurable lead time before the end. */
          const total = Number.isFinite(video.duration) ? video.duration : 0;
          if (
            metaRef.current?.mediaType === "tv" &&
            total > CREDITS_LEAD_SECONDS * 2 &&
            video.currentTime > 30
          ) {
            const remaining = total - video.currentTime;
            if (
              remaining <= CREDITS_LEAD_SECONDS &&
              remaining > 0 &&
              !nearEndDispatchedRef.current
            ) {
              nearEndDispatchedRef.current = true;
              window.dispatchEvent(new CustomEvent("cv:episode-near-end"));
            }
            if (remaining > CREDITS_LEAD_SECONDS + 10) {
              nearEndDispatchedRef.current = false;
            }
          }

          if (video.buffered.length > 0) {
            setBuffered(video.buffered.end(video.buffered.length - 1));
          }

          rememberPosition(video);
        }}
        onLoadedMetadata={onLoadedMetadata}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onProgress={(event) => {
          const video = event.currentTarget;

          if (video.buffered.length > 0) {
            setBuffered(video.buffered.end(video.buffered.length - 1));
          }
        }}
        onWaiting={() => setSlow(true)}
        onPlaying={() => setSlow(false)}
        onCanPlay={() => setSlow(false)}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume);
          setMuted(event.currentTarget.muted);
        }}
        onEnded={() => {
          setPlaying(false);
          setControls(true);
          lastKnownRef.current = { time: 0, duration: 0, ended: true };

          markWatched(entry);
          removeProgressEntry(storageKey);
          window.dispatchEvent(new CustomEvent("cv:episode-ended"));
        }}
        onError={() => {
          setError(true);
          setSlow(false);
        }}
      >
        Sorry, your browser cannot play this video.
      </video>

      {!started && !error && (
        <button
          type="button"
          className={styles.bigPlay}
          onClick={togglePlay}
          aria-label={`Play ${title}`}
        >
          <PlayIcon />
        </button>
      )}

      {slow && !error && <span className={styles.spinner} aria-hidden="true" />}

      {resumeAt !== null && !error && (
        <div className={styles.resume} role="status">
          <span>Resumed from {clock(resumeAt)}</span>
          <button type="button" onClick={startOver}>
            Start over
          </button>
        </div>
      )}

      {error && (
        <div className={styles.error}>
          <p className={styles.errorTitle}>This video could not be played</p>
          <p className={styles.errorText}>
            The source may be busy, offline or blocked in your country. Try
            again, or open the video at the source.
          </p>
          <div className={styles.errorActions}>
            <button type="button" className={styles.retry} onClick={retry}>
              Try again
            </button>
            {fallbackUrl && (
              <a
                className={styles.errorLink}
                href={fallbackUrl}
                target="_blank"
                rel="noreferrer noopener"
              >
                {fallbackLabel}
              </a>
            )}
          </div>
        </div>
      )}

      {!error && (
        <div className={`${styles.bar} ${showBar ? styles.shown : styles.hiddenBar}`}>
          <div
            className={styles.timeline}
            ref={barRef}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(current)}
            aria-valuetext={`${clock(current)} of ${clock(duration)}`}
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerUp}
            onPointerCancel={onBarPointerUp}
            onKeyDown={onBarKeyDown}
          >
            <span className={styles.track} />
            <span className={styles.buffered} style={{ width: `${bufferedPercent}%` }} />
            <span className={styles.played} style={{ width: `${playedPercent}%` }} />
            <span className={styles.knob} style={{ left: `${playedPercent}%` }} />
          </div>

          <div className={styles.row}>
            <button
              type="button"
              className={styles.button}
              onClick={togglePlay}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>

            <button
              type="button"
              className={styles.button}
              onClick={() => skip(-10)}
              aria-label="Back 10 seconds"
            >
              <BackIcon />
            </button>

            <button
              type="button"
              className={styles.button}
              onClick={() => skip(10)}
              aria-label="Forward 10 seconds"
            >
              <ForwardIcon />
            </button>

            <div className={styles.volume}>
              <button
                type="button"
                className={styles.button}
                onClick={() => {
                  const video = videoRef.current;
                  if (video) video.muted = !video.muted;
                }}
                aria-label={muted ? "Unmute" : "Mute"}
              >
                {muted || volume === 0 ? <MuteIcon /> : <VolumeIcon />}
              </button>

              <input
                className={styles.volumeSlider}
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={muted ? 0 : volume}
                onChange={(event) => {
                  const video = videoRef.current;

                  if (!video) return;

                  video.muted = false;
                  video.volume = Number(event.target.value);
                }}
                aria-label="Volume"
              />
            </div>

            <span className={styles.time}>
              {clock(current)} / {clock(duration)}
            </span>

            <span className={styles.spacer} />

            <div className={styles.speed}>
              <button
                type="button"
                className={`${styles.button} ${styles.speedButton}`}
                onClick={() => setSpeedOpen((open) => !open)}
                aria-expanded={speedOpen}
                aria-label="Playback speed"
              >
                {speed}×
              </button>

              {speedOpen && (
                <ul className={styles.speedMenu}>
                  {SPEEDS.map((value) => (
                    <li key={value}>
                      <button
                        type="button"
                        className={`${styles.speedItem} ${value === speed ? styles.speedActive : ""}`}
                        onClick={() => changeSpeed(value)}
                      >
                        {value}×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              className={styles.button}
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {fullscreen ? <ShrinkIcon /> : <ExpandIcon />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
