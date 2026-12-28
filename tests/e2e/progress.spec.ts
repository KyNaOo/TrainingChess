import { expect, type Page, test } from "@playwright/test";
import { formatPercent } from "../../src/lib/format";
import { finishTraining, OPENING, openSession } from "./support/session";

/** Ouvertures terminées et meilleur score, gardés dans le navigateur. */
const badges = (page: Page) => page.getByTestId("completed-badge");
const card = (page: Page) =>
  page.getByRole("listitem").filter({ has: page.getByRole("link", { name: OPENING.name, exact: true }) });

// Toute la file d'entraînement avant le retour au tableau de bord.
test.slow();

test("une ouverture terminée porte un badge, conservé au rechargement", async ({ page }) => {
  await page.goto("/");
  await expect(badges(page)).toHaveCount(0);

  await openSession(page, { query: "?delay=0" });
  await finishTraining(page);
  await page.getByRole("link", { name: "Choisir une autre ouverture" }).click();

  await expect(badges(page)).toHaveCount(1);
  await expect(card(page).getByTestId("completed-badge")).toContainText("Terminée");
  await expect(card(page).getByTestId("completed-badge")).toContainText(formatPercent(1));

  await page.reload();
  await expect(card(page).getByTestId("completed-badge")).toBeVisible();
});

test("stockage bloqué : la session se termine normalement, sans badge", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Accès refusé", "SecurityError");
      },
    });
  });

  await openSession(page, { query: "?delay=0" });
  await finishTraining(page);
  await expect(page.getByTestId("success-rate")).toHaveText(formatPercent(1));
  await page.getByRole("link", { name: "Choisir une autre ouverture" }).click();

  await expect(card(page)).toBeVisible();
  await expect(badges(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});
