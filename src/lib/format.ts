/** Mise en forme des nombres affichés, en français. */

const percentFormat = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

/** Taux entre 0 et 1 en pourcentage arrondi, ex. `0.834` → « 83 % ». */
export function formatPercent(rate: number): string {
  return percentFormat.format(rate);
}
