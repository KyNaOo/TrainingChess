import type { Opening, OpeningMeta } from "@/domain/content/schema";

/**
 * Ce qu'une carte du tableau de bord affiche. Seul ce modèle réduit est envoyé
 * au client : les lignes complètes de chaque ouverture n'y ont rien à faire.
 */
export type OpeningCard = Pick<
  OpeningMeta,
  "id" | "name" | "side" | "level" | "popularity" | "keyPosition" | "reviewed"
> & {
  lineCount: number;
};

export function toOpeningCard(opening: Opening): OpeningCard {
  const { id, name, side, level, popularity, keyPosition, reviewed } = opening;
  return { id, name, side, level, popularity, keyPosition, reviewed, lineCount: opening.lines.length };
}

/** Adresse de la session d'une ouverture (barre finale : export statique avec `trailingSlash`). */
export function openingHref(id: string): string {
  return `/openings/${id}/`;
}
