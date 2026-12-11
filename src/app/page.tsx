import { Dashboard } from "@/features/dashboard/Dashboard";
import { toOpeningCard } from "@/features/dashboard/cards";
import { getOpenings } from "@/lib/openings";
import { strings } from "@/lib/strings";

export default function Home() {
  const cards = getOpenings().map(toOpeningCard);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 lg:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{strings.site.name}</h1>
        <p className="text-lg text-foreground/80">{strings.site.tagline}</p>
      </header>
      <Dashboard cards={cards} />
    </main>
  );
}
