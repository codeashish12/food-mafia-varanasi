import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin, hashPassword } from "@/lib/auth";
import { upsertRider } from "@/lib/data-store";

const riderSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\-\s]?)?[6-9]\d{9}$/, "Enter valid 10-digit Indian phone."),
  vehicle: z.string().trim().min(2).max(60).default("Two-Wheeler"),
  isAvailable: z.boolean().default(true),
  accessPin: z.string().trim().min(4).max(12).optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = riderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid rider data." },
        { status: 400 }
      );
    }

    if (!parsed.data.id && !parsed.data.accessPin) {
      return NextResponse.json(
        { error: "Set an initial 4+ digit access PIN for the new rider." },
        { status: 400 }
      );
    }

    const rider = await upsertRider({
      id: parsed.data.id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      vehicle: parsed.data.vehicle,
      isAvailable: parsed.data.isAvailable,
      ...(parsed.data.accessPin
        ? { accessPinHash: hashPassword(parsed.data.accessPin) }
        : {}),
    });

    return NextResponse.json({ rider }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/riders failed:", err);
    return NextResponse.json(
      { error: "Unable to save rider." },
      { status: 500 }
    );
  }
}
