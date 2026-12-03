import { describe, expect, it } from "vitest";
import {
  filterOpenings,
  matchesFilters,
  matchesQuery,
  NO_FILTERS,
  normalizeSearchText,
  type OpeningFilters,
  sortByPopularity,
} from "./filter";
import type { OpeningMeta } from "./schema";

type Card = Pick<OpeningMeta, "id" | "name" | "side" | "level" | "popularity">;

const CARDS: Card[] = [
  { id: "caro-kann", name: "Défense Caro-Kann", side: "black", level: "beginner", popularity: 2 },
  { id: "italian-game", name: "Partie italienne", side: "white", level: "beginner", popularity: 1 },
  { id: "queens-gambit", name: "Gambit Dame", side: "white", level: "intermediate", popularity: 3 },
  { id: "kings-indian", name: "Défense est-indienne", side: "black", level: "advanced", popularity: 9 },
  { id: "french", name: "Défense française", side: "black", level: "intermediate", popularity: 5 },
];

const ids = (cards: Card[]) => cards.map((card) => card.id);
const filters = (overrides: Partial<OpeningFilters>): OpeningFilters => ({ ...NO_FILTERS, ...overrides });

describe("normalizeSearchText", () => {
  it.each([
    ["Défense française", "defense francaise"],
    ["  ÉTÉ  ", "ete"],
    ["Caro-Kann", "caro kann"],
    ["Défense l'est-indienne", "defense l est indienne"],
    ["Œuf  cœur", "oeuf coeur"],
  ])("%j → %j", (input, expected) => {
    expect(normalizeSearchText(input)).toBe(expected);
  });
});

describe("matchesQuery", () => {
  it("ignore la casse et les accents, dans les deux sens", () => {
    expect(matchesQuery("Défense française", "DEFENSE FRANCAISE")).toBe(true);
    expect(matchesQuery("Defense francaise", "défense")).toBe(true);
  });

  it("trouve un fragment de mot et des mots dans le désordre", () => {
    expect(matchesQuery("Partie italienne", "ital")).toBe(true);
    expect(matchesQuery("Partie italienne", "ital part")).toBe(true);
  });

  it("ignore tirets et apostrophes", () => {
    expect(matchesQuery("Défense Caro-Kann", "caro kann")).toBe(true);
    expect(matchesQuery("Défense Caro-Kann", "carokann")).toBe(false);
  });

  it("une recherche vide ou faite d'espaces garde tout", () => {
    expect(matchesQuery("Gambit Dame", "")).toBe(true);
    expect(matchesQuery("Gambit Dame", "   ")).toBe(true);
  });

  it("chaque mot doit apparaître", () => {
    expect(matchesQuery("Gambit Dame", "gambit roi")).toBe(false);
  });
});

describe("matchesFilters", () => {
  const italian = CARDS[1] as Card;

  it("sans filtre : tout passe", () => {
    expect(matchesFilters(italian, NO_FILTERS)).toBe(true);
  });

  it("combine camp, niveau et recherche", () => {
    expect(matchesFilters(italian, filters({ side: "white", level: "beginner", query: "ital" }))).toBe(true);
    expect(matchesFilters(italian, filters({ side: "black" }))).toBe(false);
    expect(matchesFilters(italian, filters({ level: "advanced" }))).toBe(false);
    expect(matchesFilters(italian, filters({ query: "sicilienne" }))).toBe(false);
  });
});

describe("filterOpenings", () => {
  it("sans filtre : toutes les ouvertures, par popularité", () => {
    expect(ids(filterOpenings(CARDS, NO_FILTERS))).toEqual([
      "italian-game",
      "caro-kann",
      "queens-gambit",
      "french",
      "kings-indian",
    ]);
  });

  it("filtre par camp", () => {
    expect(ids(filterOpenings(CARDS, filters({ side: "black" })))).toEqual(["caro-kann", "french", "kings-indian"]);
  });

  it("filtre par niveau", () => {
    expect(ids(filterOpenings(CARDS, filters({ level: "intermediate" })))).toEqual(["queens-gambit", "french"]);
  });

  it("recherche + camp", () => {
    expect(ids(filterOpenings(CARDS, filters({ side: "black", query: "defense" })))).toEqual([
      "caro-kann",
      "french",
      "kings-indian",
    ]);
    expect(ids(filterOpenings(CARDS, filters({ side: "white", query: "defense" })))).toEqual([]);
  });

  it("aucun résultat : liste vide", () => {
    expect(filterOpenings(CARDS, filters({ query: "xyz" }))).toEqual([]);
  });

  it("ne modifie pas la liste reçue", () => {
    const copy = [...CARDS];
    filterOpenings(CARDS, NO_FILTERS);
    expect(CARDS).toEqual(copy);
  });
});

describe("sortByPopularity", () => {
  it("départage deux ouvertures de même popularité par leur nom", () => {
    const tie: Card[] = [
      { id: "b", name: "Défense scandinave", side: "black", level: "beginner", popularity: 4 },
      { id: "a", name: "Défense française", side: "black", level: "beginner", popularity: 4 },
    ];
    expect(ids(sortByPopularity(tie))).toEqual(["a", "b"]);
  });
});
