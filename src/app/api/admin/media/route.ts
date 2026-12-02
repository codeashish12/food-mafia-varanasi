import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  deleteMediaAsset,
  updateSwiggyImportStatus,
  upsertCategory,
  upsertMediaAsset,
  upsertMenuItem,
} from "@/lib/data-store";

const assetSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2).max(120),
  imageUrl: z.string().trim().min(1),
  altText: z.string().trim().max(240).default(""),
  originalSourceUrl: z.string().trim().max(400).default(""),
  restaurantOutlet: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .default("Food Mafia — Sigra, Varanasi (rest1046425)"),
  imageCategory: z.enum([
    "Hero",
    "Our Food",
    "Our Space",
    "Dining Experience",
    "Behind the Scenes",
    "Catering Events",
    "Exterior",
  ]),
  permissionStatus: z
    .enum([
      "authorized_owner",
      "google_places_api",
      "illustrative_pending_owner_upload",
    ])
    .default("authorized_owner"),
  approvalStatus: z
    .enum(["pending_approval", "approved", "rejected"])
    .default("approved"),
  sortOrder: z.coerce.number().int().default(1),
});

const importActionSchema = z.object({
  kind: z.literal("swiggy_import"),
  id: z.string().min(1),
  action: z.enum(["approve", "dismiss"]),
  name: z.string().trim().min(2).optional(),
  categoryName: z.string().trim().optional(),
  categorySlug: z.string().trim().optional(),
  description: z.string().trim().optional(),
  priceInr: z.coerce.number().min(0).optional(),
  imageUrl: z.string().trim().optional(),
  isVeg: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.kind === "swiggy_import") {
      const parsedImp = importActionSchema.safeParse(body);
      if (!parsedImp.success) {
        return NextResponse.json(
          { error: "Invalid import approval payload." },
          { status: 400 }
        );
      }

      if (parsedImp.data.action === "dismiss") {
        await updateSwiggyImportStatus(parsedImp.data.id, "dismissed");
        return NextResponse.json({ ok: true });
      }

      if (
        !parsedImp.data.name ||
        parsedImp.data.priceInr === undefined ||
        parsedImp.data.priceInr <= 0
      ) {
        return NextResponse.json(
          {
            error:
              "Owner approval requires entering an exact dish name and confirmed ₹ price before publishing.",
          },
          { status: 400 }
        );
      }

      if (parsedImp.data.categoryName) {
        await upsertCategory({
          name: parsedImp.data.categoryName,
          isActive: true,
          isConfirmed: true,
        });
      }

      const item = await upsertMenuItem({
        name: parsedImp.data.name,
        categorySlug: parsedImp.data.categorySlug || "snacks",
        description:
          parsedImp.data.description ||
          "Approved from Sigra menu review queue.",
        priceInr: parsedImp.data.priceInr,
        isVeg: parsedImp.data.isVeg ?? true,
        isAvailable: true,
        isKnownDish: false,
        isVerified: true,
        isDemo: false,
        imageUrl: parsedImp.data.imageUrl || "/images/crispy-snacks.jpg",
        customizationOptions: [],
        moodTags: [],
        spiceLevel: "Medium",
        ingredients: [],
        allergens: [],
        allergensConfirmed: false,
        builderEligible: false,
        builderGroups: [],
        comboRole: null,
      });

      await updateSwiggyImportStatus(parsedImp.data.id, "approved");
      return NextResponse.json({ ok: true, item }, { status: 201 });
    }

    const parsed = assetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid media asset." },
        { status: 400 }
      );
    }

    const asset = await upsertMediaAsset(parsed.data);
    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/media failed:", err);
    return NextResponse.json(
      { error: "Unable to save media asset." },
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
    return NextResponse.json({ error: "Missing asset id." }, { status: 400 });
  }
  await deleteMediaAsset(id);
  return NextResponse.json({ ok: true });
}
