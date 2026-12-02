import { NextRequest, NextResponse } from "next/server";
import {
  createReservationRecord,
  getRestaurantSettings,
} from "@/lib/data-store";
import { createReservationSchema } from "@/lib/validation";
import { generateShortCode } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limit = checkRateLimit(`reservations:${getClientIp(req.headers)}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reservation requests. Please wait a moment." },
      { status: 429 }
    );
  }
  try {
    const body = await req.json();
    const settings = await getRestaurantSettings();
    const schema = createReservationSchema(
      settings.openingTime,
      settings.closingTime
    );

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid reservation request.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const reservation = await createReservationRecord({
      reservationCode: generateShortCode("RES"),
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      reservationDate: parsed.data.reservationDate,
      reservationTime: parsed.data.reservationTime,
      guestCount: parsed.data.guestCount,
      specialRequests: parsed.data.specialRequests,
      status: "pending_review",
      staffNotes: "",
    });

    return NextResponse.json(
      {
        reservation,
        message:
          "Reservation request received. Please note: your table is not confirmed until our team reviews and approves it.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reservations failed:", error);
    return NextResponse.json(
      { error: "Unable to submit reservation request." },
      { status: 500 }
    );
  }
}
