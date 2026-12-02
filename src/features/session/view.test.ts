import { describe, expect, it } from "vitest";
import { initialPosition, playSan } from "@/domain/chess/position";
import type { Line } from "@/domain/content/schema";
import {
  createTrainerContext,
  initialTrainerState,
  type TrainerEvent,
  type TrainerState,
  transition,
} from "@/domain/session/trainer";
import { screenView } from "./view";

function line(name: string, sans: string[]): Line {
  let position = initialPosition();
  const moves = sans.map((san) => {
    const result = playSan(position, san);
    if (result === undefined) throw new Error(`Coup illégal dans le test : ${san}`);
    position = result.position;
    return { ...result.move, comment: `Pourquoi ${san}.`, arrows: [], highlights: [] };
  });
  return { name, moves };
}

const CONTEXT = createTrainerContext({
  side: "white",
  lines: [
    line("Ouverte, Nc6", ["e4", "e5", "Nf3", "Nc6"]),
    line("Ouverte, d6", ["e4", "e5", "Nf3", "d6"]),
    line("Sicilienne", ["e4", "c5", "Nf3", "d6"]),
  ],
});

function view(events: TrainerEvent[]) {
  const state = events.reduce<TrainerState>(
    (current, event) => transition(CONTEXT, current, event),
    initialTrainerState(CONTEXT, [0, 1, 2]),
  );
  const result = screenView(CONTEXT, state);
  if (result === null) throw new Error("vue attendue");
  return result;
}

const play = (uci: string): TrainerEvent => ({ type: "play", uci });
const advance: TrainerEvent = { type: "advance" };
const tuto: TrainerEvent = { type: "toggle-tutorial" };

describe("screenView — entraînement", () => {
  it("au départ : consigne, lignes restantes, échiquier jouable, sans flèche", () => {
    const result = view([]);
    expect(result).toMatchObject({
      mode: "train",
      heading: { title: "Entraînement", detail: "Lignes restantes : 3" },
      prompt: "À vous : retrouvez le coup suivant.",
      feedback: { kind: "none" },
      explanation: null,
      lineResult: null,
      canGoBack: false,
    });
    expect(result.board).toMatchObject({ movable: "white", lastMove: null, arrows: [] });
  });

  it("« Bon coup » nomme le coup du joueur, même après la réponse adverse", () => {
    expect(view([play("e2e4")]).feedback).toEqual({ kind: "correct", text: "Bon coup : 1. e4" });
    const afterReply = view([play("e2e4"), advance]);
    expect(afterReply.feedback.text).toBe("Bon coup : 1. e4");
    expect(afterReply.board.lastMove).toBe("e7e5");
  });

  it("une erreur, puis deux : avertissement, puis flèche verte du bon coup", () => {
    expect(view([play("d2d4")]).feedback).toEqual({ kind: "warning", text: "Pas tout à fait" });
    const reveal = view([play("d2d4"), play("c2c4")]);
    expect(reveal.feedback.text).toMatch(/la flèche montre le bon coup/);
    expect(reveal.board.arrows).toEqual([{ from: "e2", to: "e4", brush: "green" }]);
  });

  it("revue des coups : consigne dédiée, ni retour ni échiquier jouable", () => {
    const result = view([play("e2e4"), advance, { type: "back" }]);
    expect(result.prompt).toMatch(/revoyez/);
    expect(result.feedback.kind).toBe("none");
    expect(result.board.movable).toBeNull();
    expect(result.canGoForward).toBe(true);
  });

  it("ligne terminée : nom, résultat et bouton suivant", () => {
    const result = view([play("e2e4"), advance, play("g1f3"), advance]);
    expect(result.prompt).toBeNull();
    expect(result.lineResult).toEqual({ name: "Ouverte, Nc6", failed: false, next: "Ligne suivante" });
  });
});

describe("screenView — Tuto", () => {
  it("coup du joueur : flèche verte et explication du pourquoi", () => {
    const result = view([tuto]);
    expect(result).toMatchObject({ mode: "tutorial", heading: { title: "Tuto", detail: null }, prompt: "À jouer" });
    expect(result.board.arrows).toEqual([{ from: "e2", to: "e4", brush: "green" }]);
    expect(result.explanation).toEqual({ label: "1. e4", text: "Pourquoi e4." });
  });

  it("plusieurs réponses adverses : une flèche bleue et un bouton par variante", () => {
    const result = view([tuto, play("e2e4")]);
    expect(result.feedback).toEqual({ kind: "correct", text: "Bon coup : 1. e4" });
    expect(result.board.movable).toBe("black");
    expect(result.board.arrows.map((arrow) => [arrow.to, arrow.brush])).toEqual([
      ["e5", "blue"],
      ["c5", "blue"],
    ]);
    expect(result.choices).toEqual([
      { uci: "e7e5", label: "1... e5 — Ouverte" },
      { uci: "c7c5", label: "1... c5 — Sicilienne" },
    ]);
  });

  it("dans une variante : son nom en en-tête", () => {
    expect(view([tuto, play("e2e4"), play("c7c5")]).heading.detail).toBe("Sicilienne");
  });

  it("mauvais coup : avertissement, la flèche reste", () => {
    const result = view([tuto, play("d2d4")]);
    expect(result.feedback).toEqual({ kind: "warning", text: "Pas tout à fait : suivez la flèche." });
    expect(result.board.arrows).toHaveLength(1);
  });

  it("« Bon coup » reste affiché après la réponse automatique et nomme le coup du joueur", () => {
    const result = view([tuto, play("e2e4"), play("c7c5"), play("g1f3"), advance]);
    expect(result.feedback).toEqual({ kind: "correct", text: "Bon coup : 2. Nf3" });
  });

  it("réponse unique : l'adversaire répond, rien à choisir", () => {
    const result = view([tuto, play("e2e4"), play("c7c5"), play("g1f3")]);
    expect(result.prompt).toBe("L'adversaire répond…");
    expect(result.choices).toEqual([]);
    expect(result.board.arrows).toEqual([]);
  });

  it("fin de variante : consigne et explication du dernier coup", () => {
    const result = view([tuto, play("e2e4"), play("c7c5"), play("g1f3"), advance]);
    expect(result.prompt).toMatch(/Fin de la variante/);
    expect(result.explanation).toEqual({ label: "2... d6", text: "Pourquoi d6." });
  });
});

describe("screenView — bilan", () => {
  it("aucune vue d'écran sur le bilan", () => {
    expect(screenView(CONTEXT, { phase: "summary", attempts: [] })).toBeNull();
  });
});
