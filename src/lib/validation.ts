import { z } from "zod";

const indianPhoneRegex = /^(\+91[\-\s]?)?[6-9]\d{9}$/;

export function normalizeTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export const orderRequestSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, "Please enter your name (minimum 2 characters).")
      .max(80, "Name cannot exceed 80 characters."),
    customerPhone: z
      .string()
      .trim()
      .regex(
        indianPhoneRegex,
        "Please enter a valid 10-digit Indian mobile number."
      ),
    orderType: z.enum(["takeaway", "delivery"]),
    deliveryAddress: z.string().trim().max(300).optional().default(""),
    specialInstructions: z.string().trim().max(300).optional().default(""),
    channel: z.enum(["web_request", "whatsapp_handoff"]).default("web_request"),
    items: z
      .array(
        z.object({
          menuItemId: z.string().min(1),
          name: z.string().min(1),
          unitPriceInr: z.number().min(0),
          quantity: z.number().int().min(1).max(50),
          selectedOptions: z
            .array(
              z.object({
                id: z.string(),
                label: z.string(),
                priceDeltaInr: z.number(),
              })
            )
            .default([]),
          specialInstructions: z.string().max(200).optional(),
          isDemo: z.boolean().default(true),
        })
      )
      .min(1, "Your cart is empty. Add at least one item to request an order."),
  })
  .superRefine((data, ctx) => {
    if (
      data.orderType === "delivery" &&
      (!data.deliveryAddress || data.deliveryAddress.trim().length < 8)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveryAddress"],
        message:
          "Please enter a complete delivery address in Varanasi (minimum 8 characters).",
      });
    }
  });

export function createReservationSchema(
  openingTime: string,
  closingTime: string
) {
  const minMinutes = normalizeTimeToMinutes(openingTime) ?? 11 * 60;
  const maxMinutes = normalizeTimeToMinutes(closingTime) ?? 20 * 60;

  return z
    .object({
      customerName: z
        .string()
        .trim()
        .min(2, "Please enter your full name.")
        .max(80),
      customerPhone: z
        .string()
        .trim()
        .regex(
          indianPhoneRegex,
          "Enter a valid 10-digit Indian mobile number."
        ),
      reservationDate: z.string().refine((val) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selected = new Date(val + "T00:00:00");
        return !Number.isNaN(selected.getTime()) && selected >= today;
      }, "Please select today or a future date."),
      reservationTime: z
        .string()
        .regex(/^\d{2}:\d{2}$/, "Select a valid reservation time."),
      guestCount: z.coerce
        .number()
        .int()
        .min(1, "Minimum 1 guest.")
        .max(20, "For groups over 20, please call +91 6387318802 directly."),
      specialRequests: z.string().trim().max(300).optional().default(""),
    })
    .superRefine((data, ctx) => {
      const mins = normalizeTimeToMinutes(data.reservationTime);
      if (mins === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reservationTime"],
          message: "Invalid time format.",
        });
        return;
      }
      if (mins < minMinutes || mins > maxMinutes) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reservationTime"],
          message: `Reservations are only accepted within operating hours (up to ${closingTime}).`,
        });
      }
    });
}

export const reviewSubmissionSchema = z.object({
  reviewerName: z
    .string()
    .trim()
    .min(2, "Please enter your name.")
    .max(60),
  rating: z.coerce
    .number()
    .int()
    .min(1, "Please select a rating between 1 and 5.")
    .max(5),
  visitType: z
    .enum(["Dine-in", "Drive-through", "No-contact Delivery"])
    .default("Dine-in"),
  comment: z
    .string()
    .trim()
    .min(10, "Please share at least 10 characters of honest feedback.")
    .max(500, "Feedback cannot exceed 500 characters."),
});

export const menuItemSchema = z.object({
  id: z.string().optional(),
  categorySlug: z.string().min(1, "Select a category."),
  name: z.string().trim().min(2, "Item name is required.").max(100),
  description: z.string().trim().max(300).default(""),
  priceInr: z.coerce.number().min(0, "Price must be 0 or greater."),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isKnownDish: z.boolean().default(false),
  isVerified: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  imageUrl: z.string().trim().min(1, "Image path or URL is required."),
  customizationOptions: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().trim().min(1),
        priceDeltaInr: z.coerce.number().default(0),
      })
    )
    .default([]),
});

export const settingsUpdateSchema = z.object({
  restaurantName: z.string().trim().min(2).max(100),
  parentBrand: z.string().trim().min(2).max(100),
  businessType: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  phone: z.string().trim().min(6).max(30),
  whatsappNumber: z.string().trim().min(8).max(20),
  whatsappConfirmed: z.boolean(),
  priceRange: z.string().trim().min(2).max(80),
  googleRating: z.coerce.number().min(1).max(5),
  googleReviewCount: z.coerce.number().int().min(0),
  ratingUpdatedLabel: z.string().trim().max(120),
  googleReviewUrl: z.string().trim().max(300),
  googleReviewUrlVerified: z.boolean(),
  openingTime: z.string().trim().max(10),
  closingTime: z.string().trim().regex(/^\d{2}:\d{2}$/),
  hoursVerified: z.boolean(),
  hoursNote: z.string().trim().max(160),
  services: z.array(z.string().trim().min(1)).min(1),
  mapsPlusCode: z.string().trim().min(2).max(60),
  instagramUrl: z.string().trim().max(300),
  instagramVerified: z.boolean(),
  swiggyUrl: z.string().trim().max(300),
  swiggyVerified: z.boolean(),
  taxRatePercent: z.coerce.number().min(0).max(40),
  taxesVerified: z.boolean(),
  deliveryFeeInr: z.coerce.number().min(0).max(500),
  deliveryFeeVerified: z.boolean(),
  showDemoMenu: z.boolean(),
  promoBannerEnabled: z.boolean(),
  promoBannerText: z.string().trim().max(200),
});
