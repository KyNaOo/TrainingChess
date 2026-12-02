"use client";

import { useEffect } from "react";
import type { Opening } from "@/domain/content/schema";
import type { TrainerContext, TrainerEvent, TrainerState } from "@/domain/session/trainer";
import { Board } from "@/features/board/Board";
import { strings } from "@/lib/strings";
import { buttonClass, primaryButtonClass } from "./styles";
import { screenView } from "./view";

type PlayState = Extract<TrainerState, { phase: "play" }>;

export interface SessionScreenProps {
  opening: Opening;
  context: TrainerContext;
  state: PlayState;
  dispatch: (event: Exclude<TrainerEvent, { type: "restart" }>) => void;
}

/** Vrai si la touche vient d'un champ de saisie : on ne détourne pas ses flèches. */
function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

const navButtonClass = `${buttonClass} flex-1 border border-foreground/20 tabular-nums hover:bg-foreground/5 disabled:opacity-40 disabled:hover:bg-transparent`;

/**
 * Écran unique de la session : grand échiquier jouable, boutons de navigation
 * et Tuto dessous, panneau étroit à droite (en dessous sur mobile). Les coups
 * adverses sont joués par l'autoplay de `SessionView`.
 */
export function SessionScreen({ opening, context, state, dispatch }: SessionScreenProps) {
  const view = screenView(context, state);

  // Navigation clavier ← / →.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        dispatch({ type: "back" });
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        dispatch({ type: "forward" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch]);

  if (view === null) return null;
  const tutorial = view.mode === "tutorial";

  const navigation = [
    { event: "first", label: strings.session.first, icon: strings.session.firstIcon, enabled: view.canGoBack },
    { event: "back", label: strings.session.previous, icon: strings.session.previousIcon, enabled: view.canGoBack },
    { event: "forward", label: strings.session.next, icon: strings.session.nextIcon, enabled: view.canGoForward },
    { event: "last", label: strings.session.last, icon: strings.session.lastIcon, enabled: view.canGoForward },
  ] as const;

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
      data-testid="session-screen"
      data-mode={view.mode}
      data-line-index={state.training.current.lineIndex}
      data-ply={state.training.current.ply}
    >
      {/* L'échiquier prend toute la place disponible, sans dépasser la hauteur de l'écran sur grand écran. */}
      <div className="mx-auto flex w-full flex-col gap-3 lg:max-w-[calc(100svh-9rem)]">
        <Board
          fen={view.board.fen}
          orientation={opening.side}
          ariaLabel={strings.board.ariaLabel}
          playerColor={view.board.movable ?? undefined}
          onMove={(uci) => dispatch({ type: "play", uci })}
          lastMove={view.board.lastMove}
          arrows={view.board.arrows}
          highlights={view.board.highlights}
        />
        <div role="toolbar" aria-label={strings.session.controlsLabel} className="flex gap-2">
          {navigation.map((button) => (
            <button
              key={button.event}
              type="button"
              onClick={() => dispatch({ type: button.event })}
              disabled={!button.enabled}
              aria-label={button.label}
              title={button.label}
              className={navButtonClass}
            >
              {button.icon}
            </button>
          ))}
          <button
            type="button"
            onClick={() => dispatch({ type: "toggle-tutorial" })}
            aria-pressed={tutorial}
            className={`${buttonClass} flex-[1.5] border ${
              tutorial
                ? "border-sky-700 bg-sky-700 text-white hover:bg-sky-800"
                : "border-sky-700 text-sky-800 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950"
            }`}
          >
            {strings.session.tutorial}
          </button>
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        <details open className="rounded-md bg-foreground/5 p-3 text-sm leading-relaxed">
          <summary className="cursor-pointer font-semibold">{strings.session.about}</summary>
          <p className="mt-2 text-foreground/80">{opening.summary}</p>
        </details>

        <header className="flex flex-col gap-0.5" data-testid="panel-heading">
          <h2 className={`text-lg font-semibold ${tutorial ? "text-sky-800 dark:text-sky-300" : ""}`}>
            {view.heading.title}
          </h2>
          {view.heading.detail !== null && (
            <p className="text-sm text-foreground/70" data-testid="panel-detail">
              {view.heading.detail}
            </p>
          )}
        </header>

        {view.prompt !== null && (
          <p className="text-foreground/80" data-testid="prompt">
            {view.prompt}
          </p>
        )}

        <p
          role="status"
          aria-live="polite"
          data-testid="feedback"
          data-kind={view.feedback.kind}
          className={
            "min-h-6 font-semibold " +
            (view.feedback.kind === "warning" ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400")
          }
        >
          {view.feedback.text}
        </p>

        {view.explanation !== null && (
          <section className="flex flex-col gap-1 rounded-md border-l-4 border-emerald-600 bg-foreground/5 p-3" data-testid="explanation">
            <p className="font-semibold tabular-nums">{view.explanation.label}</p>
            {view.explanation.text !== null && <p className="leading-relaxed">{view.explanation.text}</p>}
          </section>
        )}

        {view.choices.length > 0 && (
          <ul className="flex flex-col gap-2" data-testid="choices">
            {view.choices.map((choice) => (
              <li key={choice.uci}>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "play", uci: choice.uci })}
                  className={`${buttonClass} w-full border border-sky-700/40 text-left hover:bg-sky-50 dark:hover:bg-sky-950`}
                >
                  {choice.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {view.lineResult !== null && (
          <section
            className="flex flex-col gap-3 rounded-md bg-foreground/5 p-3"
            data-testid="line-result"
            data-failed={view.lineResult.failed}
          >
            <h3 className="font-semibold">{view.lineResult.name}</h3>
            <p className={"font-semibold " + (view.lineResult.failed ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400")}>
              {view.lineResult.failed ? strings.train.lineFailed : strings.train.lineSucceeded}
            </p>
            <button type="button" onClick={() => dispatch({ type: "next-line" })} className={primaryButtonClass}>
              {view.lineResult.next}
            </button>
          </section>
        )}

        {tutorial && <p className="text-sm text-foreground/70">{strings.tutorial.exitNote}</p>}
        <p className="hidden text-sm text-foreground/70 lg:block">{strings.session.keyboardHint}</p>
      </aside>
    </div>
  );
}
