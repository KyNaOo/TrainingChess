"use client";

import { useEffect, useState } from "react";
import { useStore } from "zustand";
import type { Opening } from "@/domain/content/schema";
import { startOpponentAutoplay, type Timers } from "./autoplay";
import { StepIndicator } from "./StepIndicator";
import { SummaryStep } from "./SummaryStep";
import { LearnStep } from "./LearnStep";
import { TrainStep } from "./TrainStep";
import { parseSessionParams } from "./params";
import { createSessionStore } from "./store";
import { UnderstandStep } from "./UnderstandStep";

const browserTimers: Timers = {
  setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
  clearTimeout: (handle) => window.clearTimeout(handle),
};

/** Graine du mélange de la file : l'aléatoire vit ici, dans la couche UI, jamais dans `domain/`. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** `?seed=` et `?delay=` (tests e2e) ; rien pendant le pré-rendu, où l'URL n'existe pas. */
function urlParams() {
  return typeof window === "undefined" ? {} : parseSessionParams(window.location.search);
}

export interface SessionViewProps {
  opening: Opening;
}

/**
 * Session d'une ouverture. L'état vit dans un store créé au montage, en
 * mémoire seulement : recharger la page recommence la session.

 */
export function SessionView({ opening }: SessionViewProps) {
  const [params] = useState(urlParams);
  const [store] = useState(() => createSessionStore(opening, { seed: params.seed ?? randomSeed() }));
  const state = useStore(store, (s) => s.state);
  const dispatch = useStore(store, (s) => s.dispatch);
  const startTraining = useStore(store, (s) => s.startTraining);

  useEffect(
    () => startOpponentAutoplay(store, browserTimers, params.opponentDelayMs),
    [store, params.opponentDelayMs],
  );

  // « Recommencer » ramène à « Comprendre », en haut de page.
  const restart = () => {
    dispatch({ type: "restart" });
    window.scrollTo({ top: 0 });
  };

  return (
    <section className="flex flex-col gap-6" data-phase={state.phase}>
      <StepIndicator phase={state.phase} />
      {state.phase === "intro" ? (
        <UnderstandStep opening={opening} onStart={() => dispatch({ type: "start-learning" })} />
      ) : state.phase === "learn" ? (
        <LearnStep opening={opening} state={state} dispatch={dispatch} onStartTraining={startTraining} />
      ) : state.phase === "train" ? (
        <TrainStep opening={opening} state={state} dispatch={dispatch} />
      ) : (
        <SummaryStep opening={opening} state={state} onRestart={restart} />
      )}
    </section>
  );
}
