import { INITIAL_FEN } from "chessops/fen";
import type { Line, Move } from "../content/schema";

/**
 * Arbre des coups d'une ouverture, reconstruit à partir de ses lignes : les
 * débuts de lignes identiques (même suite de coups) sont fusionnés en un seul
 * chemin, qui se sépare là où les lignes divergent.
 *
 * Deux chemins qui mènent à la même position par des ordres de coups
 * différents (transposition) restent deux branches distinctes : l'arbre suit
 * le PGN, pas les positions.
 */

export interface MoveNode {
  /** Indice dans `MoveTree.nodes` ; la racine (position initiale) vaut 0. */
  id: number;
  parent: number | null;
  /** Coup qui mène à ce nœud ; `null` pour la racine. */
  move: Move | null;
  /** Nombre de coups joués depuis la position initiale. */
  ply: number;
  /** Nœuds suivants, dans l'ordre des lignes. */
  children: number[];
  /** Lignes qui passent par ce nœud, dans l'ordre du contenu. */
  lineIndices: number[];
}

export interface MoveTree {
  nodes: MoveNode[];
}

export const ROOT_ID = 0;

export function buildMoveTree(lines: readonly Line[]): MoveTree {
  const nodes: MoveNode[] = [
    { id: ROOT_ID, parent: null, move: null, ply: 0, children: [], lineIndices: lines.map((_, index) => index) },
  ];
  lines.forEach((line, lineIndex) => {
    let parent = nodes[ROOT_ID] as MoveNode;
    for (const move of line.moves) {
      let child = parent.children.map((id) => nodes[id] as MoveNode).find((node) => node.move?.uci === move.uci);
      if (child === undefined) {
        child = { id: nodes.length, parent: parent.id, move, ply: parent.ply + 1, children: [], lineIndices: [] };
        nodes.push(child);
        parent.children.push(child.id);
      }
      child.lineIndices.push(lineIndex);
      parent = child;
    }
  });
  return { nodes };
}

export function nodeAt(tree: MoveTree, id: number): MoveNode {
  const node = tree.nodes[id];
  if (node === undefined) throw new Error(`Nœud ${id} introuvable dans l'arbre des coups.`);
  return node;
}

export function childrenOf(tree: MoveTree, id: number): MoveNode[] {
  return nodeAt(tree, id).children.map((child) => nodeAt(tree, child));
}

/** Position du nœud : FEN après son coup, ou position initiale pour la racine. */
export function fenAt(tree: MoveTree, id: number): string {
  return nodeAt(tree, id).move?.fen ?? INITIAL_FEN;
}

/** Enfant atteint par le coup `uci`, s'il est prévu dans l'arbre. */
export function childByUci(tree: MoveTree, id: number, uci: string): MoveNode | undefined {
  return childrenOf(tree, id).find((child) => child.move?.uci === uci);
}

/** Nœud atteint après `ply` coups de la ligne `lineIndex` (0 = racine). */
export function nodeAlongLine(tree: MoveTree, lines: readonly Line[], lineIndex: number, ply: number): number {
  const line = lines[lineIndex];
  if (line === undefined) throw new Error(`Ligne ${lineIndex} introuvable.`);
  let id = ROOT_ID;
  for (const move of line.moves.slice(0, ply)) {
    const child = childByUci(tree, id, move.uci);
    if (child === undefined) throw new Error(`Coup ${move.uci} absent de l'arbre (ligne ${lineIndex}).`);
    id = child.id;
  }
  return id;
}

/**
 * Nom de la variante qui commence à ce nœud, pour proposer un choix de
 * réponses adverses : la partie commune aux noms des lignes qui y passent,
 * découpée sur les virgules. « Giuoco Pianissimo, 6...a6 » et « Giuoco
 * Pianissimo, 6...O-O » donnent « Giuoco Pianissimo ». Sans partie commune,
 * le nom de la première ligne.
 */
export function variationName(tree: MoveTree, lines: readonly Line[], id: number): string {
  const names = nodeAt(tree, id).lineIndices.map((index) => lines[index]?.name ?? "");
  const [first, ...others] = names.map((name) => name.split(",").map((part) => part.trim()));
  if (first === undefined) return "";
  let common = first.length;
  for (const parts of others) {
    let shared = 0;
    while (shared < common && parts[shared] === first[shared]) shared++;
    common = shared;
  }
  return (common > 0 ? first.slice(0, common) : first).join(", ");
}
