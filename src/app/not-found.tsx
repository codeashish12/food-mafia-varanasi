import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[75vh] flex-col items-center justify-center bg-obsidian px-4 pt-24 text-center text-cream">
      <p className="font-editorial text-sm italic text-gold">404</p>
      <h1 className="mt-2 font-display text-6xl font-extrabold tracking-tight uppercase sm:text-7xl">
        Table Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm text-cream/70">
        The page you requested does not exist. Head back to Food Mafia&apos;s
        home page or browse our menu.
      </p>
      <div className="mt-7 flex gap-4">
        <Link
          href="/"
          className="bg-mafia-red px-6 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:bg-flame"
        >
          Back Home
        </Link>
        <Link
          href="/menu"
          className="border border-white/20 px-6 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:border-gold"
        >
          View Menu
        </Link>
      </div>
    </main>
  );
}
