import { NextRequest, NextResponse } from "next/server";
import { createReviewRecord } from "@/lib/data-store";
import { reviewSubmissionSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(`reviews:${getClientIp(req.headers)}`, 8, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many feedback submissions. Please wait a moment." },
      { status: 429 }
    );
  }
  try {
    const body = await req.json();
    const parsed = reviewSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid feedback submission.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const review = await createReviewRecord({
      reviewerName: parsed.data.reviewerName,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      visitType: parsed.data.visitType,
    });

    return NextResponse.json(
      {
        review,
        message:
          "Thank you for your feedback! It has been submitted for restaurant review and response.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reviews failed:", error);
    return NextResponse.json(
      { error: "Unable to submit customer feedback." },
      { status: 500 }
    );
  }
}
