import { NextResponse } from "next/server";
import { getRestaurantSettings } from "@/lib/data-store";

export async function GET() {
  const settings = await getRestaurantSettings();
  const apiKey = process.env.GOOGLE_MAPS_SERVER_KEY;
  const placeId = settings.googlePlaceId || process.env.GOOGLE_PLACE_ID || "";

  if (!apiKey || !placeId) {
    return NextResponse.json({
      configured: false,
      rating: settings.googleRating,
      reviewCount: settings.googleReviewCount,
      reviews: [],
      photos: [],
      attribution: "Based on supplied Sigra listing data",
    });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
      placeId
    )}&fields=name,rating,user_ratings_total,reviews,photos,formatted_address,opening_hours,url&key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(url, { next: { revalidate: 3600 } });
    const data = await res.json();

    if (data.status !== "OK" || !data.result) {
      return NextResponse.json({
        configured: false,
        error: data.status || "Places API unavailable",
        rating: settings.googleRating,
        reviewCount: settings.googleReviewCount,
        reviews: [],
        photos: [],
      });
    }

    const result = data.result;
    const reviews = Array.isArray(result.reviews)
      ? result.reviews.map((r: Record<string, unknown>) => ({
          authorName: String(r.author_name ?? "Google User"),
          authorUrl: String(r.author_url ?? ""),
          rating: Number(r.rating ?? 0),
          text: String(r.text ?? ""),
          relativeTimeDescription: String(r.relative_time_description ?? ""),
        }))
      : [];

    const photos = Array.isArray(result.photos)
      ? result.photos.slice(0, 8).map((p: Record<string, unknown>) => ({
          photoReference: String(p.photo_reference ?? ""),
          htmlAttributions: Array.isArray(p.html_attributions)
            ? p.html_attributions.map(String)
            : [],
          proxyUrl: `/api/google-places/photo?ref=${encodeURIComponent(
            String(p.photo_reference ?? "")
          )}`,
        }))
      : [];

    return NextResponse.json({
      configured: true,
      placeUrl: result.url || settings.googleReviewUrl,
      rating: Number(result.rating ?? settings.googleRating),
      reviewCount: Number(
        result.user_ratings_total ?? settings.googleReviewCount
      ),
      reviews,
      photos,
      attribution: "Data & reviews provided via official Google Places API",
    });
  } catch (err) {
    console.error("Google Places fetch failed:", err);
    return NextResponse.json({
      configured: false,
      rating: settings.googleRating,
      reviewCount: settings.googleReviewCount,
      reviews: [],
      photos: [],
    });
  }
}
