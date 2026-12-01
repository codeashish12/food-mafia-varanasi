import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for Food Mafia — A Unit Of Pihu Foods, Sigra, Varanasi.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-32 text-cream sm:px-6">
      <p className="font-editorial text-sm italic text-gold">
        Food Mafia — A Unit Of Pihu Foods
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase">
        Privacy Policy
      </h1>
      <div className="mt-8 space-y-6 border-t border-white/10 pt-8 text-sm leading-relaxed text-cream/80">
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            1. Information We Collect
          </h2>
          <p className="mt-2">
            When you submit an order request, table reservation request, or
            customer feedback form on Food Mafia&apos;s website, we collect only
            the details necessary to fulfill your request—such as your name,
            mobile number, delivery address (for delivery orders), reservation
            preferences, and feedback comments.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            2. How We Use Your Details
          </h2>
          <p className="mt-2">
            Your contact information is used exclusively by Food Mafia staff to
            confirm order availability, coordinate takeaway or no-contact
            delivery, review table reservation requests, and respond to guest
            feedback. We do not sell or rent customer details to third parties.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            3. Local Storage
          </h2>
          <p className="mt-2">
            Your browser stores your active food cart locally so items remain
            preserved while you browse the menu. You can clear your cart at any
            time.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            4. Contact for Privacy Inquiries
          </h2>
          <p className="mt-2">
            Food Mafia (A Unit Of Pihu Foods), Vidyapeeth Rd, Chhittupura,
            Sigra, Varanasi, Uttar Pradesh 221002, India. Phone: +91 6387318802.
          </p>
        </section>
      </div>
      <div className="mt-10">
        <Link
          href="/"
          className="text-xs font-bold tracking-wider text-gold uppercase hover:text-flame"
        >
          ← Return to Home
        </Link>
      </div>
    </main>
  );
}
