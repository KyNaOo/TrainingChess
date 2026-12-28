import { describe, expect, it } from "vitest";
import { NO_PROGRESS, parseProgress, recordCompletion, serializeProgress } from "./progress";

describe("recordCompletion", () => {
  it("enregistre une première session, même à 0 %", () => {
    expect(recordCompletion(NO_PROGRESS, "caro-kann", 0).get("caro-kann")).toBe(0);
  });

  it("garde le meilleur score", () => {
    const first = recordCompletion(NO_PROGRESS, "caro-kann", 0.8);
    expect(recordCompletion(first, "caro-kann", 0.5)).toBe(first);
    expect(recordCompletion(first, "caro-kann", 0.8)).toBe(first);
    expect(recordCompletion(first, "caro-kann", 0.9).get("caro-kann")).toBe(0.9);
  });

  it("ne modifie ni la progression reçue ni les autres ouvertures", () => {
    const first = recordCompletion(NO_PROGRESS, "caro-kann", 0.8);
    const second = recordCompletion(first, "ruy-lopez", 1);
    expect([...second]).toEqual([["caro-kann", 0.8], ["ruy-lopez", 1]]);
    expect(first.size).toBe(1);
    expect(NO_PROGRESS.size).toBe(0);
  });

  it.each([Number.NaN, -0.1, 1.1])("ignore un score invalide (%s)", (score) => {
    expect(recordCompletion(NO_PROGRESS, "caro-kann", score)).toBe(NO_PROGRESS);
  });
});

describe("parseProgress", () => {
  it("relit ce que serializeProgress écrit", () => {
    const progress = new Map([["caro-kann", 0.8], ["ruy-lopez", 1]]);
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });

  it.each([null, "", "{", "null", "42", "[1]"])("texte absent ou illisible (%s) : aucune progression", (raw) => {
    expect(parseProgress(raw)).toEqual(NO_PROGRESS);
  });

  it("ignore les seules entrées invalides", () => {
    expect([...parseProgress('{"a":0.5,"b":"1","c":2,"d":null}')]).toEqual([["a", 0.5]]);
  });
});
