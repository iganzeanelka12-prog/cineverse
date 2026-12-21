import { NextResponse } from "next/server";
import { findTrailer } from "@/lib/media";

const BASE_URL = "https://api.themoviedb.org/3";
export const revalidate = 86400;
const REVALIDATE = 86400;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";
  const id = Number(searchParams.get("id"));

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ trailerKey: null, seasons: null });
  }

  try {
    const response = await fetch(
      `${BASE_URL}/${type}/${id}?append_to_response=videos`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          accept: "application/json",
        },
        next: { revalidate: REVALIDATE },
      }
    );

    if (!response.ok) {
      return NextResponse.json({ trailerKey: null, seasons: null });
    }

    const data = await response.json();

    return NextResponse.json(
      {
        trailerKey: findTrailer(data.videos)?.key || null,
        seasons: type === "tv" ? data.number_of_seasons || null : null,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600",
        },
      }
    );
  } catch {
    return NextResponse.json({ trailerKey: null, seasons: null });
  }
}
