"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import type { Opening } from "@/domain/content/schema";
import { startOpponentAutoplay, type Timers } from "./autoplay";
import { parseSessionParams } from "./params";
import { SessionScreen } from "./SessionScreen";
import { createSessionStore } from "./store";
import { SummaryStep } from "./SummaryStep";

const browserTimers: Timers = {
  setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
  clearTimeout: (handle) => window.clearTimeout(handle),
};

/** Graine du mélange de la file : l'aléatoire vit ici, dans la couche UI, jamais dans `domain/`. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** `?seed=` et `?delay=` (tests e2e). Lu dans le navigateur uniquement. */
function urlParams() {
  return parseSessionParams(window.location.search);
}

const noSubscription = () => () => undefined;

/** Faux au pré-rendu et à l'hydratation, vrai ensuite dans le navigateur. */
function useIsClient(): boolean {
  return useSyncExternalStore(noSubscription, () => true, () => false);
}

export interface SessionViewProps {
  opening: Opening;
}

/**
 * Session d'une ouverture : l'écran unique (entraînement + Tuto), puis le
 * bilan. L'état vit dans un store créé dans le navigateur, en mémoire
 * seulement : recharger la page recommence la session.
 *
 * Le store n'est jamais créé au pré-rendu : l'ordre de la file dépend d'une
 * graine aléatoire, et le HTML statique ne doit pas annoncer une autre ligne
 * que celle choisie dans le navigateur. Pendant ce temps, un emplacement de
 * même taille que l'échiquier évite un saut de mise en page.
 */
export function SessionView({ opening }: SessionViewProps) {
  return useIsClient() ? <Session opening={opening} /> : <SessionPlaceholder />;
}

function SessionPlaceholder() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-hidden="true">
      <div className="mx-auto aspect-square w-full rounded-sm bg-foreground/5 lg:max-w-[calc(100svh-9rem)]" />
    </div>
  );
}

function Session({ opening }: SessionViewProps) {
  const [params] = useState(urlParams);
  const [store] = useState(() => createSessionStore(opening, { seed: params.seed ?? randomSeed() }));
  const state = useStore(store, (s) => s.state);
  const dispatch = useStore(store, (s) => s.dispatch);
  const restartTraining = useStore(store, (s) => s.restart);

  useEffect(
    () => startOpponentAutoplay(store, browserTimers, params.opponentDelayMs),
    [store, params.opponentDelayMs],
  );

  // « Recommencer » relance l'entraînement, en haut de page.
  const restart = () => {
    restartTraining();
    window.scrollTo({ top: 0 });
  };

  return (
    <section className="flex flex-col gap-6" data-phase={state.phase}>
      {state.phase === "play" ? (
        <SessionScreen opening={opening} context={store.getState().context} state={state} dispatch={dispatch} />
      ) : (
        <SummaryStep opening={opening} state={state} onRestart={restart} />
      )}
    </section>
  );
}
