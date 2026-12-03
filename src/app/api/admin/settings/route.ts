import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { updateRestaurantSettings } from "@/lib/data-store";
import { settingsUpdateSchema } from "@/lib/validation";
import { processPendingWhatsAppNotifications } from "@/lib/integrations/whatsapp";

export async function PUT(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid settings payload.",
        },
        { status: 400 }
      );
    }

    const updated = await updateRestaurantSettings(parsed.data);
    if (updated.whatsappCloudApiEnabled) {
      try {
        await processPendingWhatsAppNotifications({
          trigger: "settings_enabled",
        });
      } catch (drainError) {
        console.error("Pending WhatsApp notifications drain failed on settings update", {
          stage: "settings_whatsapp_drain",
          errorType:
            drainError instanceof Error ? drainError.name : typeof drainError,
        });
      }
    }
    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error("PUT /api/admin/settings failed:", error);
    return NextResponse.json(
      { error: "Unable to update restaurant settings." },
      { status: 500 }
    );
  }
}
