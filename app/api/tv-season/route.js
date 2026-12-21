import { NextResponse } from "next/server";
import { getTvSeason } from "@/lib/tmdb";

/* One season of episodes for the TV details page. */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const showId = Number(searchParams.get("showId"));
  const season = Number(searchParams.get("season"));

  if (
    !Number.isInteger(showId) ||
    showId <= 0 ||
    !Number.isInteger(season) ||
    season < 0 ||
    season > 100
  ) {
    return NextResponse.json({ error: "Invalid show or season." }, { status: 400 });
  }

  try {
    const data = await getTvSeason(showId, season);

    const episodes = (data.episodes || [])
      .filter((episode) => episode.episode_number > 0)
      .map((episode) => ({
        id: episode.id,
        episode_number: episode.episode_number,
        season_number: episode.season_number,
        name: episode.name || "",
        overview: episode.overview || "",
        still_path: episode.still_path || null,
        runtime: Number(episode.runtime) || 0,
        air_date: episode.air_date || "",
      }));

    return NextResponse.json(
      { episodes },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("Season lookup failed:", error.message);
    return NextResponse.json(
      { error: "Episodes are unavailable right now." },
      { status: 502 }
    );
  }
}
