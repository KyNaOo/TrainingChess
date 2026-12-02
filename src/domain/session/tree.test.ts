import { INITIAL_FEN } from "chessops/fen";
import { describe, expect, it } from "vitest";
import { initialPosition, playSan } from "../chess/position";
import type { Line } from "../content/schema";
import {
  buildMoveTree,
  childByUci,
  childrenOf,
  fenAt,
  nodeAlongLine,
  nodeAt,
  ROOT_ID,
  variationName,
} from "./tree";

function line(name: string, sans: string[]): Line {
  let position = initialPosition();
  const moves = sans.map((san) => {
    const result = playSan(position, san);
    if (result === undefined) throw new Error(`Coup illégal dans le test : ${san}`);
    position = result.position;
    return { ...result.move, comment: `Pourquoi ${san}`, arrows: [], highlights: [] };
  });
  return { name, moves };
}

const LINES = [
  line("Italienne, Giuoco, 6...a6", ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3"]),
  line("Italienne, Giuoco, 6...O-O", ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "d3"]),
  line("Italienne, Deux cavaliers", ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "d3"]),
  line("Sicilienne", ["e4", "c5", "Nf3"]),
];

/** Suit une suite de coups UCI depuis la racine. */
function walk(tree: ReturnType<typeof buildMoveTree>, ucis: string[]): number {
  return ucis.reduce((id, uci) => {
    const child = childByUci(tree, id, uci);
    if (child === undefined) throw new Error(`coup absent : ${uci}`);
    return child.id;
  }, ROOT_ID);
}

describe("buildMoveTree", () => {
  const tree = buildMoveTree(LINES);

  it("fusionne les débuts de lignes identiques", () => {
    // Racine, e4, tronc commun e5-Nf3-Nc6-Bc4, Bc5 (c3, d3), Nf6 (d3), puis c5 (Nf3).
    expect(tree.nodes).toHaveLength(1 + 1 + 4 + (1 + 2) + (1 + 1) + (1 + 1));
    expect(childrenOf(tree, ROOT_ID).map((node) => node.move?.san)).toEqual(["e4"]);
    expect(childrenOf(tree, walk(tree, ["e2e4"])).map((node) => node.move?.san)).toEqual(["e5", "c5"]);
  });

  it("garde l'ordre des lignes pour les réponses et la liste des lignes de chaque nœud", () => {
    const afterBc4 = walk(tree, ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"]);
    expect(childrenOf(tree, afterBc4).map((node) => node.move?.san)).toEqual(["Bc5", "Nf6"]);
    expect(nodeAt(tree, afterBc4).lineIndices).toEqual([0, 1, 2]);
    expect(nodeAt(tree, ROOT_ID).lineIndices).toEqual([0, 1, 2, 3]);
  });

  it("chaque nœud connaît son parent, sa profondeur et sa position", () => {
    const e4 = walk(tree, ["e2e4"]);
    expect(nodeAt(tree, e4)).toMatchObject({ parent: ROOT_ID, ply: 1 });
    expect(fenAt(tree, ROOT_ID)).toBe(INITIAL_FEN);
    expect(fenAt(tree, e4)).toBe(LINES[0]?.moves[0]?.fen);
    expect(nodeAt(tree, e4).move?.comment).toBe("Pourquoi e4");
  });

  it("ne fusionne pas les transpositions : même position, deux chemins", () => {
    const transposed = buildMoveTree([line("A", ["e4", "e5", "Nf3", "Nc6"]), line("B", ["Nf3", "Nc6", "e4", "e5"])]);
    const a = walk(transposed, ["e2e4", "e7e5", "g1f3", "b8c6"]);
    const b = walk(transposed, ["g1f3", "b8c6", "e2e4", "e7e5"]);
    expect(a).not.toBe(b);
    expect(fenAt(transposed, a).split(" ")[0]).toBe(fenAt(transposed, b).split(" ")[0]);
  });

  it("nodeAlongLine retrouve le nœud atteint après n coups d'une ligne", () => {
    expect(nodeAlongLine(tree, LINES, 1, 0)).toBe(ROOT_ID);
    expect(nodeAlongLine(tree, LINES, 1, 7)).toBe(walk(tree, ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "d2d3"]));
    expect(() => nodeAlongLine(tree, LINES, 9, 1)).toThrow(/Ligne 9/);
  });
});

describe("variationName", () => {
  const tree = buildMoveTree(LINES);

  it("garde la partie commune des noms des lignes qui passent par le nœud", () => {
    const bc5 = walk(tree, ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"]);
    expect(variationName(tree, LINES, bc5)).toBe("Italienne, Giuoco");
    expect(variationName(tree, LINES, walk(tree, ["e2e4", "e7e5"]))).toBe("Italienne");
  });

  it("une seule ligne : son nom complet", () => {
    expect(variationName(tree, LINES, walk(tree, ["e2e4", "c7c5"]))).toBe("Sicilienne");
  });

  it("sans partie commune : le nom de la première ligne", () => {
    expect(variationName(tree, LINES, walk(tree, ["e2e4"]))).toBe("Italienne, Giuoco, 6...a6");
  });
});
