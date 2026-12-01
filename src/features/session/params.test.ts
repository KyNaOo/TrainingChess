import { describe, expect, it } from "vitest";
import { parseSessionParams } from "./params";

describe("parseSessionParams", () => {
  it("sans paramètre : rien n'est imposé", () => {
    expect(parseSessionParams("")).toEqual({});
  });

  it("lit la graine et le délai", () => {
    expect(parseSessionParams("?seed=42&delay=0")).toEqual({ seed: 42, opponentDelayMs: 0 });
  });

  it("accepte la graine maximale (entier non signé sur 32 bits)", () => {
    expect(parseSessionParams("?seed=4294967295")).toEqual({ seed: 4294967295 });
  });

  it.each(["-1", "1.5", "abc", "", "1e3", "4294967296"])("ignore une graine invalide : %j", (seed) => {
    expect(parseSessionParams(`?seed=${seed}`)).toEqual({});
  });

  it.each(["-5", "0.5", "5001", "vite"])("ignore un délai invalide ou trop long : %j", (delay) => {
    expect(parseSessionParams(`?delay=${delay}`)).toEqual({});
  });
});
