import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearRiderSessionCookie,
  createRiderSessionCookie,
  getAuthenticatedRider,
  verifyRiderCredentials,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  phone: z.string().trim().min(10, "Enter your registered mobile number."),
  pin: z.string().trim().min(4, "Enter your 4+ digit access PIN."),
});

export async function GET() {
  const rider = await getAuthenticatedRider();
  return NextResponse.json({ authenticated: Boolean(rider), rider });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`rider-auth:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again shortly." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login details." },
        { status: 400 }
      );
    }

    const rider = await verifyRiderCredentials(parsed.data.phone, parsed.data.pin);
    if (!rider) {
      return NextResponse.json(
        { error: "Invalid phone number or rider PIN." },
        { status: 401 }
      );
    }

    await createRiderSessionCookie(rider);
    return NextResponse.json({ authenticated: true, rider });
  } catch (err) {
    console.error("POST /api/rider/auth failed:", err);
    return NextResponse.json({ error: "Rider login failed." }, { status: 500 });
  }
}

export async function DELETE() {
  await clearRiderSessionCookie();
  return NextResponse.json({ ok: true });
}
