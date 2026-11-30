import { expect, test } from "@playwright/test";
import { formatPercent } from "../../src/lib/format";
import { finishLearnStep, finishTraining, lineAt, OPENING, playerMoveCount } from "./support/session";

// Apprendre puis toute la file d'entraînement avant chaque test.
test.slow();

test("bilan après une ligne ratée : taux, ligne la plus ratée, puis « Recommencer »", async ({ page }) => {
  await finishLearnStep(page);
  const missed = await finishTraining(page, { miss: true });
  if (missed === null) throw new Error("ligne ratée attendue");

  // Coups demandés : toutes les lignes, plus la ligne ratée rejouée ; un seul coup non trouvé du premier coup.
  const requested = OPENING.lines.reduce((total, _, index) => total + playerMoveCount(index), 0) + playerMoveCount(missed);
  const summary = page.getByTestId("summary");
  await expect(summary.getByRole("heading", { level: 2 })).toHaveText("Session terminée");
  await expect(summary.getByRole("heading", { level: 2 })).toBeFocused();
  await expect(page.getByTestId("success-rate")).toHaveText(formatPercent((requested - 1) / requested));
  await expect(summary).toContainText(`${requested - 1} coups trouvés du premier coup sur ${requested}`);
  await expect(page.getByTestId("missed-lines").getByRole("listitem")).toHaveText([
    `${lineAt(missed).name}ratée 1 fois`,
  ]);

  await page.getByRole("button", { name: "Recommencer" }).click();
  const steps = page.getByRole("navigation", { name: "Étapes de la session" });
  await expect(steps.locator('[aria-current="step"]')).toHaveText("1Comprendre");
  await expect(page.getByRole("button", { name: "Commencer à apprendre les lignes" })).toBeVisible();
});

test("bilan parfait : 100 %, aucune ligne ratée, retour au tableau de bord", async ({ page }) => {
  await finishLearnStep(page);
  await finishTraining(page);

  await expect(page.getByTestId("success-rate")).toHaveText(formatPercent(1));
  await expect(page.getByText("Aucune ligne ratée : toutes réussies du premier coup.")).toBeVisible();
  await expect(page.getByTestId("missed-lines")).toHaveCount(0);

  await page.getByRole("link", { name: "Choisir une autre ouverture" }).click();
  await expect(page).toHaveURL(/\/$/);
});
