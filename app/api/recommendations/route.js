import { NextResponse } from "next/server";
import {
  getRecommendationsByGenres,
  getTitleRecommendations,
} from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const seedsRaw = request.nextUrl.searchParams.get("seeds") || "";
  const genresRaw = request.nextUrl.searchParams.get("genres") || "";

  const seeds = seedsRaw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((value) => {
      const [mediaType, id] = value.split(":");
      const numericId = Number(id);
      if ((mediaType !== "movie" && mediaType !== "tv") || !Number.isFinite(numericId)) {
        return null;
      }
      return { mediaType, id: numericId };
    })
    .filter(Boolean);

  const genreIds = genresRaw
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0)
    .slice(0, 3);

  if (seeds.length === 0 && genreIds.length === 0) {
    return NextResponse.json({ results: [] });
  }

  try {
    const collected = [];

    if (seeds.length > 0) {
      const seedResults = await Promise.all(
        seeds.map((seed) =>
          getTitleRecommendations(seed.mediaType, seed.id).catch(() => [])
        )
      );
      for (const results of seedResults) collected.push(...results);
    }

    if (genreIds.length > 0) {
      const genreResults = await getRecommendationsByGenres(genreIds).catch(() => []);
      collected.push(...genreResults);
    }

    const seen = new Set();
    const results = collected
      .filter((item) => item && item.id && item.poster_path)
      .filter((item) => {
        const type = item.media_type === "tv" ? "tv" : "movie";
        const key = `${type}:${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 20);

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Recommendations failed:", error.message);
    return NextResponse.json(
      { error: "Recommendations are unavailable right now." },
      { status: 502 }
    );
  }
}
