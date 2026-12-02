import type { Line, Move, Opening, Side } from "../content/schema";
import { dequeue, requeue } from "./queue";
import {
  buildMoveTree,
  childByUci,
  childrenOf,
  fenAt,
  type MoveTree,
  nodeAlongLine,
  nodeAt,
  ROOT_ID,
  variationName,
} from "./tree";

/**
 * Machine à états de la session sur un seul écran : `play → summary`.
 *
 * - **Entraînement** (par défaut) : l'adversaire répond selon les lignes, le
 *   joueur doit retrouver ses coups. 1re erreur « Pas tout à fait », 2e erreur
 *   le bon coup est montré et la ligne, ratée, revient en fin de file. Les
 *   boutons ◀ ▶ permettent de revoir les coups déjà joués de la ligne en
 *   cours, sans effet sur le score.
 * - **Tuto** (activable à tout moment) : on parcourt l'arbre des coups. Le
 *   coup du joueur est montré ; quand l'adversaire a plusieurs réponses
 *   prévues, l'utilisateur choisit la variante à explorer. ◀ revient en
 *   arrière pour essayer une autre branche.
 *
 * Quitter le Tuto en pleine ligne fait recommencer cette ligne depuis le
 * début : on ne peut pas lire la solution puis la jouer « du premier coup ».
 * Une ligne déjà ratée le reste.
 *
 * Le réducteur `transition` est pur : ni horloge ni aléatoire. Les coups
 * adverses automatiques sont envoyés par l'interface (`advance`) après le
 * délai de son choix, quand `shouldAutoplayOpponent` est vrai ; l'ordre de la
 * file est fourni par l'appelant (voir `initialTrainingOrder`). Un événement
 * sans effet dans l'état courant renvoie exactement le même objet d'état.
 */

export interface TrainerContext {
  side: Side;
  lines: readonly Line[];
  tree: MoveTree;
}

export function createTrainerContext(opening: Pick<Opening, "side" | "lines">): TrainerContext {
  return { side: opening.side, lines: opening.lines, tree: buildMoveTree(opening.lines) };
}

/** Retour après un coup du joueur pendant l'entraînement. */
export type TrainFeedback =
  | { kind: "none" }
  | { kind: "correct" }
  /** 1re erreur sur ce coup : « Pas tout à fait », nouvel essai. */
  | { kind: "retry" }
  /** 2e erreur : le bon coup est montré et doit être joué ; la ligne est ratée. */
  | { kind: "reveal"; expected: string };

/** Retour après un coup du joueur dans le Tuto : jamais de pénalité. */
export type TutorialFeedback =
  | { kind: "none" }
  | { kind: "correct" }
  /** Mauvais coup : on rappelle le bon (`expected`, en UCI). */
  | { kind: "hint"; expected: string };

/** Une ligne jouée jusqu'au bout pendant l'entraînement. */
export interface TrainAttempt {
  lineIndex: number;
  /** Coups du joueur demandés dans cette ligne. */
  movesRequested: number;
  /** Coups du joueur trouvés sans aucune erreur. */
  movesFoundFirstTry: number;
  /** Vrai si au moins un coup a nécessité deux erreurs. */
  failed: boolean;
}

/** Ligne en cours d'entraînement. */
export interface TrainRun {
  lineIndex: number;
  /** Nombre de coups déjà joués dans la ligne (0 = position initiale). */
  ply: number;
  /** Erreurs sur le coup attendu : 0, 1 ou 2 (2 = bon coup montré). */
  mistakes: 0 | 1 | 2;
  movesRequested: number;
  movesFoundFirstTry: number;
  failed: boolean;
  feedback: TrainFeedback;
}

export interface Training {
  /** Lignes restant à jouer après la ligne en cours, dans l'ordre. */
  queue: number[];
  current: TrainRun;
  /** Lignes terminées, dans l'ordre où elles ont été jouées. */
  attempts: TrainAttempt[];
}

export interface Tutorial {
  /** Nœud affiché dans l'arbre des coups. */
  node: number;
  feedback: TutorialFeedback;
  /**
   * Vrai après ◀ ou ◀◀ : l'adversaire ne rejoue pas tout seul le coup qu'on
   * vient de défaire, c'est l'utilisateur qui réavance (▶).
   */
  rewound: boolean;
}

export type TrainerState =
  | {
      phase: "play";
      training: Training;
      /** Coup revu avec ◀ ▶ pendant l'entraînement (nombre de coups affichés) ; `null` = position en cours. */
      review: number | null;
      /** Tuto actif, ou `null` en entraînement. */
      tutorial: Tutorial | null;
    }
  | { phase: "summary"; attempts: TrainAttempt[] };

export type TrainerEvent =
  /** Coup joué sur l'échiquier, en UCI (roque au format e1g1). */
  | { type: "play"; uci: string }
  /** Coup adverse automatique, envoyé par l'interface après un délai. */
  | { type: "advance" }
  /** ◀ */
  | { type: "back" }
  /** ▶ */
  | { type: "forward" }
  /** ◀◀ */
  | { type: "first" }
  /** ▶▶ */
  | { type: "last" }
  /** Bouton Tuto. */
  | { type: "toggle-tutorial" }
  /** Entraînement : ligne suivante, une fois la ligne en cours terminée. */
  | { type: "next-line" }
  /** Depuis l'écran de fin : nouvel entraînement ; `order` est une permutation des indices de lignes. */
  | { type: "restart"; order: readonly number[] };

type PlayState = Extract<TrainerState, { phase: "play" }>;

export function initialTrainerState(context: TrainerContext, order: readonly number[]): PlayState {
  assertPermutation(order, context.lines.length);
  const first = dequeue(order);
  if (first === undefined) throw new Error("La file d'entraînement est vide.");
  return {
    phase: "play",
    training: { queue: first.rest, current: startRun(first.lineIndex), attempts: [] },
    review: null,
    tutorial: null,
  };
}

export function transition(context: TrainerContext, state: TrainerState, event: TrainerEvent): TrainerState {
  if (state.phase === "summary") {
    return event.type === "restart" ? initialTrainerState(context, event.order) : state;
  }
  if (event.type === "toggle-tutorial") return toggleTutorial(context, state);
  if (state.tutorial !== null) return tutorialTransition(context, state, state.tutorial, event);
  if (state.review !== null) return reviewTransition(state, state.review, event);
  return trainTransition(context, state, event);
}

function startRun(lineIndex: number): TrainRun {
  return {
    lineIndex,
    ply: 0,
    mistakes: 0,
    movesRequested: 0,
    movesFoundFirstTry: 0,
    failed: false,
    feedback: { kind: "none" },
  };
}

// --- Tuto ------------------------------------------------------------------

function toggleTutorial(context: TrainerContext, state: PlayState): PlayState {
  const { current } = state.training;
  if (state.tutorial === null) {
    const node = nodeAlongLine(context.tree, context.lines, current.lineIndex, current.ply);
    return { ...state, review: null, tutorial: { node, feedback: { kind: "none" }, rewound: false } };
  }
  if (lineComplete(context, current)) return { ...state, tutorial: null };
  // Ligne en cours : elle recommence, en gardant son éventuel échec.
  const restarted = { ...startRun(current.lineIndex), failed: current.failed };
  return { ...state, tutorial: null, training: { ...state.training, current: restarted } };
}

function tutorialTransition(
  context: TrainerContext,
  state: PlayState,
  tutorial: Tutorial,
  event: TrainerEvent,
): PlayState {
  const { tree } = context;
  const go = (node: number, feedback: TutorialFeedback = { kind: "none" }, rewound = false): PlayState =>
    node === tutorial.node && feedback.kind === tutorial.feedback.kind && rewound === tutorial.rewound
      ? state
      : { ...state, tutorial: { node, feedback, rewound } };
  const children = childrenOf(tree, tutorial.node);
  const only = children.length === 1 ? children[0] : undefined;

  switch (event.type) {
    case "play": {
      const child = childByUci(tree, tutorial.node, event.uci);
      if (sideToMove(tree, tutorial.node) === context.side) {
        if (child !== undefined) return go(child.id, { kind: "correct" });
        const expected = only?.move?.uci;
        return expected === undefined ? state : { ...state, tutorial: { ...tutorial, feedback: { kind: "hint", expected } } };
      }
      // À l'adversaire : jouer une réponse prévue choisit la variante.
      return child === undefined ? state : go(child.id);
    }
    case "advance":
      // La réponse automatique garde le « Bon coup » du joueur affiché.
      return only !== undefined && sideToMove(tree, tutorial.node) !== context.side
        ? go(only.id, tutorial.feedback)
        : state;
    case "forward":
      return only === undefined ? state : go(only.id);
    case "last":
      return go(lastOfBranch(tree, tutorial.node));
    case "back": {
      const parent = nodeAt(tree, tutorial.node).parent;
      return parent === null ? state : go(parent, { kind: "none" }, true);
    }
    case "first":
      return tutorial.node === ROOT_ID ? state : go(ROOT_ID, { kind: "none" }, true);
    default:
      return state;
  }
}

/** Avance tant qu'il n'y a qu'un seul coup possible : s'arrête sur un choix de variante ou en fin de ligne. */
function lastOfBranch(tree: MoveTree, id: number): number {
  let node = id;
  for (;;) {
    const children = childrenOf(tree, node);
    if (children.length !== 1 || children[0] === undefined) return node;
    node = children[0].id;
  }
}

// --- Revue des coups pendant l'entraînement --------------------------------

function reviewTransition(state: PlayState, review: number, event: TrainerEvent): PlayState {
  const live = state.training.current.ply;
  const show = (ply: number): PlayState => {
    const next = ply >= live ? null : Math.max(0, ply);
    return next === review ? state : { ...state, review: next };
  };
  switch (event.type) {
    case "back":
      return show(review - 1);
    case "first":
      return show(0);
    case "forward":
      return show(review + 1);
    case "last":
      return show(live);
    default:
      // Pas de coup joué pendant la revue : l'échiquier n'est pas jouable.
      return state;
  }
}

// --- Entraînement ----------------------------------------------------------

function trainTransition(context: TrainerContext, state: PlayState, event: TrainerEvent): TrainerState {
  const { training } = state;
  const { current } = training;
  const line = lineAt(context, current.lineIndex);
  const next = line.moves[current.ply];
  const withRun = (run: TrainRun): PlayState => ({ ...state, training: completeIfDone(line, { ...training, current: run }) });

  switch (event.type) {
    case "play": {
      if (next === undefined || next.side !== context.side) return state;
      if (event.uci !== next.uci) {
        const mistakes = current.mistakes === 0 ? 1 : 2;
        const feedback: TrainFeedback = mistakes === 1 ? { kind: "retry" } : { kind: "reveal", expected: next.uci };
        return { ...state, training: { ...training, current: { ...current, mistakes, failed: current.failed || mistakes === 2, feedback } } };
      }
      return withRun({
        ...current,
        ply: current.ply + 1,
        mistakes: 0,
        movesRequested: current.movesRequested + 1,
        movesFoundFirstTry: current.movesFoundFirstTry + (current.mistakes === 0 ? 1 : 0),
        feedback: { kind: "correct" },
      });
    }
    case "advance":
      if (next === undefined || next.side === context.side) return state;
      return withRun({ ...current, ply: current.ply + 1 });
    case "back":
    case "first":
      return current.ply === 0 ? state : { ...state, review: event.type === "first" ? 0 : current.ply - 1 };
    case "next-line": {
      if (next !== undefined) return state;
      const head = dequeue(training.queue);
      if (head === undefined) return { phase: "summary", attempts: training.attempts };
      return { ...state, training: { ...training, queue: head.rest, current: startRun(head.lineIndex) } };
    }
    default:
      return state;
  }
}

/** Quand le dernier coup de la ligne vient d'être joué : on enregistre la tentative et on remet la ligne ratée en fin de file. */
function completeIfDone(line: Line, training: Training): Training {
  const { current } = training;
  if (current.ply < line.moves.length) return training;
  const attempt: TrainAttempt = {
    lineIndex: current.lineIndex,
    movesRequested: current.movesRequested,
    movesFoundFirstTry: current.movesFoundFirstTry,
    failed: current.failed,
  };
  return {
    ...training,
    queue: current.failed ? requeue(training.queue, current.lineIndex) : training.queue,
    attempts: [...training.attempts, attempt],
  };
}

// --- Sélecteurs ------------------------------------------------------------

/** Nœud de l'arbre affiché sur l'échiquier (Tuto, revue ou position en cours). */
export function displayedNode(context: TrainerContext, state: TrainerState): number {
  if (state.phase === "summary") return ROOT_ID;
  if (state.tutorial !== null) return state.tutorial.node;
  const { current } = state.training;
  return nodeAlongLine(context.tree, context.lines, current.lineIndex, state.review ?? current.ply);
}

export function displayedFen(context: TrainerContext, state: TrainerState): string {
  return fenAt(context.tree, displayedNode(context, state));
}

/** Dernier coup affiché (pour le surlignage, son commentaire, ses flèches) ; `undefined` sur la position initiale. */
export function displayedMove(context: TrainerContext, state: TrainerState): Move | undefined {
  return nodeAt(context.tree, displayedNode(context, state)).move ?? undefined;
}

/** Ligne d'entraînement en cours, ou `undefined` sur l'écran de fin. */
export function currentLine(context: TrainerContext, state: TrainerState): Line | undefined {
  return state.phase === "play" ? context.lines[state.training.current.lineIndex] : undefined;
}

/** Prochain coup de la ligne d'entraînement en cours, ou `undefined` si elle est finie. */
export function nextTrainMove(context: TrainerContext, state: TrainerState): Move | undefined {
  if (state.phase !== "play") return undefined;
  return currentLine(context, state)?.moves[state.training.current.ply];
}

/** Vrai quand la ligne d'entraînement en cours a été jouée jusqu'au bout. */
export function isLineComplete(context: TrainerContext, state: TrainerState): boolean {
  return state.phase === "play" && lineComplete(context, state.training.current);
}

/** Camp que l'utilisateur peut déplacer sur l'échiquier, ou `null` si l'échiquier n'est pas jouable. */
export function movableSide(context: TrainerContext, state: TrainerState): Side | null {
  if (state.phase !== "play") return null;
  if (state.tutorial !== null) {
    const { node } = state.tutorial;
    // Le Tuto laisse jouer le coup du joueur, ou choisir une réponse adverse quand il y en a plusieurs.
    const children = childrenOf(context.tree, node);
    const side = sideToMove(context.tree, node);
    if (children.length === 0 || (side !== context.side && children.length === 1)) return null;
    return side;
  }
  if (state.review !== null) return null;
  return nextTrainMove(context, state)?.side === context.side ? context.side : null;
}

/** Vrai quand l'interface doit jouer d'elle-même le coup adverse (événement `advance`) après un court délai. */
export function shouldAutoplayOpponent(context: TrainerContext, state: TrainerState): boolean {
  if (state.phase !== "play") return false;
  if (state.tutorial !== null) {
    const { node } = state.tutorial;
    return (
      !state.tutorial.rewound &&
      sideToMove(context.tree, node) !== context.side &&
      childrenOf(context.tree, node).length === 1
    );
  }
  if (state.review !== null) return false;
  const next = nextTrainMove(context, state);
  return next !== undefined && next.side !== context.side;
}

/** Ce que le Tuto montre sur la position affichée. */
export type TutorialStep =
  /** Coup du joueur à jouer, avec son explication (`move.comment`). */
  | { kind: "player-move"; move: Move }
  /** Réponse adverse unique, jouée automatiquement. */
  | { kind: "opponent-move"; move: Move }
  /** Plusieurs réponses adverses prévues : l'utilisateur choisit la variante. */
  | { kind: "choice"; options: Array<{ move: Move; name: string }> }
  /** Fin de la ligne. */
  | { kind: "end" };

export function tutorialStep(context: TrainerContext, state: TrainerState): TutorialStep | undefined {
  if (state.phase !== "play" || state.tutorial === null) return undefined;
  const { node } = state.tutorial;
  const children = childrenOf(context.tree, node).filter((child) => child.move !== null);
  const [first] = children;
  if (first?.move == null) return { kind: "end" };
  if (first.move.side === context.side) return { kind: "player-move", move: first.move };
  if (children.length === 1) return { kind: "opponent-move", move: first.move };
  return {
    kind: "choice",
    options: children.map((child) => ({
      move: child.move as Move,
      name: variationName(context.tree, context.lines, child.id),
    })),
  };
}

/** ◀ et ◀◀ : possibles tant qu'on n'est pas sur la position initiale. */
export function canGoBack(context: TrainerContext, state: TrainerState): boolean {
  return state.phase === "play" && displayedNode(context, state) !== ROOT_ID;
}

/** ▶ : Tuto avec un seul coup possible, ou revue en retard sur la position en cours. ▶▶ suit la même règle. */
export function canGoForward(context: TrainerContext, state: TrainerState): boolean {
  if (state.phase !== "play") return false;
  if (state.tutorial !== null) return childrenOf(context.tree, state.tutorial.node).length === 1;
  return state.review !== null;
}

/**
 * Lignes qu'il reste à réussir, ligne en cours comprise tant qu'elle n'est
 * pas terminée. Une ligne ratée, remise en fin de file, compte encore.
 */
export function remainingLines(context: TrainerContext, state: TrainerState): number {
  if (state.phase !== "play") return 0;
  return state.training.queue.length + (lineComplete(context, state.training.current) ? 0 : 1);
}

// --- Utilitaires -----------------------------------------------------------

/** Camp au trait sur un nœud : les Blancs après un nombre pair de coups. */
function sideToMove(tree: MoveTree, id: number): Side {
  return nodeAt(tree, id).ply % 2 === 0 ? "white" : "black";
}

function lineComplete(context: TrainerContext, run: TrainRun): boolean {
  return run.ply >= lineAt(context, run.lineIndex).moves.length;
}

function lineAt(context: TrainerContext, index: number): Line {
  const line = context.lines[index];
  if (line === undefined) throw new Error(`Ligne ${index} introuvable.`);
  return line;
}

function assertPermutation(order: readonly number[], length: number): void {
  const sorted = [...order].sort((a, b) => a - b);
  if (sorted.length !== length || sorted.some((value, index) => value !== index)) {
    throw new Error(`Ordre d'entraînement invalide : attendu une permutation de 0 à ${length - 1}.`);
  }
}
