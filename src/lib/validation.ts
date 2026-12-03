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
    orderType: z.enum(["takeaway", "delivery", "dine_in"]),
    deliveryAddress: z.string().trim().max(300).optional().default(""),
    deliveryZoneId: z.string().trim().optional().default(""),
    specialInstructions: z.string().trim().max(300).optional().default(""),
    whatsappOptIn: z.boolean().default(false),
    couponCode: z.string().trim().max(40).optional().default(""),
    paymentMethod: z
      .enum([
        "whatsapp_request",
        "cod",
        "pay_at_counter",
        "dev_test",
        "razorpay_test",
        "razorpay_future",
      ])
      .default("whatsapp_request"),
    channel: z
      .enum([
        "web_request",
        "whatsapp_handoff",
        "qr_table",
        "dev_test",
        "razorpay_test",
      ])
      .default("web_request"),
    tableNumber: z.string().trim().max(20).optional().default(""),
    tableToken: z.string().trim().max(60).optional().default(""),
    idempotencyKey: z.string().trim().max(100).optional().default(""),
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
    if (data.orderType === "dine_in" && (!data.tableNumber || !data.tableToken)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tableNumber"],
        message: "Valid table QR verification is required for dine-in orders.",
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

export const cateringEnquirySchema = z.object({
  customerName: z.string().trim().min(2, "Enter your name.").max(80),
  customerPhone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, "Enter a valid 10-digit Indian mobile number."),
  customerEmail: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .optional()
    .or(z.literal("")),
  eventType: z.string().trim().min(2, "Select event type.").max(80),
  eventDate: z.string().refine((val) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(val + "T00:00:00");
    return !Number.isNaN(d.getTime()) && d >= today;
  }, "Select today or an upcoming event date."),
  eventLocation: z.string().trim().min(4, "Enter event venue or area.").max(200),
  guestCount: z.coerce
    .number()
    .int()
    .min(10, "Catering enquiries start from 10 guests.")
    .max(5000),
  preferredCuisine: z.string().trim().min(2, "Select preferred cuisine.").max(120),
  foodPreferences: z.string().trim().max(240).optional().default(""),
  estimatedBudget: z.string().trim().max(100).optional().default(""),
  serviceRequirements: z.string().trim().max(240).optional().default(""),
  additionalInstructions: z.string().trim().max(500).optional().default(""),
});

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
  moodTags: z
    .array(
      z.enum([
        "Spicy",
        "Cheesy",
        "Super Hungry",
        "Light & Fresh",
        "Family Time",
        "Something Sweet",
        "Budget Friendly",
      ])
    )
    .default([]),
  spiceLevel: z.enum(["Mild", "Medium", "Spicy"]).default("Medium"),
  ingredients: z.array(z.string().trim().min(1)).default([]),
  allergens: z.array(z.string().trim().min(1)).default([]),
  allergensConfirmed: z.boolean().default(false),
  builderEligible: z.boolean().default(false),
  builderGroups: z.array(z.any()).default([]),
  comboRole: z.enum(["main", "side", "beverage", "dessert"]).nullable().default(null),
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
  googlePlaceId: z.string().trim().max(120).default(""),
  heroImageUrl: z.string().trim().max(300).default("/images/hero-burger.jpg"),
  exteriorImageUrl: z.string().trim().max(300).default("/images/restaurant-interior.jpg"),
  instagramUrl: z.string().trim().max(300),
  instagramVerified: z.boolean(),
  facebookUrl: z.string().trim().max(300).default(""),
  facebookVerified: z.boolean().default(false),
  swiggyUrl: z.string().trim().max(300),
  swiggyVerified: z.boolean(),
  gaMeasurementId: z.string().trim().max(50).default(""),
  metaPixelId: z.string().trim().max(50).default(""),
  taxRatePercent: z.coerce.number().min(0).max(40),
  taxesVerified: z.boolean(),
  deliveryFeeInr: z.coerce.number().min(0).max(500),
  deliveryFeeVerified: z.boolean(),
  deliveryRadiusKm: z.coerce.number().min(0).max(50).default(6),
  minOrderInr: z.coerce.number().min(0).max(5000).default(150),
  baseDeliveryChargeInr: z.coerce.number().min(0).max(500).default(0),
  perKmChargeInr: z.coerce.number().min(0).max(100).default(0),
  deliveryZones: z.array(z.any()).default([]),
  codEnabled: z.boolean().default(false),
  requireDeliveryOtp: z.boolean().default(true),
  onlinePaymentEnabled: z.boolean().default(false),
  comboDiscountPercent: z.coerce.number().min(0).max(50).default(0),
  loyaltyEnabled: z.boolean().default(false),
  pointsPer100Inr: z.coerce.number().int().min(0).max(100).default(5),
  pointValueInr: z.coerce.number().min(0).max(10).default(1),
  cateringEnabled: z.boolean().default(true),
  approvedCateringTypes: z.array(z.string()).default([]),
  whatsappCloudApiEnabled: z.boolean().default(false),
  whatsappProvider: z.enum(["meta", "twilio"]).optional(),
  kitchenSoundEnabled: z.boolean().default(true),
  showDemoMenu: z.boolean(),
  promoBannerEnabled: z.boolean(),
  promoBannerText: z.string().trim().max(200),
});
