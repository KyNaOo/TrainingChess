"use client";

import { useId, useMemo, useState } from "react";
import { filterOpenings, NO_FILTERS, type OpeningFilters } from "@/domain/content/filter";
import { useProgress } from "@/features/progress/useProgress";
import { formatCount } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { OpeningCard } from "./cards";
import { OpeningCardView } from "./OpeningCardView";

const SIDE_OPTIONS = ["all", "white", "black"] as const satisfies readonly OpeningFilters["side"][];
const LEVEL_OPTIONS = ["all", "beginner", "intermediate", "advanced"] as const satisfies readonly OpeningFilters["level"][];

const sideLabel = (side: OpeningFilters["side"]) => (side === "all" ? strings.dashboard.all : strings.sides[side]);
const levelLabel = (level: OpeningFilters["level"]) => (level === "all" ? strings.dashboard.all : strings.levels[level]);

export interface DashboardProps {
  cards: readonly OpeningCard[];
}

/**
 * Tableau de bord : filtres par camp et niveau, recherche par nom et grille
 * des ouvertures. Le rendu statique affiche toutes les ouvertures ; les filtres
 * agissent ensuite côté client, sans changer d'adresse.
 */
export function Dashboard({ cards }: DashboardProps) {
  const [filters, setFilters] = useState<OpeningFilters>(NO_FILTERS);
  const visible = useMemo(() => filterOpenings(cards, filters), [cards, filters]);
  const progress = useProgress();
  const searchId = useId();
  const update = (change: Partial<OpeningFilters>) => setFilters((current) => ({ ...current, ...change }));

  return (
    <div className="flex flex-col gap-6">
      <div role="search" aria-label={strings.dashboard.filtersLabel} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={searchId} className="text-sm font-semibold">
            {strings.dashboard.search}
          </label>
          <input
            id={searchId}
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder={strings.dashboard.searchPlaceholder}
            autoComplete="off"
            className={
              "w-full rounded-md border border-foreground/30 bg-background px-3 py-2 sm:max-w-sm " +
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700"
            }
          />
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <SegmentedChoice
            legend={strings.dashboard.side}
            name="side"
            options={SIDE_OPTIONS}
            value={filters.side}
            label={sideLabel}
            onChange={(side) => update({ side })}
          />
          <SegmentedChoice
            legend={strings.dashboard.level}
            name="level"
            options={LEVEL_OPTIONS}
            value={filters.level}
            label={levelLabel}
            onChange={(level) => update({ level })}
          />
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-foreground/70 tabular-nums" data-testid="opening-count">
        {formatCount(visible.length, strings.dashboard.openingCount)}
      </p>

      {visible.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg bg-foreground/5 p-6" data-testid="empty-state">
          <p>{strings.dashboard.empty}</p>
          <button
            type="button"
            onClick={() => setFilters(NO_FILTERS)}
            className={
              "rounded-md border border-foreground/30 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5 " +
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            }
          >
            {strings.dashboard.clearFilters}
          </button>
        </div>
      ) : (
        <ul aria-label={strings.dashboard.openingsLabel} className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((card) => (
            <li key={card.id}>
              <OpeningCardView card={card} bestScore={progress.get(card.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface SegmentedChoiceProps<T extends string> {
  legend: string;
  name: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
}

/** Groupe de boutons radio présenté en segments : un seul choix, flèches du clavier natives. */
function SegmentedChoice<T extends string>({ legend, name, options, value, label, onChange }: SegmentedChoiceProps<T>) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap overflow-hidden rounded-md border border-foreground/30">
        {options.map((option) => (
          <label
            key={option}
            className={
              "cursor-pointer border-foreground/30 px-3 py-1.5 text-sm not-first:border-l " +
              "has-checked:bg-emerald-700 has-checked:font-semibold has-checked:text-white " +
              "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-foreground " +
              "hover:bg-foreground/5 has-checked:hover:bg-emerald-800"
            }
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {label(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
