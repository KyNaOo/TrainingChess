/**
 * Paramètres d'URL de la session, prévus pour les tests e2e :
 * - `?seed=42` fixe l'ordre de la file d'entraînement ;
 * - `?delay=0` change le délai (ms) avant chaque coup adverse automatique.
 *
 * Une valeur absente ou invalide est ignorée : la session garde son
 * comportement normal (graine aléatoire, délai par défaut).
 */
export interface SessionParams {
  seed?: number;
  opponentDelayMs?: number;
}

const MAX_SEED = 0xffff_ffff;
const MAX_DELAY_MS = 5_000;

function integerIn(raw: string | null, max: number): number | undefined {
  if (raw === null || !/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return value <= max ? value : undefined;
}

export function parseSessionParams(search: string): SessionParams {
  const params = new URLSearchParams(search);
  const seed = integerIn(params.get("seed"), MAX_SEED);
  const opponentDelayMs = integerIn(params.get("delay"), MAX_DELAY_MS);
  return {
    ...(seed === undefined ? {} : { seed }),
    ...(opponentDelayMs === undefined ? {} : { opponentDelayMs }),
  };
}
