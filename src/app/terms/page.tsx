import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and Conditions for using the Food Mafia Varanasi website.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-32 text-cream sm:px-6">
      <p className="font-editorial text-sm italic text-gold">
        Food Mafia — A Unit Of Pihu Foods
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase">
        Terms &amp; Conditions
      </h1>
      <div className="mt-8 space-y-6 border-t border-white/10 pt-8 text-sm leading-relaxed text-cream/80">
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            1. Menu Availability &amp; Pricing
          </h2>
          <p className="mt-2">
            Menu items, portions, and applicable taxes or delivery charges are
            subject to confirmation by Food Mafia management. Any items marked
            as sample or pending confirmation are indicative only until
            confirmed at the time of order acceptance.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            2. Reservation Requests
          </h2>
          <p className="mt-2">
            Submitting a table reservation form constitutes a request only and
            does not guarantee seating until confirmed by Food Mafia staff
            within verified operating hours.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            3. Acceptable Use
          </h2>
          <p className="mt-2">
            Users agree to provide accurate contact information when submitting
            order or reservation requests and to refrain from automated abuse or
            spam submissions.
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
