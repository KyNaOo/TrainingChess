import { expect, test } from "@playwright/test";
import {
  arrows,
  clickSquare,
  explanation,
  feedback,
  openSession,
  panelDetail,
  playUci,
  screen,
  tutorialButton,
} from "./support/session";

const choices = (page: import("@playwright/test").Page) => page.getByTestId("choices").getByRole("button");

test.beforeEach(async ({ page }) => {
  // Délai nul avant les coups adverses : le Tuto avance sans attendre.
  await openSession(page, { query: "?delay=0" });
  await tutorialButton(page).click();
});

test("le bouton Tuto bascule le mode et montre le coup à jouer avec son pourquoi", async ({ page }) => {
  await expect(tutorialButton(page)).toHaveAttribute("aria-pressed", "true");
  await expect(screen(page)).toHaveAttribute("data-mode", "tutorial");
  await expect(page.getByTestId("panel-heading").getByRole("heading")).toHaveText("Tuto");
  await expect(arrows(page)).toHaveCount(1);
  await expect(explanation(page)).toContainText("1. e4");
  await expect(explanation(page)).toContainText("Le pion prend le centre");

  await tutorialButton(page).click();
  await expect(tutorialButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(screen(page)).toHaveAttribute("data-mode", "train");
});

test("bon coup, réponse adverse automatique, puis coup suivant expliqué", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(feedback(page)).toHaveText("Bon coup : 1. e4");
  await expect(explanation(page)).toContainText("2. Nf3");
  await expect(explanation(page)).toContainText("attaquant le pion e5");
});

test("mauvais coup : rappel sans pénalité, la flèche reste", async ({ page }) => {
  await playUci(page, "d2d4");
  await expect(feedback(page)).toHaveText("Pas tout à fait : suivez la flèche.");
  await expect(arrows(page)).toHaveCount(1);
  await playUci(page, "e2e4");
  await expect(feedback(page)).toHaveText("Bon coup : 1. e4");
});

test("choix de variante : boutons et flèches, puis ◀ pour explorer l'autre branche", async ({ page }) => {
  await page.getByRole("button", { name: "Aller au dernier coup" }).click();
  await expect(choices(page)).toHaveText(["3... Bc5 — Giuoco Piano", "3... Nf6 — Deux cavaliers"]);
  await expect(arrows(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Coup suivant" })).toBeDisabled();

  await choices(page).nth(1).click();
  await expect(panelDetail(page)).toHaveText("Deux cavaliers");
  await expect(explanation(page)).toContainText("4. d3");

  await page.getByRole("button", { name: "Coup précédent" }).click();
  await expect(choices(page)).toHaveCount(2);
  // La variante se choisit aussi en jouant le coup adverse sur l'échiquier.
  await clickSquare(page, "f8");
  await clickSquare(page, "c5");
  await expect(panelDetail(page)).toHaveText("Giuoco Piano");
  await expect(explanation(page)).toContainText("4. c3");
});

test("navigation clavier ← / → et retour au début", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(explanation(page)).toContainText("2. Nf3");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(explanation(page)).toContainText("1. e4");
  await page.keyboard.press("ArrowRight");
  await expect(choices(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Revenir au début" }).click();
  await expect(explanation(page)).toContainText("1. e4");
  await expect(page.getByRole("button", { name: "Coup précédent" })).toBeDisabled();
});

test("quitter le Tuto en pleine ligne fait recommencer la ligne d'entraînement", async ({ page }) => {
  await tutorialButton(page).click();
  await playUci(page, "e2e4");
  await expect(screen(page)).toHaveAttribute("data-ply", "2");
  await tutorialButton(page).click();
  await expect(page.getByText("Quitter le Tuto fait recommencer la ligne en cours.")).toBeVisible();
  await tutorialButton(page).click();
  await expect(screen(page)).toHaveAttribute("data-mode", "train");
  await expect(screen(page)).toHaveAttribute("data-ply", "0");
});
