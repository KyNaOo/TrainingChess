import type { Level, OpeningMeta, Side } from "./schema";

/**
 * Filtres du tableau de bord : camp, niveau et recherche par nom. Fonctions
 * pures, applicables à toute liste d'ouvertures (complètes ou réduites aux
 * champs d'une carte).
 */
export interface OpeningFilters {
  side: Side | "all";
  level: Level | "all";
  /** Texte saisi : casse, accents et ponctuation ignorés. */
  query: string;
}

export const NO_FILTERS: OpeningFilters = { side: "all", level: "all", query: "" };

type Filterable = Pick<OpeningMeta, "name" | "side" | "level" | "popularity">;

/**
 * Forme comparable d'un texte : minuscules, sans accents (« é » → « e »,
 * « œ » → « oe »), tirets et apostrophes remplacés par des espaces, espaces
 * multiples réduits. « Caro-Kann » et « caro kann » deviennent identiques.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

/** Vrai si chaque mot de la recherche apparaît dans le nom (« ital part » trouve « Partie italienne »). */
export function matchesQuery(name: string, query: string): boolean {
  const words = normalizeSearchText(query).split(" ").filter((word) => word !== "");
  const haystack = normalizeSearchText(name);
  return words.every((word) => haystack.includes(word));
}

export function matchesFilters(opening: Filterable, filters: OpeningFilters): boolean {
  return (
    (filters.side === "all" || opening.side === filters.side) &&
    (filters.level === "all" || opening.level === filters.level) &&
    matchesQuery(opening.name, filters.query)
  );
}

/** Ouvertures qui passent les filtres, de la plus populaire à la moins populaire (puis par nom). */
export function filterOpenings<T extends Filterable>(openings: readonly T[], filters: OpeningFilters): T[] {
  return sortByPopularity(openings.filter((opening) => matchesFilters(opening, filters)));
}

/** Tri par popularité croissante (1 = la plus populaire), sans modifier la liste reçue. */
export function sortByPopularity<T extends Filterable>(openings: readonly T[]): T[] {
  return [...openings].sort((a, b) => a.popularity - b.popularity || a.name.localeCompare(b.name, "fr"));
}
