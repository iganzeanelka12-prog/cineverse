"use client";

import { useState } from "react";
import styles from "./Subtitles.module.css";

const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "pt", name: "Portuguese" },
  { code: "ar", name: "Arabic" },
  { code: "it", name: "Italian" },
  { code: "ru", name: "Russian" },
  { code: "hi", name: "Hindi" },
  { code: "ko", name: "Korean" },
  { code: "ja", name: "Japanese" },
  { code: "zh", name: "Chinese" },
  { code: "tr", name: "Turkish" },
  { code: "sw", name: "Swahili" },
];

const IDLE = { status: "idle", items: [], configured: true };

export default function Subtitles({ tmdbId, mediaType = "movie", query, season, episode }) {
  const [language, setLanguage] = useState("en");
  const [state, setState] = useState(IDLE);

  const find = async () => {
    setState({ status: "loading", items: [], configured: true });

    try {
      const params = new URLSearchParams({ languages: language });

      if (tmdbId) {
        params.set("tmdbId", String(tmdbId));
        params.set("type", mediaType);
        if (season) params.set("season", String(season));
        if (episode) params.set("episode", String(episode));
      } else if (query) {
        params.set("query", query);
      }

      const response = await fetch(`/api/subtitles?${params.toString()}`);

      if (!response.ok) throw new Error("Subtitle search failed");

      const data = await response.json();

      setState({
        status: "done",
        items: data.subtitles || [],
        configured: data.configured !== false,
      });
    } catch {
      setState({ status: "error", items: [], configured: true });
    }
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.controls}>
        <label className={styles.label}>
          <span className={styles.labelText}>Language</span>
          <select
            className={styles.select}
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={styles.button}
          onClick={find}
          disabled={state.status === "loading"}
        >
          {state.status === "loading" ? "Searching…" : "Find subtitles"}
        </button>
      </div>

      {state.status === "loading" && (
        <p className={styles.status} role="status">
          Looking for {LANGUAGES.find((item) => item.code === language)?.name} subtitles…
        </p>
      )}

      {state.status === "error" && (
        <p className={styles.status}>
          Subtitle search is unavailable right now. Please try again in a moment.
        </p>
      )}

      {state.status === "done" && !state.configured && (
        <p className={styles.status}>
          Subtitles are not available right now. Please try again later.
        </p>
      )}

      {state.status === "done" && state.configured && state.items.length === 0 && (
        <p className={styles.status}>
          No subtitles were found for this title in that language. Try another
          language.
        </p>
      )}

      {state.items.length > 0 && (
        <ul className={styles.list}>
          {state.items.map((item) => (
            <li className={styles.item} key={item.id}>
              <span className={styles.language}>{item.languageName}</span>

              <span className={styles.release} title={item.release}>
                {item.release}
                {item.hearingImpaired && (
                  <span className={styles.tag}>Hearing impaired</span>
                )}
              </span>

              <span className={styles.stats}>
                {item.downloads > 0 && `${item.downloads.toLocaleString()} downloads`}
                {item.rating > 0 && ` · ★ ${item.rating.toFixed(1)}`}
              </span>

              <a
                className={styles.link}
                href={item.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                Open
              </a>
            </li>
          ))}
        </ul>
      )}

      {state.items.length > 0 && (
        <p className={styles.note}>
          Subtitles open on OpenSubtitles. Sign in there for your own free daily
          download allowance. CineVerse does not host subtitle files.
        </p>
      )}
    </div>
  );
}
