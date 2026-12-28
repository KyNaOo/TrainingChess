import { parseProgress, recordCompletion, serializeProgress } from "@/domain/progress/progress";

/** Clé préfixée : sur GitHub Pages, tous les projets d'un compte partagent le même stockage. */
export const PROGRESS_KEY = "opening-trainer:progress";

export interface ProgressStorage {
  /** Texte enregistré, ou `null` s'il n'y en a pas ou si le stockage est indisponible. */
  read: () => string | null;
  /** Enregistre une session terminée ; sans effet si le stockage est indisponible. */
  record: (openingId: string, score: number) => void;
}

/**
 * Seul accès au stockage du navigateur. Il peut être bloqué ou plein : la
 * progression est un bonus, une erreur ne doit jamais gêner la session.
 *
 * `getStorage` est une fonction car lire `window.localStorage` suffit déjà à
 * lever une exception dans certains navigateurs.
 */
export function createProgressStorage(getStorage: () => Pick<Storage, "getItem" | "setItem">): ProgressStorage {
  const read = () => {
    try {
      return getStorage().getItem(PROGRESS_KEY);
    } catch {
      return null;
    }
  };
  return {
    read,
    record: (openingId, score) => {
      const current = parseProgress(read());
      const next = recordCompletion(current, openingId, score);
      if (next === current) return;
      try {
        getStorage().setItem(PROGRESS_KEY, serializeProgress(next));
      } catch {
        // Stockage bloqué ou plein : la session continue sans rien enregistrer.
      }
    },
  };
}

export const progressStorage = createProgressStorage(() => window.localStorage);
