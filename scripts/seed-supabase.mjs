import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf-8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

function deterministicUuid(key) {
  const hash = crypto.createHash("sha256").update(`food-mafia:${key}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
    16,
    20
  )}-${hex.slice(20, 32)}`;
}

function loadInitialSeedData() {
  const seedFile = path.join(process.cwd(), "src", "lib", "seed-data.ts");
  const source = fs.readFileSync(seedFile, "utf-8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "module", compiled.outputText);
  fn(mod.exports, mod);
  return mod.exports.INITIAL_SEED_DATA;
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const seed = loadInitialSeedData();
  const s = seed.settings;

  // 1. Seed singleton settings row non-destructively (ignoreDuplicates keeps existing edits)
  const { error: settingsErr } = await supabase
    .from("restaurant_settings")
    .upsert(
      {
        id: "default",
        restaurant_name: s.restaurantName,
        parent_brand: s.parentBrand,
        business_type: s.businessType,
        address: s.address,
        phone: s.phone,
        whatsapp_number: s.whatsappNumber,
        whatsapp_confirmed: s.whatsappConfirmed,
        price_range: s.priceRange,
        google_rating: s.googleRating,
        google_review_count: s.googleReviewCount,
        rating_updated_label: s.ratingUpdatedLabel,
        google_review_url: s.googleReviewUrl,
        google_review_url_verified: s.googleReviewUrlVerified,
        opening_time: s.openingTime,
        closing_time: s.closingTime,
        hours_verified: s.hoursVerified,
        hours_note: s.hoursNote,
        services: s.services,
        maps_plus_code: s.mapsPlusCode,
        google_place_id: s.googlePlaceId,
        hero_image_url: s.heroImageUrl,
        exterior_image_url: s.exteriorImageUrl,
        instagram_url: s.instagramUrl,
        instagram_verified: s.instagramVerified,
        facebook_url: s.facebookUrl,
        facebook_verified: s.facebookVerified,
        swiggy_url: s.swiggyUrl,
        swiggy_verified: s.swiggyVerified,
        ga_measurement_id: s.gaMeasurementId,
        meta_pixel_id: s.metaPixelId,
        tax_rate_percent: s.taxRatePercent,
        taxes_verified: s.taxesVerified,
        delivery_fee_inr: s.deliveryFeeInr,
        delivery_fee_verified: s.deliveryFeeVerified,
        delivery_radius_km: s.deliveryRadiusKm,
        min_order_inr: s.minOrderInr,
        base_delivery_charge_inr: s.baseDeliveryChargeInr,
        per_km_charge_inr: s.perKmChargeInr,
        delivery_zones: s.deliveryZones,
        cod_enabled: s.codEnabled,
        require_delivery_otp: s.requireDeliveryOtp,
        online_payment_enabled: false,
        combo_discount_percent: s.comboDiscountPercent,
        loyalty_enabled: s.loyaltyEnabled,
        points_per_100_inr: s.pointsPer100Inr,
        point_value_inr: s.pointValueInr,
        catering_enabled: s.cateringEnabled,
        approved_catering_types: s.approvedCateringTypes,
        whatsapp_cloud_api_enabled: true,
        whatsapp_provider: process.env.WHATSAPP_PROVIDER === "meta" ? "meta" : "twilio",
        kitchen_sound_enabled: s.kitchenSoundEnabled,
        show_demo_menu: s.showDemoMenu,
        promo_banner_enabled: s.promoBannerEnabled,
        promo_banner_text: s.promoBannerText,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
  if (settingsErr) throw settingsErr;

  // 2. Seed menu categories non-destructively
  const categoryRows = seed.categories.map((c) => ({
    id: deterministicUuid(`cat:${c.slug}`),
    name: c.name,
    slug: c.slug,
    description: c.description,
    sort_order: c.sortOrder,
    is_active: c.isActive,
    is_confirmed: c.isConfirmed,
  }));
  const { error: catErr } = await supabase
    .from("menu_categories")
    .upsert(categoryRows, { onConflict: "slug", ignoreDuplicates: true });
  if (catErr) throw catErr;

  const { data: liveCats } = await supabase
    .from("menu_categories")
    .select("id, slug");
  const catIdBySlug = new Map((liveCats ?? []).map((c) => [c.slug, c.id]));

  // 3. Seed menu items non-destructively
  const itemRows = seed.menuItems.map((m) => ({
    id: deterministicUuid(`item:${m.slug}`),
    category_id: catIdBySlug.get(m.categorySlug) ?? null,
    category_slug: m.categorySlug,
    name: m.name,
    slug: m.slug,
    description: m.description,
    price_inr: m.priceInr,
    is_veg: m.isVeg,
    is_available: m.isAvailable,
    is_known_dish: m.isKnownDish,
    is_verified: m.isVerified,
    is_demo: m.isDemo,
    image_url: m.imageUrl,
    customization_options: m.customizationOptions,
    mood_tags: m.moodTags,
    spice_level: m.spiceLevel,
    ingredients: m.ingredients,
    allergens: m.allergens,
    allergens_confirmed: m.allergensConfirmed,
    builder_eligible: m.builderEligible,
    builder_groups: m.builderGroups,
    combo_role: m.comboRole,
    sort_order: m.sortOrder,
  }));
  const { error: itemErr } = await supabase
    .from("menu_items")
    .upsert(itemRows, { onConflict: "slug", ignoreDuplicates: true });
  if (itemErr) throw itemErr;

  // 4. Seed QR tables non-destructively
  const tableRows = seed.tables.map((t) => ({
    id: deterministicUuid(`table:${t.tableNumber}`),
    table_number: t.tableNumber,
    label: t.label,
    seats: t.seats,
    token: t.token,
    is_active: t.isActive,
  }));
  const { error: tableErr } = await supabase
    .from("restaurant_tables")
    .upsert(tableRows, { onConflict: "table_number", ignoreDuplicates: true });
  if (tableErr) throw tableErr;

  console.log(
    `Supabase staging seed complete: ${categoryRows.length} categories, ${itemRows.length} menu items, ${tableRows.length} tables verified.`
  );
}

main().catch((err) => {
  console.error("Supabase seed failed:", err);
  process.exit(1);
});
