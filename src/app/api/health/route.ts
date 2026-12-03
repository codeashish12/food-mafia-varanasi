import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const hostedServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  const supabaseDb = isSupabaseAdminConfigured();
  const supabaseAuth = isSupabaseConfigured();
  const persistentStorageReady = !hostedServerless || supabaseDb;

  return NextResponse.json(
    {
      ok: persistentStorageReady,
      storage: supabaseDb ? "supabase" : "local_json",
      supabaseAuthConfigured: supabaseAuth,
      hostedServerless,
      environment:
        process.env.VERCEL_ENV?.trim() ||
        process.env.NODE_ENV ||
        "development",
      paymentMode: (process.env.PAYMENT_MODE ?? "test").trim().toLowerCase(),
      whatsappProvider: (process.env.WHATSAPP_PROVIDER ?? "twilio")
        .trim()
        .toLowerCase(),
      whatsappEnvironment: (process.env.WHATSAPP_ENVIRONMENT ?? "test")
        .trim()
        .toLowerCase(),
      timestamp: new Date().toISOString(),
    },
    { status: persistentStorageReady ? 200 : 503 }
  );
}
