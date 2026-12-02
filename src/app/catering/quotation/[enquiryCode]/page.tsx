import React from "react";
import Link from "next/link";
import {
  getCateringEnquiryByCode,
  getRestaurantSettings,
} from "@/lib/data-store";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { normalizePhone10 } from "@/lib/order-privacy";
import { CateringQuotationClient } from "@/components/catering/CateringQuotationClient";

export const dynamic = "force-dynamic";

export default async function CateringQuotationPage({
  params,
  searchParams,
}: {
  params: Promise<{ enquiryCode: string }>;
  searchParams: Promise<{ phone?: string }>;
}) {
  const [{ enquiryCode }, { phone }] = await Promise.all([params, searchParams]);
  const [enquiry, settings, admin] = await Promise.all([
    getCateringEnquiryByCode(enquiryCode),
    getRestaurantSettings(),
    getAuthenticatedAdmin(),
  ]);

  if (!enquiry) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 text-center text-cream">
        <h1 className="font-display text-4xl font-bold uppercase">
          Quotation Not Found
        </h1>
        <p className="mt-2 text-sm text-cream/65">
          No catering enquiry matched code {enquiryCode}.
        </p>
        <Link
          href="/catering"
          className="mt-6 bg-mafia-red px-6 py-3 text-xs font-bold uppercase"
        >
          Back to Catering
        </Link>
      </main>
    );
  }

  const authorized =
    Boolean(admin && admin.role !== "kitchen") ||
    (normalizePhone10(phone).length === 10 &&
      normalizePhone10(phone) === normalizePhone10(enquiry.customerPhone));

  if (!authorized) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 text-cream">
        <div className="w-full max-w-md border border-white/15 bg-charcoal p-8 text-center">
          <p className="text-[11px] font-bold tracking-[0.22em] text-gold uppercase">
            Catering Quotation Access
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase">
            Verify Mobile To Open Quotation
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-cream/70">
            Enter the 10-digit mobile number submitted for enquiry{" "}
            <span className="font-mono font-bold text-gold">
              {enquiry.enquiryCode}
            </span>
            .
          </p>
          {phone && (
            <p className="mt-3 border border-mafia-red/40 bg-mafia-red/15 px-3 py-2 text-xs text-cream">
              Mobile number did not match this enquiry.
            </p>
          )}
          <form method="GET" className="mt-5 space-y-3 text-left">
            <input
              type="tel"
              name="phone"
              required
              placeholder="10-digit mobile number"
              className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-flame focus:outline-none"
            />
            <button
              type="submit"
              className="w-full bg-gold py-3 text-xs font-bold tracking-wider text-obsidian uppercase hover:bg-cream"
            >
              Open Printable Quotation
            </button>
          </form>
        </div>
      </main>
    );
  }

  return <CateringQuotationClient enquiry={enquiry} settings={settings} />;
}
