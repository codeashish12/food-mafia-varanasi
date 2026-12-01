export default function Loading() {
  return (
    <div className="min-h-screen bg-obsidian px-4 pt-32 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="h-5 w-48 animate-pulse bg-charcoal" />
            <div className="h-24 w-full animate-pulse bg-charcoal" />
            <div className="h-16 w-4/5 animate-pulse bg-charcoal" />
            <div className="flex gap-4 pt-2">
              <div className="h-12 w-40 animate-pulse bg-charcoal" />
              <div className="h-12 w-36 animate-pulse bg-charcoal" />
            </div>
          </div>
          <div className="aspect-[4/4] animate-pulse bg-charcoal lg:col-span-6" />
        </div>
      </div>
    </div>
  );
}
