import { NextRequest, NextResponse } from "next/server";
import {
  createCateringEnquiry,
  getRestaurantSettings,
} from "@/lib/data-store";
import { cateringEnquirySchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`catering:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429 }
    );
  }

  try {
    const settings = await getRestaurantSettings();
    if (!settings.cateringEnabled) {
      return NextResponse.json(
        { error: "Catering enquiries are currently paused." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = cateringEnquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid catering enquiry.",
        },
        { status: 400 }
      );
    }

    const enquiry = await createCateringEnquiry(parsed.data);
    return NextResponse.json(
      {
        enquiry,
        message:
          "Your catering enquiry has been received. Our team will review requirements and prepare a bespoke quotation.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/catering failed:", error);
    return NextResponse.json(
      { error: "Unable to submit catering enquiry." },
      { status: 500 }
    );
  }
}
