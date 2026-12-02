import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import type { Opening } from "../../../src/domain/content/schema";

// Contenu réel, généré par `pnpm content:build` (lancé par `pnpm build` avant les tests).
const openings = JSON.parse(
  readFileSync(new URL("../../../src/generated/openings.json", import.meta.url), "utf8"),
) as Opening[];
export function openingById(id: string): Opening {
  const opening = openings.find((candidate) => candidate.id === id);
  if (opening === undefined) throw new Error(`Ouverture « ${id} » introuvable dans le contenu généré`);
  return opening;
}

/** Ouverture de test : lignes courtes, utilisée par défaut par les helpers. */
export const OPENING: Opening = openingById("test-opening");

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

/**
 * Clique au centre d'une case (échiquier orienté côté Blancs). Sur mobile, le
 * panneau est sous l'échiquier : après un clic dans le panneau, on remonte
 * jusqu'à l'échiquier, comme le ferait l'utilisateur.
 */
export async function clickSquare(page: Page, square: string) {
  const board = page.getByRole("application", { name: "Échiquier" });
  await board.scrollIntoViewIfNeeded();
  await settleLayout(page);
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

export function lineAt(lineIndex: number, opening: Opening = OPENING) {
  const line = opening.lines[lineIndex];
  if (line === undefined) throw new Error(`Ligne ${lineIndex} introuvable`);
  return line;
}

/** Ouvre la session d'une ouverture (l'entraînement démarre tout de suite). */
export async function openSession(page: Page, { opening = OPENING, query = "" } = {}) {
  await page.goto(`/openings/${opening.id}/${query}`);
  await expect(screen(page)).toBeVisible();
}

export const screen = (page: Page) => page.getByTestId("session-screen");
export const feedback = (page: Page) => page.getByTestId("feedback");
export const prompt = (page: Page) => page.getByTestId("prompt");
/** Entraînement : « Lignes restantes : N » ; Tuto : nom de la variante. */
export const panelDetail = (page: Page) => page.getByTestId("panel-detail");
export const explanation = (page: Page) => page.getByTestId("explanation");
export const tutorialButton = (page: Page) => page.getByRole("button", { name: "Tuto" });
/** Flèches et cases surlignées dessinées par chessground. */
export const shapes = (page: Page) => page.locator(".cg-shapes line, .cg-shapes circle");
export const arrows = (page: Page) => page.locator(".cg-shapes line");

// --- Entraînement ------------------------------------------------------------

/** Ligne d'entraînement en cours : l'ordre de la file est mélangé par la graine de la session. */
export async function currentLineIndex(page: Page): Promise<number> {
  return Number(await screen(page).getAttribute("data-line-index"));
}

/** Deux mauvais coups sur le premier coup du joueur (le premier coup attendu de chaque ligne est 1. e4). */
async function missFirstMove(page: Page) {
  await expect(screen(page)).toHaveAttribute("data-ply", "0");
  await playUci(page, "d2d4");
  await expect(feedback(page)).toHaveText("Pas tout à fait");
  await expect(arrows(page)).toHaveCount(0);
  await playUci(page, "a2a3");
  await expect(feedback(page)).toHaveText("Pas tout à fait : la flèche montre le bon coup, jouez-le.");
  await expect(feedback(page)).toHaveAttribute("data-kind", "warning");
  await expect(arrows(page)).toHaveCount(1);
}

/** Joue la ligne d'entraînement en cours jusqu'au bout, éventuellement en ratant le premier coup. */
export async function playTrainLine(page: Page, { miss = false, opening = OPENING } = {}): Promise<number> {
  const lineIndex = await currentLineIndex(page);
  if (miss) await missFirstMove(page);
  for (const [ply, move] of lineAt(lineIndex, opening).moves.entries()) {
    if (move.side !== opening.side) continue;
    await expect(screen(page)).toHaveAttribute("data-ply", String(ply));
    await playUci(page, move.uci);
  }
  await expect(page.getByTestId("line-result")).toBeVisible();
  return lineIndex;
}

/** Joue toute la file d'entraînement et ouvre le bilan ; avec `miss`, la première ligne est ratée (puis rejouée en fin de file). */
export async function finishTraining(page: Page, { miss = false, opening = OPENING } = {}): Promise<number | null> {
  const missed = await playTrainLine(page, { miss, opening });
  const replays = opening.lines.length - (miss ? 0 : 1);
  for (let index = 0; index < replays; index++) {
    await page.getByRole("button", { name: "Ligne suivante" }).click();
    await expect(page.getByTestId("line-result")).toHaveCount(0);
    await playTrainLine(page, { opening });
  }
  await page.getByRole("button", { name: "Voir le bilan" }).click();
  return miss ? missed : null;
}

/** Nombre de coups du joueur dans une ligne. */
export function playerMoveCount(lineIndex: number, opening: Opening = OPENING): number {
  return lineAt(lineIndex, opening).moves.filter((move) => move.side === opening.side).length;
}
