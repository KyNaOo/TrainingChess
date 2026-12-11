import { describe, expect, it } from "vitest";
import { getOpening } from "@/lib/openings";
import { openingHref, toOpeningCard } from "./cards";

describe("toOpeningCard", () => {
  const opening = getOpening("italian-game");
  if (opening === undefined) throw new Error("Partie italienne absente du contenu généré");

  it("garde les champs affichés et compte les lignes", () => {
    expect(toOpeningCard(opening)).toEqual({
      id: opening.id,
      name: opening.name,
      side: opening.side,
      level: opening.level,
      popularity: opening.popularity,
      keyPosition: opening.keyPosition,
      reviewed: opening.reviewed,
      lineCount: opening.lines.length,
    });
  });

  it("n'emporte ni les lignes ni le résumé", () => {
    const card = toOpeningCard(opening);
    expect(card).not.toHaveProperty("lines");
    expect(card).not.toHaveProperty("summary");
  });
});

describe("openingHref", () => {
  it("pointe vers la session, avec la barre finale de l'export statique", () => {
    expect(openingHref("caro-kann")).toBe("/openings/caro-kann/");
  });
});
