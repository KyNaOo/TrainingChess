import { expect, test } from "@playwright/test";
import { initialTrainingOrder } from "../../src/domain/session/queue";
import { formatPercent } from "../../src/lib/format";
import {
  currentLineIndex,
  explanation,
  lineAt,
  openingById,
  openSession,
  panelDetail,
  playerMoveCount,
  playTrainLine,
  screen,
  tutorialButton,
} from "./support/session";

/**
 * Parcours complet exigé par CLAUDE.md, sur une vraie ouverture : accueil →
 * ouverture → Tuto sur une variante → entraînement (une ligne ratée, les
 * autres réussies) → bilan. Tourne sur les projets desktop et mobile.
 */
const OPENING = openingById("italian-game");
const SEED = 7;
// Graine fixée : ordre de file connu d'avance. Délai nul avant les coups adverses.
const TEST_PARAMS = `?seed=${SEED}&delay=0`;

test.slow();

test("parcours complet : accueil, Tuto, une ligne ratée à l'entraînement, bilan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Ouvertures" }).getByRole("link", { name: OPENING.name, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/openings/${OPENING.id}/$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OPENING.name);

  // La session vit en mémoire : recharger avec les paramètres de test la recommence à l'identique.
  await openSession(page, { opening: OPENING, query: TEST_PARAMS });

  // Tuto : jusqu'au premier choix de l'adversaire, puis la Défense des deux cavaliers.
  await tutorialButton(page).click();
  await page.getByRole("button", { name: "Aller au dernier coup" }).click();
  const choices = page.getByTestId("choices").getByRole("button");
  await expect(choices).toHaveCount(3);
  await choices.filter({ hasText: "Deux cavaliers" }).click();
  await expect(panelDetail(page)).toHaveText("Deux cavaliers, 4.d3 Be7");
  await expect(explanation(page)).toContainText("4. d3");
  await tutorialButton(page).click();
  await expect(screen(page)).toHaveAttribute("data-mode", "train");

  // File : l'ordre mélangé par la graine, puis la première ligne, ratée, remise en fin de file.
  const order = initialTrainingOrder(OPENING.lines.length, SEED);
  const missed = order[0];
  if (missed === undefined) throw new Error("file d'entraînement vide");
  const visits = [...order, missed];
  const lineResult = page.getByTestId("line-result");

  for (const [visit, expectedLine] of visits.entries()) {
    expect(await currentLineIndex(page)).toBe(expectedLine);
    await playTrainLine(page, { opening: OPENING, miss: visit === 0 });
    await expect(lineResult).toContainText(
      visit === 0 ? "Ligne à revoir : elle reviendra en fin de file" : "Ligne réussie",
    );
    const isLast = visit === visits.length - 1;
    await page.getByRole("button", { name: isLast ? "Voir le bilan" : "Ligne suivante" }).click();
    if (!isLast) await expect(lineResult).toHaveCount(0);
  }

  // Bilan : un seul coup manqué du premier coup, sur toutes les lignes plus la ligne rejouée.
  const requested = visits.reduce((total, lineIndex) => total + playerMoveCount(lineIndex, OPENING), 0);
  const summary = page.getByTestId("summary");
  await expect(summary.getByRole("heading", { level: 2 })).toHaveText("Session terminée");
  await expect(page.getByTestId("success-rate")).toHaveText(formatPercent((requested - 1) / requested));
  await expect(summary).toContainText(`${requested - 1} coups trouvés du premier coup sur ${requested}`);
  await expect(page.getByTestId("missed-lines").getByRole("listitem")).toHaveText([
    `${lineAt(missed, OPENING).name}ratée 1 fois`,
  ]);

  await page.getByRole("link", { name: "Choisir une autre ouverture" }).click();
  await expect(page).toHaveURL(/\/$/);
});
