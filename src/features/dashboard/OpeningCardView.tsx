import Link from "next/link";
import { Board } from "@/features/board/Board";
import { CompletedBadge } from "@/features/progress/CompletedBadge";
import { ReviewBadge } from "@/features/review/ReviewBadge";
import { formatCount } from "@/lib/format";
import { strings } from "@/lib/strings";
import { type OpeningCard, openingHref } from "./cards";

export interface OpeningCardViewProps {
  card: OpeningCard;
  /** Meilleur score (0 à 1), ou `undefined` si l'ouverture n'a jamais été terminée. */
  bestScore?: number | undefined;
}

/**
 * Carte d'une ouverture. Le lien porte sur le nom (nom accessible court et
 * exact) ; un pseudo-élément l'étend à toute la carte pour le clic et le toucher.
 */
export function OpeningCardView({ card, bestScore }: OpeningCardViewProps) {
  return (
    <article
      className={
        "relative flex h-full flex-col gap-3 rounded-lg border border-foreground/15 bg-background p-3 " +
        "transition-colors hover:border-emerald-700/60 has-[a:focus-visible]:outline-2 " +
        "has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-emerald-700"
      }
    >
      <Board
        fen={card.keyPosition}
        orientation={card.side}
        viewOnly
        ariaLabel={`${strings.dashboard.keyPosition} ${card.name}`}
        className="pointer-events-none overflow-hidden rounded-md"
      />
      <h2 className="text-base leading-snug font-semibold sm:text-lg">
        <Link href={openingHref(card.id)} className="after:absolute after:inset-0 focus-visible:outline-none">
          {card.name}
        </Link>
      </h2>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground/80">
        <span className="inline-flex items-center gap-1.5" data-testid="card-side">
          <span
            aria-hidden="true"
            className={
              "size-3 rounded-sm border border-foreground/40 " +
              (card.side === "white" ? "bg-white" : "bg-neutral-900")
            }
          />
          {strings.sides[card.side]}
        </span>
        <span aria-hidden="true">{strings.dashboard.separator}</span>
        <span data-testid="card-level">{strings.levels[card.level]}</span>
        <span aria-hidden="true">{strings.dashboard.separator}</span>
        <span className="tabular-nums">{formatCount(card.lineCount, strings.dashboard.lineCount)}</span>
      </p>
      <div className="mt-auto flex flex-wrap gap-1.5">
        {bestScore !== undefined && <CompletedBadge bestScore={bestScore} />}
        <ReviewBadge reviewed={card.reviewed} />
      </div>
    </article>
  );
}
