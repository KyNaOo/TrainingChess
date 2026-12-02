import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewBadge } from "@/features/review/ReviewBadge";
import { SessionView } from "@/features/session/SessionView";
import { getOpening, getOpenings } from "@/lib/openings";
import { strings } from "@/lib/strings";

// Site statique : seules les ouvertures du contenu existent, tout autre id donne une 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getOpenings().map((opening) => ({ id: opening.id }));
}

export async function generateMetadata({ params }: PageProps<"/openings/[id]">): Promise<Metadata> {
  const opening = getOpening((await params).id);
  return opening === undefined ? {} : { title: `${opening.name} · ${strings.site.name}`, description: opening.summary };
}

export default async function OpeningPage({ params }: PageProps<"/openings/[id]">) {
  const opening = getOpening((await params).id);
  if (opening === undefined) notFound();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-4 lg:py-6">
      {/* En-tête compact : l'échiquier doit rester visible sans défiler. */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href="/" className="text-sm text-foreground/70 underline-offset-4 hover:underline">
          {strings.session.backToOpenings}
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{opening.name}</h1>
        <p className="text-sm text-foreground/80">
          {strings.session.playing} {strings.sides[opening.side]}
        </p>
        <ReviewBadge reviewed={opening.reviewed} />
      </header>
      <SessionView opening={opening} />
    </main>
  );
}
