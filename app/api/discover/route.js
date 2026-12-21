import { NextResponse } from "next/server";
import { discoverTitles } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const type = params.get("type");

  if (type !== "movie" && type !== "tv") {
    return NextResponse.json(
      { error: "Use type=movie or type=tv." },
      { status: 400 }
    );
  }

  const page = Math.min(
    Math.max(Number(params.get("page")) || 1, 1),
    500
  );

  try {
    const result = await discoverTitles(
      type,
      {
        genre: params.get("genre") ?? "",
        from: params.get("from") ?? "",
        to: params.get("to") ?? "",
        rating: params.get("rating") ?? "",
        sort: params.get("sort") ?? "",
      },
      page
    );

    return NextResponse.json(
      {
        results: result.items,
        page: result.page,
        totalPages: result.totalPages,
        totalResults: result.totalResults,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("Discovery failed:", error.message);

    return NextResponse.json(
      { error: "Discovery is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}
