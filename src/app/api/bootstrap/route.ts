import { NextResponse } from "next/server";
import { getPublicBootstrapData } from "@/lib/data-store";

export async function GET() {
  try {
    const data = await getPublicBootstrapData();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("GET /api/bootstrap failed:", error);
    return NextResponse.json(
      { error: "Unable to load restaurant data." },
      { status: 500 }
    );
  }
}
