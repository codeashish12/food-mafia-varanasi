import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

const ALLOWED_MIME = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_MIME.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported format. Upload JPG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `dish-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { error } = await supabase.storage
        .from("food-mafia-media")
        .upload(fileName, bytes, {
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      const { data: publicUrlData } = supabase.storage
        .from("food-mafia-media")
        .getPublicUrl(fileName);
      return NextResponse.json({ imageUrl: publicUrlData.publicUrl });
    }

    try {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, fileName), bytes);
      return NextResponse.json({ imageUrl: `/uploads/${fileName}` });
    } catch {
      return NextResponse.json(
        {
          error:
            "Serverless filesystem is read-only. Configure Supabase Storage environment variables or paste a direct image URL.",
        },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("POST /api/admin/upload failed:", error);
    return NextResponse.json(
      { error: "Image upload failed." },
      { status: 500 }
    );
  }
}
