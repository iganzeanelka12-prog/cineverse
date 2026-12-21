"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import styles from "./UpNextOverlay.module.css";

const AUTOPLAY_KEY = "cineverse:autoplay-next-episode";
const COUNTDOWN_SECONDS = 10;

function readAutoplay() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(AUTOPLAY_KEY) === "1";
  } catch {
    return false;
  }
}

function writeAutoplay(value) {
  try {
    window.localStorage.setItem(AUTOPLAY_KEY, value ? "1" : "0");
  } catch {
    /* storage may be blocked */
  }
}

function nextHrefWithAutoplay(href) {
  if (!href) return href;
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}autoplay=1`;
}

export default function UpNextOverlay({ next }) {
  const [visible, setVisible] = useState(false);
  const [autoplay, setAutoplay] = useState(() => readAutoplay());
  const [remaining, setRemaining] = useState(COUNTDOWN_SECONDS);
  const timerRef = useRef(null);
  const countdownRef = useRef(null);
  const shownRef = useRef(false);

  useEffect(() => {
    shownRef.current = false;
    const timer = window.setTimeout(() => setVisible(false), 0);
    return () => window.clearTimeout(timer);
  }, [next?.href]);

  useEffect(() => {
    const trigger = () => {
      if (!next?.href || shownRef.current) return;
      shownRef.current = true;
      setVisible(true);
      setRemaining(COUNTDOWN_SECONDS);
    };

    window.addEventListener("cv:episode-ended", trigger);
    window.addEventListener("cv:episode-near-end", trigger);
    return () => {
      window.removeEventListener("cv:episode-ended", trigger);
      window.removeEventListener("cv:episode-near-end", trigger);
    };
  }, [next?.href]);

  useEffect(() => {
    if (!visible || !autoplay || !next?.href) return undefined;

    countdownRef.current = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          window.clearInterval(countdownRef.current);
          countdownRef.current = null;
          window.location.href = nextHrefWithAutoplay(next.href);
          return 0;
        }
        return value - 1;
      });
    }, 1000);

    return () => {
      if (countdownRef.current) {
        window.clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
    };
  }, [visible, autoplay, next?.href]);

  const close = () => {
    setVisible(false);
    shownRef.current = false;
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  };

  const toggleAutoplay = () => {
    setAutoplay((value) => {
      const nextValue = !value;
      writeAutoplay(nextValue);
      return nextValue;
    });
  };

  if (!next?.href || !visible) return null;

  return (
    <div className={styles.overlay} role="dialog" aria-label="Up next">
      <div className={styles.card}>
        <p className={styles.kicker}>Up next</p>
        {next.still && (
          <img className={styles.thumb} src={next.still} alt="" />
        )}
        <p className={styles.title}>{next.title}</p>
        <p className={styles.meta}>{next.label}</p>

        {autoplay && (
          <p className={styles.countdown}>
            Playing next in {remaining}s
          </p>
        )}

        <div className={styles.actions}>
          <Link href={nextHrefWithAutoplay(next.href)} className={styles.play} onClick={close}>
            Play next
          </Link>
          <button type="button" className={styles.cancel} onClick={close}>
            Cancel
          </button>
        </div>

        <label className={styles.autoplay}>
          <input
            type="checkbox"
            checked={autoplay}
            onChange={toggleAutoplay}
          />
          <span>Autoplay next episode</span>
        </label>
      </div>
    </div>
  );
}