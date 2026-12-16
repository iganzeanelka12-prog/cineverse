/* ------------------------------------------------------------------ */
/* Playback resolution. Server only.                                  */
/*                                                                    */
/* Every stream URL is resolved here, on the server, and the player    */
/* receives only the finished URL. The API key never reaches the       */
/* browser.                                                           */
/* ------------------------------------------------------------------ */

import { findFreeCopy } from "@/lib/archive";
import {
  isEmbedMode,
  isStreamingConfigured,
  streamingConfig,
} from "./config";

function fillPath(template, values) {
  return template.replace(/\{(tmdbId|season|episode)\}/g, (match, name) =>
    encodeURIComponent(String(values[name] ?? ""))
  );
}

function readField(value, path) {
  if (!path) return undefined;

  return path.split(".").reduce((current, part) => {
    if (current === null || current === undefined) return undefined;

    return current[part];
  }, value);
}

function normaliseType(value) {
  return /mpegurl|hls|m3u8/i.test(String(value || "")) ? "hls" : "mp4";
}

/* Build the provider's own player page URL, for example
   https://provider.example/embed/movie/3085?apikey=…
   The server builds it; the page only receives the finished URL.
   Only https is accepted. No blank or fake URL. */
function buildEmbedUrl({ mediaType, tmdbId, season, episode }) {
  const template =
    mediaType === "tv"
      ? streamingConfig.embedTvPath
      : streamingConfig.embedMoviePath;
  const path = fillPath(template, { tmdbId, season, episode });
  const endpoint = `${streamingConfig.baseUrl}${
    path.startsWith("/") ? path : `/${path}`
  }`;

  let url;

  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;

  if (streamingConfig.embedKeyParam) {
    if (!streamingConfig.apiKey) return null;

    url.searchParams.set(streamingConfig.embedKeyParam, streamingConfig.apiKey);
  }

  return {
    kind: "iframe",
    url: url.toString(),
    type: "iframe",
    source: "provider",
    provider: streamingConfig.name,
    fallbackUrl: null,
    note: null,
    noteUrl: null,
  };
}

/* Ask the configured provider for one stream. Throws only on a real
   transport error; a missing or invalid URL returns null. */
async function fetchProviderStream({ mediaType, tmdbId, season, episode }) {
  const template =
    mediaType === "tv" ? streamingConfig.tvPath : streamingConfig.moviePath;
  const path = fillPath(template, { tmdbId, season, episode });
  const endpoint = `${streamingConfig.baseUrl}${
    path.startsWith("/") ? path : `/${path}`
  }`;

  const headers = { accept: "application/json" };

  if (streamingConfig.apiKey) {
    headers[streamingConfig.authHeader] =
      `${streamingConfig.authScheme}${streamingConfig.apiKey}`;
  }

  const response = await fetch(endpoint, {
    headers,
    next: { revalidate: streamingConfig.revalidate },
  });

  if (!response.ok) {
    throw new Error(`Provider answered ${response.status}`);
  }

  const data = await response.json();
  const url = readField(data, streamingConfig.videoUrlField);
  const type = readField(data, streamingConfig.streamTypeField);

  /* Only a real https stream is accepted. No blank, fake or local URL. */
  if (typeof url !== "string" || !/^https:\/\//i.test(url)) return null;

  return {
    kind: "media",
    url,
    type: normaliseType(type || url),
    source: "provider",
    provider: streamingConfig.name,
    fallbackUrl: null,
    note: null,
    noteUrl: null,
  };
}

/* A movie: the licensed provider first, then a free copy with cleared
   rights on the Internet Archive. */
export async function getMovieStream({ tmdbId, title, year }) {
  if (isEmbedMode()) {
    const embed = buildEmbedUrl({ mediaType: "movie", tmdbId });

    if (embed) return embed;

    /* A bad embed setting must not hide the free copy below. */
    console.error("Embed player: the embed URL is not valid https.");
  }

  if (isStreamingConfigured() && !isEmbedMode()) {
    try {
      const stream = await fetchProviderStream({
        mediaType: "movie",
        tmdbId,
      });

      if (stream) return stream;
    } catch (error) {
      console.error("Streaming provider error:", error.message);
    }
  }

  const copy = await findFreeCopy({ title, year }).catch(() => null);

  if (!copy) return null;

  return {
    kind: "media",
    url: copy.videoUrl,
    type: "mp4",
    source: "archive",
    provider: "Internet Archive",
    fallbackUrl: copy.itemUrl,
    note: "Full film from the Internet Archive, which offers it under a public-domain or Creative Commons licence.",
    noteUrl: copy.itemUrl,
  };
}

/* An episode: the licensed provider only. No free source confirms the
   rights for TV episodes, so none is used. */
export async function getEpisodeStream({ tmdbId, season, episode }) {
  if (isEmbedMode()) {
    return buildEmbedUrl({ mediaType: "tv", tmdbId, season, episode });
  }

  if (!isStreamingConfigured()) return null;

  try {
    return await fetchProviderStream({
      mediaType: "tv",
      tmdbId,
      season,
      episode,
    });
  } catch (error) {
    console.error("Streaming provider error:", error.message);
    return null;
  }
}

export function getPlaybackStatus() {
  return {
    configured: isStreamingConfigured(),
    provider: streamingConfig.provider,
    name: streamingConfig.name,
    mode: isEmbedMode() ? "iframe" : "video",
  };
}
