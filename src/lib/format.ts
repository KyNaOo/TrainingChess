/** Mise en forme des nombres affichés, en français. */

const percentFormat = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

/** Taux entre 0 et 1 en pourcentage arrondi, ex. `0.834` → « 83 % ». */
export function formatPercent(rate: number): string {
  return percentFormat.format(rate);
}

const pluralRules = new Intl.PluralRules("fr-FR");

/** Formes d'un mot selon le nombre : en français, 0 et 1 prennent le singulier. */
export interface PluralForms {
  one: string;
  other: string;
}

/** Nombre suivi du mot accordé, ex. `4` → « 4 lignes », `1` → « 1 ligne ». */
export function formatCount(count: number, forms: PluralForms): string {
  return `${count} ${pluralRules.select(count) === "one" ? forms.one : forms.other}`;
}
