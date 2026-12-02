import { expect, test } from "@playwright/test";
import {
  arrows,
  explanation,
  feedback,
  lineAt,
  OPENING,
  openSession,
  panelDetail,
  playTrainLine,
  playUci,
  prompt,
  screen,
  shapes,
} from "./support/session";

test.beforeEach(async ({ page }) => {
  await openSession(page);
});

test("l'entraînement démarre tout de suite, sans aide ni nom de ligne", async ({ page }) => {
  await expect(screen(page)).toHaveAttribute("data-mode", "train");
  await expect(panelDetail(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length}`);
  await expect(prompt(page)).toHaveText("À vous : retrouvez le coup suivant.");
  await expect(shapes(page)).toHaveCount(0);
  await expect(explanation(page)).toHaveCount(0);
  await expect(page.getByTestId("line-result")).toHaveCount(0);
});

test("bon coup : annonce « Bon coup », puis l'échiquier joue le coup adverse", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(feedback(page)).toHaveText("Bon coup : 1. e4");
  await expect(feedback(page)).toHaveAttribute("aria-live", "polite");
  await expect(screen(page)).toHaveAttribute("data-ply", "2");
  await expect(feedback(page)).toHaveText("Bon coup : 1. e4");
  await expect(shapes(page)).toHaveCount(0);
});

test("◀ ▶ : revue des coups joués sans toucher à la ligne", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(screen(page)).toHaveAttribute("data-ply", "2");
  await page.getByRole("button", { name: "Coup précédent" }).click();
  await expect(prompt(page)).toHaveText("Vous revoyez les coups joués. ▶▶ pour reprendre.");
  await page.getByRole("button", { name: "Revenir au début" }).click();
  await expect(page.getByRole("button", { name: "Coup précédent" })).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Aller au dernier coup" }).click();
  await expect(prompt(page)).toHaveText("À vous : retrouvez le coup suivant.");
  await expect(screen(page)).toHaveAttribute("data-ply", "2");
});

test("ligne réussie : nom de la ligne révélé, retirée de la file", async ({ page }) => {
  const lineIndex = await playTrainLine(page);
  await expect(page.getByTestId("line-result")).toContainText("Ligne réussie");
  await expect(page.getByTestId("line-result").getByRole("heading")).toHaveText(lineAt(lineIndex).name);
  await expect(panelDetail(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length - 1}`);
});

test("deux erreurs : flèche du bon coup, ligne ratée remise en fin de file", async ({ page }) => {
  await playTrainLine(page, { miss: true });
  await expect(page.getByTestId("line-result")).toContainText("Ligne à revoir : elle reviendra en fin de file");
  await expect(panelDetail(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length}`);
  await expect(arrows(page)).toHaveCount(0);
});

test("rater une ligne puis tout réussir mène au bilan", async ({ page }) => {
  test.slow();
  const missed = await playTrainLine(page, { miss: true });
  // Les autres lignes, puis la ligne ratée qui revient en dernier.
  for (let left = OPENING.lines.length; left > 0; left--) {
    await page.getByRole("button", { name: "Ligne suivante" }).click();
    await expect(page.getByTestId("line-result")).toHaveCount(0);
    const lineIndex = await playTrainLine(page);
    if (left === 1) expect(lineIndex).toBe(missed);
    await expect(panelDetail(page)).toHaveText(`Lignes restantes : ${left - 1}`);
  }
  await page.getByRole("button", { name: "Voir le bilan" }).click();
  await expect(page.locator("[data-phase]")).toHaveAttribute("data-phase", "summary");
});
