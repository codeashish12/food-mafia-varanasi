import type { Metadata } from "next";
import {
  Anton,
  Barlow_Condensed,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { CartProvider } from "@/components/providers/CartProvider";
import { Navbar } from "@/components/layout/Navbar";
import { MobileBottomBar } from "@/components/layout/MobileBottomBar";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Footer } from "@/components/layout/Footer";
import { BrandIntro } from "@/components/ui/BrandIntro";
import { AnalyticsConsent } from "@/components/ui/AnalyticsConsent";
import { getPublicBootstrapData } from "@/lib/data-store";
import { isTestStageMode } from "@/lib/payments/razorpay";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-anton",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
  display: "swap",
});

function resolveSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "http://localhost:3000";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://food-mafia-varanasi.vercel.app";
  }
}

const siteUrl = resolveSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Food Mafia Varanasi — Family Restaurant in Sigra | Good Food. Badass Mood.",
    template: "%s | Food Mafia Varanasi",
  },
  description:
    "Food Mafia (A Unit Of Pihu Foods) is a family restaurant on Vidyapeeth Rd, Sigra, Varanasi offering Kadhai Paneer, Tawa Roti, Burgers, and Noodles with Dine-in, Drive-through & No-contact Delivery.",
  keywords: [
    "Food Mafia Varanasi",
    "Family restaurant in Sigra",
    "Restaurant near Vidyapeeth Varanasi",
    "Food delivery in Sigra",
    "Restaurant in Varanasi",
    "Burgers and Chinese food in Sigra",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Food Mafia — A Unit Of Pihu Foods",
    title: "Food Mafia Varanasi — Good Food. Badass Mood.",
    description:
      "Local family restaurant on Vidyapeeth Rd, Chhittupura, Sigra, Varanasi. ₹200–₹400 per person. Dine-in, Drive-through & No-contact Delivery.",
    images: [
      {
        url: "/images/hero-burger.jpg",
        width: 1200,
        height: 900,
        alt: "Food Mafia Varanasi signature gourmet burger",
      },
    ],
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { settings, menuItems } = await getPublicBootstrapData();
  const testModeActive =
    isTestStageMode() || menuItems.some((m) => m.isDemo || !m.isVerified);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: settings.restaurantName,
    description: `${settings.restaurantName} (${settings.parentBrand}) — ${settings.businessType} located in Sigra, Varanasi.`,
    telephone: settings.phone,
    priceRange: settings.priceRange,
    servesCuisine: ["Indian", "Chinese", "Burgers", "Fast Food"],
    address: {
      "@type": "PostalAddress",
      streetAddress: "Vidyapeeth Rd, Chhittupura, Sigra",
      addressLocality: "Varanasi",
      addressRegion: "Uttar Pradesh",
      postalCode: "221002",
      addressCountry: "IN",
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: settings.googleRating,
      reviewCount: settings.googleReviewCount,
      bestRating: 5,
      worstRating: 1,
    },
    hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${settings.mapsPlusCode} ${settings.address}`
    )}`,
    url: siteUrl,
  };

  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${anton.variable} ${plusJakarta.variable} ${playfair.variable}`}
    >
      <body className="film-grain min-h-screen bg-obsidian font-sans text-cream antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <ToastProvider>
          <CartProvider>
            <BrandIntro />
            <Navbar settings={settings} testModeActive={testModeActive} />
            {children}
            <Footer settings={settings} />
            <CartDrawer settings={settings} menuItems={menuItems} />
            <MobileBottomBar />
            <AnalyticsConsent settings={settings} />
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
