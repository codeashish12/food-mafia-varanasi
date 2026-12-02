import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearCustomerSessionCookie,
  createCustomerSessionCookie,
  getAuthenticatedCustomer,
} from "@/lib/auth";
import {
  getCustomerByPhone,
  getOrdersByPhone,
  getRestaurantSettings,
  upsertCustomerAccount,
} from "@/lib/data-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const accountSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\-\s]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile."),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  birthday: z.string().trim().max(20).optional(),
  referredBy: z.string().trim().max(40).optional(),
  verifyOrderCode: z.string().trim().max(40).optional(),
});

export async function GET() {
  const session = await getAuthenticatedCustomer();
  const settings = await getRestaurantSettings();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      loyaltyEnabled: settings.loyaltyEnabled,
    });
  }

  const customer = await getCustomerByPhone(session.phone);
  const orders = await getOrdersByPhone(session.phone);

  return NextResponse.json({
    authenticated: Boolean(customer),
    customer,
    orders,
    loyaltyEnabled: settings.loyaltyEnabled,
  });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`customer-auth:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many account sign-in attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = accountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer details." },
        { status: 400 }
      );
    }

    const existingCustomer = await getCustomerByPhone(parsed.data.phone);
    const existingOrders = existingCustomer
      ? await getOrdersByPhone(existingCustomer.phone)
      : [];

    if (existingCustomer && existingOrders.length > 0) {
      const code = parsed.data.verifyOrderCode?.trim().toUpperCase() ?? "";
      const hasMatchingOrder =
        code.length > 0 &&
        existingOrders.some((o) => o.orderCode.toUpperCase() === code);

      if (!hasMatchingOrder) {
        return NextResponse.json(
          {
            error:
              "An account with this mobile already has order history. Enter any past Order ID (e.g. FM-...) to verify ownership.",
            requireVerification: true,
          },
          { status: 403 }
        );
      }
    }

    const customer = await upsertCustomerAccount({
      name: existingCustomer ? existingCustomer.name : parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      address: parsed.data.address,
      birthday: parsed.data.birthday,
      referredBy: parsed.data.referredBy,
    });

    await createCustomerSessionCookie({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
    });
    const orders = await getOrdersByPhone(customer.phone);
    const settings = await getRestaurantSettings();

    return NextResponse.json({
      authenticated: true,
      customer,
      orders,
      loyaltyEnabled: settings.loyaltyEnabled,
    });
  } catch (error) {
    console.error("POST /api/account failed:", error);
    return NextResponse.json(
      { error: "Unable to sign in customer account." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearCustomerSessionCookie();
  return NextResponse.json({ ok: true });
}
