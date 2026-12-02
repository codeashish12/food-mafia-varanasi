import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getAdminSnapshot } from "@/lib/data-store";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await getAdminSnapshot();
    return NextResponse.json({ admin, ...snapshot });
  } catch (error) {
    console.error("GET /api/admin/dashboard failed:", error);
    return NextResponse.json(
      { error: "Failed to load admin dashboard data." },
      { status: 500 }
    );
  }
}
