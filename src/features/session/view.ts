import { moveLabel, uciSquares } from "@/domain/chess/notation";
import type { Arrow, Brush, Highlight, Side } from "@/domain/content/schema";
import {
  canGoBack,
  canGoForward,
  displayedFen,
  displayedMove,
  displayedNode,
  isLineComplete,
  movableSide,
  nextTrainMove,
  remainingLines,
  type TrainerContext,
  type TrainerState,
  tutorialStep,
} from "@/domain/session/trainer";
import { nodeAt, variationName } from "@/domain/session/tree";
import { strings } from "@/lib/strings";

/**
 * Ce que l'écran de session affiche, calculé à partir de l'état du domaine :
 * aucune règle de présentation dans le JSX.
 */
export interface ScreenView {
  mode: "train" | "tutorial";
  board: {
    fen: string;
    /** Camp déplaçable, ou `null` si l'échiquier n'est pas jouable. */
    movable: Side | null;
    lastMove: string | null;
    arrows: readonly Arrow[];
    highlights: readonly Highlight[];
  };
  canGoBack: boolean;
  canGoForward: boolean;
  /** En-tête du panneau : mode, puis variante ou lignes restantes. */
  heading: { title: string; detail: string | null };
  /** Consigne courte. */
  prompt: string | null;
  feedback: { kind: "none" | "correct" | "warning"; text: string };
  /** Tuto : le coup à jouer et pourquoi. */
  explanation: { label: string; text: string | null } | null;
  /** Tuto : réponses adverses à choisir. */
  choices: Array<{ uci: string; label: string }>;
  /** Entraînement : ligne terminée. */
  lineResult: { name: string; failed: boolean; next: string } | null;
}

const NONE = { kind: "none", text: "" } as const;

export function screenView(context: TrainerContext, state: TrainerState): ScreenView | null {
  if (state.phase !== "play") return null;
  const move = displayedMove(context, state);
  const board = {
    fen: displayedFen(context, state),
    movable: movableSide(context, state),
    lastMove: move?.uci ?? null,
    arrows: [] as Arrow[],
    highlights: [] as Highlight[],
  };
  const common = { canGoBack: canGoBack(context, state), canGoForward: canGoForward(context, state) };
  const node = nodeAt(context.tree, displayedNode(context, state));
  const lastLabel = move === undefined ? null : moveLabel(node.ply - 1, move.san);

  if (state.tutorial !== null) {
    const step = tutorialStep(context, state);
    // « Bon coup » nomme le dernier coup du joueur, même après la réponse adverse.
    let played = node;
    while (played.move !== null && played.move.side !== context.side && played.parent !== null) {
      played = nodeAt(context.tree, played.parent);
    }
    const playedLabel = played.move === null ? null : moveLabel(played.ply - 1, played.move.san);
    const { feedback } = state.tutorial;
    const view: ScreenView = {
      mode: "tutorial",
      board,
      ...common,
      heading: {
        title: strings.tutorial.title,
        // Tant que toutes les lignes passent par ce nœud, aucune variante n'est encore choisie.
        detail:
          node.lineIndices.length === context.lines.length ? null : variationName(context.tree, context.lines, node.id),
      },
      prompt: null,
      feedback:
        feedback.kind === "correct" && playedLabel !== null
          ? { kind: "correct", text: `${strings.feedback.correct} : ${playedLabel}` }
          : feedback.kind === "hint"
            ? { kind: "warning", text: strings.tutorial.hint }
            : NONE,
      explanation: null,
      choices: [],
      lineResult: null,
    };
    switch (step?.kind) {
      case "player-move":
        board.arrows = [arrow(step.move.uci, "green")];
        view.prompt = strings.tutorial.playMove;
        view.explanation = { label: moveLabel(node.ply, step.move.san), text: step.move.comment };
        break;
      case "opponent-move":
        view.prompt = strings.tutorial.opponentMove;
        break;
      case "choice":
        board.arrows = step.options.map((option) => arrow(option.move.uci, "blue"));
        view.prompt = strings.tutorial.choose;
        view.choices = step.options.map((option) => ({
          uci: option.move.uci,
          label: `${moveLabel(node.ply, option.move.san)} — ${option.name}`,
        }));
        break;
      case "end":
        view.prompt = strings.tutorial.end;
        view.explanation = { label: lastLabel ?? strings.tutorial.startPosition, text: move?.comment ?? null };
        break;
    }
    return view;
  }

  const { current } = state.training;
  const remaining = remainingLines(context, state);
  const complete = isLineComplete(context, state);
  const reviewing = state.review !== null;
  const next = nextTrainMove(context, state);
  const reveal = !reviewing && current.feedback.kind === "reveal" ? current.feedback.expected : null;
  // « Bon coup » nomme le dernier coup du joueur, même après la réponse adverse.
  const playedMoves = context.lines[current.lineIndex]?.moves.slice(0, current.ply) ?? [];
  const lastPlayerPly = playedMoves.findLastIndex((played) => played.side === context.side);
  const lastPlayerMove = playedMoves[lastPlayerPly];
  const correctLabel = lastPlayerMove === undefined ? null : moveLabel(lastPlayerPly, lastPlayerMove.san);
  if (reveal !== null) board.arrows = [arrow(reveal, "green")];

  return {
    mode: "train",
    board,
    ...common,
    heading: { title: strings.train.title, detail: `${strings.train.remaining} : ${remaining}` },
    prompt: reviewing
      ? strings.train.reviewing
      : complete || next === undefined
        ? null
        : next.side === context.side
          ? strings.train.yourMove
          : strings.train.opponentMove,
    feedback: reviewing
      ? NONE
      : current.feedback.kind === "correct" && correctLabel !== null
        ? { kind: "correct", text: `${strings.feedback.correct} : ${correctLabel}` }
        : current.feedback.kind === "retry"
          ? { kind: "warning", text: strings.feedback.incorrect }
          : current.feedback.kind === "reveal"
            ? { kind: "warning", text: strings.train.reveal }
            : NONE,
    explanation: null,
    choices: [],
    lineResult: complete
      ? {
          name: context.lines[current.lineIndex]?.name ?? "",
          failed: current.failed,
          next: remaining === 0 ? strings.train.showSummary : strings.train.nextLine,
        }
      : null,
  };
}

function arrow(uci: string, brush: Brush): Arrow {
  const squares = uciSquares(uci);
  if (squares === undefined) throw new Error(`Coup UCI invalide : ${uci}`);
  return { ...squares, brush };
}
