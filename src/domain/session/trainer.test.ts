import { INITIAL_FEN } from "chessops/fen";
import { describe, expect, it } from "vitest";
import { initialPosition, playSan } from "../chess/position";
import type { Line, Side } from "../content/schema";
import { computeScore } from "./score";
import {
  canGoBack,
  canGoForward,
  createTrainerContext,
  displayedFen,
  displayedMove,
  initialTrainerState,
  isLineComplete,
  movableSide,
  remainingLines,
  shouldAutoplayOpponent,
  type TrainerContext,
  type TrainerEvent,
  type TrainerState,
  transition,
  tutorialStep,
} from "./trainer";

function line(name: string, sans: string[]): Line {
  let position = initialPosition();
  const moves = sans.map((san) => {
    const result = playSan(position, san);
    if (result === undefined) throw new Error(`Coup illégal dans le test : ${san}`);
    position = result.position;
    return { ...result.move, comment: `Pourquoi ${san}`, arrows: [], highlights: [] };
  });
  return { name, moves };
}

function context(side: Side, lines: Line[]): TrainerContext {
  return createTrainerContext({ side, lines });
}

/**
 * Blancs, deux coups du joueur par ligne (e4 puis Nf3 ou d4). Après 1.e4,
 * l'adversaire a deux réponses prévues : e5 (lignes 0 et 1) et c5 (ligne 2).
 */
const WHITE = context("white", [
  line("Ouverte, Nc6", ["e4", "e5", "Nf3", "Nc6"]),
  line("Ouverte, d6", ["e4", "e5", "Nf3", "d6"]),
  line("Sicilienne", ["e4", "c5", "Nf3", "d6"]),
]);

/** Noirs : l'adversaire ouvre. */
const BLACK = context("black", [line("Caro", ["e4", "c6", "d4", "d5"]), line("Slave", ["d4", "d5", "c4", "c6"])]);

const play = (uci: string): TrainerEvent => ({ type: "play", uci });
const advance: TrainerEvent = { type: "advance" };
const back: TrainerEvent = { type: "back" };
const forward: TrainerEvent = { type: "forward" };
const first: TrainerEvent = { type: "first" };
const last: TrainerEvent = { type: "last" };
const tuto: TrainerEvent = { type: "toggle-tutorial" };
const nextLine: TrainerEvent = { type: "next-line" };

function run(ctx: TrainerContext, events: TrainerEvent[], from: TrainerState): TrainerState {
  return events.reduce((state, event) => transition(ctx, state, event), from);
}

function start(ctx: TrainerContext, order: number[] = ctx.lines.map((_, index) => index)): TrainerState {
  return initialTrainerState(ctx, order);
}

/** Joue toute la ligne sans erreur (coups adverses par `advance`). */
function solve(ctx: TrainerContext, lineIndex: number): TrainerEvent[] {
  const target = ctx.lines[lineIndex];
  if (target === undefined) throw new Error(`ligne ${lineIndex}`);
  return target.moves.map((move) => (move.side === ctx.side ? play(move.uci) : advance));
}

function playing(state: TrainerState) {
  if (state.phase !== "play") throw new Error(`phase play attendue, obtenu ${state.phase}`);
  return state;
}

describe("entraînement", () => {
  it("démarre directement sur l'échiquier, sans Tuto, sur la première ligne de la file", () => {
    const state = start(WHITE, [2, 0, 1]);
    expect(state).toMatchObject({ phase: "play", review: null, tutorial: null, training: { queue: [0, 1] } });
    expect(playing(state).training.current).toMatchObject({ lineIndex: 2, ply: 0 });
    expect(displayedFen(WHITE, state)).toBe(INITIAL_FEN);
    expect(movableSide(WHITE, state)).toBe("white");
    expect(remainingLines(WHITE, state)).toBe(3);
  });

  it("refuse un ordre qui n'est pas une permutation des lignes", () => {
    expect(() => initialTrainerState(WHITE, [0, 0, 1])).toThrow(/permutation/);
  });

  it("bon coup : « correct », puis l'adversaire répond via `advance`", () => {
    let state = run(WHITE, [play("e2e4")], start(WHITE));
    expect(playing(state).training.current).toMatchObject({ ply: 1, feedback: { kind: "correct" } });
    expect(shouldAutoplayOpponent(WHITE, state)).toBe(true);
    expect(movableSide(WHITE, state)).toBeNull();
    state = run(WHITE, [advance], state);
    expect(displayedMove(WHITE, state)?.san).toBe("e5");
    expect(shouldAutoplayOpponent(WHITE, state)).toBe(false);
  });

  it("une erreur : « Pas tout à fait », le coup suivant trouvé ne compte pas du premier coup", () => {
    const state = run(WHITE, [play("d2d4")], start(WHITE));
    expect(playing(state).training.current).toMatchObject({ ply: 0, mistakes: 1, failed: false, feedback: { kind: "retry" } });
    const after = run(WHITE, [play("e2e4")], state);
    expect(playing(after).training.current).toMatchObject({ movesRequested: 1, movesFoundFirstTry: 0 });
  });

  it("deux erreurs : le bon coup est montré, la ligne ratée revient en fin de file", () => {
    let state = run(WHITE, [play("d2d4"), play("c2c4")], start(WHITE));
    expect(playing(state).training.current).toMatchObject({ failed: true, feedback: { kind: "reveal", expected: "e2e4" } });
    state = run(WHITE, [play("e2e4"), advance, play("g1f3"), advance], state);
    expect(isLineComplete(WHITE, state)).toBe(true);
    expect(playing(state).training.queue).toEqual([1, 2, 0]);
    expect(remainingLines(WHITE, state)).toBe(3);
  });

  it("fin de session quand chaque ligne est réussie, puis « restart » relance un entraînement", () => {
    let state = start(WHITE);
    for (const index of [0, 1, 2]) state = run(WHITE, [...solve(WHITE, index), nextLine], state);
    expect(state.phase).toBe("summary");
    if (state.phase !== "summary") return;
    expect(computeScore(state.attempts)).toMatchObject({ movesRequested: 6, movesFoundFirstTry: 6, successRate: 1 });
    expect(run(WHITE, [play("e2e4"), back, tuto], state)).toBe(state);

    const restarted = run(WHITE, [{ type: "restart", order: [1, 2, 0] }], state);
    expect(playing(restarted).training).toMatchObject({ queue: [2, 0], current: { lineIndex: 1, ply: 0 }, attempts: [] });
  });

  it("« next-line » est ignoré tant que la ligne n'est pas finie", () => {
    const state = run(WHITE, [play("e2e4")], start(WHITE));
    expect(run(WHITE, [nextLine], state)).toBe(state);
  });

  it("côté Noirs : c'est l'adversaire qui ouvre", () => {
    const state = start(BLACK);
    expect(shouldAutoplayOpponent(BLACK, state)).toBe(true);
    expect(movableSide(BLACK, state)).toBeNull();
    expect(movableSide(BLACK, run(BLACK, [advance], state))).toBe("black");
  });
});

describe("revue des coups pendant l'entraînement (◀ ▶)", () => {
  const midLine = run(WHITE, [play("e2e4"), advance, play("g1f3")], start(WHITE));

  it("◀ revient d'un coup sans toucher à la ligne en cours", () => {
    const state = run(WHITE, [back], midLine);
    expect(playing(state).review).toBe(2);
    expect(displayedMove(WHITE, state)?.san).toBe("e5");
    expect(playing(state).training).toBe(playing(midLine).training);
    expect(canGoForward(WHITE, state)).toBe(true);
  });

  it("pendant la revue, l'échiquier n'est pas jouable et l'adversaire ne joue pas", () => {
    const state = run(WHITE, [back], midLine);
    expect(movableSide(WHITE, state)).toBeNull();
    expect(shouldAutoplayOpponent(WHITE, state)).toBe(false);
    expect(run(WHITE, [play("b8c6"), advance, nextLine], state)).toBe(state);
  });

  it("◀◀ va au début, ▶ et ▶▶ reviennent à la position en cours", () => {
    const atStart = run(WHITE, [first], midLine);
    expect(playing(atStart).review).toBe(0);
    expect(displayedFen(WHITE, atStart)).toBe(INITIAL_FEN);
    expect(canGoBack(WHITE, atStart)).toBe(false);
    expect(run(WHITE, [back], atStart)).toBe(atStart);
    expect(playing(run(WHITE, [forward, forward, forward], atStart)).review).toBeNull();
    expect(playing(run(WHITE, [last], atStart)).review).toBeNull();
  });

  it("le score n'est pas touché par la revue", () => {
    const reviewed = run(WHITE, [back, back, last, advance], midLine);
    const direct = run(WHITE, [advance], midLine);
    expect(playing(reviewed).training).toEqual(playing(direct).training);
  });

  it("◀ est sans effet sur la position initiale", () => {
    const state = start(WHITE);
    expect(canGoBack(WHITE, state)).toBe(false);
    expect(run(WHITE, [back, first, forward, last], state)).toBe(state);
  });
});

describe("Tuto", () => {
  it("s'ouvre sur la position en cours de l'entraînement et montre le coup du joueur", () => {
    const state = run(WHITE, [play("e2e4"), advance, tuto], start(WHITE));
    expect(playing(state).tutorial).toEqual({ node: expect.any(Number), feedback: { kind: "none" }, rewound: false });
    expect(displayedMove(WHITE, state)?.san).toBe("e5");
    const step = tutorialStep(WHITE, state);
    expect(step).toMatchObject({ kind: "player-move", move: { san: "Nf3", comment: "Pourquoi Nf3" } });
    expect(movableSide(WHITE, state)).toBe("white");
  });

  it("le coup du joueur avance ; un mauvais coup rappelle le bon, sans pénalité", () => {
    let state = run(WHITE, [tuto, play("d2d4")], start(WHITE));
    expect(playing(state).tutorial?.feedback).toEqual({ kind: "hint", expected: "e2e4" });
    state = run(WHITE, [play("e2e4")], state);
    expect(playing(state).tutorial?.feedback).toEqual({ kind: "correct" });
    expect(displayedMove(WHITE, state)?.san).toBe("e4");
    expect(playing(state).training.current.failed).toBe(false);
  });

  it("plusieurs réponses adverses : liste des variantes à choisir, pas de coup automatique", () => {
    const state = run(WHITE, [tuto, play("e2e4")], start(WHITE));
    expect(shouldAutoplayOpponent(WHITE, state)).toBe(false);
    expect(movableSide(WHITE, state)).toBe("black");
    const step = tutorialStep(WHITE, state);
    expect(step?.kind).toBe("choice");
    if (step?.kind !== "choice") return;
    expect(step.options.map((option) => [option.move.san, option.name])).toEqual([
      ["e5", "Ouverte"],
      ["c5", "Sicilienne"],
    ]);
    expect(canGoForward(WHITE, state)).toBe(false);
  });

  it("jouer une réponse prévue choisit la variante ; une réponse imprévue est ignorée", () => {
    const atChoice = run(WHITE, [tuto, play("e2e4")], start(WHITE));
    expect(run(WHITE, [play("d7d5")], atChoice)).toBe(atChoice);
    const sicilian = run(WHITE, [play("c7c5")], atChoice);
    expect(displayedMove(WHITE, sicilian)?.san).toBe("c5");
    expect(tutorialStep(WHITE, sicilian)).toMatchObject({ kind: "player-move", move: { san: "Nf3" } });
  });

  it("réponse adverse unique : jouée automatiquement via `advance`", () => {
    const state = run(WHITE, [tuto, play("e2e4"), play("e7e5"), play("g1f3")], start(WHITE));
    expect(tutorialStep(WHITE, state)?.kind).toBe("choice");
    const sicilian = run(WHITE, [tuto, play("e2e4"), play("c7c5"), play("g1f3")], start(WHITE));
    expect(tutorialStep(WHITE, sicilian)).toMatchObject({ kind: "opponent-move", move: { san: "d6" } });
    expect(shouldAutoplayOpponent(WHITE, sicilian)).toBe(true);
    expect(movableSide(WHITE, sicilian)).toBeNull();
    const end = run(WHITE, [advance], sicilian);
    expect(playing(end).tutorial?.feedback).toEqual({ kind: "correct" });
    expect(tutorialStep(WHITE, end)).toEqual({ kind: "end" });
    expect(movableSide(WHITE, end)).toBeNull();
  });

  it("◀ revient en arrière pour essayer une autre branche", () => {
    const sicilian = run(WHITE, [tuto, play("e2e4"), play("c7c5")], start(WHITE));
    const backed = run(WHITE, [back], sicilian);
    expect(displayedMove(WHITE, backed)?.san).toBe("e4");
    const open = run(WHITE, [play("e7e5")], backed);
    expect(displayedMove(WHITE, open)?.san).toBe("e5");
  });

  it("après ◀, l'adversaire ne rejoue pas tout seul : ▶ réavance", () => {
    const sicilian = run(WHITE, [tuto, play("e2e4"), play("c7c5"), play("g1f3"), advance], start(WHITE));
    const backed = run(WHITE, [back], sicilian);
    expect(tutorialStep(WHITE, backed)).toMatchObject({ kind: "opponent-move", move: { san: "d6" } });
    expect(shouldAutoplayOpponent(WHITE, backed)).toBe(false);
    expect(canGoForward(WHITE, backed)).toBe(true);
    const replayed = run(WHITE, [forward], backed);
    expect(displayedMove(WHITE, replayed)?.san).toBe("d6");
    // En repartant vers l'avant, le coup adverse automatique revient.
    const again = run(WHITE, [back, back, forward], replayed);
    expect(shouldAutoplayOpponent(WHITE, again)).toBe(true);
  });

  it("◀◀ revient au début ; ▶ et ▶▶ avancent tant qu'il n'y a qu'un coup possible", () => {
    const state = run(WHITE, [tuto], start(WHITE));
    expect(canGoBack(WHITE, state)).toBe(false);
    expect(canGoForward(WHITE, state)).toBe(true);
    const atChoice = run(WHITE, [last], state);
    expect(displayedMove(WHITE, atChoice)?.san).toBe("e4");
    expect(run(WHITE, [forward, last], atChoice)).toBe(atChoice);
    expect(displayedFen(WHITE, run(WHITE, [first], atChoice))).toBe(INITIAL_FEN);
    expect(displayedMove(WHITE, run(WHITE, [forward], state))?.san).toBe("e4");
  });

  it("quitter le Tuto en pleine ligne la fait recommencer, sans effacer un échec", () => {
    const failed = run(WHITE, [play("d2d4"), play("c2c4"), play("e2e4"), advance], start(WHITE));
    const back = run(WHITE, [tuto, play("g1f3"), tuto], failed);
    expect(playing(back).tutorial).toBeNull();
    expect(playing(back).training.current).toMatchObject({ lineIndex: 0, ply: 0, movesRequested: 0, failed: true });
    expect(playing(back).training.queue).toBe(playing(failed).training.queue);
  });

  it("quitter le Tuto sur une ligne terminée la laisse terminée", () => {
    const done = run(WHITE, solve(WHITE, 0), start(WHITE));
    const state = run(WHITE, [tuto, first, tuto], done);
    expect(isLineComplete(WHITE, state)).toBe(true);
    expect(playing(state).training).toBe(playing(done).training);
  });

  it("ouvrir le Tuto pendant une revue l'abandonne", () => {
    const reviewing = run(WHITE, [play("e2e4"), advance, back], start(WHITE));
    const state = run(WHITE, [tuto], reviewing);
    expect(playing(state).review).toBeNull();
    expect(displayedMove(WHITE, state)?.san).toBe("e5");
  });

  it("« next-line » est ignoré pendant le Tuto", () => {
    const state = run(WHITE, [...solve(WHITE, 0), tuto], start(WHITE));
    expect(run(WHITE, [nextLine], state)).toBe(state);
  });

  it("hors Tuto, aucune étape de Tuto", () => {
    expect(tutorialStep(WHITE, start(WHITE))).toBeUndefined();
  });

  it("côté Noirs : le Tuto commence par une réponse au choix de l'adversaire", () => {
    const state = run(BLACK, [tuto], start(BLACK));
    const step = tutorialStep(BLACK, state);
    expect(step?.kind).toBe("choice");
    if (step?.kind !== "choice") return;
    expect(step.options.map((option) => option.name)).toEqual(["Caro", "Slave"]);
    expect(movableSide(BLACK, state)).toBe("white");
  });
});
