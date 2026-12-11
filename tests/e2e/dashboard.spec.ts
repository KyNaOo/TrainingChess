import { expect, type Page, test } from "@playwright/test";
import { openingById } from "./support/session";

/** Tableau de bord : cartes, filtres, recherche, état vide et accès clavier. */
const ITALIAN = openingById("italian-game");

const grid = (page: Page) => page.getByRole("list", { name: "Ouvertures" });
const cards = (page: Page) => grid(page).getByRole("listitem");
const count = (page: Page) => page.getByTestId("opening-count");
const search = (page: Page) => page.getByRole("searchbox", { name: "Rechercher" });
/** Choisit une option d'un filtre en cliquant son libellé (le bouton radio est masqué visuellement). */
async function choose(page: Page, group: string, option: string) {
  const fieldset = page.getByRole("group", { name: group });
  await fieldset.locator("label").filter({ hasText: new RegExp(`^${option}$`) }).click();
  await expect(fieldset.getByRole("radio", { name: option, exact: true })).toBeChecked();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("chaque carte montre le nom, le camp, le niveau, les lignes, la miniature et le badge", async ({ page }) => {
  const card = cards(page).filter({ has: page.getByRole("link", { name: ITALIAN.name, exact: true }) });
  await expect(card).toHaveCount(1);
  await expect(card.getByTestId("card-side")).toHaveText("Blancs");
  await expect(card.getByTestId("card-level")).toHaveText("Débutant");
  await expect(card).toContainText(`${ITALIAN.lines.length} lignes`);
  await expect(card.getByRole("img", { name: `Position caractéristique : ${ITALIAN.name}` })).toBeVisible();
  await expect(card.locator("piece")).not.toHaveCount(0);
  await expect(card).toContainText("Contenu en cours de relecture");
});

test("les ouvertures sont triées par popularité", async ({ page }) => {
  await expect(cards(page).first().getByRole("link")).toHaveText(ITALIAN.name);
});

test("la recherche ignore casse et accents, et l'état vide propose d'effacer les filtres", async ({ page }) => {
  const total = await cards(page).count();
  await search(page).fill("ITALIENNE");
  await expect(cards(page).getByRole("link", { name: ITALIAN.name, exact: true })).toBeVisible();

  await search(page).fill("zzz");
  await expect(grid(page)).toHaveCount(0);
  await expect(page.getByTestId("empty-state")).toContainText("Aucune ouverture ne correspond.");
  await expect(count(page)).toHaveText("0 ouverture");

  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  await expect(search(page)).toHaveValue("");
  await expect(cards(page)).toHaveCount(total);
});

test("les filtres camp et niveau combinent leurs critères", async ({ page }) => {
  await choose(page, "Camp", "Blancs");
  await choose(page, "Niveau", "Débutant");
  await expect(cards(page).getByRole("link", { name: ITALIAN.name, exact: true })).toBeVisible();

  await choose(page, "Niveau", "Avancé");
  await expect(page.getByTestId("empty-state")).toBeVisible();

  await choose(page, "Niveau", "Tous");
  await choose(page, "Camp", "Noirs");
  await expect(cards(page).getByRole("link", { name: ITALIAN.name, exact: true })).toHaveCount(0);
});

test("une carte s'ouvre au clic comme au clavier", async ({ page }) => {
  const link = grid(page).getByRole("link", { name: ITALIAN.name, exact: true });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/openings/${ITALIAN.id}/$`));

  await page.goBack();
  // Le lien couvre toute la carte : un clic sur la miniature ouvre aussi la session.
  const box = await grid(page).getByRole("img", { name: `Position caractéristique : ${ITALIAN.name}` }).boundingBox();
  if (box === null) throw new Error("Miniature introuvable");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`/openings/${ITALIAN.id}/$`));
});
