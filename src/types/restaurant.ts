export type OrderType = "takeaway" | "delivery" | "dine_in";

export type OrderStatus =
  | "placed"
  | "accepted"
  | "preparing"
  | "packed_ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "cod_pending"
  | "test_unpaid"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

export type PaymentMethod =
  | "whatsapp_request"
  | "cod"
  | "pay_at_counter"
  | "dev_test"
  | "razorpay_test"
  | "razorpay_future";

export type ReservationStatus =
  | "pending_review"
  | "confirmed"
  | "rejected"
  | "cancelled";

export type ReviewStatus = "pending" | "approved" | "hidden";

export type MoodTag =
  | "Spicy"
  | "Cheesy"
  | "Super Hungry"
  | "Light & Fresh"
  | "Family Time"
  | "Something Sweet"
  | "Budget Friendly";

export type SpiceLevel = "Mild" | "Medium" | "Spicy";

export type ComboRole = "main" | "side" | "beverage" | "dessert";

export type CateringStatus =
  | "enquiry_received"
  | "under_review"
  | "quotation_sent"
  | "customer_approved"
  | "booking_confirmed"
  | "event_completed"
  | "cancelled";

export interface DeliveryZone {
  id: string;
  name: string;
  areas: string;
  pincode: string;
  feeInr: number;
  estimatedMinutes: number;
  isActive: boolean;
}

export interface MealBuilderOption {
  id: string;
  label: string;
  priceDeltaInr: number;
  isAvailable: boolean;
}

export interface MealBuilderGroup {
  id: string;
  name:
    | "Base Item"
    | "Cheese"
    | "Sauces"
    | "Toppings"
    | "Spice Level"
    | "Extra Ingredients"
    | "Portion Size";
  multiSelect: boolean;
  required: boolean;
  options: MealBuilderOption[];
}

export type MediaPermissionStatus =
  | "authorized_owner"
  | "google_places_api"
  | "illustrative_pending_owner_upload";

export type MediaApprovalStatus = "pending_approval" | "approved" | "rejected";

export type MediaAssetCategory =
  | "Hero"
  | "Our Food"
  | "Our Space"
  | "Dining Experience"
  | "Behind the Scenes"
  | "Catering Events"
  | "Exterior";

export interface MediaAssetRecord {
  id: string;
  title: string;
  imageUrl: string;
  altText: string;
  originalSourceUrl: string;
  restaurantOutlet: string;
  imageCategory: MediaAssetCategory;
  permissionStatus: MediaPermissionStatus;
  approvalStatus: MediaApprovalStatus;
  sortOrder: number;
  createdAt: string;
}

export interface SwiggyImportCandidate {
  id: string;
  name: string;
  categoryName: string;
  categorySlug: string;
  suggestedDescription: string;
  suggestedPriceInr: number | null;
  isVeg: boolean;
  sourceListingUrl: string;
  status: "awaiting_owner_approval" | "approved" | "dismissed";
}

export interface RestaurantSettings {
  id: string;
  restaurantName: string;
  parentBrand: string;
  businessType: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  whatsappConfirmed: boolean;
  priceRange: string;
  googleRating: number;
  googleReviewCount: number;
  ratingUpdatedLabel: string;
  googleReviewUrl: string;
  googleReviewUrlVerified: boolean;
  openingTime: string;
  closingTime: string;
  hoursVerified: boolean;
  hoursNote: string;
  services: string[];
  mapsPlusCode: string;
  googlePlaceId: string;
  heroImageUrl: string;
  exteriorImageUrl: string;
  instagramUrl: string;
  instagramVerified: boolean;
  facebookUrl: string;
  facebookVerified: boolean;
  swiggyUrl: string;
  swiggyVerified: boolean;
  gaMeasurementId: string;
  metaPixelId: string;
  taxRatePercent: number;
  taxesVerified: boolean;
  deliveryFeeInr: number;
  deliveryFeeVerified: boolean;
  deliveryRadiusKm: number;
  minOrderInr: number;
  baseDeliveryChargeInr: number;
  perKmChargeInr: number;
  deliveryZones: DeliveryZone[];
  codEnabled: boolean;
  requireDeliveryOtp: boolean;
  onlinePaymentEnabled: boolean; // Always false until Razorpay activated
  comboDiscountPercent: number;
  loyaltyEnabled: boolean; // Disabled until restaurant approves reward rules
  pointsPer100Inr: number;
  pointValueInr: number;
  cateringEnabled: boolean;
  approvedCateringTypes: string[];
  whatsappCloudApiEnabled: boolean;
  whatsappProvider?: "meta" | "twilio";
  kitchenSoundEnabled: boolean;
  showDemoMenu: boolean;
  promoBannerEnabled: boolean;
  promoBannerText: string;
  updatedAt: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  isConfirmed: boolean;
}

export interface CustomizationOption {
  id: string;
  label: string;
  priceDeltaInr: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  priceInr: number;
  isVeg: boolean;
  isAvailable: boolean;
  isKnownDish: boolean;
  isVerified: boolean;
  isDemo: boolean;
  imageUrl: string;
  customizationOptions: CustomizationOption[];
  moodTags: MoodTag[];
  spiceLevel: SpiceLevel;
  ingredients: string[];
  allergens: string[];
  allergensConfirmed: boolean;
  builderEligible: boolean;
  builderGroups: MealBuilderGroup[];
  comboRole: ComboRole | null;
  sortOrder: number;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  name: string;
  priceInr: number;
  quantity: number;
  imageUrl: string;
  isVeg: boolean;
  isDemo: boolean;
  isVerified: boolean;
  selectedOptions: CustomizationOption[];
  specialInstructions?: string;
}

export interface OrderItemPayload {
  menuItemId: string;
  name: string;
  unitPriceInr: number;
  quantity: number;
  selectedOptions: CustomizationOption[];
  specialInstructions?: string;
  isDemo: boolean;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerId?: string;
  orderType: OrderType;
  deliveryAddress: string;
  deliveryZoneId?: string;
  deliveryZoneName?: string;
  estimatedDeliveryMinutes?: number;
  specialInstructions: string;
  items: OrderItemPayload[];
  subtotalInr: number;
  discountInr: number;
  couponCode?: string;
  taxInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified?: boolean;
  paymentMode?: "offline" | "test";
  paymentFailureReason?: string;
  whatsappOptIn: boolean;
  whatsappOptInAt?: string;
  channel:
    | "web_request"
    | "whatsapp_handoff"
    | "qr_table"
    | "dev_test"
    | "razorpay_test";
  assignedRiderId?: string;
  assignedRiderName?: string;
  assignedRiderPhone?: string;
  deliveryOtp?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  tableNumber?: string;
  isTestOrder?: boolean;
  idempotencyKey?: string;
  statusHistory: OrderStatusEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface KitchenOrderView {
  id: string;
  orderCode: string;
  orderType: OrderType;
  tableNumber?: string;
  status: OrderStatus;
  specialInstructions: string;
  isTestOrder?: boolean;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  items: {
    name: string;
    quantity: number;
    selectedOptions: { label: string }[];
    specialInstructions?: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: "percent" | "flat";
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  isActive: boolean;
  expiresAt?: string;
}

export interface RiderRecord {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  isAvailable: boolean;
  accessPinHash: string;
  createdAt: string;
}

export interface RiderPublic {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  isAvailable: boolean;
}

export interface RestaurantTable {
  id: string;
  tableNumber: string;
  label: string;
  seats: number;
  token: string;
  isActive: boolean;
}

export interface CateringQuotationLine {
  label: string;
  quantity: number;
  unitPriceInr: number;
}

export interface CateringEnquiry {
  id: string;
  enquiryCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  eventType: string;
  eventDate: string;
  eventLocation: string;
  guestCount: number;
  preferredCuisine: string;
  foodPreferences: string;
  estimatedBudget: string;
  serviceRequirements: string;
  additionalInstructions: string;
  status: CateringStatus;
  quotationNumber?: string;
  quotationItems: CateringQuotationLine[];
  quotationTotalInr: number;
  advanceRequiredInr: number;
  advancePaidInr: number;
  advancePaymentStatus:
    | "unpaid"
    | "pending"
    | "paid"
    | "failed"
    | "cancelled"
    | "refunded"
    | "recorded_offline";
  advanceRazorpayOrderId?: string;
  advanceRazorpayPaymentId?: string;
  advancePaymentMode?: "offline" | "test";
  isTestCateringPayment?: boolean;
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  birthday?: string;
  referralCode: string;
  referredBy?: string;
  pointsBalance: number;
  tier: "Bronze" | "Silver" | "Gold" | "Mafia VIP";
  createdAt: string;
}

export interface ReservationRecord {
  id: string;
  reservationCode: string;
  customerName: string;
  customerPhone: string;
  reservationDate: string;
  reservationTime: string;
  guestCount: number;
  specialRequests: string;
  status: ReservationStatus;
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  visitType: string;
  status: ReviewStatus;
  managementResponse: string;
  respondedAt?: string;
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: "Food Close-Up" | "Ambience" | "Seating" | "Dining Experience";
  imageUrl: string;
  altText: string;
  isPlaceholder: boolean;
  sortOrder: number;
}

export interface EventLogRecord {
  id: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type WhatsAppNotificationType =
  | "order_confirmation"
  | "test_message"
  | "order_accepted"
  | "order_preparing"
  | "order_packed"
  | "order_takeaway_ready"
  | "order_out_for_delivery"
  | "order_delivered"
  | "order_cancelled";

export type WhatsAppMessageStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped";

export interface WhatsAppMessageLogRecord {
  id: string;
  orderCode: string;
  eventType: WhatsAppNotificationType;
  provider: "meta" | "twilio";
  environment: "test" | "production";
  dedupeKey: string;
  recipientPhone?: string;
  templateName?: string;
  providerMessageId?: string;
  status: WhatsAppMessageStatus;
  retryable: boolean;
  retryCount: number;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export interface PaymentTransactionRecord {
  id: string;
  purpose: "food_order" | "catering_advance";
  referenceCode: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  webhookEventId?: string;
  eventType: string;
  amountPaise: number;
  currency: string;
  status: "created" | "pending" | "captured" | "failed" | "cancelled" | "refunded";
  paymentMode: "test";
  signatureVerified: boolean;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSnapshot {
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  orders: OrderRecord[];
  paymentTransactions?: PaymentTransactionRecord[];
  reservations: ReservationRecord[];
  reviews: ReviewRecord[];
  gallery: GalleryItem[];
  coupons: CouponRecord[];
  riders: RiderRecord[];
  tables: RestaurantTable[];
  cateringEnquiries: CateringEnquiry[];
  customers: CustomerAccount[];
  eventLogs: EventLogRecord[];
  whatsappMessageLogs: WhatsAppMessageLogRecord[];
  whatsappOptOuts: string[];
  whatsappSessions: Record<string, string>;
  mediaAssets: MediaAssetRecord[];
  menuImportQueue: SwiggyImportCandidate[];
  localAdmin?: {
    email: string;
    passwordHash: string;
    role: "owner" | "manager" | "kitchen";
  } | null;
}
