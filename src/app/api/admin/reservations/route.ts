import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { updateReservationStatus } from "@/lib/data-store";

const patchReservationSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["pending_review", "confirmed", "rejected", "cancelled"]),
  staffNotes: z.string().max(300).optional(),
});

export async function PATCH(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchReservationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reservation update payload." },
        { status: 400 }
      );
    }

    await updateReservationStatus(
      parsed.data.id,
      parsed.data.status,
      parsed.data.staffNotes
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/reservations failed:", error);
    return NextResponse.json(
      { error: "Unable to update reservation." },
      { status: 500 }
    );
  }
}
