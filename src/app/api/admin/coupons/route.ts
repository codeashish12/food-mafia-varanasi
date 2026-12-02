import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { deleteCoupon, upsertCoupon } from "@/lib/data-store";

const couponSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(2).max(30),
  description: z.string().trim().max(160).default(""),
  discountType: z.enum(["percent", "flat"]),
  discountValue: z.coerce.number().min(0),
  minOrderInr: z.coerce.number().min(0).default(0),
  maxDiscountInr: z.coerce.number().min(0).default(0),
  isActive: z.boolean().default(true),
  expiresAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid coupon." },
        { status: 400 }
      );
    }
    const coupon = await upsertCoupon(parsed.data);
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/coupons failed:", err);
    return NextResponse.json(
      { error: "Unable to save coupon." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing coupon id." }, { status: 400 });
  }
  await deleteCoupon(id);
  return NextResponse.json({ ok: true });
}
