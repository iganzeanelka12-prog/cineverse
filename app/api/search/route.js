import { NextResponse } from "next/server";
import { getSearchPage } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

const GENRE_SET = new Set();

function filterItems(items, filters) {
  return items.filter((item) => {
    const type = item.media_type === "tv" ? "tv" : "movie";

    if (filters.type && filters.type !== "all" && type !== filters.type) {
      return false;
    }

    if (filters.genre) {
      const genreId = Number(filters.genre);
      if (Number.isFinite(genreId) && genreId > 0) {
        const ids = Array.isArray(item.genre_ids) ? item.genre_ids : [];
        if (!ids.includes(genreId)) return false;
      }
    }

    if (filters.year) {
      const year = String(item.release_date || item.first_air_date || "").slice(0, 4);
      if (year !== String(filters.year)) return false;
    }

    return true;
  });
}

export async function GET(request) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);
  const type = request.nextUrl.searchParams.get("type") || "all";
  const genre = request.nextUrl.searchParams.get("genre") || "";
  const year = request.nextUrl.searchParams.get("year") || "";

  if (!query) {
    return NextResponse.json({ results: [], page: 1, totalPages: 1, totalResults: 0 });
  }

  try {
    const { items, totalPages, totalResults } = await getSearchPage(query, page);

    const filtered = filterItems(items || [], { type, genre, year });

    return NextResponse.json({
      results: filtered,
      page,
      totalPages,
      totalResults: filtered.length === items.length ? totalResults : filtered.length,
    });
  } catch (error) {
    console.error("Search failed:", error.message);

    return NextResponse.json(
      { error: "Search is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}
