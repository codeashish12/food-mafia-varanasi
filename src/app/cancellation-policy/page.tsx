import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Ordering & Cancellation Policy",
  description:
    "Ordering, confirmation, and cancellation policy for Food Mafia, Sigra, Varanasi.",
  alternates: { canonical: "/cancellation-policy" },
};

export default function CancellationPolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-24 pt-32 text-cream sm:px-6">
      <p className="font-editorial text-sm italic text-gold">
        Food Mafia — A Unit Of Pihu Foods
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase">
        Ordering &amp; Cancellation Policy
      </h1>
      <div className="mt-8 space-y-6 border-t border-white/10 pt-8 text-sm leading-relaxed text-cream/80">
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            1. Order Request &amp; Confirmation
          </h2>
          <p className="mt-2">
            All orders submitted via this website or WhatsApp handoff begin as
            &ldquo;Pending Confirmation.&rdquo; An order is only considered
            confirmed once Food Mafia staff verifies dish availability, final
            payable amount (including any applicable taxes or delivery charges),
            and preparation time.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            2. Modifications &amp; Cancellations
          </h2>
          <p className="mt-2">
            Because dishes are cooked fresh to order, please call +91 6387318802
            immediately if you need to modify or cancel a submitted request
            before kitchen preparation begins. Once an accepted order enters
            preparation, cancellations may not be possible.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-bold uppercase text-cream">
            3. Service Modes
          </h2>
          <p className="mt-2">
            Food Mafia supports Dine-in, Drive-through pickup, and No-contact
            Delivery subject to distance and verified operating hours in Sigra,
            Varanasi.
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
