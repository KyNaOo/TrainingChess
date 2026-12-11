import { describe, expect, it } from "vitest";
import { formatCount, formatPercent } from "./format";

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

describe("formatCount", () => {
  const forms = { one: "ligne", other: "lignes" };

  it.each([
    [0, "0 ligne"],
    [1, "1 ligne"],
    [2, "2 lignes"],
    [8, "8 lignes"],
  ])("%s → %s", (count, expected) => {
    expect(formatCount(count, forms)).toBe(expected);
  });
});
