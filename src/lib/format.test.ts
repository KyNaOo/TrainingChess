import { describe, expect, it } from "vitest";
import { formatPercent } from "./format";

/** `Intl` sépare le nombre du signe % par une espace insécable fine. */
const normalize = (text: string) => text.replace(/\s/gu, " ");

describe("formatPercent", () => {
  it.each([
    [0, "0 %"],
    [1, "100 %"],
    [0.834, "83 %"],
    [2 / 3, "67 %"],
  ])("%s → %s", (rate, expected) => {
    expect(normalize(formatPercent(rate))).toBe(expected);
  });
});
