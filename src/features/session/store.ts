import { createStore, type StoreApi } from "zustand/vanilla";
import type { Opening } from "@/domain/content/schema";
import { initialTrainingOrder } from "@/domain/session/queue";
import {
  createTrainerContext,
  initialTrainerState,
  type TrainerContext,
  type TrainerEvent,
  type TrainerState,
  transition,
} from "@/domain/session/trainer";

/**
 * Store de session : une simple enveloppe autour du réducteur du domaine.
 * Aucune règle métier ici : chaque action délègue à `transition`.
 *
 * Un store est créé par session (au montage de la page) et vit en mémoire
 * seulement : recharger la page recommence la session.
 */
export interface SessionStore {
  context: TrainerContext;
  state: TrainerState;
  dispatch: (event: Exclude<TrainerEvent, { type: "restart" }>) => void;
  /**
   * Depuis l'écran de fin : nouvel entraînement. La graine reçue à la création
   * du store est décalée d'un cran à chaque fois : le nouvel entraînement
   * suit un autre ordre, toujours reproductible.
   */
  restart: () => void;
}

export interface SessionStoreOptions {
  /** Graine du mélange de la file d'entraînement, choisie par la couche UI. */
  seed: number;
}

export type SessionStoreApi = StoreApi<SessionStore>;

export function createSessionStore(
  opening: Pick<Opening, "side" | "lines">,
  { seed }: SessionStoreOptions,
): SessionStoreApi {
  const context = createTrainerContext(opening);
  const order = (round: number) => initialTrainingOrder(context.lines.length, seed + round);

  return createStore<SessionStore>()((set, get) => {
    let round = 0;
    const apply = (event: TrainerEvent) => {
      const current = get().state;
      const next = transition(context, current, event);
      // Événement ignoré par le réducteur : pas de notification inutile.
      if (next !== current) set({ state: next });
    };
    return {
      context,
      state: initialTrainerState(context, order(round)),
      dispatch: apply,
      restart: () => {
        if (get().state.phase !== "summary") return;
        round += 1;
        apply({ type: "restart", order: order(round) });
      },
    };
  });
}
