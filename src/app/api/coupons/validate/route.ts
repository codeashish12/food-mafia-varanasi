import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateCoupon } from "@/lib/data-store";

const schema = z.object({
  code: z.string().trim().min(1),
  subtotalInr: z.number().min(0),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, reason: "Enter a valid coupon code." },
        { status: 400 }
      );
    }

    const result = await validateCoupon(
      parsed.data.code,
      parsed.data.subtotalInr
    );
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { valid: false, reason: "Unable to validate coupon." },
      { status: 500 }
    );
  }
}
