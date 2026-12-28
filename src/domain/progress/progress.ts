/** Meilleur score (entre 0 et 1) de chaque ouverture terminée au moins une fois, par identifiant. */
export type Progress = ReadonlyMap<string, number>;

export const NO_PROGRESS: Progress = new Map();

function isScore(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 1;
}

/** Ajoute une session terminée ; un score plus faible ne remplace jamais le meilleur. */
export function recordCompletion(progress: Progress, openingId: string, score: number): Progress {
  const best = progress.get(openingId);
  if (!isScore(score) || (best !== undefined && best >= score)) return progress;
  return new Map(progress).set(openingId, score);
}

export function serializeProgress(progress: Progress): string {
  return JSON.stringify(Object.fromEntries(progress));
}

/**
 * Relit une progression enregistrée. Le texte vient du navigateur et a pu être
 * modifié : ce qui est illisible ou hors bornes est ignoré, sans erreur.
 *
 * Validation à la main : Zod alourdirait le JavaScript du tableau de bord pour
 * un simple dictionnaire de nombres.
 */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return NO_PROGRESS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return NO_PROGRESS;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return NO_PROGRESS;
  return new Map(Object.entries(data).filter((entry): entry is [string, number] => isScore(entry[1])));
}
