import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("ref");
  const apiKey = process.env.GOOGLE_MAPS_SERVER_KEY;

  if (!ref || !apiKey) {
    return NextResponse.json(
      { error: "Google Places Photo integration not configured." },
      { status: 404 }
    );
  }

  try {
    const upstream = await fetch(
      `https://maps.googleapis.com/maps/api/place/photo?maxwidth=1200&photo_reference=${encodeURIComponent(
        ref
      )}&key=${encodeURIComponent(apiKey)}`
    );

    if (!upstream.ok) {
      return NextResponse.json({ error: "Photo unavailable" }, { status: 404 });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load photo" }, { status: 500 });
  }
}
