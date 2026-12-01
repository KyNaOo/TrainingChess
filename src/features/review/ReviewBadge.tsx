import { strings } from "@/lib/strings";

export interface ReviewBadgeProps {
  /** `reviewed` du contenu : le badge n'apparaît que pour un contenu pas encore relu. */
  reviewed: boolean;
  className?: string;
}

/**
 * Badge discret « Contenu en cours de relecture », affiché tant qu'un joueur
 * compétent n'a pas relu l'ouverture (`reviewed: false`).
 *
 * Partagé entre la session et les cartes du tableau de bord. Le libellé est
 * du texte réel (pas une icône) et une phrase d'explication, invisible à
 * l'écran, est lue par les lecteurs d'écran et reprise en infobulle.
 */
export function ReviewBadge({ reviewed, className = "" }: ReviewBadgeProps) {
  if (reviewed) return null;
  return (
    <span
      title={strings.review.pendingDescription}
      className={
        "inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-700/30 bg-amber-50 px-2.5 py-0.5 " +
        "text-xs font-medium text-amber-900 dark:border-amber-300/30 dark:bg-amber-950 dark:text-amber-100 " +
        className
      }
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-600 dark:bg-amber-300" />
      {strings.review.pendingBadge}
      <span className="sr-only">
        {strings.review.separator} {strings.review.pendingDescription}
      </span>
    </span>
  );
}
