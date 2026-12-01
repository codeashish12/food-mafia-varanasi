import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  GalleryItem,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  ReservationRecord,
  ReservationStatus,
  RestaurantSettings,
  ReviewRecord,
  ReviewStatus,
  StoreSnapshot,
} from "@/types/restaurant";
import { INITIAL_SEED_DATA } from "@/lib/seed-data";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "food-mafia-data")
  : path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const globalForStore = globalThis as unknown as {
  __foodMafiaMemoryStore?: StoreSnapshot;
};

async function ensureLocalStore(): Promise<StoreSnapshot> {
  if (globalForStore.__foodMafiaMemoryStore && IS_SERVERLESS) {
    return globalForStore.__foodMafiaMemoryStore;
  }

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as StoreSnapshot;
    const merged: StoreSnapshot = {
      ...INITIAL_SEED_DATA,
      ...parsed,
      settings: {
        ...INITIAL_SEED_DATA.settings,
        ...(parsed.settings ?? {}),
      },
    };
    globalForStore.__foodMafiaMemoryStore = merged;
    return merged;
  } catch {
    const fresh = structuredClone(INITIAL_SEED_DATA);
    globalForStore.__foodMafiaMemoryStore = fresh;
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(STORE_PATH, JSON.stringify(fresh, null, 2), "utf-8");
    } catch {
      // Read-only filesystem fallback: keep in-memory store safely
    }
    return fresh;
  }
}

async function saveLocalStore(snapshot: StoreSnapshot): Promise<void> {
  globalForStore.__foodMafiaMemoryStore = snapshot;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(STORE_PATH, JSON.stringify(snapshot, null, 2), "utf-8");
  } catch {
    // Read-only filesystem fallback: memory store remains updated
  }
}

function mapSettingsRow(row: Record<string, unknown>): RestaurantSettings {
  return {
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
    instagramUrl: String(row.instagram_url ?? ""),
    instagramVerified: Boolean(row.instagram_verified),
    swiggyUrl: String(row.swiggy_url ?? ""),
    swiggyVerified: Boolean(row.swiggy_verified),
    taxRatePercent: Number(row.tax_rate_percent ?? 0),
    taxesVerified: Boolean(row.taxes_verified),
    deliveryFeeInr: Number(row.delivery_fee_inr ?? 0),
    deliveryFeeVerified: Boolean(row.delivery_fee_verified),
    showDemoMenu: row.show_demo_menu !== undefined ? Boolean(row.show_demo_menu) : true,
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
  return {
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
    sortOrder: Number(row.sort_order ?? 0),
  };
}

export async function getPublicBootstrapData(): Promise<{
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  reviews: ReviewRecord[];
  gallery: GalleryItem[];
}> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient()!;
      const [settingsRes, catsRes, itemsRes, reviewsRes, galleryRes] =
        await Promise.all([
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
      const menuItems = settings.showDemoMenu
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

      return { settings, categories, menuItems, reviews, gallery };
    } catch (err) {
      console.error("Supabase read failed, falling back to local store:", err);
    }
  }

  const store = await ensureLocalStore();
  const menuItems = store.settings.showDemoMenu
    ? store.menuItems
    : store.menuItems.filter((item) => item.isVerified && !item.isDemo);

  return {
    settings: store.settings,
    categories: store.categories.filter((c) => c.isActive),
    menuItems: menuItems.sort((a, b) => a.sortOrder - b.sortOrder),
    reviews: store.reviews.filter((r) => r.status === "approved"),
    gallery: store.gallery.sort((a, b) => a.sortOrder - b.sortOrder),
  };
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
      return data ? mapSettingsRow(data) : INITIAL_SEED_DATA.settings;
    } catch (err) {
      console.error("Supabase settings read failed, using fallback:", err);
    }
  }
  const store = await ensureLocalStore();
  return store.settings;
}

export async function updateRestaurantSettings(
  next: Partial<RestaurantSettings>
): Promise<RestaurantSettings> {
  const current = await getRestaurantSettings();
  const merged: RestaurantSettings = {
    ...current,
    ...next,
    id: "default",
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
      instagram_url: merged.instagramUrl,
      instagram_verified: merged.instagramVerified,
      swiggy_url: merged.swiggyUrl,
      swiggy_verified: merged.swiggyVerified,
      tax_rate_percent: merged.taxRatePercent,
      taxes_verified: merged.taxesVerified,
      delivery_fee_inr: merged.deliveryFeeInr,
      delivery_fee_verified: merged.deliveryFeeVerified,
      show_demo_menu: merged.showDemoMenu,
      promo_banner_enabled: merged.promoBannerEnabled,
      promo_banner_text: merged.promoBannerText,
      updated_at: merged.updatedAt,
    });
    if (error) throw new Error(error.message);
    return merged;
  }

  const store = await ensureLocalStore();
  store.settings = merged;
  await saveLocalStore(store);
  return merged;
}

export async function getAdminSnapshot(): Promise<Omit<StoreSnapshot, "localAdmin">> {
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
    ] = await Promise.all([
      supabase.from("restaurant_settings").select("*").eq("id", "default").maybeSingle(),
      supabase.from("menu_categories").select("*").order("sort_order"),
      supabase.from("menu_items").select("*").order("sort_order"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("reservations").select("*").order("created_at", { ascending: false }),
      supabase.from("reviews").select("*").order("created_at", { ascending: false }),
      supabase.from("gallery_items").select("*").order("sort_order"),
    ]);

    return {
      settings: settingsRes.data
        ? mapSettingsRow(settingsRes.data)
        : INITIAL_SEED_DATA.settings,
      categories: (catsRes.data ?? []).map(mapCategoryRow),
      menuItems: (itemsRes.data ?? []).map(mapMenuItemRow),
      orders: (ordersRes.data ?? []).map((o) => ({
        id: String(o.id),
        orderCode: String(o.order_code),
        customerName: String(o.customer_name),
        customerPhone: String(o.customer_phone),
        orderType: o.order_type as OrderRecord["orderType"],
        deliveryAddress: String(o.delivery_address ?? ""),
        specialInstructions: String(o.special_instructions ?? ""),
        items: (o.items ?? []) as OrderRecord["items"],
        subtotalInr: Number(o.subtotal_inr ?? 0),
        taxInr: Number(o.tax_inr ?? 0),
        deliveryFeeInr: Number(o.delivery_fee_inr ?? 0),
        totalInr: Number(o.total_inr ?? 0),
        status: o.status as OrderStatus,
        channel: (o.channel ?? "web_request") as OrderRecord["channel"],
        createdAt: String(o.created_at),
        updatedAt: String(o.updated_at),
      })),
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
    };
  }

  const store = await ensureLocalStore();
  const { localAdmin: _ignored, ...rest } = store;
  void _ignored;
  return rest;
}

export async function createOrderRecord(
  order: Omit<OrderRecord, "id" | "createdAt" | "updatedAt">
): Promise<OrderRecord> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const record: OrderRecord = {
    ...order,
    id,
    createdAt: now,
    updatedAt: now,
  };

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase.from("orders").insert({
      id: record.id,
      order_code: record.orderCode,
      customer_name: record.customerName,
      customer_phone: record.customerPhone,
      order_type: record.orderType,
      delivery_address: record.deliveryAddress,
      special_instructions: record.specialInstructions,
      items: record.items,
      subtotal_inr: record.subtotalInr,
      tax_inr: record.taxInr,
      delivery_fee_inr: record.deliveryFeeInr,
      total_inr: record.totalInr,
      status: record.status,
      channel: record.channel,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  store.orders.unshift(record);
  await saveLocalStore(store);
  return record;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const { error } = await supabase
      .from("orders")
      .update({ status, updated_at: now })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  const store = await ensureLocalStore();
  const target = store.orders.find((o) => o.id === id);
  if (target) {
    target.status = status;
    target.updatedAt = now;
    await saveLocalStore(store);
  }
}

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
    return record;
  }

  const store = await ensureLocalStore();
  store.reservations.unshift(record);
  await saveLocalStore(store);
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
    return record;
  }

  const store = await ensureLocalStore();
  store.reviews.unshift(record);
  await saveLocalStore(store);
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
    const { data: cat } = await supabase
      .from("menu_categories")
      .select("id")
      .eq("slug", item.categorySlug)
      .maybeSingle();

    const record: MenuItem = {
      id,
      categoryId: cat?.id ? String(cat.id) : "",
      categorySlug: item.categorySlug,
      name: item.name,
      slug,
      description: item.description,
      priceInr: item.priceInr,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isKnownDish: item.isKnownDish,
      isVerified: item.isVerified,
      isDemo: item.isDemo,
      imageUrl: item.imageUrl,
      customizationOptions: item.customizationOptions,
      sortOrder: item.sortOrder ?? 99,
    };

    const { error } = await supabase.from("menu_items").upsert({
      id: record.id,
      category_id: record.categoryId || null,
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
      sort_order: record.sortOrder,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  const cat = store.categories.find((c) => c.slug === item.categorySlug);
  const existingIndex = store.menuItems.findIndex((m) => m.id === id);

  const record: MenuItem = {
    id,
    categoryId: cat?.id ?? "",
    categorySlug: item.categorySlug,
    name: item.name,
    slug:
      existingIndex >= 0 ? store.menuItems[existingIndex].slug : slug,
    description: item.description,
    priceInr: item.priceInr,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    isKnownDish: item.isKnownDish,
    isVerified: item.isVerified,
    isDemo: item.isDemo,
    imageUrl: item.imageUrl,
    customizationOptions: item.customizationOptions,
    sortOrder:
      item.sortOrder ??
      (existingIndex >= 0
        ? store.menuItems[existingIndex].sortOrder
        : store.menuItems.length + 1),
  };

  if (existingIndex >= 0) {
    store.menuItems[existingIndex] = record;
  } else {
    store.menuItems.push(record);
  }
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
  const id = category.id || `cat-${slug}`;

  if (isSupabaseAdminConfigured()) {
    const supabase = createSupabaseAdminClient()!;
    const record: MenuCategory = {
      id,
      name: category.name,
      slug,
      description: category.description ?? "",
      sortOrder: 99,
      isActive: category.isActive ?? true,
      isConfirmed: category.isConfirmed ?? true,
    };
    const { error } = await supabase.from("menu_categories").upsert({
      id: record.id,
      name: record.name,
      slug: record.slug,
      description: record.description,
      sort_order: record.sortOrder,
      is_active: record.isActive,
      is_confirmed: record.isConfirmed,
    });
    if (error) throw new Error(error.message);
    return record;
  }

  const store = await ensureLocalStore();
  const idx = store.categories.findIndex((c) => c.id === id || c.slug === slug);
  const record: MenuCategory = {
    id: idx >= 0 ? store.categories[idx].id : id,
    name: category.name,
    slug,
    description: category.description ?? "",
    sortOrder: idx >= 0 ? store.categories[idx].sortOrder : store.categories.length + 1,
    isActive: category.isActive ?? true,
    isConfirmed: category.isConfirmed ?? true,
  };
  if (idx >= 0) {
    store.categories[idx] = record;
  } else {
    store.categories.push(record);
  }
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
  role: "owner" | "manager";
}) {
  const store = await ensureLocalStore();
  store.localAdmin = admin;
  await saveLocalStore(store);
}
