import { formatPercent } from "@/lib/format";
import { strings } from "@/lib/strings";

export interface CompletedBadgeProps {
  /** Meilleur score, entre 0 et 1. */
  bestScore: number;
}

/** Badge « Terminée » d'une ouverture, avec son meilleur score. */
export function CompletedBadge({ bestScore }: CompletedBadgeProps) {
  const score = formatPercent(bestScore);
  return (
    <span
      data-testid="completed-badge"
      title={`${strings.progress.bestScore} ${score}`}
      className={
        "inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-0.5 " +
        "text-xs font-medium text-emerald-900 dark:border-emerald-300/30 dark:bg-emerald-950 dark:text-emerald-100"
      }
    >
      <span aria-hidden="true">{strings.progress.icon}</span>
      {strings.progress.completed}
      <span className="sr-only">{strings.progress.bestScore}</span>
      <span className="tabular-nums">{score}</span>
    </span>
  );
}
