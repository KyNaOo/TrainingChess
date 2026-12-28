/**
 * Toutes les chaînes affichées à l'utilisateur.
 *
 * Règle : aucun texte d'interface en dur dans le JSX. Les composants de
 * `src/app` et `src/features` lisent leurs textes ici (règle ESLint
 * `react/jsx-no-literals`). Les attributs visibles ou lus par les lecteurs
 * d'écran (`aria-label`, `title`, `alt`, `placeholder`) viennent aussi d'ici.
 *
 * Les clés sont en anglais (code), les valeurs en français (interface).
 */
export const strings = {
  site: {
    name: "Opening Trainer",
    tagline: "Apprendre une ouverture d'échecs en une session.",
    description: "Apprendre une ouverture d'échecs en une session, gratuitement et sans compte.",
  },

  /** Tableau de bord (`/`). */
  dashboard: {
    filtersLabel: "Filtrer les ouvertures",
    search: "Rechercher",
    searchPlaceholder: "Nom de l'ouverture",
    side: "Camp",
    level: "Niveau",
    all: "Tous",
    openingsLabel: "Ouvertures",
    openingCount: { one: "ouverture", other: "ouvertures" },
    lineCount: { one: "ligne", other: "lignes" },
    /** Suivi du nom de l'ouverture : nom accessible de la miniature. */
    keyPosition: "Position caractéristique :",
    empty: "Aucune ouverture ne correspond.",
    clearFilters: "Effacer les filtres",
    /** Sépare camp, niveau et nombre de lignes sur une carte (décoratif). */
    separator: "·",
  },

  /** Camp joué par l'utilisateur dans l'ouverture. */
  sides: {
    white: "Blancs",
    black: "Noirs",
  },

  levels: {
    beginner: "Débutant",
    intermediate: "Intermédiaire",
    advanced: "Avancé",
  },

  /** Page d'une ouverture (`/openings/[id]`). */
  session: {
    playing: "Vous jouez les",
    backToOpenings: "Toutes les ouvertures",
    about: "À propos de l'ouverture",
    controlsLabel: "Navigation dans les coups",
    first: "Revenir au début",
    previous: "Coup précédent",
    next: "Coup suivant",
    last: "Aller au dernier coup",
    firstIcon: "◀◀",
    previousIcon: "◀",
    nextIcon: "▶",
    lastIcon: "▶▶",
    tutorial: "Tuto",
    keyboardHint: "Touches ← et → : coup précédent et suivant.",
  },

  notFound: {
    title: "Page introuvable",
    description: "Cette ouverture n'existe pas, ou l'adresse est incorrecte.",
    backToOpenings: "Retour aux ouvertures",
  },

  /** Entraînement (mode par défaut de l'écran de session). */
  train: {
    title: "Entraînement",
    remaining: "Lignes restantes",
    yourMove: "À vous : retrouvez le coup suivant.",
    opponentMove: "L'adversaire joue…",
    reviewing: "Vous revoyez les coups joués. ▶▶ pour reprendre.",
    reveal: "Pas tout à fait : la flèche montre le bon coup, jouez-le.",
    lineSucceeded: "Ligne réussie",
    lineFailed: "Ligne à revoir : elle reviendra en fin de file",
    nextLine: "Ligne suivante",
    showSummary: "Voir le bilan",
  },

  /** Mode Tuto. */
  tutorial: {
    title: "Tuto",
    startPosition: "Position de départ",
    playMove: "À jouer",
    opponentMove: "L'adversaire répond…",
    choose: "Choisissez la réponse de l'adversaire :",
    end: "Fin de la variante. ◀ pour explorer une autre branche.",
    hint: "Pas tout à fait : suivez la flèche.",
    exitNote: "Quitter le Tuto fait recommencer la ligne en cours.",
  },

  /** Retours sur un coup, annoncés via `aria-live`. */
  feedback: {
    correct: "Bon coup",
    incorrect: "Pas tout à fait",
  },

  board: {
    ariaLabel: "Échiquier",
    promotion: {
      title: "Promotion : choisir une pièce",
      cancel: "Annuler la promotion",
      roles: {
        queen: "Dame",
        rook: "Tour",
        bishop: "Fou",
        knight: "Cavalier",
      },
    },
  },

  /** Page de démo temporaire de l'échiquier (`/demo/board`), retirée avec la session complète. */
  boardDemo: {
    title: "Démo de l'échiquier",
    description: "Page temporaire pour tester l'échiquier à la main : coups, promotion, flèches et miniature.",
    reset: "Position initiale",
    promotionPosition: "Position de promotion",
    flip: "Retourner l'échiquier",
    moves: "Coups joués",
    noMove: "aucun",
    miniature: "Miniature (lecture seule)",
    miniatureAriaLabel: "Échiquier miniature : Partie italienne",
  },

  /** Badge affiché sur un contenu pas encore relu par un joueur compétent (`reviewed: false`). */
  review: {
    pendingBadge: "Contenu en cours de relecture",
    /** Sépare le libellé de l'explication pour les lecteurs d'écran. */
    separator: ".",
    pendingDescription: "Les lignes et les explications n'ont pas encore été vérifiées par un joueur confirmé.",
  },

  /** Badge d'une ouverture déjà terminée, sur sa carte du tableau de bord. */
  progress: {
    icon: "✓",
    completed: "Terminée",
    /** Suivi du meilleur score ; lu par les lecteurs d'écran et repris en infobulle. */
    bestScore: "Meilleur score :",
  },

  /** Écran de fin. */
  summary: {
    title: "Session terminée",
    successRate: "Taux de réussite",
    /** Suivi de « X sur Y ». */
    movesFoundFirstTry: "coups trouvés du premier coup sur",
    noMoves: "—",
    mostMissedLines: "Lignes les plus ratées",
    /** Suivi du nombre de passages ratés : « ratée 2 fois ». */
    missedTimes: "ratée",
    times: "fois",
    noMissedLine: "Aucune ligne ratée : toutes réussies du premier coup.",
    restart: "Recommencer",
    chooseAnotherOpening: "Choisir une autre ouverture",
  },
} as const;

export type Strings = typeof strings;
