import { expect, test } from "@playwright/test";
import { formatPercent } from "../../src/lib/format";
import { finishTraining, lineAt, OPENING, openSession, panelDetail, playerMoveCount } from "./support/session";

// Toute la file d'entraînement avant chaque test.
test.slow();

test("bilan après une ligne ratée : taux, ligne la plus ratée, puis « Recommencer »", async ({ page }) => {
  await openSession(page, { query: "?delay=0" });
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
  await expect(page.locator("[data-phase]")).toHaveAttribute("data-phase", "play");
  await expect(panelDetail(page)).toHaveText(`Lignes restantes : ${OPENING.lines.length}`);
});

test("bilan parfait : 100 %, aucune ligne ratée, retour au tableau de bord", async ({ page }) => {
  await openSession(page, { query: "?delay=0" });
  await finishTraining(page);

  await expect(page.getByTestId("success-rate")).toHaveText(formatPercent(1));
  await expect(page.getByText("Aucune ligne ratée : toutes réussies du premier coup.")).toBeVisible();
  await expect(page.getByTestId("missed-lines")).toHaveCount(0);

  await page.getByRole("link", { name: "Choisir une autre ouverture" }).click();
  await expect(page).toHaveURL(/\/$/);
});
