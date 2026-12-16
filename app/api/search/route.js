import { NextResponse } from "next/server";
import { getSearchPage } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);

  if (!query) {
    return NextResponse.json({ results: [], page: 1, totalPages: 1 });
  }

  try {
    const { items, totalPages } = await getSearchPage(query, page);

    return NextResponse.json({ results: items, page, totalPages });
  } catch (error) {
    console.error("Search failed:", error.message);

    return NextResponse.json(
      { error: "Search is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}
