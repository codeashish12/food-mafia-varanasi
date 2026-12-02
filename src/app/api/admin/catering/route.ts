import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { updateCateringEnquiry } from "@/lib/data-store";

const patchCateringSchema = z.object({
  id: z.string().min(1),
  status: z
    .enum([
      "enquiry_received",
      "under_review",
      "quotation_sent",
      "customer_approved",
      "booking_confirmed",
      "event_completed",
      "cancelled",
    ])
    .optional(),
  quotationItems: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        quantity: z.coerce.number().min(1),
        unitPriceInr: z.coerce.number().min(0),
      })
    )
    .optional(),
  advanceRequiredInr: z.coerce.number().min(0).optional(),
  advancePaidInr: z.coerce.number().min(0).optional(),
  advancePaymentStatus: z.enum(["unpaid", "recorded_offline"]).optional(),
  staffNotes: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchCateringSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid catering update payload." },
        { status: 400 }
      );
    }

    const updated = await updateCateringEnquiry(parsed.data.id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Catering enquiry not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ enquiry: updated });
  } catch (err) {
    console.error("PATCH /api/admin/catering failed:", err);
    return NextResponse.json(
      { error: "Unable to update catering enquiry." },
      { status: 500 }
    );
  }
}
