export type OrderType = "takeaway" | "delivery";

export type OrderStatus =
  | "pending_confirmation"
  | "accepted"
  | "preparing"
  | "completed"
  | "cancelled";

export type ReservationStatus =
  | "pending_review"
  | "confirmed"
  | "rejected"
  | "cancelled";

export type ReviewStatus = "pending" | "approved" | "hidden";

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
  openingTime: string; // HH:mm or empty if unverified
  closingTime: string; // HH:mm e.g. "20:00"
  hoursVerified: boolean;
  hoursNote: string;
  services: string[];
  mapsPlusCode: string;
  instagramUrl: string;
  instagramVerified: boolean;
  swiggyUrl: string;
  swiggyVerified: boolean;
  taxRatePercent: number;
  taxesVerified: boolean;
  deliveryFeeInr: number;
  deliveryFeeVerified: boolean;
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

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  deliveryAddress: string;
  specialInstructions: string;
  items: OrderItemPayload[];
  subtotalInr: number;
  taxInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  status: OrderStatus;
  channel: "web_request" | "whatsapp_handoff";
  createdAt: string;
  updatedAt: string;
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

export interface StoreSnapshot {
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  orders: OrderRecord[];
  reservations: ReservationRecord[];
  reviews: ReviewRecord[];
  gallery: GalleryItem[];
  localAdmin?: {
    email: string;
    passwordHash: string;
    role: "owner" | "manager";
  } | null;
}
