/* ------------------------------------------------------------------ */
/* CENTRAL STREAMING PROVIDER CONFIGURATION                           */
/*                                                                    */
/* This file is read on the server only. Never import it from a       */
/* client component, and never copy a key into client code.           */
/*                                                                    */
/* To connect an authorised streaming API:                            */
/*   1. Put the values in `.env.local` (see `.env.example`).          */
/*   2. Set STREAMING_PROVIDER=external.                              */
/*   3. If the API uses another request layout, change the paths and  */
/*      response fields below. Nothing else in CineVerse changes.     */
/* ------------------------------------------------------------------ */

function env(name, fallback = "") {
  const value = process.env[name];

  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/* Like env, but an empty value stays empty. Use this when a blank
   value turns a feature off. */
function optionalEnv(name, fallback = "") {
  const value = process.env[name];

  return typeof value === "string" ? value.trim() : fallback;
}

function authScheme() {
  const value = process.env.STREAMING_API_AUTH_SCHEME;

  if (typeof value !== "string") return "Bearer ";
  if (!value.trim()) return "";

  return value.endsWith(" ") ? value : `${value} `;
}

export const streamingConfig = {
  /* "none" keeps playback limited to free, cleared copies on the
     Internet Archive. "external" turns on the provider below. */
  provider: env("STREAMING_PROVIDER", "none").toLowerCase(),

  /* Shown in the player and in the "not available" messages. */
  name: env("STREAMING_PROVIDER_NAME", "Licensed streaming provider"),

  /* Base URL of the provider API, for example
     https://api.example.com/v1 — no trailing slash needed. */
  baseUrl: env("STREAMING_API_BASE_URL").replace(/\/+$/, ""),

  /* The API key. Server only. In video mode it is sent as a request
     header and never reaches the browser. In iframe mode the provider
     may need the key in the frame URL, which the browser can see. */
  apiKey: env("STREAMING_API_KEY"),
  authHeader: env("STREAMING_API_AUTH_HEADER", "Authorization"),
  authScheme: authScheme(),

  /* Request path per media type. {tmdbId}, {season} and {episode} are
     replaced with the TMDB values. */
  moviePath: env("STREAMING_MOVIE_PATH", "/movie/{tmdbId}"),
  tvPath: env(
    "STREAMING_TV_PATH",
    "/tv/{tmdbId}/season/{season}/episode/{episode}"
  ),

  /* Where the stream URL and its type sit in the JSON response.
     Dot notation works, for example "data.sources.0.url". */
  videoUrlField: env("STREAMING_VIDEO_URL_FIELD", "url"),
  streamTypeField: env("STREAMING_STREAM_TYPE_FIELD", "type"),

  /* Seconds to reuse one provider answer. Signed URLs may expire, so
     keep this short. */
  revalidate: Number(env("STREAMING_CACHE_SECONDS", "300")) || 300,

  /* Playback mode. "video" plays a media file or HLS stream in the
     custom player. "iframe" plays the provider's own HTML player page
     in an embedded frame. */
  playerType: env("STREAMING_PLAYER_TYPE", "video").toLowerCase(),

  /* Embed request paths. {tmdbId}, {season} and {episode} are replaced
     with the TMDB values. */
  embedMoviePath: env("STREAMING_EMBED_MOVIE_PATH", "/embed/movie/{tmdbId}"),
  embedTvPath: env(
    "STREAMING_EMBED_TV_PATH",
    "/embed/tv/{tmdbId}/{season}/{episode}"
  ),

  /* Query parameter that carries the key in an embed URL. Empty by
     default, so an embed provider that needs no key works without
     extra settings. Set it to "apikey" when the provider takes the key
     in the URL. */
  embedKeyParam: optionalEnv("STREAMING_EMBED_KEY_PARAM", ""),
};

export function isStreamingConfigured() {
  if (streamingConfig.provider !== "external") return false;
  if (!streamingConfig.baseUrl) return false;

  /* An embed provider without a key in the URL needs no API key. */
  if (streamingConfig.playerType === "iframe" && !streamingConfig.embedKeyParam) {
    return true;
  }

  return Boolean(streamingConfig.apiKey);
}

/* True when the provider is switched on and its own player page, not a
   media file, is the source. */
export function isEmbedMode() {
  return isStreamingConfigured() && streamingConfig.playerType === "iframe";
}
