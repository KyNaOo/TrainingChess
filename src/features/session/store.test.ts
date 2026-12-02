import { describe, expect, it } from "vitest";
import { initialPosition, playSan } from "@/domain/chess/position";
import type { Line, Side } from "@/domain/content/schema";
import { initialTrainingOrder } from "@/domain/session/queue";
import type { TrainerState } from "@/domain/session/trainer";
import { startOpponentAutoplay, type Timers } from "./autoplay";
import { createSessionStore } from "./store";

function line(name: string, sans: string[]): Line {
  let position = initialPosition();
  const moves = sans.map((san) => {
    const result = playSan(position, san);
    if (result === undefined) throw new Error(`Coup illégal dans le test : ${san}`);
    position = result.position;
    return { ...result.move, comment: null, arrows: [], highlights: [] };
  });
  return { name, moves };
}

const LINES = [line("A", ["e4", "e5", "Nf3"]), line("B", ["e4", "c5", "Nf3"]), line("C", ["e4", "e6", "d4"])];
const opening = (side: Side = "white") => ({ side, lines: LINES });

/** Fausse horloge : les minuteries ne partent que sur `tick()`. */
function fakeTimers() {
  let nextHandle = 1;
  const pending = new Map<number, { callback: () => void; delayMs: number }>();
  const timers: Timers = {
    setTimeout: (callback, delayMs) => {
      const handle = nextHandle++;
      pending.set(handle, { callback, delayMs });
      return handle;
    },
    clearTimeout: (handle) => {
      pending.delete(handle);
    },
  };
  const tick = () => {
    const due = [...pending.values()];
    pending.clear();
    for (const timer of due) timer.callback();
  };
  return { timers, pending, tick };
}

function order(state: TrainerState): number[] {
  if (state.phase !== "play") throw new Error("phase attendue : play");
  return [state.training.current.lineIndex, ...state.training.queue];
}

describe("createSessionStore", () => {
  it("démarre directement l'entraînement, file mélangée avec la graine injectée", () => {
    const store = createSessionStore(opening(), { seed: 42 });
    expect(store.getState().state).toMatchObject({ phase: "play", tutorial: null, review: null });
    expect(order(store.getState().state)).toEqual(initialTrainingOrder(3, 42));
    expect(store.getState().context.tree.nodes.length).toBeGreaterThan(1);
  });

  it("délègue chaque événement au réducteur", () => {
    const store = createSessionStore(opening(), { seed: 1 });
    store.getState().dispatch({ type: "toggle-tutorial" });
    store.getState().dispatch({ type: "play", uci: "e2e4" });
    expect(store.getState().state).toMatchObject({ tutorial: { feedback: { kind: "correct" } } });
  });

  it("ne notifie pas les abonnés quand l'événement est ignoré", () => {
    const store = createSessionStore(opening(), { seed: 1 });
    let notifications = 0;
    store.subscribe(() => notifications++);
    store.getState().dispatch({ type: "advance" });
    store.getState().restart();
    expect(notifications).toBe(0);
  });

  it("« Recommencer » depuis le bilan suit la graine suivante", () => {
    const store = createSessionStore(opening(), { seed: 42 });
    store.setState({ state: { phase: "summary", attempts: [] } });
    store.getState().restart();
    expect(order(store.getState().state)).toEqual(initialTrainingOrder(3, 43));
    store.setState({ state: { phase: "summary", attempts: [] } });
    store.getState().restart();
    expect(order(store.getState().state)).toEqual(initialTrainingOrder(3, 44));
  });

  it("chaque store a son propre état (une session par page)", () => {
    const a = createSessionStore(opening(), { seed: 1 });
    const b = createSessionStore(opening(), { seed: 1 });
    a.getState().dispatch({ type: "toggle-tutorial" });
    expect(b.getState().state).toMatchObject({ tutorial: null });
  });
});

describe("startOpponentAutoplay", () => {
  it("joue le coup adverse après le délai, puis attend le joueur", () => {
    const store = createSessionStore(opening(), { seed: 1 });
    const { timers, pending, tick } = fakeTimers();
    startOpponentAutoplay(store, timers, 300);
    expect(pending.size).toBe(0);

    store.getState().dispatch({ type: "play", uci: "e2e4" });
    expect([...pending.values()].map((timer) => timer.delayMs)).toEqual([300]);
    tick();
    expect(store.getState().state).toMatchObject({ training: { current: { ply: 2 } } });
    expect(pending.size).toBe(0);
  });

  it("joue d'emblée le premier coup quand l'adversaire a les Blancs", () => {
    const store = createSessionStore(opening("black"), { seed: 1 });
    const { timers, tick } = fakeTimers();
    startOpponentAutoplay(store, timers);
    tick();
    expect(store.getState().state).toMatchObject({ training: { current: { ply: 1 } } });
  });

  it("annule le coup programmé si l'état change avant l'échéance (◀)", () => {
    const store = createSessionStore(opening(), { seed: 1 });
    const { timers, pending } = fakeTimers();
    startOpponentAutoplay(store, timers);
    store.getState().dispatch({ type: "play", uci: "e2e4" });
    expect(pending.size).toBe(1);
    store.getState().dispatch({ type: "back" });
    expect(pending.size).toBe(0);
  });

  it("le désabonnement annule le coup en attente et arrête l'autoplay", () => {
    const store = createSessionStore(opening(), { seed: 1 });
    const { timers, pending } = fakeTimers();
    const stop = startOpponentAutoplay(store, timers);
    store.getState().dispatch({ type: "play", uci: "e2e4" });
    stop();
    expect(pending.size).toBe(0);
    store.getState().dispatch({ type: "last" });
    expect(pending.size).toBe(0);
  });
});
