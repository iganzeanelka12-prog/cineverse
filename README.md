# CineVerse

A Next.js movie and TV discovery site with playback, watchlists and trailers. All data comes from TMDB, plus the Internet Archive for some older
movies with cleared rights.

## Environment

Create `.env.local` in this folder and set these values:

| Variable | Needed for |
| --- | --- |
| `TMDB_ACCESS_TOKEN` | Movies, shows, search, trailers and recommendations |
| `STREAMING_PROVIDER` | Optional. Set to `external` to turn on the licensed provider |
| `STREAMING_PROVIDER_NAME` | Optional. Name shown in player messages |
| `STREAMING_API_BASE_URL` | Provider API base URL, e.g. `https://api.example.com/v1` |
| `STREAMING_API_KEY` | Provider API key. Server only |
| `STREAMING_API_AUTH_HEADER` | Optional. Header name. Default `Authorization` |
| `STREAMING_API_AUTH_SCHEME` | Optional. Header prefix. Default `Bearer` |
| `STREAMING_MOVIE_PATH` | Optional. Default `/movie/{tmdbId}` |
| `STREAMING_TV_PATH` | Optional. Default `/tv/{tmdbId}/season/{season}/episode/{episode}` |
| `STREAMING_VIDEO_URL_FIELD` | Optional. Field with the stream URL. Default `url` |
| `STREAMING_STREAM_TYPE_FIELD` | Optional. Field with the stream type. Default `type` |
| `STREAMING_CACHE_SECONDS` | Optional. Seconds to reuse one provider answer. Default `300` |
| `STREAMING_PLAYER_TYPE` | Optional. `video` (default) or `iframe` for a provider that supplies its own player page |
| `STREAMING_EMBED_MOVIE_PATH` | Optional. Default `/embed/movie/{tmdbId}` |
| `STREAMING_EMBED_TV_PATH` | Optional. Default `/embed/tv/{tmdbId}/{season}/{episode}` |
| `STREAMING_EMBED_KEY_PARAM` | Optional. Query parameter for the key. Empty by default, so no key is needed |

Every value stays on the server. Never put one in client code.

Some older movies use the Internet Archive and need no key.

Attribution is required by the TMDB terms and is shown in the site footer. The free TMDB API and the Vercel Hobby plan are for non-commercial use.

## Playback

| Page | What it does |
| --- | --- |
| `/watch/movie/{tmdbId}` | Full player for one movie |
| `/watch/tv/{tmdbId}?season=1&episode=1` | Episode player, season picker, episode list, previous and next episode |
| `/watch/{archiveIdentifier}` | Film from the Internet Archive |
| `/` | Continue Watching for the local profile, from progress saved on this device |

`Watch Now` on a details page opens the matching watch page. The player has
play and pause, seek, volume, mute, speed, fullscreen, a loading spinner, a
retry button and an error message. It saves the position for each movie or
episode under the local profile (`cineverse:progress:<profileId>` in
`localStorage`) and resumes it on the next visit. The homepage row is titled
`Continue Watching for <profile name>`.

### Streaming provider

`lib/streaming/config.js` is the only file that holds provider settings. It
reads the `STREAMING_*` values above. To connect an authorised API:

1. Put the values in `.env.local`.
2. Set `STREAMING_PROVIDER=external`.
3. Change `moviePath`, `tvPath`, `videoUrlField` or `streamTypeField` if the
   API uses another request layout.
4. If the API needs custom logic, change `fetchProviderStream` in
   `lib/streaming/index.js`. Pages and components do not change.

The provider is called on the server. The browser receives the finished stream
URL only, so the key stays private. Both `.mp4` files and HLS (`.m3u8`) work.

Without a provider, a movie plays when the Internet Archive offers the same
title under a public-domain or Creative Commons licence (`findFreeCopy` in
`lib/archive.js`). TV episodes have no free, cleared source, so they need a
licensed provider.

### Iframe provider

Some providers supply only an HTML player page, for example
`/embed/movie/{tmdbId}?apikey=…` and
`/embed/tv/{tmdbId}/{season}/{episode}?apikey=…`. CineVerse can show that page
in an embedded frame.

1. Set `STREAMING_PROVIDER=external`.
2. Set `STREAMING_PLAYER_TYPE=iframe`.
3. Set `STREAMING_API_BASE_URL`, `STREAMING_PROVIDER_NAME` and
   `STREAMING_API_KEY`.
4. Change `STREAMING_EMBED_MOVIE_PATH` or `STREAMING_EMBED_TV_PATH` only if the
   provider uses other paths.

`EmbedPlayer` builds the frame, shows a loading state, and offers **Try again**
if the frame does not open within 20 seconds. `VideoPlayer` still plays MP4 and
HLS streams; the watch pages pick the player from the stream `kind`.

Continue Watching works only if the provider sends progress from its own
origin with `postMessage`, for example `{ currentTime, duration }` or
`{ progress, duration }`. A frame cannot be read directly. Without those
messages, nothing is saved for embeds.

**Key exposure:** the embed URL holds the key, so the browser can see it in the
page source and the network log. This is different from video mode, where the
key stays in a server header. Use iframe mode only when the provider confirms
that the key is publishable or limited to your domain. A short-lived signed
token from the provider is the safer option; it needs a small change in
`buildEmbedUrl` in `lib/streaming/index.js`.

### Codespecters

The provider at `api.codespecters.com` runs in iframe mode. Four values are
already in `.env.local`, and only the key line is missing:

```
STREAMING_PROVIDER=external
STREAMING_PROVIDER_NAME=Codespecters
STREAMING_PLAYER_TYPE=iframe
STREAMING_API_BASE_URL=https://api.codespecters.com
STREAMING_API_KEY=your-key-here
```

The paths and the key parameter use the defaults in `lib/streaming/config.js`:
`/embed/movie/{tmdbId}`, `/embed/tv/{tmdbId}/{season}/{episode}` and `apikey`.

Its player reads the key from the frame URL in the browser, so the key cannot
stay on the server (see Key exposure above). The service shows no licence or
distribution terms, and it lists films that are still in cinemas. Streaming
rights remain the operator's responsibility.

A local test without a valid key loaded the frame, and the provider showed a
"Confirm you are not a robot" prompt. Playback itself needs a real key.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Checks

```bash
npm run lint
npm run build
```
