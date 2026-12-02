import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { updateReviewAdmin } from "@/lib/data-store";

const patchReviewSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["pending", "approved", "hidden"]).optional(),
  managementResponse: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review update payload." },
        { status: 400 }
      );
    }
    await updateReviewAdmin(parsed.data.id, {
      status: parsed.data.status,
      managementResponse: parsed.data.managementResponse,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/reviews failed:", error);
    return NextResponse.json(
      { error: "Unable to update review." },
      { status: 500 }
    );
  }
}
