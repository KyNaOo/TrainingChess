"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import type { Opening } from "@/domain/content/schema";
import type { TrainerState } from "@/domain/session/trainer";
import { computeScore } from "@/domain/session/score";
import { formatPercent } from "@/lib/format";
import { progressStorage } from "@/lib/progress-storage";
import { strings } from "@/lib/strings";
import { buttonClass, primaryButtonClass } from "./styles";

type SummaryState = Extract<TrainerState, { phase: "summary" }>;

export interface SummaryStepProps {
  opening: Opening;
  state: SummaryState;
  onRestart: () => void;
}

/** Écran de fin : taux de réussite, lignes les plus ratées, recommencer ou changer d'ouverture. */
export function SummaryStep({ opening, state, onRestart }: SummaryStepProps) {
  const score = useMemo(() => computeScore(state.attempts), [state.attempts]);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Le contenu change entièrement : on y amène le focus (clavier et lecteurs d'écran).
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // Seule trace gardée entre deux visites. Sans danger si l'effet est rejoué : seul le meilleur score compte.
  useEffect(() => {
    if (score.successRate !== null) progressStorage.record(opening.id, score.successRate);
  }, [opening.id, score.successRate]);

  return (
    <div className="flex flex-col gap-6" data-testid="summary">
      <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-semibold focus:outline-none">
        {strings.summary.title}
      </h2>

      <section className="flex flex-col gap-1 rounded-md bg-foreground/5 p-4" aria-labelledby="success-rate">
        <h3 id="success-rate" className="text-sm text-foreground/70">
          {strings.summary.successRate}
        </h3>
        <p className="text-4xl font-bold tabular-nums text-emerald-700" data-testid="success-rate">
          {score.successRate === null ? strings.summary.noMoves : formatPercent(score.successRate)}
        </p>
        <p className="text-foreground/80 tabular-nums">
          {`${score.movesFoundFirstTry} ${strings.summary.movesFoundFirstTry} ${score.movesRequested}`}
        </p>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="missed-lines">
        <h3 id="missed-lines" className="text-lg font-semibold">
          {strings.summary.mostMissedLines}
        </h3>
        {score.failedLines.length === 0 ? (
          <p className="text-foreground/80">{strings.summary.noMissedLine}</p>
        ) : (
          <ol className="flex flex-col gap-1" data-testid="missed-lines">
            {score.failedLines.map(({ lineIndex, failures }) => (
              <li key={lineIndex} className="flex justify-between gap-4 border-b border-foreground/10 py-1">
                <span>{opening.lines[lineIndex]?.name}</span>
                <span className="shrink-0 text-amber-700 tabular-nums">
                  {`${strings.summary.missedTimes} ${failures} ${strings.summary.times}`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={onRestart} className={`${primaryButtonClass} sm:flex-1`}>
          {strings.summary.restart}
        </button>
        <Link
          href="/"
          className={`${buttonClass} border border-foreground/20 py-3 text-center hover:bg-foreground/5 sm:flex-1`}
        >
          {strings.summary.chooseAnotherOpening}
        </Link>
      </div>
    </div>
  );
}
