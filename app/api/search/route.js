import { NextResponse } from "next/server";
import { searchTitles } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await searchTitles(query);
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search failed:", error.message);

    return NextResponse.json(
      { error: "Search is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}
