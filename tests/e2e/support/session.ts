import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { moveLabel } from "../../../src/domain/chess/notation";
import type { Opening } from "../../../src/domain/content/schema";

// Contenu réel, généré par `pnpm content:build` (lancé par `pnpm build` avant les tests).
const openings = JSON.parse(
  readFileSync(new URL("../../../src/generated/openings.json", import.meta.url), "utf8"),
) as Opening[];
const opening = openings.find((candidate) => candidate.id === "test-opening");
if (opening === undefined) throw new Error("Ouverture de test introuvable dans le contenu généré");
export const OPENING: Opening = opening;

/**
 * Attend deux images : les événements `scroll` en attente sont alors distribués.
 *
 * chessground garde en cache la position de l'échiquier à l'écran et ne
 * l'invalide qu'à l'événement `scroll`, émis à l'image suivante. Sur mobile,
 * cliquer sur « Ligne suivante » fait défiler la page, puis la page raccourcit
 * et remonte : un clic envoyé avant cet événement serait placé avec l'ancienne
 * position et manquerait sa case (constaté en CI, machine chargée).
 */
async function settleLayout(page: Page) {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

/** Clique au centre d'une case (échiquier orienté côté Blancs). */
export async function clickSquare(page: Page, square: string) {
  await settleLayout(page);
  const board = page.getByRole("application", { name: "Échiquier" });
  const box = await board.boundingBox();
  if (box === null) throw new Error("Échiquier introuvable");
  const file = square.charCodeAt(0) - "a".charCodeAt(0);
  const rank = Number(square[1]) - 1;
  const size = box.width / 8;
  await page.mouse.click(box.x + (file + 0.5) * size, box.y + (7 - rank + 0.5) * size);
}

export async function playUci(page: Page, uci: string) {
  await clickSquare(page, uci.slice(0, 2));
  await clickSquare(page, uci.slice(2, 4));
}

/** Titre de l'encadré d'explication (Apprendre) : le dernier coup joué, ou la position de départ. */
export const explanationTitle = (page: Page) => page.getByTestId("explanation").locator("p").first();

export function labelAt(lineIndex: number, ply: number): string {
  const move = OPENING.lines[lineIndex]?.moves[ply - 1];
  return move === undefined ? "Position de départ" : moveLabel(ply - 1, move.san);
}

export function lineAt(lineIndex: number) {
  const line = OPENING.lines[lineIndex];
  if (line === undefined) throw new Error(`Ligne ${lineIndex} introuvable`);
  return line;
}

/** Apprendre : joue toute la ligne en attendant chaque coup adverse automatique. */
export async function solveLearnLine(page: Page, lineIndex: number) {
  for (const [ply, move] of lineAt(lineIndex).moves.entries()) {
    if (move.side !== OPENING.side) continue;
    await expect(explanationTitle(page)).toHaveText(labelAt(lineIndex, ply));
    await playUci(page, move.uci);
  }
  await expect(page.getByText("Ligne terminée.")).toBeVisible();
}

/** Ouvre la session et termine l'étape Apprendre. */
export async function finishLearnStep(page: Page) {
  await page.goto("/openings/test-opening/");
  await page.getByRole("button", { name: "Commencer à apprendre les lignes" }).click();
  for (const index of OPENING.lines.keys()) {
    await solveLearnLine(page, index);
    if (index < OPENING.lines.length - 1) await page.getByRole("button", { name: "Ligne suivante" }).click();
  }
  await page.getByRole("button", { name: "Passer à l'entraînement" }).click();
}

// --- S'entraîner ------------------------------------------------------------

export const trainStep = (page: Page) => page.getByTestId("train-step");
export const feedback = (page: Page) => page.getByTestId("feedback");
export const remaining = (page: Page) => page.getByTestId("queue-remaining");
/** Flèches et cases surlignées dessinées par chessground. */
export const shapes = (page: Page) => page.locator(".cg-shapes line, .cg-shapes circle");

/** Ligne en cours : l'ordre de la file est mélangé par une graine aléatoire. */
async function currentLineIndex(page: Page): Promise<number> {
  return Number(await trainStep(page).getAttribute("data-line-index"));
}

/** Deux mauvais coups sur le premier coup du joueur (le premier coup attendu de chaque ligne est 1. e4). */
async function missFirstMove(page: Page) {
  await expect(trainStep(page)).toHaveAttribute("data-ply", "0");
  await playUci(page, "d2d4");
  await expect(feedback(page)).toHaveText("Pas tout à fait");
  await expect(page.locator(".cg-shapes line")).toHaveCount(0);
  await playUci(page, "a2a3");
  await expect(feedback(page)).toHaveText("Pas tout à fait : la flèche montre le bon coup, jouez-le.");
  await expect(feedback(page)).toHaveAttribute("data-kind", "reveal");
  await expect(page.locator(".cg-shapes line")).toHaveCount(1);
}

/** S'entraîner : joue la ligne en cours jusqu'au bout, éventuellement en ratant le premier coup. */
export async function playTrainLine(page: Page, { miss = false } = {}): Promise<number> {
  const lineIndex = await currentLineIndex(page);
  if (miss) await missFirstMove(page);
  for (const [ply, move] of lineAt(lineIndex).moves.entries()) {
    if (move.side !== OPENING.side) continue;
    await expect(trainStep(page)).toHaveAttribute("data-ply", String(ply));
    await playUci(page, move.uci);
  }
  await expect(page.getByTestId("line-result")).toBeVisible();
  return lineIndex;
}

/** Joue toute la file d'entraînement et ouvre le bilan ; avec `miss`, la première ligne est ratée (puis rejouée en fin de file). */
export async function finishTraining(page: Page, { miss = false } = {}): Promise<number | null> {
  const missed = await playTrainLine(page, { miss });
  const replays = OPENING.lines.length - (miss ? 0 : 1);
  for (let index = 0; index < replays; index++) {
    await page.getByRole("button", { name: "Ligne suivante" }).click();
    await expect(page.getByTestId("line-result")).toHaveCount(0);
    await playTrainLine(page);
  }
  await page.getByRole("button", { name: "Voir le bilan" }).click();
  return miss ? missed : null;
}

/** Nombre de coups du joueur dans une ligne. */
export function playerMoveCount(lineIndex: number): number {
  return lineAt(lineIndex).moves.filter((move) => move.side === OPENING.side).length;
}
