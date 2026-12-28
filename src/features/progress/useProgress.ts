"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseProgress, type Progress } from "@/domain/progress/progress";
import { progressStorage } from "@/lib/progress-storage";

/** L'événement `storage` signale une ouverture terminée dans un autre onglet. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Ouvertures terminées ; vide au pré-rendu et à l'hydratation, lues ensuite dans le navigateur. */
export function useProgress(): Progress {
  const raw = useSyncExternalStore(subscribe, progressStorage.read, () => null);
  return useMemo(() => parseProgress(raw), [raw]);
}
