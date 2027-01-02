"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  markWatched,
  progressKey,
  removeProgressEntry,
  saveProgressEntry,
} from "@/lib/progress";
import styles from "./EmbedPlayer.module.css";

/* The frame gives no reliable error event, so a load timeout is the only
   signal that the player did not open. */
const LOAD_TIMEOUT_MS = 20000;
const SAVE_INTERVAL_MS = 5000;

function fullscreenElement() {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

function frameOrigin(src) {
  try {
    return new URL(src).origin;
  } catch {
    return null;
  }
}

/* Providers send playback events in different shapes. Accept the common
   ones, and ignore anything else. */
function readUpdate(data) {
  if (!data || typeof data !== "object") return null;

  if (data.ended === true || data.event === "ended" || data.type === "ended") {
    return { ended: true };
  }

  const duration = Number(data.duration);
  const position = Number(
    data.currentTime ?? data.position ?? data.time ?? NaN
  );
  const ratio = Number(data.progress ?? data.percent ?? NaN);

  if (Number.isFinite(position) && position >= 0) {
    return { position, duration: Number.isFinite(duration) ? duration : 0 };
  }

  if (Number.isFinite(ratio) && ratio >= 0 && Number.isFinite(duration)) {
    return {
      position: ratio <= 1 ? ratio * duration : (ratio / 100) * duration,
      duration,
    };
  }

  return null;
}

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

export default function EmbedPlayer({
  src,
  title,
  poster = null,
  meta = null,
  onProgress = null,
  autoPlay = false,
}) {
  const lastSave = useRef(0);
  const nearEndDispatchedRef = useRef(false);
  const stageRef = useRef(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  /* iPhone Safari cannot put a page element in fullscreen. A fixed layer
     fills the screen instead, so the button still works on iPhone. */
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const isFullscreen = fullscreen || pseudoFullscreen;

  /* Credits timing is not supplied by the provider, so a configurable
     lead time before the end of the episode is used. */
  const CREDITS_LEAD_SECONDS = 90;
  const [frame, setFrame] = useState({ key: "", loaded: false, failed: false });

  const origin = useMemo(() => frameOrigin(src), [src]);
  const sourceKey = `${src}|${reloadToken}`;

  useEffect(() => {
    nearEndDispatchedRef.current = false;
  }, [src]);

  /* State belongs to one source. A new source or a retry starts fresh
     without an extra render. */
  const loaded = frame.key === sourceKey && frame.loaded;
  const failed = frame.key === sourceKey && frame.failed;

  useEffect(() => {
    const timer = setTimeout(() => {
      setFrame((current) =>
        current.key === sourceKey && current.loaded
          ? current
          : { key: sourceKey, loaded: false, failed: true }
      );
    }, LOAD_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [sourceKey]);

  /* Progress is saved only when the provider sends it from its own
     origin. A frame cannot be read directly. */
  useEffect(() => {
    if (!meta || !origin) return undefined;

    const key = progressKey(meta);

    if (!key) return undefined;

    const onMessage = (event) => {
      if (event.origin !== origin) return;

      const update = readUpdate(event.data);

      if (!update) return;

      if (update.ended) {
        markWatched(meta);
        removeProgressEntry(key);
        window.dispatchEvent(new CustomEvent("cv:episode-ended"));
        return;
      }

      /* Near the end of a TV episode, signal that credits have begun. */
      if (meta?.mediaType === "tv") {
        const duration = Number(update.duration) || 0;
        const position = Number(update.position) || 0;
        if (duration > CREDITS_LEAD_SECONDS * 2 && position > 30) {
          const remaining = duration - position;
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
      }

      if (onProgress) {
        onProgress(update);
        return;
      }

      const now = Date.now();

      if (now - lastSave.current < SAVE_INTERVAL_MS) return;

      lastSave.current = now;
      saveProgressEntry(meta, update.position, update.duration);
    };

    window.addEventListener("message", onMessage);

    return () => window.removeEventListener("message", onMessage);
  }, [meta, origin, onProgress]);

  /* Track fullscreen state across browsers. The browser exits fullscreen
     on ESC by itself; this keeps the button icon in sync. */
  useEffect(() => {
    const sync = () => {
      setFullscreen(fullscreenElement() === stageRef.current);
    };

    const events = [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange",
    ];

    events.forEach((event) => document.addEventListener(event, sync));
    sync();

    return () => {
      events.forEach((event) => document.removeEventListener(event, sync));
    };
  }, []);

  /* Keep ESC handling explicit, but only act while fullscreen is active. */
  useEffect(() => {
    if (!isFullscreen) return undefined;

    const onKey = (event) => {
      if (event.key !== "Escape") return;

      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const stage = stageRef.current;
      if (!stage) return;

      if (pseudoFullscreen) {
        setPseudoFullscreen(false);
        return;
      }

      if (fullscreenElement() !== stage) return;

      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen, pseudoFullscreen]);

  /* The fixed layer covers the page, so stop the page behind it from
     scrolling while it is active. */
  useEffect(() => {
    if (!pseudoFullscreen) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previous;
    };
  }, [pseudoFullscreen]);

  /* Stay synchronous inside the tap or click gesture so the browser
     grants fullscreen on mobile. */
  const toggleFullscreen = () => {
    const stage = stageRef.current;
    if (!stage) return;

    const current = fullscreenElement();

    if (current === stage) {
      try {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      } catch {
        /* Fullscreen was already closed. */
      }
      return;
    }

    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }

    const request =
      stage.requestFullscreen ||
      stage.webkitRequestFullscreen ||
      stage.mozRequestFullScreen ||
      stage.msRequestFullscreen;

    if (!request) {
      setPseudoFullscreen(true);
      return;
    }

    try {
      const result = request.call(stage);

      if (result && typeof result.catch === "function") {
        result.catch(() => setPseudoFullscreen(true));
      }
    } catch {
      setPseudoFullscreen(true);
    }
  };

  const retry = useCallback(() => setReloadToken((value) => value + 1), []);

  return (
    <div
      className={`${styles.stage} ${pseudoFullscreen ? styles.pseudoFullscreen : ""}`}
      ref={stageRef}
    >
      {poster && (
        <img
          className={`${styles.poster} ${loaded ? styles.posterHidden : ""}`}
          src={poster}
          alt=""
        />
      )}

      <iframe
        key={sourceKey}
        className={styles.frame}
        src={src}
        title={`${title} player`}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
        webkitallowfullscreen="true"
        mozallowfullscreen="true"
        referrerPolicy="origin-when-cross-origin"
        onLoad={() => setFrame({ key: sourceKey, loaded: true, failed: false })}
      />

      <button
        type="button"
        className={styles.fullscreenButton}
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        aria-pressed={isFullscreen}
      >
        {isFullscreen ? <ShrinkIcon /> : <ExpandIcon />}
      </button>

      {failed && (
        <div className={styles.error}>
          <p className={styles.errorTitle}>The player did not load</p>
          <p className={styles.errorText}>
            The provider may be busy, offline or blocked in your country. Try
            again in a moment.
          </p>
          <button type="button" className={styles.retry} onClick={retry}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
