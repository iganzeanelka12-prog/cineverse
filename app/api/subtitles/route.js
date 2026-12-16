import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const API_URL = "https://api.opensubtitles.com/api/v1";
const API_KEY = process.env.OPENSUBTITLES_API_KEY;
const USER_AGENT = "CineVerse v1.0";

const LANGUAGE_NAMES = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  "pt-br": "Portuguese (BR)",
  ar: "Arabic",
  it: "Italian",
  ru: "Russian",
  hi: "Hindi",
  ko: "Korean",
  ja: "Japanese",
  zh: "Chinese",
  tr: "Turkish",
  nl: "Dutch",
  pl: "Polish",
  sv: "Swedish",
  id: "Indonesian",
  fa: "Persian",
  sw: "Swahili",
};

function languageLabel(code = "") {
  return LANGUAGE_NAMES[code.toLowerCase()] || code.toUpperCase();
}

function siteUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;

  return `https://www.opensubtitles.com${path.startsWith("/") ? "" : "/"}${path}`;
}

export async function GET(request) {
  /* Without a key the feature stays hidden instead of breaking the page. */
  if (!API_KEY) {
    return NextResponse.json(
      { configured: false, subtitles: [], total: 0 },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const params = request.nextUrl.searchParams;
  const tmdbId = params.get("tmdbId")?.trim();
  const type = params.get("type") === "tv" ? "episode" : "movie";
  const query = params.get("query")?.trim();
  const seasons = params.get("season")?.trim();
  const episodes = params.get("episode")?.trim();
  const languages = params.get("languages")?.trim() || "en,es,fr,de,pt,ar";

  if (!tmdbId && !query) {
    return NextResponse.json(
      { error: "A title is needed to find subtitles." },
      { status: 400 }
    );
  }

  const search = new URLSearchParams();
  search.set("languages", languages);
  search.set("order_by", "download_count");
  search.set("order_direction", "desc");

  if (tmdbId) {
    search.set("tmdb_id", tmdbId);
    search.set("type", type);
    if (type === "episode") {
      if (seasons) search.set("season_number", seasons);
      if (episodes) search.set("episode_number", episodes);
    }
  } else {
    search.set("query", query);
  }

  let response;

  try {
    response = await fetch(`${API_URL}/subtitles?${search.toString()}`, {
      headers: {
        "Api-Key": API_KEY,
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Subtitles request failed:", error.message);

    return NextResponse.json(
      { error: "Subtitles are unavailable right now." },
      { status: 502 }
    );
  }

  if (!response.ok) {
    console.error("OpenSubtitles error:", response.status);

    return NextResponse.json(
      { error: "Subtitles are unavailable right now." },
      { status: 502 }
    );
  }

  const data = await response.json();
  const seen = new Set();

  const subtitles = (data.data || [])
    .map((entry) => {
      const attributes = entry.attributes || {};
      const url = siteUrl(attributes.url);

      if (!url) return null;

      const language = attributes.language || "en";
      const release =
        attributes.release || attributes.feature_details?.title || "Subtitle";
      const key = `${language}|${release}`;

      if (seen.has(key)) return null;
      seen.add(key);

      return {
        id: entry.id,
        language,
        languageName: languageLabel(language),
        release,
        downloads: attributes.download_count || 0,
        rating: attributes.ratings || 0,
        hearingImpaired: Boolean(attributes.hearing_impaired),
        url,
      };
    })
    .filter(Boolean)
    .slice(0, 30);

  return NextResponse.json(
    { configured: true, subtitles, total: subtitles.length },
    { headers: { "Cache-Control": "no-store" } }
  );
}
