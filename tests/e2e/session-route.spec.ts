import { expect, test } from "@playwright/test";
import { openSession, playUci, screen } from "./support/session";

test.beforeEach(async ({ page }) => {
  await openSession(page);
});

test("la page d'une ouverture affiche son nom, le camp joué et le badge de relecture", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ouverture de test (Partie italienne)");
  await expect(page.getByText("Vous jouez les Blancs")).toBeVisible();
  await expect(page).toHaveTitle(/Ouverture de test/);
  const badge = page.locator("header").getByText("Contenu en cours de relecture");
  await expect(badge).toBeVisible();
  await expect(badge).toHaveAttribute("title", /pas encore été vérifiées par un joueur confirmé/);
  await expect(badge.locator(".sr-only")).toHaveText(/pas encore été vérifiées/);
});

test("l'échiquier est jouable tout de suite, avec le résumé repliable dans le panneau", async ({ page }) => {
  await expect(page.getByRole("application", { name: "Échiquier" })).toBeVisible();
  await expect(page.locator(".cg-wrap")).toHaveClass(/orientation-white/);
  await expect(page.getByRole("toolbar", { name: "Navigation dans les coups" })).toBeVisible();

  const about = page.locator("details");
  const summary = about.getByText(/Ouverture minimale qui sert à faire tourner/);
  await expect(summary).toBeVisible();
  await about.getByText("À propos de l'ouverture").click();
  await expect(summary).toBeHidden();
});

test("recharger la page recommence la session", async ({ page }) => {
  await playUci(page, "e2e4");
  await expect(screen(page)).not.toHaveAttribute("data-ply", "0");
  await page.reload();
  await expect(screen(page)).toHaveAttribute("data-ply", "0");
});

test("un id inconnu affiche une 404 propre avec un lien vers les ouvertures", async ({ page }) => {
  const response = await page.goto("/openings/n-existe-pas/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  await page.getByRole("link", { name: "Retour aux ouvertures" }).click();
  await expect(page).toHaveURL(/\/$/);
});
