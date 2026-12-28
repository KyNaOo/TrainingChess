import { describe, expect, it, vi } from "vitest";
import { createProgressStorage, PROGRESS_KEY } from "./progress-storage";

function memoryStorage(initial?: string) {
  const items = new Map<string, string>(initial === undefined ? [] : [[PROGRESS_KEY, initial]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => void items.set(key, value)),
  };
}

const fail = (): never => {
  throw new DOMException("Accès refusé", "SecurityError");
};

describe("createProgressStorage", () => {
  it("enregistre puis relit le meilleur score", () => {
    const storage = memoryStorage();
    const progress = createProgressStorage(() => storage);
    expect(progress.read()).toBeNull();
    progress.record("caro-kann", 0.8);
    progress.record("ruy-lopez", 1);
    progress.record("caro-kann", 0.5);
    expect(progress.read()).toBe('{"caro-kann":0.8,"ruy-lopez":1}');
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it("repart de zéro si le texte enregistré est corrompu", () => {
    const storage = memoryStorage("{oups");
    const progress = createProgressStorage(() => storage);
    progress.record("caro-kann", 0.8);
    expect(progress.read()).toBe('{"caro-kann":0.8}');
  });

  it("ne lève rien quand l'accès au stockage est refusé", () => {
    const progress = createProgressStorage(fail);
    expect(progress.read()).toBeNull();
    expect(() => progress.record("caro-kann", 0.8)).not.toThrow();
  });

  it("ne lève rien quand la lecture et l'écriture échouent", () => {
    const progress = createProgressStorage(() => ({ getItem: fail, setItem: fail }));
    expect(progress.read()).toBeNull();
    expect(() => progress.record("caro-kann", 0.8)).not.toThrow();
  });

  it("stockage plein : l'écriture échoue, la progression déjà enregistrée reste lisible", () => {
    const progress = createProgressStorage(() => ({ getItem: () => '{"caro-kann":0.8}', setItem: fail }));
    expect(() => progress.record("caro-kann", 1)).not.toThrow();
    expect(progress.read()).toBe('{"caro-kann":0.8}');
  });
});
