"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  progressKey,
  removeProgressEntry,
  saveProgressEntry,
} from "@/lib/progress";
import styles from "./EmbedPlayer.module.css";

/* The frame gives no reliable error event, so a load timeout is the only
   signal that the player did not open. */
const LOAD_TIMEOUT_MS = 20000;
const SAVE_INTERVAL_MS = 5000;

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

export default function EmbedPlayer({
  src,
  title,
  poster = null,
  meta = null,
  onProgress = null,
}) {
  const lastSave = useRef(0);
  const [reloadToken, setReloadToken] = useState(0);
  const [frame, setFrame] = useState({ key: "", loaded: false, failed: false });

  const origin = useMemo(() => frameOrigin(src), [src]);
  const sourceKey = `${src}|${reloadToken}`;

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
        removeProgressEntry(key);
        return;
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

  const retry = useCallback(() => setReloadToken((value) => value + 1), []);

  return (
    <div className={styles.stage}>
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
        loading="lazy"
        referrerPolicy="origin-when-cross-origin"
        onLoad={() => setFrame({ key: sourceKey, loaded: true, failed: false })}
      />

      {!loaded && !failed && (
        <div className={styles.loading} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <p className={styles.loadingText}>Loading player…</p>
        </div>
      )}

      {failed && (
        <div className={styles.error}>
          <p className={styles.errorTitle}>The player did not load</p>
          <p className={styles.errorText}>
            The provider may be busy, offline or blocked in your country. Try
            again, or check Where to Watch on the details page.
          </p>
          <button type="button" className={styles.retry} onClick={retry}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
