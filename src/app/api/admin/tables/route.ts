import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { upsertTable } from "@/lib/data-store";

const tableSchema = z.object({
  id: z.string().optional(),
  tableNumber: z.string().trim().min(1).max(20),
  label: z.string().trim().min(2).max(60),
  seats: z.coerce.number().int().min(1).max(24).default(4),
  isActive: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = tableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid table payload." },
        { status: 400 }
      );
    }

    const table = await upsertTable(parsed.data);
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/tables failed:", err);
    return NextResponse.json(
      { error: "Unable to save table." },
      { status: 500 }
    );
  }
}
