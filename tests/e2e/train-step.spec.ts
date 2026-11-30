import { expect, type Page, test } from "@playwright/test";
import { finishLearnStep, lineAt, OPENING, playUci } from "./support/session";

const trainStep = (page: Page) => page.getByTestId("train-step");
const feedback = (page: Page) => page.getByTestId("feedback");
const remaining = (page: Page) => page.getByTestId("queue-remaining");
/** Flèches et cases surlignées dessinées par chessground. */
const shapes = (page: Page) => page.locator(".cg-shapes line, .cg-shapes circle");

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
async function playTrainLine(page: Page, { miss = false } = {}): Promise<number> {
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

test.beforeEach(async ({ page }) => {
  await finishLearnStep(page);
  await expect(trainStep(page)).toBeVisible();
});

test("démarre sans aide : file complète, aucune annotation ni nom de ligne", async ({ page }) => {
  const steps = page.getByRole("navigation", { name: "Étapes de la session" });
  await expect(steps.locator('[aria-current="step"]')).toHaveText("3S'entraîner");
  await expect(remaining(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length}`);
  await expect(page.getByText("À vous de jouer : retrouvez le coup suivant.")).toBeVisible();
  await expect(shapes(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(page.getByTestId("explanation")).toHaveCount(0);
});

test("bon coup : annonce « Bon coup », puis l'échiquier joue le coup adverse", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(feedback(page)).toHaveText("Bon coup : 1. e4");
  await expect(feedback(page)).toHaveAttribute("aria-live", "polite");
  await expect(trainStep(page)).toHaveAttribute("data-ply", "2");
  await expect(shapes(page)).toHaveCount(0);
});

test("ligne réussie : retirée de la file", async ({ page }) => {
  const lineIndex = await playTrainLine(page);
  await expect(page.getByTestId("line-result")).toContainText("Ligne réussie");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(lineAt(lineIndex).name);
  await expect(remaining(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length - 1}`);
});

test("deux erreurs : flèche du bon coup, ligne ratée remise en fin de file", async ({ page }) => {
  await playTrainLine(page, { miss: true });
  await expect(page.getByTestId("line-result")).toContainText("Ligne à revoir : elle reviendra en fin de file");
  await expect(remaining(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length}`);
});

test("rater une ligne puis tout réussir mène au bilan", async ({ page }) => {
  // Apprendre puis toute la file d'entraînement : bien plus long qu'un test ordinaire.
  test.slow();
  const missed = await playTrainLine(page, { miss: true });
  // Les autres lignes, puis la ligne ratée qui revient en dernier.
  for (let left = OPENING.lines.length; left > 0; left--) {
    await page.getByRole("button", { name: "Ligne suivante" }).click();
    await expect(page.getByTestId("line-result")).toHaveCount(0);
    const lineIndex = await playTrainLine(page);
    if (left === 1) expect(lineIndex).toBe(missed);
    await expect(remaining(page)).toHaveText(`Lignes restantes : ${left - 1}`);
  }
  await page.getByRole("button", { name: "Voir le bilan" }).click();
  await expect(page.locator("[data-phase]")).toHaveAttribute("data-phase", "summary");
});
