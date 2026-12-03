import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  CateringEnquiry,
  CateringQuotationLine,
  CateringStatus,
  CouponRecord,
  CustomerAccount,
  DeliveryZone,
  EventLogRecord,
  GalleryItem,
  KitchenOrderView,
  MediaAssetCategory,
  MediaAssetRecord,
  MediaApprovalStatus,
  MediaPermissionStatus,
  MenuCategory,
  MenuItem,
  MoodTag,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  PaymentTransactionRecord,
  ReservationRecord,
  ReservationStatus,
  RestaurantSettings,
  RestaurantTable,
  ReviewRecord,
  ReviewStatus,
  RiderPublic,
  RiderRecord,
  SpiceLevel,
  StoreSnapshot,
  SwiggyImportCandidate,
  WhatsAppMessageLogRecord,
} from "@/types/restaurant";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  dispatchFutureAutomations,
  RestaurantEventType,
} from "@/lib/integrations/automation";
import { generateDeliveryOtp, generateShortCode } from "@/lib/utils";
import { isTestStageMode } from "@/lib/payments/razorpay";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "food-mafia-data")
  : path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

function defaultWhatsAppProvider(): "meta" | "twilio" {
  return process.env.WHATSAPP_PROVIDER?.trim().toLowerCase() === "twilio"
    ? "twilio"
    : "meta";
}

const globalForStore = globalThis as unknown as {
  __foodMafiaMemoryStore?: StoreSnapshot;
  __foodMafiaStoreQueue?: Promise<unknown>;
};

const UUID_REGEX =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

function ensureSupabaseUuid(value?: string | null): string {
  return isUuid(value) ? value.trim() : crypto.randomUUID();
}

function assertHostedPersistentStorage(operation: string): void {
  if (IS_SERVERLESS && !isSupabaseAdminConfigured()) {
    throw new Error(
      `Persistent Supabase database is required for "${operation}" on hosted deployments. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.`
    );
  }
}

function mergeMenuItemDefaults(item: Partial<MenuItem>): MenuItem {
  const seedMatch = INITIAL_SEED_DATA.menuItems.find((m) => m.id === item.id);
  return {
    id: String(item.id ?? crypto.randomUUID()),
    categoryId: String(item.categoryId ?? seedMatch?.categoryId ?? ""),
    categorySlug: String(item.categorySlug ?? seedMatch?.categorySlug ?? "burgers"),
    name: String(item.name ?? "Dish"),
    slug: String(item.slug ?? "dish"),
    description: String(item.description ?? ""),
    priceInr: Number(item.priceInr ?? 0),
    isVeg: item.isVeg ?? true,
    isAvailable: item.isAvailable ?? true,
    isKnownDish: item.isKnownDish ?? false,
    isVerified: item.isVerified ?? false,
    isDemo: item.isDemo ?? true,
    imageUrl: String(item.imageUrl ?? "/images/hero-burger.jpg"),
    customizationOptions: item.customizationOptions ?? [],
    moodTags: (item.moodTags ?? seedMatch?.moodTags ?? []) as MoodTag[],
    spiceLevel: (item.spiceLevel ?? seedMatch?.spiceLevel ?? "Medium") as SpiceLevel,
    ingredients: item.ingredients ?? seedMatch?.ingredients ?? [],
    allergens: item.allergens ?? seedMatch?.allergens ?? [],
    allergensConfirmed: item.allergensConfirmed ?? false,
    builderEligible: item.builderEligible ?? seedMatch?.builderEligible ?? false,
    builderGroups: item.builderGroups ?? seedMatch?.builderGroups ?? [],
    comboRole: item.comboRole ?? seedMatch?.comboRole ?? null,
    sortOrder: Number(item.sortOrder ?? 99),
  };
}

function normalizeOrderStatus(raw: string): OrderStatus {
  if (raw === "pending_confirmation") return "placed";
  if (raw === "completed") return "delivered";
  const valid: OrderStatus[] = [
    "placed",
    "accepted",
    "preparing",
    "packed_ready",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ];
  return valid.includes(raw as OrderStatus) ? (raw as OrderStatus) : "placed";
}

function normalizeOrderRecord(o: Partial<OrderRecord>): OrderRecord {
  const status = normalizeOrderStatus(String(o.status ?? "placed"));
  const createdAt = String(o.createdAt ?? new Date().toISOString());
  return {
    id: String(o.id ?? crypto.randomUUID()),
    orderCode: String(o.orderCode ?? generateShortCode("FM")),
    invoiceNumber: String(o.invoiceNumber ?? `INV-${String(o.orderCode ?? "001")}`),
    customerName: String(o.customerName ?? "Guest"),
    customerPhone: String(o.customerPhone ?? ""),
    customerId: o.customerId,
    orderType: (o.orderType ?? "takeaway") as OrderRecord["orderType"],
    deliveryAddress: String(o.deliveryAddress ?? ""),
    deliveryZoneId: o.deliveryZoneId,
    deliveryZoneName: o.deliveryZoneName,
    estimatedDeliveryMinutes: o.estimatedDeliveryMinutes,
    specialInstructions: String(o.specialInstructions ?? ""),
    items: o.items ?? [],
    subtotalInr: Number(o.subtotalInr ?? 0),
    discountInr: Number(o.discountInr ?? 0),
    couponCode: o.couponCode,
    taxInr: Number(o.taxInr ?? 0),
    deliveryFeeInr: Number(o.deliveryFeeInr ?? 0),
    totalInr: Number(o.totalInr ?? 0),
    status,
    paymentStatus: (o.paymentStatus ?? "unpaid") as PaymentStatus,
    paymentMethod: (o.paymentMethod ?? "whatsapp_request") as OrderRecord["paymentMethod"],
    paymentReference: o.paymentReference,
    razorpayOrderId: o.razorpayOrderId,
    razorpayPaymentId: o.razorpayPaymentId,
    razorpaySignatureVerified: Boolean(o.razorpaySignatureVerified),
    paymentMode: o.paymentMode ?? (o.paymentMethod === "razorpay_test" ? "test" : "offline"),
    paymentFailureReason: o.paymentFailureReason,
    whatsappOptIn: Boolean(o.whatsappOptIn),
    whatsappOptInAt: o.whatsappOptInAt,
    channel: (o.channel ?? "web_request") as OrderRecord["channel"],
    assignedRiderId: o.assignedRiderId,
    assignedRiderName: o.assignedRiderName,
    assignedRiderPhone: o.assignedRiderPhone,
    deliveryOtp: o.deliveryOtp,
    pickedUpAt: o.pickedUpAt,
    deliveredAt: o.deliveredAt,
    tableNumber: o.tableNumber,
    isTestOrder: Boolean(o.isTestOrder),
    idempotencyKey: o.idempotencyKey,
    statusHistory:
      Array.isArray(o.statusHistory) && o.statusHistory.length > 0
        ? o.statusHistory
        : [{ status, timestamp: createdAt }],
    createdAt,
    updatedAt: String(o.updatedAt ?? createdAt),
  };
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hydrateLocalSnapshot(parsed: Partial<StoreSnapshot>): StoreSnapshot {
  return {
    ...INITIAL_SEED_DATA,
    ...parsed,
    settings: {
      ...INITIAL_SEED_DATA.settings,
      ...(parsed.settings ?? {}),
      whatsappProvider:
        parsed.settings?.whatsappProvider ?? defaultWhatsAppProvider(),
      deliveryZones:
        parsed.settings?.deliveryZones ?? INITIAL_SEED_DATA.settings.deliveryZones,
      approvedCateringTypes:
        parsed.settings?.approvedCateringTypes ??
        INITIAL_SEED_DATA.settings.approvedCateringTypes,
    },
    menuItems: (parsed.menuItems ?? INITIAL_SEED_DATA.menuItems).map(
      mergeMenuItemDefaults
    ),
    orders: (parsed.orders ?? []).map(normalizeOrderRecord),
    coupons: parsed.coupons ?? [],
    riders: parsed.riders ?? [],
    tables: parsed.tables ?? INITIAL_SEED_DATA.tables,
    cateringEnquiries: parsed.cateringEnquiries ?? [],
    customers: parsed.customers ?? [],
    eventLogs: parsed.eventLogs ?? [],
    whatsappMessageLogs: (parsed.whatsappMessageLogs ?? []).map((entry) => ({
      ...entry,
      provider: entry.provider === "twilio" ? "twilio" : "meta",
      retryable: Boolean(entry.retryable),
      retryCount: Number(entry.retryCount ?? 0),
    })),
    whatsappOptOuts: parsed.whatsappOptOuts ?? [],
    whatsappSessions: parsed.whatsappSessions ?? {},
    paymentTransactions: parsed.paymentTransactions ?? [],
    mediaAssets: parsed.mediaAssets ?? INITIAL_SEED_DATA.mediaAssets,
    menuImportQueue:
      parsed.menuImportQueue ?? INITIAL_SEED_DATA.menuImportQueue,
  };
}

async function ensureLocalStore(): Promise<StoreSnapshot> {
  if (globalForStore.__foodMafiaMemoryStore && IS_SERVERLESS) {
    return globalForStore.__foodMafiaMemoryStore;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const raw = await fs.readFile(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
      const merged = hydrateLocalSnapshot(parsed);
      globalForStore.__foodMafiaMemoryStore = merged;
      return merged;
    } catch (error) {
      lastError = error;
      const errCode = (error as NodeJS.ErrnoException | undefined)?.code;
      if (errCode === "ENOENT") {
        const fresh = structuredClone(INITIAL_SEED_DATA);
        globalForStore.__foodMafiaMemoryStore = fresh;
        if (!IS_SERVERLESS) {
          await saveLocalStore(fresh);
        }
        return fresh;
      }
      if (attempt < 4) {
        await sleepMs(25 * (attempt + 1));
      }
    }
  }

  if (globalForStore.__foodMafiaMemoryStore) {
    return globalForStore.__foodMafiaMemoryStore;
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Unable to read local restaurant data store.");
}

async function saveLocalStore(snapshot: StoreSnapshot): Promise<void> {
  assertHostedPersistentStorage("local store write");
  globalForStore.__foodMafiaMemoryStore = snapshot;
  const payload = JSON.stringify(snapshot, null, 2);
  const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.${Math.random()
    .toString(16)
    .slice(2, 8)}.tmp`;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(tmpPath, payload, "utf-8");
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await fs.rename(tmpPath, STORE_PATH);
        return;
      } catch (error) {
        const errCode = (error as NodeJS.ErrnoException | undefined)?.code;
        if ((errCode === "EPERM" || errCode === "EBUSY") && attempt < 4) {
          await sleepMs(25 * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  } catch {
    // Fallback / read-only filesystem tolerance
    await fs.unlink(tmpPath).catch(() => {});
  }
}

async function withLocalStoreMutation<T>(
  mutator: (store: StoreSnapshot) => Promise<T> | T
): Promise<T> {
  assertHostedPersistentStorage("state mutation");
  const prev = globalForStore.__foodMafiaStoreQueue ?? Promise.resolve();
  let result!: T;
  const run = prev
    .catch(() => {})
    .then(async () => {
      const store = await ensureLocalStore();
      result = await mutator(store);
    });
  globalForStore.__foodMafiaStoreQueue = run;
  await run;
  return result;
}

function mapSettingsRow(row: Record<string, unknown>): RestaurantSettings {
  return {
    ...INITIAL_SEED_DATA.settings,
    id: String(row.id ?? "default"),
    restaurantName: String(row.restaurant_name ?? "Food Mafia"),
    parentBrand: String(row.parent_brand ?? "A Unit Of Pihu Foods"),
    businessType: String(row.business_type ?? "Family Restaurant"),
    address: String(row.address ?? INITIAL_SEED_DATA.settings.address),
    phone: String(row.phone ?? "+91 6387318802"),
    whatsappNumber: String(row.whatsapp_number ?? "916387318802"),
    whatsappConfirmed: Boolean(row.whatsapp_confirmed),
    priceRange: String(row.price_range ?? "₹200–₹400 per person"),
    googleRating: Number(row.google_rating ?? 3.8),
    googleReviewCount: Number(row.google_review_count ?? 36),
    ratingUpdatedLabel: String(
      row.rating_updated_label ?? "Based on supplied listing data"
    ),
    googleReviewUrl: String(row.google_review_url ?? ""),
    googleReviewUrlVerified: Boolean(row.google_review_url_verified),
    openingTime: String(row.opening_time ?? ""),
    closingTime: String(row.closing_time ?? "20:00"),
    hoursVerified: Boolean(row.hours_verified),
    hoursNote: String(
      row.hours_note ?? "Closes at 8:00 PM (subject to verification)"
    ),
    services: Array.isArray(row.services)
      ? (row.services as string[])
      : INITIAL_SEED_DATA.settings.services,
    mapsPlusCode: String(row.maps_plus_code ?? "8XCQ+H4, Varanasi"),
    googlePlaceId: String(row.google_place_id ?? ""),
    heroImageUrl: String(row.hero_image_url ?? "/images/hero-burger.jpg"),
    exteriorImageUrl: String(
      row.exterior_image_url ?? "/images/restaurant-interior.jpg"
    ),
    instagramUrl: String(row.instagram_url ?? ""),
    instagramVerified: Boolean(row.instagram_verified),
    facebookUrl: String(row.facebook_url ?? ""),
    facebookVerified: Boolean(row.facebook_verified),
    swiggyUrl: String(row.swiggy_url ?? ""),
    swiggyVerified: Boolean(row.swiggy_verified),
    gaMeasurementId: String(row.ga_measurement_id ?? ""),
    metaPixelId: String(row.meta_pixel_id ?? ""),
    taxRatePercent: Number(row.tax_rate_percent ?? 0),
    taxesVerified: Boolean(row.taxes_verified),
    deliveryFeeInr: Number(row.delivery_fee_inr ?? 0),
    deliveryFeeVerified: Boolean(row.delivery_fee_verified),
    deliveryRadiusKm: Number(row.delivery_radius_km ?? 6),
    minOrderInr: Number(row.min_order_inr ?? 150),
    baseDeliveryChargeInr: Number(row.base_delivery_charge_inr ?? 0),
    perKmChargeInr: Number(row.per_km_charge_inr ?? 0),
    deliveryZones: Array.isArray(row.delivery_zones)
      ? (row.delivery_zones as DeliveryZone[])
      : INITIAL_SEED_DATA.settings.deliveryZones,
    codEnabled: Boolean(row.cod_enabled),
    requireDeliveryOtp:
      row.require_delivery_otp !== undefined
        ? Boolean(row.require_delivery_otp)
        : true,
    onlinePaymentEnabled: false,
    comboDiscountPercent: Number(row.combo_discount_percent ?? 0),
    loyaltyEnabled: Boolean(row.loyalty_enabled),
    pointsPer100Inr: Number(row.points_per_100_inr ?? 5),
    pointValueInr: Number(row.point_value_inr ?? 1),
    cateringEnabled:
      row.catering_enabled !== undefined ? Boolean(row.catering_enabled) : true,
    approvedCateringTypes: Array.isArray(row.approved_catering_types)
      ? (row.approved_catering_types as string[])
      : INITIAL_SEED_DATA.settings.approvedCateringTypes,
    whatsappCloudApiEnabled: Boolean(row.whatsapp_cloud_api_enabled),
    whatsappProvider:
      row.whatsapp_provider === "twilio" || row.whatsapp_provider === "meta"
        ? row.whatsapp_provider
        : defaultWhatsAppProvider(),
    kitchenSoundEnabled:
      row.kitchen_sound_enabled !== undefined
        ? Boolean(row.kitchen_sound_enabled)
        : true,
    showDemoMenu:
      row.show_demo_menu !== undefined ? Boolean(row.show_demo_menu) : true,
    promoBannerEnabled: Boolean(row.promo_banner_enabled),
    promoBannerText: String(row.promo_banner_text ?? ""),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapCategoryRow(row: Record<string, unknown>): MenuCategory {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
    isConfirmed: Boolean(row.is_confirmed),
  };
}

function mapMenuItemRow(row: Record<string, unknown>): MenuItem {
  return mergeMenuItemDefaults({
    id: String(row.id),
    categoryId: String(row.category_id ?? ""),
    categorySlug: String(row.category_slug ?? ""),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    priceInr: Number(row.price_inr ?? 0),
    isVeg: Boolean(row.is_veg),
    isAvailable: Boolean(row.is_available),
    isKnownDish: Boolean(row.is_known_dish),
    isVerified: Boolean(row.is_verified),
    isDemo: Boolean(row.is_demo),
    imageUrl: String(row.image_url ?? "/images/hero-burger.jpg"),
    customizationOptions: Array.isArray(row.customization_options)
      ? (row.customization_options as MenuItem["customizationOptions"])
      : [],
    moodTags: Array.isArray(row.mood_tags)
      ? (row.mood_tags as MoodTag[])
      : undefined,
    spiceLevel: row.spice_level as SpiceLevel | undefined,
    ingredients: Array.isArray(row.ingredients)
      ? (row.ingredients as string[])
      : undefined,
    allergens: Array.isArray(row.allergens)
      ? (row.allergens as string[])
      : undefined,
    allergensConfirmed: Boolean(row.allergens_confirmed),
    builderEligible:
      row.builder_eligible !== undefined ? Boolean(row.builder_eligible) : undefined,
    builderGroups: Array.isArray(row.builder_groups)
      ? (row.builder_groups as MenuItem["builderGroups"])
      : undefined,
    comboRole: (row.combo_role ?? null) as MenuItem["comboRole"],
    sortOrder: Number(row.sort_order ?? 0),
  });
}

function mapOrderRow(o: Record<string, unknown>): OrderRecord {
  return normalizeOrderRecord({
    id: String(o.id),
    orderCode: String(o.order_code),
    invoiceNumber: o.invoice_number ? String(o.invoice_number) : undefined,
    customerName: String(o.customer_name),
    customerPhone: String(o.customer_phone),
    customerId: o.customer_id ? String(o.customer_id) : undefined,
    orderType: o.order_type as OrderRecord["orderType"],
    deliveryAddress: String(o.delivery_address ?? ""),
    deliveryZoneId: o.delivery_zone_id ? String(o.delivery_zone_id) : undefined,
    deliveryZoneName: o.delivery_zone_name
      ? String(o.delivery_zone_name)
      : undefined,
    estimatedDeliveryMinutes: o.estimated_delivery_minutes
      ? Number(o.estimated_delivery_minutes)
      : undefined,
    specialInstructions: String(o.special_instructions ?? ""),
    items: (o.items ?? []) as OrderRecord["items"],
    subtotalInr: Number(o.subtotal_inr ?? 0),
    discountInr: Number(o.discount_inr ?? 0),
    couponCode: o.coupon_code ? String(o.coupon_code) : undefined,
    taxInr: Number(o.tax_inr ?? 0),
    deliveryFeeInr: Number(o.delivery_fee_inr ?? 0),
    totalInr: Number(o.total_inr ?? 0),
    status: normalizeOrderStatus(String(o.status ?? "placed")),
    paymentStatus: (o.payment_status ?? "unpaid") as PaymentStatus,
    paymentMethod: (o.payment_method ??
      "whatsapp_request") as OrderRecord["paymentMethod"],
    paymentReference: o.payment_reference
      ? String(o.payment_reference)
      : undefined,
    razorpayOrderId: o.razorpay_order_id ? String(o.razorpay_order_id) : undefined,
    razorpayPaymentId: o.razorpay_payment_id ? String(o.razorpay_payment_id) : undefined,
    razorpaySignatureVerified: Boolean(o.razorpay_signature_verified),
    paymentMode: (o.payment_mode === "test" ? "test" : "offline") as OrderRecord["paymentMode"],
    paymentFailureReason: o.payment_failure_reason
      ? String(o.payment_failure_reason)
      : undefined,
    whatsappOptIn: Boolean(o.whatsapp_opt_in),
    whatsappOptInAt: o.whatsapp_opt_in_at
      ? String(o.whatsapp_opt_in_at)
      : undefined,
    channel: (o.channel ?? "web_request") as OrderRecord["channel"],
    assignedRiderId: o.assigned_rider_id
      ? String(o.assigned_rider_id)
      : undefined,
    assignedRiderName: o.assigned_rider_name
      ? String(o.assigned_rider_name)
      : undefined,
    assignedRiderPhone: o.assigned_rider_phone
      ? String(o.assigned_rider_phone)
      : undefined,
    deliveryOtp: o.delivery_otp ? String(o.delivery_otp) : undefined,
    pickedUpAt: o.picked_up_at ? String(o.picked_up_at) : undefined,
    deliveredAt: o.delivered_at ? String(o.delivered_at) : undefined,
    tableNumber: o.table_number ? String(o.table_number) : undefined,
    isTestOrder: Boolean(o.is_test_order),
    idempotencyKey: o.idempotency_key ? String(o.idempotency_key) : undefined,
    statusHistory: Array.isArray(o.status_history)
      ? (o.status_history as OrderRecord["statusHistory"])
      : undefined,
    createdAt: String(o.created_at),
    updatedAt: String(o.updated_at),
  });
}

function computePopularCombinations(
  orders: OrderRecord[],
  menuItems: MenuItem[]
): { pairNames: [string, string]; itemIds: [string, string]; count: number }[] {
  const validIds = new Set(menuItems.map((m) => m.id));
  const pairCounts = new Map<
    string,
    { pairNames: [string, string]; itemIds: [string, string]; count: number }
  >();

  for (const order of orders) {
    if (order.status === "cancelled" || order.items.length < 2) continue;
    const uniqueItems = Array.from(
      new Map(
        order.items
          .filter((i) => validIds.has(i.menuItemId))
          .map((i) => [i.menuItemId, i])
      ).values()
    );
    for (let i = 0; i < uniqueItems.length; i++) {
      for (let j = i + 1; j < uniqueItems.length; j++) {
        const a = uniqueItems[i];
        const b = uniqueItems[j];
        const [first, second] = a.menuItemId < b.menuItemId ? [a, b] : [b, a];
        const key = `${first.menuItemId}::${second.menuItemId}`;
        const existing = pairCounts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          pairCounts.set(key, {
            pairNames: [first.name, second.name],
            itemIds: [first.menuItemId, second.menuItemId],
            count: 1,
          });
        }
      }
    }
  }

  return Array.from(pairCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
}

export async function logRestaurantEvent(
  eventType: RestaurantEventType,
  payload: Record<string, unknown>
): Promise<void> {
  const record: EventLogRecord = {
    id: crypto.randomUUID(),
    eventType,
    payload,
    createdAt: new Date().toISOString(),
  };
  await dispatchFutureAutomations(record);

  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient()!;
      await supabase.from("event_logs").insert({
        id: record.id,
        event_type: record.eventType,
        payload: record.payload,
        created_at: record.createdAt,
      });
      return;
    } catch {
      // Ignore if event_logs table is not migrated yet
    }
  }

  const store = await ensureLocalStore();
  store.eventLogs.unshift(record);
  if (store.eventLogs.length > 200) store.eventLogs = store.eventLogs.slice(0, 200);
  await saveLocalStore(store);
}

export async function getPublicBootstrapData(): Promise<{
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  reviews: ReviewRecord[];
  gallery: GalleryItem[];
  mediaAssets: MediaAssetRecord[];
  popularCombinations: {
    pairNames: [string, string];
    itemIds: [string, string];
    count: number;
  }[];
}> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient()!;
      const [
        settingsRes,
        catsRes,
        itemsRes,
        reviewsRes,
        galleryRes,
        ordersRes,
        mediaRes,
      ] = await Promise.all([
        supabase
          .from("restaurant_settings")
          .select("*")
          .eq("id", "default")
          .maybeSingle(),
        supabase
          .from("menu_categories")
          .select("*")
          .eq("is_active", true)
          .order("sort_order"),
        supabase.from("menu_items").select("*").order("sort_order"),
        supabase
          .from("reviews")
          .select("*")
          .eq("status", "approved")
          .order("created_at", { ascending: false }),
        supabase.from("gallery_items").select("*").order("sort_order"),
        supabase
          .from("orders")
          .select("id, order_code, status, items, created_at, updated_at")
          .neq("status", "cancelled")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("media_assets").select("*").order("sort_order"),
      ]);

      const settings = settingsRes.data
        ? mapSettingsRow(settingsRes.data)
        : INITIAL_SEED_DATA.settings;
      const categories =
        catsRes.data && catsRes.data.length > 0
          ? catsRes.data.map(mapCategoryRow)
          : INITIAL_SEED_DATA.categories;
      const rawItems =
        itemsRes.data && itemsRes.data.length > 0
          ? itemsRes.data.map(mapMenuItemRow)
          : INITIAL_SEED_DATA.menuItems;
      const menuItems =
        settings.showDemoMenu || isTestStageMode()
          ? rawItems
          : rawItems.filter((item) => item.isVerified && !item.isDemo);

      const reviews: ReviewRecord[] = (reviewsRes.data ?? []).map((r) => ({
        id: String(r.id),
        reviewerName: String(r.reviewer_name),
        rating: Number(r.rating),
        comment: String(r.comment),
        visitType: String(r.visit_type ?? "Dine-in"),
        status: r.status as ReviewStatus,
        managementResponse: String(r.management_response ?? ""),
        respondedAt: r.responded_at ? String(r.responded_at) : undefined,
        createdAt: String(r.created_at),
      }));

      const gallery: GalleryItem[] =
        galleryRes.data && galleryRes.data.length > 0
          ? galleryRes.data.map((g) => ({
              id: String(g.id),
              title: String(g.title),
              category: g.category as GalleryItem["category"],
              imageUrl: String(g.image_url),
              altText: String(g.alt_text),
              isPlaceholder: Boolean(g.is_placeholder),
              sortOrder: Number(g.sort_order ?? 0),
            }))
          : INITIAL_SEED_DATA.gallery;

      const mediaAssets: MediaAssetRecord[] =
        mediaRes.data && mediaRes.data.length > 0
          ? mediaRes.data.map(mapMediaAssetRow)
          : INITIAL_SEED_DATA.mediaAssets;

      const orders = (ordersRes.data ?? []).map((o) =>
        normalizeOrderRecord({
          id: String(o.id),
          orderCode: String(o.order_code),
          status: normalizeOrderStatus(String(o.status)),
          items: (o.items ?? []) as OrderRecord["items"],
          createdAt: String(o.created_at),
          updatedAt: String(o.updated_at),
        })
      );

      return {
        settings,
        categories,
        menuItems,
        reviews,
        gallery,
        mediaAssets,
        popularCombinations: computePopularCombinations(orders, menuItems),
      };
    } catch (err) {
      console.error("Supabase read failed, falling back to local store:", err);
    }
  }

  const store = await ensureLocalStore();
  const menuItems =
    store.settings.showDemoMenu || isTestStageMode()
      ? store.menuItems
      : store.menuItems.filter((item) => item.isVerified && !item.isDemo);

  return {
    settings: store.settings,
    categories: store.categories.filter((c) => c.isActive),
    menuItems: menuItems.sort((a, b) => a.sortOrder - b.sortOrder),
    reviews: store.reviews.filter((r) => r.status === "approved"),
    gallery: store.gallery.sort((a, b) => a.sortOrder - b.sortOrder),
    mediaAssets: store.mediaAssets.sort((a, b) => a.sortOrder - b.sortOrder),
    popularCombinations: computePopularCombinations(store.orders, menuItems),
  };
}

export async function getAllMenuItems(): Promise<MenuItem[]> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient()!;
      const { data } = await supabase
        .from("menu_items")
        .select("*")
        .order("sort_order");
      if (data && data.length > 0) {
        return data.map(mapMenuItemRow);
      }
      return INITIAL_SEED_DATA.menuItems;
    } catch (err) {
      console.error("Supabase getAllMenuItems failed, using fallback:", err);
    }
  }
  const store = await ensureLocalStore();
  return store.menuItems.sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getRestaurantSettings(): Promise<RestaurantSettings> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient()!;
      const { data } = await supabase
        .from("restaurant_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();
      return data ? mapSettingsRow(data) : {
        ...INITIAL_SEED_DATA.settings,
        whatsappProvider: defaultWhatsAppProvider(),
      };
    } catch (err) {
      console.error("Supabase settings read failed, using fallback:", err);
    }
  }
  const store = await ensureLocalStore();
  return {
    ...store.settings,
    whatsappProvider:
      store.settings.whatsappProvider ?? defaultWhatsAppProvider(),
  };
}

export async function updateRestaurantSettings(
  next: Partial<RestaurantSettings>
): Promise<RestaurantSettings> {
  const current = await getRestaurantSettings();
  const merged: RestaurantSettings = {
    ...current,
    ...next,
    id: "default",
    onlinePaymentEnabled: false, // Razorpay intentionally disabled at this stage
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("restaurant_settings").upsert({
      id: "default",
      restaurant_name: merged.restaurantName,
      parent_brand: merged.parentBrand,
      business_type: merged.businessType,
      address: merged.address,
      phone: merged.phone,
      whatsapp_number: merged.whatsappNumber,
      whatsapp_confirmed: merged.whatsappConfirmed,
      price_range: merged.priceRange,
      google_rating: merged.googleRating,
      google_review_count: merged.googleReviewCount,
      rating_updated_label: merged.ratingUpdatedLabel,
      google_review_url: merged.googleReviewUrl,
      google_review_url_verified: merged.googleReviewUrlVerified,
      opening_time: merged.openingTime,
      closing_time: merged.closingTime,
      hours_verified: merged.hoursVerified,
      hours_note: merged.hoursNote,
      services: merged.services,
      maps_plus_code: merged.mapsPlusCode,
      google_place_id: merged.googlePlaceId,
      hero_image_url: merged.heroImageUrl,
      exterior_image_url: merged.exteriorImageUrl,
      instagram_url: merged.instagramUrl,
      instagram_verified: merged.instagramVerified,
      facebook_url: merged.facebookUrl,
      facebook_verified: merged.facebookVerified,
      swiggy_url: merged.swiggyUrl,
      swiggy_verified: merged.swiggyVerified,
      ga_measurement_id: merged.gaMeasurementId,
      meta_pixel_id: merged.metaPixelId,
      tax_rate_percent: merged.taxRatePercent,
      taxes_verified: merged.taxesVerified,
      delivery_fee_inr: merged.deliveryFeeInr,
      delivery_fee_verified: merged.deliveryFeeVerified,
      delivery_radius_km: merged.deliveryRadiusKm,
      min_order_inr: merged.minOrderInr,
      base_delivery_charge_inr: merged.baseDeliveryChargeInr,
      per_km_charge_inr: merged.perKmChargeInr,
      delivery_zones: merged.deliveryZones,
      cod_enabled: merged.codEnabled,
      require_delivery_otp: merged.requireDeliveryOtp,
      online_payment_enabled: false,
      combo_discount_percent: merged.comboDiscountPercent,
      loyalty_enabled: merged.loyaltyEnabled,
      points_per_100_inr: merged.pointsPer100Inr,
      point_value_inr: merged.pointValueInr,
      catering_enabled: merged.cateringEnabled,
      approved_catering_types: merged.approvedCateringTypes,
      whatsapp_cloud_api_enabled: merged.whatsappCloudApiEnabled,
      whatsapp_provider: merged.whatsappProvider ?? defaultWhatsAppProvider(),
      kitchen_sound_enabled: merged.kitchenSoundEnabled,
      show_demo_menu: merged.showDemoMenu,
      promo_banner_enabled: merged.promoBannerEnabled,
      promo_banner_text: merged.promoBannerText,
      updated_at: merged.updatedAt,
    });
    if (error) throw new Error(error.message);
    return merged;
  }

  return withLocalStoreMutation(async (store) => {
    const updated: RestaurantSettings = {
      ...store.settings,
      whatsappProvider:
        store.settings.whatsappProvider ?? defaultWhatsAppProvider(),
      ...next,
      id: "default",
      onlinePaymentEnabled: false,
      updatedAt: new Date().toISOString(),
    };
    store.settings = updated;
    await saveLocalStore(store);
    return updated;
  });
}

export async function getAdminSnapshot(): Promise<
  Omit<
    StoreSnapshot,
    "localAdmin" | "riders" | "whatsappOptOuts" | "whatsappSessions"
  > & {
    riders: RiderPublic[];
    whatsappLogStorageAvailable: boolean;
  }
> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const [
      settingsRes,
      catsRes,
      itemsRes,
      ordersRes,
      resRes,
      reviewsRes,
      galleryRes,
      couponsRes,
      ridersRes,
      tablesRes,
      cateringRes,
      customersRes,
      eventsRes,
      mediaRes,
      importRes,
      txRes,
      whatsappLogsRes,
    ] = await Promise.all([
      supabase.from("restaurant_settings").select("*").eq("id", "default").maybeSingle(),
      supabase.from("menu_categories").select("*").order("sort_order"),
      supabase.from("menu_items").select("*").order("sort_order"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("reservations").select("*").order("created_at", { ascending: false }),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }),
      supabase.from("gallery_items").select("*").order("sort_order"),
      supabase.from("coupons").select("*").order("created_at", { ascending: false }),
      supabase.from("riders").select("id, name, phone, vehicle, is_available").order("created_at"),
      supabase.from("restaurant_tables").select("*").order("table_number"),
      supabase.from("catering_enquiries").select("*").order("created_at", { ascending: false }),
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("event_logs").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("media_assets").select("*").order("sort_order"),
      supabase.from("menu_import_queue").select("*"),
      supabase.from("payment_transactions").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("whatsapp_message_logs").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    if (whatsappLogsRes.error) {
      console.error("WhatsApp message log query failed", {
        code: whatsappLogsRes.error.code ?? "unknown",
      });
    }

    return {
      settings: settingsRes.data
        ? mapSettingsRow(settingsRes.data)
        : {
            ...INITIAL_SEED_DATA.settings,
            whatsappProvider: defaultWhatsAppProvider(),
          },
      categories: (catsRes.data ?? []).map(mapCategoryRow),
      menuItems: (itemsRes.data ?? []).map(mapMenuItemRow),
      orders: (ordersRes.data ?? []).map(mapOrderRow),
      reservations: (resRes.data ?? []).map((r) => ({
        id: String(r.id),
        reservationCode: String(r.reservation_code),
        customerName: String(r.customer_name),
        customerPhone: String(r.customer_phone),
        reservationDate: String(r.reservation_date),
        reservationTime: String(r.reservation_time),
        guestCount: Number(r.guest_count),
        specialRequests: String(r.special_requests ?? ""),
        status: r.status as ReservationStatus,
        staffNotes: String(r.staff_notes ?? ""),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      })),
      reviews: (reviewsRes.data ?? []).map((r) => ({
        id: String(r.id),
        reviewerName: String(r.reviewer_name),
        rating: Number(r.rating),
        comment: String(r.comment),
        visitType: String(r.visit_type ?? "Dine-in"),
        status: r.status as ReviewStatus,
        managementResponse: String(r.management_response ?? ""),
        respondedAt: r.responded_at ? String(r.responded_at) : undefined,
        createdAt: String(r.created_at),
      })),
      gallery: (galleryRes.data ?? []).map((g) => ({
        id: String(g.id),
        title: String(g.title),
        category: g.category as GalleryItem["category"],
        imageUrl: String(g.image_url),
        altText: String(g.alt_text),
        isPlaceholder: Boolean(g.is_placeholder),
        sortOrder: Number(g.sort_order ?? 0),
      })),
      coupons: (couponsRes.data ?? []).map((c) => ({
        id: String(c.id),
        code: String(c.code),
        description: String(c.description ?? ""),
        discountType: c.discount_type as CouponRecord["discountType"],
        discountValue: Number(c.discount_value),
        minOrderInr: Number(c.min_order_inr ?? 0),
        maxDiscountInr: Number(c.max_discount_inr ?? 0),
        isActive: Boolean(c.is_active),
        expiresAt: c.expires_at ? String(c.expires_at) : undefined,
      })),
      riders: (ridersRes.data ?? []).map((r) => ({
        id: String(r.id),
        name: String(r.name),
        phone: String(r.phone),
        vehicle: String(r.vehicle),
        isAvailable: Boolean(r.is_available),
      })),
      tables: (tablesRes.data ?? []).map((t) => ({
        id: String(t.id),
        tableNumber: String(t.table_number),
        label: String(t.label),
        seats: Number(t.seats ?? 4),
        token: String(t.token),
        isActive: Boolean(t.is_active),
      })),
      cateringEnquiries: (cateringRes.data ?? []).map(mapCateringRow),
      customers: (customersRes.data ?? []).map(mapCustomerRow),
      eventLogs: (eventsRes.data ?? []).map((e) => ({
        id: String(e.id),
        eventType: String(e.event_type),
        payload: (e.payload ?? {}) as Record<string, unknown>,
        createdAt: String(e.created_at),
      })),
      whatsappMessageLogs: (whatsappLogsRes.data ?? []).map(
        mapWhatsAppMessageLogRow
      ),
      whatsappLogStorageAvailable: !whatsappLogsRes.error,
      mediaAssets:
        mediaRes.data && mediaRes.data.length > 0
          ? mediaRes.data.map(mapMediaAssetRow)
          : INITIAL_SEED_DATA.mediaAssets,
      menuImportQueue:
        importRes.data && importRes.data.length > 0
          ? importRes.data.map(mapImportRow)
          : INITIAL_SEED_DATA.menuImportQueue,
      paymentTransactions: (txRes.data ?? []).map((t) => ({
        id: String(t.id),
        purpose: t.purpose as PaymentTransactionRecord["purpose"],
        referenceCode: String(t.reference_code),
        razorpayOrderId: String(t.razorpay_order_id),
        razorpayPaymentId: t.razorpay_payment_id ? String(t.razorpay_payment_id) : undefined,
        webhookEventId: t.webhook_event_id ? String(t.webhook_event_id) : undefined,
        eventType: String(t.event_type),
        amountPaise: Number(t.amount_paise ?? 0),
        currency: String(t.currency ?? "INR"),
        status: t.status as PaymentTransactionRecord["status"],
        paymentMode: "test",
        signatureVerified: Boolean(t.signature_verified),
        failureReason: t.failure_reason ? String(t.failure_reason) : undefined,
        createdAt: String(t.created_at),
        updatedAt: String(t.updated_at),
      })),
    };
  }

  assertHostedPersistentStorage("admin snapshot");
  const store = await ensureLocalStore();
  const {
    localAdmin: _ignored,
    riders,
    whatsappOptOuts: _whatsappOptOuts,
    whatsappSessions: _whatsappSessions,
    ...rest
  } = store;
  void _ignored;
  void _whatsappOptOuts;
  void _whatsappSessions;
  return {
    ...rest,
    settings: {
      ...rest.settings,
      whatsappProvider:
        rest.settings.whatsappProvider ?? defaultWhatsAppProvider(),
    },
    whatsappLogStorageAvailable:
      !process.env.VERCEL || isSupabaseAdminConfigured(),
    riders: riders.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      vehicle: r.vehicle,
      isAvailable: r.isAvailable,
    })),
  };
}

function mapCateringRow(row: Record<string, unknown>): CateringEnquiry {
  return {
    id: String(row.id),
    enquiryCode: String(row.enquiry_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email ?? ""),
    eventType: String(row.event_type),
    eventDate: String(row.event_date),
    eventLocation: String(row.event_location),
    guestCount: Number(row.guest_count),
    preferredCuisine: String(row.preferred_cuisine),
    foodPreferences: String(row.food_preferences ?? ""),
    estimatedBudget: String(row.estimated_budget ?? ""),
    serviceRequirements: String(row.service_requirements ?? ""),
    additionalInstructions: String(row.additional_instructions ?? ""),
    status: row.status as CateringStatus,
    quotationNumber: row.quotation_number ? String(row.quotation_number) : undefined,
    quotationItems: Array.isArray(row.quotation_items)
      ? (row.quotation_items as CateringQuotationLine[])
      : [],
    quotationTotalInr: Number(row.quotation_total_inr ?? 0),
    advanceRequiredInr: Number(row.advance_required_inr ?? 0),
    advancePaidInr: Number(row.advance_paid_inr ?? 0),
    advancePaymentStatus: (row.advance_payment_status ??
      "unpaid") as CateringEnquiry["advancePaymentStatus"],
    advanceRazorpayOrderId: row.advance_razorpay_order_id
      ? String(row.advance_razorpay_order_id)
      : undefined,
    advanceRazorpayPaymentId: row.advance_razorpay_payment_id
      ? String(row.advance_razorpay_payment_id)
      : undefined,
    advancePaymentMode:
      row.advance_payment_mode === "test" ? "test" : "offline",
    isTestCateringPayment: Boolean(row.is_test_catering_payment),
    staffNotes: String(row.staff_notes ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapCustomerRow(row: Record<string, unknown>): CustomerAccount {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : undefined,
    address: row.address ? String(row.address) : undefined,
    birthday: row.birthday ? String(row.birthday) : undefined,
    referralCode: String(row.referral_code),
    referredBy: row.referred_by ? String(row.referred_by) : undefined,
    pointsBalance: Number(row.points_balance ?? 0),
    tier: (row.tier ?? "Bronze") as CustomerAccount["tier"],
    createdAt: String(row.created_at),
  };
}

// Coupon Validation & CRUD
export async function validateCoupon(
  rawCode: string,
  subtotalInr: number
): Promise<{ valid: boolean; discountInr: number; coupon?: CouponRecord; reason?: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { valid: false, discountInr: 0, reason: "Enter a coupon code." };

  let coupon: CouponRecord | undefined;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (data) {
      coupon = {
        id: String(data.id),
        code: String(data.code),
        description: String(data.description ?? ""),
        discountType: data.discount_type as CouponRecord["discountType"],
        discountValue: Number(data.discount_value),
        minOrderInr: Number(data.min_order_inr ?? 0),
        maxDiscountInr: Number(data.max_discount_inr ?? 0),
        isActive: Boolean(data.is_active),
        expiresAt: data.expires_at ? String(data.expires_at) : undefined,
      };
    }
  } else {
    const store = await ensureLocalStore();
    coupon = store.coupons.find((c) => c.code.toUpperCase() === code);
  }

  if (!coupon || !coupon.isActive) {
    return { valid: false, discountInr: 0, reason: "Coupon code is invalid or inactive." };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discountInr: 0, reason: "This coupon has expired." };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum subtotal of ₹${coupon.minOrderInr} required.`,
    };
  }

  let discount =
    coupon.discountType === "percent"
      ? Math.round((subtotalInr * coupon.discountValue) / 100)
      : coupon.discountValue;
  if (coupon.maxDiscountInr > 0) {
    discount = Math.min(discount, coupon.maxDiscountInr);
  }
  discount = Math.min(discount, subtotalInr);

  return { valid: true, discountInr: discount, coupon };
}

export async function upsertCoupon(
  coupon: Omit<CouponRecord, "id"> & { id?: string }
): Promise<CouponRecord> {
  const record: CouponRecord = {
    ...coupon,
    id: coupon.id || crypto.randomUUID(),
    code: coupon.code.trim().toUpperCase(),
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("coupons").upsert({
      id: record.id,
      code: record.code,
      description: record.description,
      discount_type: record.discountType,
      discount_value: record.discountValue,
      min_order_inr: record.minOrderInr,
      max_discount_inr: record.maxDiscountInr,
      is_active: record.isActive,
      expires_at: record.expiresAt || null,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  const idx = store.coupons.findIndex(
    (c) => c.id === record.id || c.code === record.code
  );
  if (idx >= 0) store.coupons[idx] = record;
  else store.coupons.unshift(record);
  await saveLocalStore(store);
  return record;
}

export async function deleteCoupon(id: string): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    await supabase.from("coupons").delete().eq("id", id);
    return;
  }
  const store = await ensureLocalStore();
  store.coupons = store.coupons.filter((c) => c.id !== id);
  await saveLocalStore(store);
}

// Orders, Tracking, Kitchen & Delivery
export async function findOrderByIdempotencyKey(
  key: string
): Promise<OrderRecord | null> {
  if (!key) return null;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("idempotency_key", key)
      .maybeSingle();
    return data ? mapOrderRow(data) : null;
  }
  const store = await ensureLocalStore();
  return store.orders.find((o) => o.idempotencyKey === key) ?? null;
}

export async function createOrderRecord(
  order: Omit<
    OrderRecord,
    "id" | "invoiceNumber" | "statusHistory" | "createdAt" | "updatedAt"
  >
): Promise<OrderRecord> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const invoiceNumber = `INV-${order.orderCode.replace("FM-", "")}`;
  const record = normalizeOrderRecord({
    ...order,
    id,
    invoiceNumber,
    statusHistory: [
      {
        status: order.status,
        timestamp: now,
        note: "Order submitted to Food Mafia",
      },
    ],
    createdAt: now,
    updatedAt: now,
  });

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("orders").insert({
      id: record.id,
      order_code: record.orderCode,
      invoice_number: record.invoiceNumber,
      customer_name: record.customerName,
      customer_phone: record.customerPhone,
      customer_id: record.customerId || null,
      order_type: record.orderType,
      delivery_address: record.deliveryAddress,
      delivery_zone_id: record.deliveryZoneId || null,
      delivery_zone_name: record.deliveryZoneName || null,
      estimated_delivery_minutes: record.estimatedDeliveryMinutes || null,
      special_instructions: record.specialInstructions,
      items: record.items,
      subtotal_inr: record.subtotalInr,
      discount_inr: record.discountInr,
      coupon_code: record.couponCode || null,
      tax_inr: record.taxInr,
      delivery_fee_inr: record.deliveryFeeInr,
      total_inr: record.totalInr,
      status: record.status,
      payment_status: record.paymentStatus,
      payment_method: record.paymentMethod,
      payment_reference: record.paymentReference || null,
      razorpay_order_id: record.razorpayOrderId || null,
      razorpay_payment_id: record.razorpayPaymentId || null,
      razorpay_signature_verified: Boolean(record.razorpaySignatureVerified),
      payment_mode: record.paymentMode || "offline",
      payment_failure_reason: record.paymentFailureReason || null,
      whatsapp_opt_in: record.whatsappOptIn,
      whatsapp_opt_in_at: record.whatsappOptInAt || null,
      channel: record.channel,
      delivery_otp: record.deliveryOtp || null,
      table_number: record.tableNumber || null,
      is_test_order: Boolean(record.isTestOrder),
      idempotency_key: record.idempotencyKey || null,
      status_history: record.statusHistory,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error) throw new Error(error.message);
  } else {
    await withLocalStoreMutation(async (store) => {
      store.orders.unshift(record);
      await saveLocalStore(store);
    });
  }

  await logRestaurantEvent("order.placed", {
    orderCode: record.orderCode,
    orderType: record.orderType,
    totalInr: record.totalInr,
  });

  return record;
}

  function mapWhatsAppMessageLogRow(
    row: Record<string, unknown>
  ): WhatsAppMessageLogRecord {
    return {
      id: String(row.id),
      orderCode: String(row.order_code),
      eventType: row.event_type as WhatsAppMessageLogRecord["eventType"],
      provider: row.provider === "twilio" ? "twilio" : "meta",
      environment: row.environment as WhatsAppMessageLogRecord["environment"],
      dedupeKey: String(row.dedupe_key),
      recipientPhone: row.recipient_phone
        ? String(row.recipient_phone)
        : undefined,
      templateName: row.template_name ? String(row.template_name) : undefined,
      providerMessageId: row.provider_message_id
        ? String(row.provider_message_id)
        : undefined,
      status: row.status as WhatsAppMessageLogRecord["status"],
      retryable: Boolean(row.retryable),
      retryCount: Number(row.retry_count ?? 0),
      failureReason: row.failure_reason
        ? String(row.failure_reason)
        : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deliveredAt: row.delivered_at ? String(row.delivered_at) : undefined,
      readAt: row.read_at ? String(row.read_at) : undefined,
    };
  }

  type WhatsAppMessageClaim = Omit<
    WhatsAppMessageLogRecord,
    | "id"
    | "status"
    | "retryable"
    | "retryCount"
    | "createdAt"
    | "updatedAt"
    | "providerMessageId"
    | "failureReason"
    | "deliveredAt"
    | "readAt"
  >;

  export async function claimWhatsAppMessage(
    claim: WhatsAppMessageClaim
  ): Promise<WhatsAppMessageLogRecord | null> {
    const now = new Date().toISOString();
    const record: WhatsAppMessageLogRecord = {
      ...claim,
      id: crypto.randomUUID(),
      status: "queued",
      retryable: false,
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { error } = await supabase.from("whatsapp_message_logs").insert({
        id: record.id,
        order_code: record.orderCode,
        event_type: record.eventType,
        provider: record.provider,
        environment: record.environment,
        dedupe_key: record.dedupeKey,
        recipient_phone: record.recipientPhone ?? null,
        template_name: record.templateName ?? null,
        status: record.status,
        retryable: record.retryable,
        retry_count: record.retryCount,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
      });
      if (error?.code === "23505") return null;
      if (error) throw new Error("WhatsApp notification claim could not be saved.");
      return record;
    }

    return withLocalStoreMutation(async (store) => {
      if (
        store.whatsappMessageLogs.some(
          (entry) =>
            entry.environment === record.environment &&
            entry.dedupeKey === record.dedupeKey
        )
      ) {
        return null;
      }
      store.whatsappMessageLogs.unshift(record);
      await saveLocalStore(store);
      return record;
    });
  }

  type WhatsAppMessageUpdate = Partial<
    Pick<
      WhatsAppMessageLogRecord,
      | "status"
      | "retryable"
      | "retryCount"
      | "providerMessageId"
      | "failureReason"
      | "deliveredAt"
      | "readAt"
    >
  >;

  function toWhatsAppMessageUpdate(
    patch: WhatsAppMessageUpdate
  ): Record<string, unknown> {
    const now = new Date().toISOString();
    const update: Record<string, unknown> = {
      updated_at: now,
    };
    if (patch.status !== undefined) {
      update.status = patch.status;
      if (patch.status === "delivered" && patch.deliveredAt === undefined) {
        update.delivered_at = now;
      }
      if (patch.status === "read" && patch.readAt === undefined) {
        update.read_at = now;
      }
    }
    if (patch.retryable !== undefined) update.retryable = patch.retryable;
    if (patch.retryCount !== undefined) update.retry_count = patch.retryCount;
    if (patch.providerMessageId !== undefined) {
      update.provider_message_id = patch.providerMessageId;
    }
    if (patch.failureReason !== undefined) {
      update.failure_reason = patch.failureReason;
    }
    if (patch.deliveredAt !== undefined) update.delivered_at = patch.deliveredAt;
    if (patch.readAt !== undefined) update.read_at = patch.readAt;
    return update;
  }

  export async function updateWhatsAppMessageLog(
    id: string,
    patch: WhatsAppMessageUpdate
  ): Promise<void> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_message_logs")
        .update(toWhatsAppMessageUpdate(patch))
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        throw new Error("WhatsApp notification status could not be saved.");
      }
      return;
    }

    await withLocalStoreMutation(async (store) => {
      const record = store.whatsappMessageLogs.find((entry) => entry.id === id);
      if (!record) throw new Error("WhatsApp notification log was not found.");
      const now = new Date().toISOString();
      Object.assign(
        record,
        patch,
        patch.status === "delivered" && !record.deliveredAt && patch.deliveredAt === undefined
          ? { deliveredAt: now }
          : {},
        patch.status === "read" && !record.readAt && patch.readAt === undefined
          ? { readAt: now }
          : {},
        { updatedAt: now }
      );
      await saveLocalStore(store);
    });
  }

  export async function getWhatsAppMessageLogById(
    id: string
  ): Promise<WhatsAppMessageLogRecord | null> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_message_logs")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error("WhatsApp notification log could not be loaded.");
      return data ? mapWhatsAppMessageLogRow(data) : null;
    }

    const store = await ensureLocalStore();
    return store.whatsappMessageLogs.find((entry) => entry.id === id) ?? null;
  }

  export async function getWhatsAppMessageLogByDedupeKey(
    environment: "test" | "production",
    dedupeKey: string
  ): Promise<WhatsAppMessageLogRecord | null> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_message_logs")
        .select("*")
        .eq("environment", environment)
        .eq("dedupe_key", dedupeKey)
        .maybeSingle();
      if (error) throw new Error("WhatsApp notification log could not be loaded.");
      return data ? mapWhatsAppMessageLogRow(data) : null;
    }

    const store = await ensureLocalStore();
    return (
      store.whatsappMessageLogs.find(
        (entry) =>
          entry.environment === environment && entry.dedupeKey === dedupeKey
      ) ?? null
    );
  }

  export async function listPendingRetryableWhatsAppLogs(
    environment: "test" | "production",
    filter?: {
      provider?: "meta" | "twilio";
      recipientPhone?: string;
      orderCode?: string;
    }
  ): Promise<WhatsAppMessageLogRecord[]> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      let query = supabase
        .from("whatsapp_message_logs")
        .select("*")
        .eq("environment", environment)
        .eq("retryable", true)
        .in("status", ["failed", "skipped"])
        .lt("retry_count", 3)
        .order("created_at", { ascending: true })
        .limit(50);
      if (filter?.provider) query = query.eq("provider", filter.provider);
      if (filter?.recipientPhone) {
        query = query.eq("recipient_phone", filter.recipientPhone);
      }
      if (filter?.orderCode) query = query.eq("order_code", filter.orderCode);
      const { data, error } = await query;
      if (error) {
        throw new Error("Pending WhatsApp notifications could not be loaded.");
      }
      return (data ?? []).map(mapWhatsAppMessageLogRow);
    }

    const store = await ensureLocalStore();
    return store.whatsappMessageLogs
      .filter((entry) => {
        if (entry.environment !== environment) return false;
        if (!entry.retryable) return false;
        if (entry.status !== "failed" && entry.status !== "skipped") return false;
        if (entry.retryCount >= 3) return false;
        if (filter?.provider && entry.provider !== filter.provider) return false;
        if (
          filter?.recipientPhone &&
          entry.recipientPhone !== filter.recipientPhone
        ) {
          return false;
        }
        if (filter?.orderCode && entry.orderCode !== filter.orderCode) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }

  export async function requeueWhatsAppMessage(
    id: string
  ): Promise<WhatsAppMessageLogRecord | null> {
    const allowedStatuses = ["failed", "skipped"];
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data: current, error: readError } = await supabase
        .from("whatsapp_message_logs")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (readError) throw new Error("WhatsApp notification retry could not be loaded.");
      if (!current) return null;

      const currentRecord = mapWhatsAppMessageLogRow(current);
      if (
        !currentRecord.retryable ||
        !allowedStatuses.includes(currentRecord.status) ||
        currentRecord.retryCount >= 3
      ) {
        return null;
      }

      const { data: retried, error: updateError } = await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "queued",
          retryable: false,
          retry_count: currentRecord.retryCount + 1,
          failure_reason: null,
          provider_message_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("status", currentRecord.status)
        .eq("retryable", true)
        .eq("retry_count", currentRecord.retryCount)
        .select("*")
        .maybeSingle();
      if (updateError) {
        throw new Error("WhatsApp notification retry could not be saved.");
      }
      return retried ? mapWhatsAppMessageLogRow(retried) : null;
    }

    return withLocalStoreMutation(async (store) => {
      const record = store.whatsappMessageLogs.find((entry) => entry.id === id);
      if (
        !record ||
        !record.retryable ||
        !allowedStatuses.includes(record.status) ||
        record.retryCount >= 3
      ) {
        return null;
      }
      Object.assign(record, {
        status: "queued" as const,
        retryable: false,
        retryCount: record.retryCount + 1,
        failureReason: undefined,
        providerMessageId: undefined,
        updatedAt: new Date().toISOString(),
      });
      await saveLocalStore(store);
      return record;
    });
  }

  export async function updateWhatsAppMessageByProviderId(
    providerMessageId: string,
    patch: WhatsAppMessageUpdate
  ): Promise<WhatsAppMessageLogRecord | null> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_message_logs")
        .update(toWhatsAppMessageUpdate(patch))
        .eq("provider_message_id", providerMessageId)
        .select("*")
        .maybeSingle();
      if (error) throw new Error("WhatsApp delivery status could not be saved.");
      return data ? mapWhatsAppMessageLogRow(data) : null;
    }

    return withLocalStoreMutation(async (store) => {
      const record = store.whatsappMessageLogs.find(
        (entry) => entry.providerMessageId === providerMessageId
      );
      if (!record) return null;
      const now = new Date().toISOString();
      Object.assign(
        record,
        patch,
        patch.status === "delivered" && !record.deliveredAt && patch.deliveredAt === undefined
          ? { deliveredAt: now }
          : {},
        patch.status === "read" && !record.readAt && patch.readAt === undefined
          ? { readAt: now }
          : {},
        { updatedAt: now }
      );
      await saveLocalStore(store);
      return record;
    });
  }

  export async function listWhatsAppMessageLogs(
    limit = 50
  ): Promise<WhatsAppMessageLogRecord[]> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_message_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) {
        console.error("WhatsApp message log list failed", {
          code: error.code ?? "unknown",
        });
        return [];
      }
      return (data ?? []).map(mapWhatsAppMessageLogRow);
    }
    const store = await ensureLocalStore();
    return store.whatsappMessageLogs.slice(0, limit);
  }

  export async function isWhatsAppPhoneOptedOut(phone: string): Promise<boolean> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("whatsapp_opt_outs")
        .select("phone")
        .eq("phone", phone)
        .maybeSingle();
      if (error) throw new Error("WhatsApp contact preference could not be checked.");
      return Boolean(data);
    }
    const store = await ensureLocalStore();
    return store.whatsappOptOuts.includes(phone);
  }

  export async function recordWhatsAppOptOut(phone: string): Promise<void> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { error } = await supabase.from("whatsapp_opt_outs").upsert({
        phone,
        created_at: new Date().toISOString(),
      });
      if (error) throw new Error("WhatsApp opt-out could not be saved.");
      return;
    }
    await withLocalStoreMutation(async (store) => {
      if (!store.whatsappOptOuts.includes(phone)) {
        store.whatsappOptOuts.push(phone);
        await saveLocalStore(store);
      }
    });
  }

  export async function clearWhatsAppOptOut(phone: string): Promise<void> {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { error } = await supabase.from("whatsapp_opt_outs").delete().eq("phone", phone);
      if (error) throw new Error("WhatsApp consent could not be saved.");
      return;
    }
    await withLocalStoreMutation(async (store) => {
      if (store.whatsappOptOuts.includes(phone)) {
        store.whatsappOptOuts = store.whatsappOptOuts.filter((entry) => entry !== phone);
        await saveLocalStore(store);
      }
    });
  }

  export async function recordWhatsAppInboundSession(
    phone: string,
    receivedAt = new Date().toISOString()
  ): Promise<void> {
    if (!/^91[6-9]\d{9}$/.test(phone)) {
      throw new Error("WhatsApp session phone is invalid.");
    }
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { error } = await supabase.from("whatsapp_customer_sessions").upsert(
        {
          phone,
          last_inbound_at: receivedAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "phone" }
      );
      if (error) throw new Error("WhatsApp customer session could not be saved.");
      return;
    }

    await withLocalStoreMutation(async (store) => {
      store.whatsappSessions[phone] = receivedAt;
      await saveLocalStore(store);
    });
  }

  export async function hasActiveWhatsAppSession(
    phone: string,
    now = Date.now()
  ): Promise<boolean> {
    let lastInboundAt: string | undefined;
    let supabaseClient: ReturnType<typeof createSupabaseAdminClient> | null = null;
    if (isSupabaseAdminConfigured()) {
      supabaseClient = createSupabaseAdminClient()!;
      const { data, error } = await supabaseClient
        .from("whatsapp_customer_sessions")
        .select("last_inbound_at")
        .eq("phone", phone)
        .maybeSingle();
      if (error) throw new Error("WhatsApp customer session could not be loaded.");
      lastInboundAt = data?.last_inbound_at
        ? String(data.last_inbound_at)
        : undefined;
    } else {
      const store = await ensureLocalStore();
      lastInboundAt = store.whatsappSessions[phone];
    }

    if (!lastInboundAt) return false;
    const timestamp = new Date(lastInboundAt).getTime();
    const isActive =
      Number.isFinite(timestamp) &&
      timestamp <= now + 60_000 &&
      now - timestamp < 24 * 60 * 60 * 1000;
    if (!isActive) {
      if (supabaseClient) {
        const { error } = await supabaseClient
          .from("whatsapp_customer_sessions")
          .delete()
          .eq("phone", phone);
        if (error) throw new Error("Expired WhatsApp customer session could not be removed.");
      } else {
        await withLocalStoreMutation(async (store) => {
          if (store.whatsappSessions[phone]) {
            delete store.whatsappSessions[phone];
            await saveLocalStore(store);
          }
        });
      }
    }
    return isActive;
  }

export async function getOrderByCode(
  orderCode: string
): Promise<OrderRecord | null> {
  const normalized = orderCode.trim().toUpperCase();
  if (!normalized) return null;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("order_code", normalized)
      .maybeSingle();
    return data ? mapOrderRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.orders.find((o) => o.orderCode.toUpperCase() === normalized) ?? null
  );
}

export async function getOrderById(id: string): Promise<OrderRecord | null> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return data ? mapOrderRow(data) : null;
  }
  const store = await ensureLocalStore();
  return store.orders.find((order) => order.id === id) ?? null;
}

export async function getOrdersByPhone(phone: string): Promise<OrderRecord[]> {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length < 10) return [];

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .ilike("customer_phone", `%${digits}`)
      .order("created_at", { ascending: false })
      .limit(25);
    return (data ?? []).map(mapOrderRow);
  }
  const store = await ensureLocalStore();
  return store.orders.filter(
    (o) => o.customerPhone.replace(/\D/g, "").slice(-10) === digits
  );
}

export async function getKitchenOrders(): Promise<KitchenOrderView[]> {
  const orders = (
    isSupabaseAdminConfigured()
      ? await (async () => {
          const supabase = createSupabaseAdminClient()!;
          const { data } = await supabase
            .from("orders")
            .select(
              "id, order_code, order_type, table_number, status, special_instructions, items, is_test_order, payment_method, payment_status, created_at, updated_at"
            )
            .neq("status", "cancelled")
            .order("created_at", { ascending: false })
            .limit(60);
          return (data ?? []).map((o) =>
            normalizeOrderRecord({
              id: String(o.id),
              orderCode: String(o.order_code),
              orderType: o.order_type as OrderRecord["orderType"],
              tableNumber: o.table_number ? String(o.table_number) : undefined,
              status: normalizeOrderStatus(String(o.status)),
              specialInstructions: String(o.special_instructions ?? ""),
              items: (o.items ?? []) as OrderRecord["items"],
              isTestOrder: Boolean(o.is_test_order),
              paymentMethod: (o.payment_method ??
                "whatsapp_request") as OrderRecord["paymentMethod"],
              paymentStatus: (o.payment_status ?? "unpaid") as PaymentStatus,
              createdAt: String(o.created_at),
              updatedAt: String(o.updated_at),
            })
          );
        })()
      : (await ensureLocalStore()).orders.filter((o) => o.status !== "cancelled")
  ).filter(
    (o) =>
      o.paymentMethod !== "razorpay_test" || o.paymentStatus === "paid"
  );

  return orders.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    orderType: o.orderType,
    tableNumber: o.tableNumber,
    status: o.status,
    specialInstructions: o.specialInstructions,
    isTestOrder: Boolean(o.isTestOrder),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    items: o.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      selectedOptions: item.selectedOptions.map((opt) => ({ label: opt.label })),
      specialInstructions: item.specialInstructions,
    })),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  }));
}

export async function updateOrderAdmin(
  id: string,
  patch: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    paymentReference?: string;
    razorpayPaymentId?: string;
    razorpaySignatureVerified?: boolean;
    paymentFailureReason?: string;
    assignedRiderId?: string;
    note?: string;
  }
): Promise<OrderRecord | null> {
  const now = new Date().toISOString();
  const settings = await getRestaurantSettings();

  let current: OrderRecord | null = null;
  let assignedRider: RiderPublic | null = null;

  if (patch.assignedRiderId) {
    const riders = await getRidersPublic();
    assignedRider = riders.find((r) => r.id === patch.assignedRiderId) ?? null;
  }

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    current = mapOrderRow(data);

    const nextStatus = patch.status ?? current.status;
    const history = [...current.statusHistory];
    if (patch.status && patch.status !== current.status) {
      history.push({ status: patch.status, timestamp: now, note: patch.note });
    }

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      status_history: history,
      updated_at: now,
    };
    if (patch.paymentStatus) updatePayload.payment_status = patch.paymentStatus;
    if (patch.paymentReference !== undefined)
      updatePayload.payment_reference = patch.paymentReference;
    if (patch.razorpayPaymentId !== undefined)
      updatePayload.razorpay_payment_id = patch.razorpayPaymentId;
    if (patch.razorpaySignatureVerified !== undefined)
      updatePayload.razorpay_signature_verified = patch.razorpaySignatureVerified;
    if (patch.paymentFailureReason !== undefined)
      updatePayload.payment_failure_reason = patch.paymentFailureReason;
    if (assignedRider) {
      updatePayload.assigned_rider_id = assignedRider.id;
      updatePayload.assigned_rider_name = assignedRider.name;
      updatePayload.assigned_rider_phone = assignedRider.phone;
      if (!current.deliveryOtp && settings.requireDeliveryOtp) {
        updatePayload.delivery_otp = generateDeliveryOtp();
      }
    }
    if (nextStatus === "out_for_delivery" && !current.pickedUpAt) {
      updatePayload.picked_up_at = now;
    }
    if (nextStatus === "delivered") {
      updatePayload.delivered_at = now;
    }

    const { data: updated, error } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    current = mapOrderRow(updated);
  } else {
    const updated = await withLocalStoreMutation(async (store) => {
      const target = store.orders.find((o) => o.id === id);
      if (!target) return null;

      if (patch.status && patch.status !== target.status) {
        target.status = patch.status;
        target.statusHistory.push({
          status: patch.status,
          timestamp: now,
          note: patch.note,
        });
        if (patch.status === "out_for_delivery" && !target.pickedUpAt) {
          target.pickedUpAt = now;
        }
        if (patch.status === "delivered") {
          target.deliveredAt = now;
        }
      }
      if (patch.paymentStatus) target.paymentStatus = patch.paymentStatus;
      if (patch.paymentReference !== undefined) {
        target.paymentReference = patch.paymentReference;
      }
      if (patch.razorpayPaymentId !== undefined) {
        target.razorpayPaymentId = patch.razorpayPaymentId;
      }
      if (patch.razorpaySignatureVerified !== undefined) {
        target.razorpaySignatureVerified = patch.razorpaySignatureVerified;
      }
      if (patch.paymentFailureReason !== undefined) {
        target.paymentFailureReason = patch.paymentFailureReason;
      }
      if (assignedRider) {
        target.assignedRiderId = assignedRider.id;
        target.assignedRiderName = assignedRider.name;
        target.assignedRiderPhone = assignedRider.phone;
        if (!target.deliveryOtp && settings.requireDeliveryOtp) {
          target.deliveryOtp = generateDeliveryOtp();
        }
      }
      target.updatedAt = now;
      await saveLocalStore(store);
      return target;
    });
    if (!updated) return null;
    current = updated;
  }

  if (patch.status) {
    await logRestaurantEvent("order.status_changed", {
      orderCode: current.orderCode,
      status: current.status,
    });
  }
  return current;
}

// Riders
export async function getRidersPublic(): Promise<RiderPublic[]> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("riders")
      .select("id, name, phone, vehicle, is_available")
      .order("created_at");
    return (data ?? []).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      phone: String(r.phone),
      vehicle: String(r.vehicle),
      isAvailable: Boolean(r.is_available),
    }));
  }
  const store = await ensureLocalStore();
  return store.riders.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    vehicle: r.vehicle,
    isAvailable: r.isAvailable,
  }));
}

export async function getRiderByPhone(phone: string): Promise<RiderRecord | null> {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("riders")
      .select("*")
      .ilike("phone", `%${digits}`)
      .maybeSingle();
    if (!data) return null;
    return {
      id: String(data.id),
      name: String(data.name),
      phone: String(data.phone),
      vehicle: String(data.vehicle),
      isAvailable: Boolean(data.is_available),
      accessPinHash: String(data.access_pin_hash),
      createdAt: String(data.created_at),
    };
  }
  const store = await ensureLocalStore();
  return (
    store.riders.find(
      (r) => r.phone.replace(/\D/g, "").slice(-10) === digits
    ) ?? null
  );
}

export async function upsertRider(rider: {
  id?: string;
  name: string;
  phone: string;
  vehicle: string;
  isAvailable: boolean;
  accessPinHash?: string;
}): Promise<RiderPublic> {
  const id = rider.id || crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const payload: Record<string, unknown> = {
      id,
      name: rider.name,
      phone: rider.phone,
      vehicle: rider.vehicle,
      is_available: rider.isAvailable,
    };
    if (rider.accessPinHash) payload.access_pin_hash = rider.accessPinHash;
    const { error } = await supabase.from("riders").upsert(payload);
    if (error) throw new Error(error.message);
    return {
      id,
      name: rider.name,
      phone: rider.phone,
      vehicle: rider.vehicle,
      isAvailable: rider.isAvailable,
    };
  }

  const store = await ensureLocalStore();
  const idx = store.riders.findIndex((r) => r.id === id);
  if (idx >= 0) {
    store.riders[idx] = {
      ...store.riders[idx],
      name: rider.name,
      phone: rider.phone,
      vehicle: rider.vehicle,
      isAvailable: rider.isAvailable,
      ...(rider.accessPinHash ? { accessPinHash: rider.accessPinHash } : {}),
    };
  } else {
    store.riders.push({
      id,
      name: rider.name,
      phone: rider.phone,
      vehicle: rider.vehicle,
      isAvailable: rider.isAvailable,
      accessPinHash: rider.accessPinHash ?? "",
      createdAt: now,
    });
  }
  await saveLocalStore(store);
  return {
    id,
    name: rider.name,
    phone: rider.phone,
    vehicle: rider.vehicle,
    isAvailable: rider.isAvailable,
  };
}

export async function getRiderAssignedOrders(
  riderId: string
): Promise<OrderRecord[]> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("assigned_rider_id", riderId)
      .eq("order_type", "delivery")
      .order("created_at", { ascending: false });
    return (data ?? [])
      .map(mapOrderRow)
      .filter((o) => o.paymentMethod !== "razorpay_test" || o.paymentStatus === "paid");
  }
  const store = await ensureLocalStore();
  return store.orders.filter(
    (o) =>
      o.assignedRiderId === riderId &&
      o.orderType === "delivery" &&
      (o.paymentMethod !== "razorpay_test" || o.paymentStatus === "paid")
  );
}

// Tables & QR Ordering
export async function getTables(): Promise<RestaurantTable[]> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("restaurant_tables")
      .select("*")
      .order("table_number");
    return (data ?? []).map((t) => ({
      id: String(t.id),
      tableNumber: String(t.table_number),
      label: String(t.label),
      seats: Number(t.seats ?? 4),
      token: String(t.token),
      isActive: Boolean(t.is_active),
    }));
  }
  const store = await ensureLocalStore();
  return store.tables;
}

export async function verifyTableToken(
  tableNumber: string,
  token: string
): Promise<RestaurantTable | null> {
  const tables = await getTables();
  return (
    tables.find(
      (t) =>
        t.isActive &&
        t.tableNumber.toLowerCase() === tableNumber.trim().toLowerCase() &&
        t.token === token.trim()
    ) ?? null
  );
}

export async function upsertTable(table: {
  id?: string;
  tableNumber: string;
  label: string;
  seats: number;
  isActive: boolean;
}): Promise<RestaurantTable> {
  const id = isSupabaseAdminConfigured()
    ? ensureSupabaseUuid(table.id)
    : table.id || `tbl-${table.tableNumber}`;
  const token = `FM-T${table.tableNumber}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data: existing } = await supabase
      .from("restaurant_tables")
      .select("id, token")
      .eq("table_number", table.tableNumber)
      .maybeSingle();
    const resolvedId = existing?.id ? String(existing.id) : id;
    const finalToken = existing?.token ? String(existing.token) : token;
    const { error } = await supabase.from("restaurant_tables").upsert(
      {
        id: resolvedId,
        table_number: table.tableNumber,
        label: table.label,
        seats: table.seats,
        token: finalToken,
        is_active: table.isActive,
      },
      { onConflict: "table_number" }
    );
    if (error) throw new Error(error.message);
    return { ...table, id: resolvedId, token: finalToken };
  }

  assertHostedPersistentStorage("table update");
  const store = await ensureLocalStore();
  const idx = store.tables.findIndex(
    (t) => t.id === id || t.tableNumber === table.tableNumber
  );
  const record: RestaurantTable = {
    id: idx >= 0 ? store.tables[idx].id : id,
    tableNumber: table.tableNumber,
    label: table.label,
    seats: table.seats,
    token: idx >= 0 ? store.tables[idx].token : token,
    isActive: table.isActive,
  };
  if (idx >= 0) store.tables[idx] = record;
  else store.tables.push(record);
  await saveLocalStore(store);
  return record;
}

// Luxury Catering Enquiries & Quotations
export async function createCateringEnquiry(
  input: Omit<
    CateringEnquiry,
    | "id"
    | "enquiryCode"
    | "status"
    | "quotationItems"
    | "quotationTotalInr"
    | "advanceRequiredInr"
    | "advancePaidInr"
    | "advancePaymentStatus"
    | "staffNotes"
    | "createdAt"
    | "updatedAt"
  >
): Promise<CateringEnquiry> {
  const now = new Date().toISOString();
  const record: CateringEnquiry = {
    ...input,
    id: crypto.randomUUID(),
    enquiryCode: generateShortCode("CAT"),
    status: "enquiry_received",
    quotationItems: [],
    quotationTotalInr: 0,
    advanceRequiredInr: 0,
    advancePaidInr: 0,
    advancePaymentStatus: "unpaid",
    staffNotes: "",
    createdAt: now,
    updatedAt: now,
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("catering_enquiries").insert({
      id: record.id,
      enquiry_code: record.enquiryCode,
      customer_name: record.customerName,
      customer_phone: record.customerPhone,
      customer_email: record.customerEmail || "",
      event_type: record.eventType,
      event_date: record.eventDate,
      event_location: record.eventLocation,
      guest_count: record.guestCount,
      preferred_cuisine: record.preferredCuisine,
      food_preferences: record.foodPreferences,
      estimated_budget: record.estimatedBudget,
      service_requirements: record.serviceRequirements,
      additional_instructions: record.additionalInstructions,
      status: record.status,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error) throw new Error(error.message);
  } else {
    const store = await ensureLocalStore();
    store.cateringEnquiries.unshift(record);
    await saveLocalStore(store);
  }

  await logRestaurantEvent("catering.enquiry_received", {
    enquiryCode: record.enquiryCode,
    eventType: record.eventType,
    guestCount: record.guestCount,
  });

  return record;
}

export async function updateCateringEnquiry(
  id: string,
  patch: {
    status?: CateringStatus;
    quotationItems?: CateringQuotationLine[];
    advanceRequiredInr?: number;
    advancePaidInr?: number;
    advancePaymentStatus?: CateringEnquiry["advancePaymentStatus"];
    advanceRazorpayOrderId?: string;
    advanceRazorpayPaymentId?: string;
    advancePaymentMode?: "offline" | "test";
    isTestCateringPayment?: boolean;
    staffNotes?: string;
  }
): Promise<CateringEnquiry | null> {
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data: existing } = await supabase
      .from("catering_enquiries")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return null;

    const current = mapCateringRow(existing);
    const items = patch.quotationItems ?? current.quotationItems;
    const total = items.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceInr,
      0
    );
    const quotationNumber =
      current.quotationNumber ||
      (items.length > 0 ? `QT-${current.enquiryCode.replace("CAT-", "")}` : undefined);

    const { data: updated, error } = await supabase
      .from("catering_enquiries")
      .update({
        status: patch.status ?? current.status,
        quotation_number: quotationNumber || null,
        quotation_items: items,
        quotation_total_inr: total,
        advance_required_inr:
          patch.advanceRequiredInr ?? current.advanceRequiredInr,
        advance_paid_inr: patch.advancePaidInr ?? current.advancePaidInr,
        advance_payment_status:
          patch.advancePaymentStatus ?? current.advancePaymentStatus,
        advance_razorpay_order_id:
          patch.advanceRazorpayOrderId ?? current.advanceRazorpayOrderId ?? null,
        advance_razorpay_payment_id:
          patch.advanceRazorpayPaymentId ?? current.advanceRazorpayPaymentId ?? null,
        advance_payment_mode:
          patch.advancePaymentMode ?? current.advancePaymentMode ?? "offline",
        is_test_catering_payment:
          patch.isTestCateringPayment ?? current.isTestCateringPayment ?? false,
        staff_notes: patch.staffNotes ?? current.staffNotes,
        updated_at: now,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapCateringRow(updated);
  }

  const store = await ensureLocalStore();
  const target = store.cateringEnquiries.find((c) => c.id === id);
  if (!target) return null;

  if (patch.status) target.status = patch.status;
  if (patch.quotationItems) {
    target.quotationItems = patch.quotationItems;
    target.quotationTotalInr = patch.quotationItems.reduce(
      (sum, l) => sum + l.quantity * l.unitPriceInr,
      0
    );
    if (!target.quotationNumber && patch.quotationItems.length > 0) {
      target.quotationNumber = `QT-${target.enquiryCode.replace("CAT-", "")}`;
    }
  }
  if (patch.advanceRequiredInr !== undefined)
    target.advanceRequiredInr = patch.advanceRequiredInr;
  if (patch.advancePaidInr !== undefined)
    target.advancePaidInr = patch.advancePaidInr;
  if (patch.advancePaymentStatus)
    target.advancePaymentStatus = patch.advancePaymentStatus;
  if (patch.advanceRazorpayOrderId !== undefined)
    target.advanceRazorpayOrderId = patch.advanceRazorpayOrderId;
  if (patch.advanceRazorpayPaymentId !== undefined)
    target.advanceRazorpayPaymentId = patch.advanceRazorpayPaymentId;
  if (patch.advancePaymentMode !== undefined)
    target.advancePaymentMode = patch.advancePaymentMode;
  if (patch.isTestCateringPayment !== undefined)
    target.isTestCateringPayment = patch.isTestCateringPayment;
  if (patch.staffNotes !== undefined) target.staffNotes = patch.staffNotes;
  target.updatedAt = now;
  await saveLocalStore(store);

  if (patch.status === "quotation_sent") {
    await logRestaurantEvent("catering.quotation_sent", {
      enquiryCode: target.enquiryCode,
      quotationTotalInr: target.quotationTotalInr,
    });
  }
  return target;
}

export async function getCateringEnquiryByCode(
  enquiryCode: string
): Promise<CateringEnquiry | null> {
  const normalized = enquiryCode.trim().toUpperCase();
  if (!normalized) return null;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("catering_enquiries")
      .select("*")
      .ilike("enquiry_code", normalized)
      .maybeSingle();
    return data ? mapCateringRow(data) : null;
  }

  const store = await ensureLocalStore();
  return (
    store.cateringEnquiries.find(
      (c) => c.enquiryCode.toUpperCase() === normalized
    ) ?? null
  );
}

export async function getOrderByRazorpayOrderId(
  razorpayOrderId: string
): Promise<OrderRecord | null> {
  if (!razorpayOrderId) return null;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();
    return data ? mapOrderRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.orders.find((o) => o.razorpayOrderId === razorpayOrderId) ?? null
  );
}

export async function getOrderByRazorpayPaymentId(
  razorpayPaymentId: string
): Promise<OrderRecord | null> {
  if (!razorpayPaymentId) return null;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("razorpay_payment_id", razorpayPaymentId)
      .maybeSingle();
    return data ? mapOrderRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.orders.find((o) => o.razorpayPaymentId === razorpayPaymentId) ?? null
  );
}

export async function getCateringByRazorpayOrderId(
  razorpayOrderId: string
): Promise<CateringEnquiry | null> {
  if (!razorpayOrderId) return null;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("catering_enquiries")
      .select("*")
      .eq("advance_razorpay_order_id", razorpayOrderId)
      .maybeSingle();
    return data ? mapCateringRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.cateringEnquiries.find(
      (c) => c.advanceRazorpayOrderId === razorpayOrderId
    ) ?? null
  );
}

export async function getCateringByRazorpayPaymentId(
  razorpayPaymentId: string
): Promise<CateringEnquiry | null> {
  if (!razorpayPaymentId) return null;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("catering_enquiries")
      .select("*")
      .eq("advance_razorpay_payment_id", razorpayPaymentId)
      .maybeSingle();
    return data ? mapCateringRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.cateringEnquiries.find(
      (c) => c.advanceRazorpayPaymentId === razorpayPaymentId
    ) ?? null
  );
}

export async function hasProcessedWebhookEvent(
  webhookEventId: string
): Promise<boolean> {
  if (!webhookEventId) return false;
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("payment_transactions")
      .select("id")
      .eq("webhook_event_id", webhookEventId)
      .maybeSingle();
    return Boolean(data);
  }
  const store = await ensureLocalStore();
  return Boolean(
    (store.paymentTransactions ?? []).some(
      (t) => t.webhookEventId === webhookEventId
    )
  );
}

export async function recordPaymentTransaction(
  tx: Omit<PaymentTransactionRecord, "id" | "createdAt" | "updatedAt">
): Promise<PaymentTransactionRecord> {
  const now = new Date().toISOString();
  const record: PaymentTransactionRecord = {
    ...tx,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("payment_transactions").insert({
      id: record.id,
      purpose: record.purpose,
      reference_code: record.referenceCode,
      razorpay_order_id: record.razorpayOrderId,
      razorpay_payment_id: record.razorpayPaymentId || null,
      webhook_event_id: record.webhookEventId || null,
      event_type: record.eventType,
      amount_paise: record.amountPaise,
      currency: record.currency,
      status: record.status,
      payment_mode: record.paymentMode,
      signature_verified: record.signatureVerified,
      failure_reason: record.failureReason || null,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error && !error.message.includes("duplicate")) {
      throw new Error(error.message);
    }
    return record;
  }

  const store = await ensureLocalStore();
  if (!store.paymentTransactions) store.paymentTransactions = [];
  if (
    record.webhookEventId &&
    store.paymentTransactions.some(
      (t) => t.webhookEventId === record.webhookEventId
    )
  ) {
    return record;
  }
  store.paymentTransactions.unshift(record);
  if (store.paymentTransactions.length > 300) {
    store.paymentTransactions = store.paymentTransactions.slice(0, 300);
  }
  await saveLocalStore(store);
  return record;
}

// Customer Accounts & Mafia Club Loyalty
export async function getCustomerByPhone(
  phone: string
): Promise<CustomerAccount | null> {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length < 10) return null;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data } = await supabase
      .from("customers")
      .select("*")
      .ilike("phone", `%${digits}`)
      .maybeSingle();
    return data ? mapCustomerRow(data) : null;
  }
  const store = await ensureLocalStore();
  return (
    store.customers.find(
      (c) => c.phone.replace(/\D/g, "").slice(-10) === digits
    ) ?? null
  );
}

export async function upsertCustomerAccount(input: {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  birthday?: string;
  referredBy?: string;
}): Promise<CustomerAccount> {
  const existing = await getCustomerByPhone(input.phone);
  if (existing) {
    if (isSupabaseAdminConfigured()) {
      const supabase = createSupabaseAdminClient()!;
      const { data, error } = await supabase
        .from("customers")
        .update({
          name: input.name || existing.name,
          email: input.email ?? existing.email ?? "",
          address: input.address ?? existing.address ?? "",
          birthday: input.birthday || existing.birthday || null,
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return mapCustomerRow(data);
    }
    const store = await ensureLocalStore();
    const target = store.customers.find((c) => c.id === existing.id)!;
    target.name = input.name || target.name;
    if (input.email !== undefined) target.email = input.email;
    if (input.address !== undefined) target.address = input.address;
    if (input.birthday !== undefined) target.birthday = input.birthday;
    await saveLocalStore(store);
    return target;
  }

  const record: CustomerAccount = {
    id: crypto.randomUUID(),
    name: input.name,
    phone: input.phone.trim(),
    email: input.email,
    address: input.address,
    birthday: input.birthday,
    referralCode: generateShortCode("MAFIA"),
    referredBy: input.referredBy,
    pointsBalance: 0,
    tier: "Bronze",
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("customers").insert({
      id: record.id,
      name: record.name,
      phone: record.phone,
      email: record.email || "",
      address: record.address || "",
      birthday: record.birthday || null,
      referral_code: record.referralCode,
      referred_by: record.referredBy || null,
      points_balance: 0,
      tier: "Bronze",
      created_at: record.createdAt,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  store.customers.unshift(record);
  await saveLocalStore(store);
  return record;
}

// Reservations, Reviews, Menu Items, Categories
export async function createReservationRecord(
  reservation: Omit<ReservationRecord, "id" | "createdAt" | "updatedAt">
): Promise<ReservationRecord> {
  const now = new Date().toISOString();
  const record: ReservationRecord = {
    ...reservation,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("reservations").insert({
      id: record.id,
      reservation_code: record.reservationCode,
      customer_name: record.customerName,
      customer_phone: record.customerPhone,
      reservation_date: record.reservationDate,
      reservation_time: record.reservationTime,
      guest_count: record.guestCount,
      special_requests: record.specialRequests,
      status: record.status,
      staff_notes: record.staffNotes,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error) throw new Error(error.message);
  } else {
    const store = await ensureLocalStore();
    store.reservations.unshift(record);
    await saveLocalStore(store);
  }

  await logRestaurantEvent("reservation.requested", {
    reservationCode: record.reservationCode,
    date: record.reservationDate,
    guests: record.guestCount,
  });

  return record;
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  staffNotes?: string
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase
      .from("reservations")
      .update({
        status,
        ...(staffNotes !== undefined ? { staff_notes: staffNotes } : {}),
        updated_at: now,
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  const store = await ensureLocalStore();
  const target = store.reservations.find((r) => r.id === id);
  if (target) {
    target.status = status;
    if (staffNotes !== undefined) target.staffNotes = staffNotes;
    target.updatedAt = now;
    await saveLocalStore(store);
  }
}

export async function createReviewRecord(
  review: Omit<ReviewRecord, "id" | "createdAt" | "managementResponse" | "status">
): Promise<ReviewRecord> {
  const record: ReviewRecord = {
    ...review,
    id: crypto.randomUUID(),
    status: "pending",
    managementResponse: "",
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("reviews").insert({
      id: record.id,
      reviewer_name: record.reviewerName,
      rating: record.rating,
      comment: record.comment,
      visit_type: record.visitType,
      status: record.status,
      management_response: record.managementResponse,
      created_at: record.createdAt,
    });
    if (error) throw new Error(error.message);
  } else {
    const store = await ensureLocalStore();
    store.reviews.unshift(record);
    await saveLocalStore(store);
  }

  await logRestaurantEvent("feedback.submitted", { rating: record.rating });
  return record;
}

export async function updateReviewAdmin(
  id: string,
  payload: { status?: ReviewStatus; managementResponse?: string }
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const updateData: Record<string, unknown> = {};
    if (payload.status) updateData.status = payload.status;
    if (payload.managementResponse !== undefined) {
      updateData.management_response = payload.managementResponse;
      updateData.responded_at = now;
    }
    const { error } = await supabase.from("reviews").update(updateData).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  const store = await ensureLocalStore();
  const target = store.reviews.find((r) => r.id === id);
  if (target) {
    if (payload.status) target.status = payload.status;
    if (payload.managementResponse !== undefined) {
      target.managementResponse = payload.managementResponse;
      target.respondedAt = now;
    }
    await saveLocalStore(store);
  }
}

export async function upsertMenuItem(
  item: Omit<MenuItem, "id" | "slug" | "sortOrder" | "categoryId"> & {
    id?: string;
    sortOrder?: number;
  }
): Promise<MenuItem> {
  const slugBase = item.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const id = item.id || crypto.randomUUID();
  const slug = item.id ? `${slugBase}-${id.slice(0, 4)}` : `${slugBase}-${id.slice(0, 6)}`;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const dbItemId = isUuid(item.id) ? item.id : undefined;
    const [{ data: existingBySlug }, { data: cat }] = await Promise.all([
      supabase
        .from("menu_items")
        .select("id")
        .eq("slug", slug)
        .maybeSingle(),
      supabase
        .from("menu_categories")
        .select("id")
        .eq("slug", item.categorySlug)
        .maybeSingle(),
    ]);
    const resolvedId = dbItemId ?? (existingBySlug?.id ? String(existingBySlug.id) : crypto.randomUUID());

    const record: MenuItem = mergeMenuItemDefaults({
      ...item,
      id: resolvedId,
      categoryId: cat?.id ? String(cat.id) : "",
      slug,
      sortOrder: item.sortOrder ?? 99,
    });

    const { error } = await supabase.from("menu_items").upsert(
      {
        id: record.id,
        category_id: isUuid(record.categoryId) ? record.categoryId : null,
        category_slug: record.categorySlug,
        name: record.name,
        slug: record.slug,
        description: record.description,
        price_inr: record.priceInr,
        is_veg: record.isVeg,
        is_available: record.isAvailable,
        is_known_dish: record.isKnownDish,
        is_verified: record.isVerified,
        is_demo: record.isDemo,
        image_url: record.imageUrl,
        customization_options: record.customizationOptions,
        mood_tags: record.moodTags,
        spice_level: record.spiceLevel,
        ingredients: record.ingredients,
        allergens: record.allergens,
        allergens_confirmed: record.allergensConfirmed,
        builder_eligible: record.builderEligible,
        builder_groups: record.builderGroups,
        combo_role: record.comboRole,
        sort_order: record.sortOrder,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    );
    if (error) throw new Error(error.message);
    return record;
  }

  assertHostedPersistentStorage("menu item update");
  const store = await ensureLocalStore();
  const cat = store.categories.find((c) => c.slug === item.categorySlug);
  const existingIndex = store.menuItems.findIndex((m) => m.id === id);

  const record: MenuItem = mergeMenuItemDefaults({
    ...item,
    id,
    categoryId: cat?.id ?? "",
    slug: existingIndex >= 0 ? store.menuItems[existingIndex].slug : slug,
    sortOrder:
      item.sortOrder ??
      (existingIndex >= 0
        ? store.menuItems[existingIndex].sortOrder
        : store.menuItems.length + 1),
  });

  if (existingIndex >= 0) store.menuItems[existingIndex] = record;
  else store.menuItems.push(record);
  await saveLocalStore(store);
  return record;
}

export async function deleteMenuItem(id: string): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("menu_items").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const store = await ensureLocalStore();
  store.menuItems = store.menuItems.filter((m) => m.id !== id);
  await saveLocalStore(store);
}

export async function upsertCategory(category: {
  id?: string;
  name: string;
  description?: string;
  isActive?: boolean;
  isConfirmed?: boolean;
}): Promise<MenuCategory> {
  const slug = category.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const id = isSupabaseAdminConfigured()
    ? ensureSupabaseUuid(category.id)
    : category.id || `cat-${slug}`;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { data: existing } = await supabase
      .from("menu_categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    const resolvedId = existing?.id ? String(existing.id) : id;
    const record: MenuCategory = {
      id: resolvedId,
      name: category.name,
      slug,
      description: category.description ?? "",
      sortOrder: 99,
      isActive: category.isActive ?? true,
      isConfirmed: category.isConfirmed ?? true,
    };
    const { error } = await supabase.from("menu_categories").upsert(
      {
        id: record.id,
        name: record.name,
        slug: record.slug,
        description: record.description,
        sort_order: record.sortOrder,
        is_active: record.isActive,
        is_confirmed: record.isConfirmed,
      },
      { onConflict: "slug" }
    );
    if (error) throw new Error(error.message);
    return record;
  }

  assertHostedPersistentStorage("category update");
  const store = await ensureLocalStore();
  const idx = store.categories.findIndex((c) => c.id === id || c.slug === slug);
  const record: MenuCategory = {
    id: idx >= 0 ? store.categories[idx].id : id,
    name: category.name,
    slug,
    description: category.description ?? "",
    sortOrder:
      idx >= 0 ? store.categories[idx].sortOrder : store.categories.length + 1,
    isActive: category.isActive ?? true,
    isConfirmed: category.isConfirmed ?? true,
  };
  if (idx >= 0) store.categories[idx] = record;
  else store.categories.push(record);
  await saveLocalStore(store);
  return record;
}

export async function getLocalAdminRecord() {
  const store = await ensureLocalStore();
  return store.localAdmin ?? null;
}

export async function setLocalAdminRecord(admin: {
  email: string;
  passwordHash: string;
  role: "owner" | "manager" | "kitchen";
}) {
  const store = await ensureLocalStore();
  store.localAdmin = admin;
  await saveLocalStore(store);
}

function mapMediaAssetRow(row: Record<string, unknown>): MediaAssetRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    imageUrl: String(row.image_url),
    altText: String(row.alt_text ?? ""),
    originalSourceUrl: String(row.original_source_url ?? ""),
    restaurantOutlet: String(
      row.restaurant_outlet ?? "Food Mafia — Sigra, Varanasi (rest1046425)"
    ),
    imageCategory: row.image_category as MediaAssetCategory,
    permissionStatus: row.permission_status as MediaPermissionStatus,
    approvalStatus: row.approval_status as MediaApprovalStatus,
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapImportRow(row: Record<string, unknown>): SwiggyImportCandidate {
  return {
    id: String(row.id),
    name: String(row.name),
    categoryName: String(row.category_name),
    categorySlug: String(row.category_slug),
    suggestedDescription: String(row.suggested_description ?? ""),
    suggestedPriceInr:
      row.suggested_price_inr !== null && row.suggested_price_inr !== undefined
        ? Number(row.suggested_price_inr)
        : null,
    isVeg: Boolean(row.is_veg),
    sourceListingUrl: String(row.source_listing_url ?? ""),
    status: row.status as SwiggyImportCandidate["status"],
  };
}

export async function upsertMediaAsset(
  asset: Omit<MediaAssetRecord, "id" | "createdAt"> & { id?: string }
): Promise<MediaAssetRecord> {
  const record: MediaAssetRecord = {
    ...asset,
    id: asset.id || crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("media_assets").upsert({
      id: record.id,
      title: record.title,
      image_url: record.imageUrl,
      alt_text: record.altText,
      original_source_url: record.originalSourceUrl,
      restaurant_outlet: record.restaurantOutlet,
      image_category: record.imageCategory,
      permission_status: record.permissionStatus,
      approval_status: record.approvalStatus,
      sort_order: record.sortOrder,
      created_at: record.createdAt,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  const idx = store.mediaAssets.findIndex((m) => m.id === record.id);
  if (idx >= 0) store.mediaAssets[idx] = { ...store.mediaAssets[idx], ...record };
  else store.mediaAssets.push(record);
  await saveLocalStore(store);
  return record;
}

export async function deleteMediaAsset(id: string): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    await supabase.from("media_assets").delete().eq("id", id);
    return;
  }
  const store = await ensureLocalStore();
  store.mediaAssets = store.mediaAssets.filter((m) => m.id !== id);
  await saveLocalStore(store);
}

export async function updateSwiggyImportStatus(
  id: string,
  status: SwiggyImportCandidate["status"]
): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    await supabase.from("menu_import_queue").update({ status }).eq("id", id);
    return;
  }
  const store = await ensureLocalStore();
  const target = store.menuImportQueue.find((q) => q.id === id);
  if (target) {
    target.status = status;
    await saveLocalStore(store);
  }
}

