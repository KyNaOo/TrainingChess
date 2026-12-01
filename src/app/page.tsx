import Link from "next/link";
import { getOpenings } from "@/lib/openings";
import { strings } from "@/lib/strings";

// Page provisoire : une simple liste de liens, remplacée par le tableau de bord (issue #23).
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <header className="flex flex-col gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{strings.site.name}</h1>
        <p className="text-lg text-foreground/80">{strings.site.tagline}</p>
      </header>
      <nav aria-label={strings.home.openingsLabel}>
        <ul className="flex flex-col gap-2">
          {getOpenings().map((opening) => (
            <li key={opening.id}>
              <Link
                href={`/openings/${opening.id}/`}
                className="font-semibold text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-300"
              >
                {opening.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
