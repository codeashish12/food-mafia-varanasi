import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  deleteMenuItem,
  upsertCategory,
  upsertMenuItem,
} from "@/lib/data-store";
import { menuItemSchema } from "@/lib/validation";

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).optional(),
  isActive: z.boolean().optional(),
  isConfirmed: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (body.kind === "category") {
      const parsedCat = categorySchema.safeParse(body);
      if (!parsedCat.success) {
        return NextResponse.json(
          { error: parsedCat.error.issues[0]?.message ?? "Invalid category." },
          { status: 400 }
        );
      }
      const category = await upsertCategory(parsedCat.data);
      return NextResponse.json({ category }, { status: 201 });
    }

    const parsed = menuItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid menu item." },
        { status: 400 }
      );
    }

    const item = await upsertMenuItem(parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/menu failed:", error);
    return NextResponse.json(
      { error: "Unable to save menu item." },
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
    return NextResponse.json({ error: "Missing menu item id." }, { status: 400 });
  }

  try {
    await deleteMenuItem(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/menu failed:", error);
    return NextResponse.json(
      { error: "Unable to delete menu item." },
      { status: 500 }
    );
  }
}
