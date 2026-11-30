"use client";

import { useMemo } from "react";
import { moveLabel, uciSquares } from "@/domain/chess/notation";
import type { Arrow, Opening } from "@/domain/content/schema";
import {
  currentFen,
  isLineComplete,
  isOpponentTurn,
  isPlayerTurn,
  lastMove,
  remainingLines,
  type SessionEvent,
  type SessionState,
} from "@/domain/session/machine";
import { Board } from "@/features/board/Board";
import { strings } from "@/lib/strings";
import { primaryButtonClass } from "./styles";

type TrainState = Extract<SessionState, { phase: "train" }>;

export interface TrainStepProps {
  opening: Opening;
  state: TrainState;
  dispatch: (event: SessionEvent) => void;
}

/**
 * Étape « S'entraîner » : la file mélangée, ligne par ligne. Les coups adverses
 * sont joués par l'autoplay de `SessionView` ; l'utilisateur retrouve les siens
 * sans aide. Aucune annotation du contenu n'est affichée, ni le nom de la ligne
 * avant sa fin : seule la 2e erreur sur un coup fait apparaître la flèche du bon coup.
 */
export function TrainStep({ opening, state, dispatch }: TrainStepProps) {
  const { current } = state;
  const line = opening.lines[current.lineIndex];
  const move = lastMove(opening, state);
  const complete = isLineComplete(opening, state);
  const playerTurn = isPlayerTurn(opening, state);
  const remaining = remainingLines(opening, state);

  const revealArrows = useMemo<readonly Arrow[] | undefined>(() => {
    if (current.feedback.kind !== "reveal") return undefined;
    const squares = uciSquares(current.feedback.expected);
    return squares === undefined ? undefined : [{ ...squares, brush: "green" }];
  }, [current.feedback]);

  if (line === undefined) return null;

  const feedbackText =
    current.feedback.kind === "correct" && move !== undefined
      ? `${strings.feedback.correct} : ${moveLabel(current.ply - 1, move.san)}`
      : current.feedback.kind === "retry"
        ? strings.feedback.incorrect
        : current.feedback.kind === "reveal"
          ? strings.train.reveal
          : "";

  const prompt = complete
    ? null
    : playerTurn
      ? strings.train.yourMove
      : isOpponentTurn(opening, state)
        ? strings.train.opponentMove
        : null;

  return (
    <div
      className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start"
      data-testid="train-step"
      data-line-index={current.lineIndex}
      data-ply={current.ply}
    >
      <div className="w-full">
        <Board
          fen={currentFen(opening, state)}
          orientation={opening.side}
          ariaLabel={strings.board.ariaLabel}
          playerColor={playerTurn ? opening.side : undefined}
          onMove={(uci) => dispatch({ type: "play", uci })}
          lastMove={move?.uci ?? null}
          arrows={revealArrows}
        />
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm text-foreground/70" data-testid="queue-remaining">
          {`${strings.train.remaining} : ${remaining}`}
        </p>

        {prompt !== null && <p className="text-foreground/80">{prompt}</p>}

        <p
          role="status"
          aria-live="polite"
          data-testid="feedback"
          data-kind={current.feedback.kind}
          className={
            "min-h-6 font-semibold " + (current.feedback.kind === "correct" ? "text-emerald-700" : "text-amber-700")
          }
        >
          {feedbackText}
        </p>

        {complete && (
          <section
            className="flex flex-col gap-1 rounded-md bg-foreground/5 p-4"
            data-testid="line-result"
            data-failed={current.failed}
          >
            <h2 className="text-xl font-semibold">{line.name}</h2>
            <p className={"font-semibold " + (current.failed ? "text-amber-700" : "text-emerald-700")}>
              {current.failed ? strings.train.lineFailed : strings.train.lineSucceeded}
            </p>
          </section>
        )}

        {complete && (
          <button type="button" onClick={() => dispatch({ type: "next-line" })} className={primaryButtonClass}>
            {remaining === 0 ? strings.train.showSummary : strings.train.nextLine}
          </button>
        )}
      </div>
    </div>
  );
}
