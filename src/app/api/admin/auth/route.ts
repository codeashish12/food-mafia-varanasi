import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  getAuthenticatedAdmin,
  isLocalAdminInitialized,
  registerFirstLocalAdmin,
  verifyLocalAdminCredentials,
} from "@/lib/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const authActionSchema = z.object({
  mode: z.enum(["login", "setup"]).default("login"),
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function GET() {
  try {
    const identity = await getAuthenticatedAdmin();
    const supabaseActive = isSupabaseConfigured();
    const localInitialized = supabaseActive
      ? true
      : await isLocalAdminInitialized();

    return NextResponse.json({
      authenticated: Boolean(identity),
      identity,
      supabaseConfigured: supabaseActive,
      localInitialized,
    });
  } catch (error) {
    console.error("GET /api/admin/auth failed:", error);
    return NextResponse.json(
      { error: "Unable to verify authentication status." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = authActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const { mode, email, password } = parsed.data;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        return NextResponse.json(
          { error: "Supabase client unavailable." },
          { status: 500 }
        );
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        const isStagingNonProd =
          process.env.VERCEL_ENV !== "production" &&
          (process.env.PAYMENT_MODE ?? "test").trim().toLowerCase() === "test";
        if (
          isStagingNonProd &&
          process.env.ADMIN_BOOTSTRAP_EMAIL &&
          process.env.ADMIN_BOOTSTRAP_PASSWORD
        ) {
          const verifiedBootstrap = await verifyLocalAdminCredentials(
            email,
            password
          );
          if (verifiedBootstrap) {
            await createAdminSessionCookie(verifiedBootstrap);
            return NextResponse.json({
              identity: { ...verifiedBootstrap, provider: "local" },
            });
          }
        }
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }

      const { data: profile } = await supabase
        .from("admin_profiles")
        .select("email, role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (!profile || !["owner", "manager", "kitchen"].includes(profile.role)) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: "Your account does not have restaurant admin privileges." },
          { status: 403 }
        );
      }

      return NextResponse.json({
        identity: {
          email: profile.email,
          role: profile.role,
          provider: "supabase",
        },
      });
    }

    // Local preview mode (when Supabase env vars are not configured)
    if (mode === "setup") {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          {
            error:
              "First-run setup is disabled in production. Configure Supabase Auth or ADMIN_BOOTSTRAP_* variables.",
          },
          { status: 403 }
        );
      }
      await registerFirstLocalAdmin(email, password);
      const identity = { email: email.trim().toLowerCase(), role: "owner" as const };
      await createAdminSessionCookie(identity);
      return NextResponse.json({
        identity: { ...identity, provider: "local" },
      });
    }

    const verified = await verifyLocalAdminCredentials(email, password);
    if (!verified) {
      return NextResponse.json(
        { error: "Invalid admin email or password." },
        { status: 401 }
      );
    }

    await createAdminSessionCookie(verified);
    return NextResponse.json({
      identity: { ...verified, provider: "local" },
    });
  } catch (error) {
    console.error("POST /api/admin/auth failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Authentication failed.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) await supabase.auth.signOut();
  }
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
