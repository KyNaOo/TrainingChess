# Opening Trainer

[![CI](https://github.com/KyNaOo/TrainingChess/actions/workflows/ci.yml/badge.svg)](https://github.com/KyNaOo/TrainingChess/actions/workflows/ci.yml)

Site web gratuit et open source pour **apprendre une ouverture d'échecs en une session**. Pas de compte, pas de connexion : on choisit une ouverture et on joue tout de suite sur l'échiquier : un bouton **Tuto** montre les coups à jouer, variante par variante, avec une brève explication, puis on s'entraîne jusqu'à maîtriser chaque ligne.

**Site en ligne : https://kynaoo.github.io/TrainingChess/**

> 🚧 Projet en cours de construction : voir les [issues](https://github.com/KyNaOo/TrainingChess/issues) et les milestones pour la feuille de route.

## Installation locale

Prérequis : Node.js ≥ 22 et [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm dev              # http://localhost:3000
```

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | Génère le contenu puis lance le serveur de développement |
| `pnpm build` | Génère le contenu puis produit l'export statique dans `out/` |
| `pnpm content:build` | Valide `content/openings/` et écrit `src/generated/openings.json` |
| `pnpm lint` | ESLint (y compris la règle de dépendance `app → features → domain`) |
| `pnpm typecheck` | Vérification TypeScript stricte |
| `pnpm test` | Tests unitaires (Vitest) |
| `pnpm test:e2e` | Tests end-to-end (Playwright) sur l'export statique |

Une page de démo temporaire de l'échiquier est disponible sur `/demo/board` (coups, promotion, flèches, miniature).

Chaque ouverture a sa page de session sur `/openings/<id>` (par exemple `/openings/italian-game`), sur un seul écran :

- un grand échiquier jouable tout de suite, en **entraînement** : l'adversaire répond selon les lignes, l'utilisateur retrouve ses coups ; une ligne ratée revient en fin de file ;
- les boutons ◀◀ ◀ ▶ ▶▶ (et les touches ← →) pour revoir les coups joués ;
- le bouton **Tuto** : une flèche verte montre le coup à jouer, le panneau explique pourquoi en une phrase ; quand l'adversaire a plusieurs réponses prévues, on choisit la variante à explorer, et ◀ revient en arrière pour essayer une autre branche ;
- un panneau à droite (en dessous sur mobile) avec un résumé repliable de l'ouverture, la consigne et les retours « Bon coup » / « Pas tout à fait ».

Quand chaque ligne est réussie, un écran de bilan affiche le taux de réussite et les lignes les plus ratées, avec « Recommencer » ou « Choisir une autre ouverture ». La session vit en mémoire : recharger la page la recommence.

En attendant le tableau de bord, la page d'accueil liste les ouvertures disponibles.

Pour les tests, deux paramètres d'URL rendent une session reproductible : `?seed=42` fixe l'ordre de la file d'entraînement et `?delay=0` supprime l'attente avant les coups adverses. L'échiquier n'anime pas les pièces quand le système demande de réduire les animations (`prefers-reduced-motion`), ce que Playwright active pour tous les tests e2e.

Avant le premier `pnpm test:e2e`, installer le navigateur : `pnpm exec playwright install chromium`.

## Contenu

Chaque ouverture vit dans `content/openings/<id>/` : `meta.json` (métadonnées et présentation) et `lines.pgn` (lignes annotées au format des études Lichess). `pnpm content:build` rejoue chaque coup avec chessops et échoue avec un message précis (ouverture, ligne, numéro de coup) si :

- `meta.json` est invalide ou son `id` diffère du nom du dossier ;
- un coup est illégal ;
- un nœud où c'est au joueur de jouer propose plusieurs coups ;
- `keyPosition` n'est pas atteinte dans la ligne principale ;
- l'ouverture n'a pas 3 à 8 lignes, ou une ligne n'a pas 6 à 14 coups du joueur.

Chaque feuille de l'arbre PGN devient une ligne, nommée par un commentaire `{ # Nom — explication }`.

La première vraie ouverture est la Partie italienne (`content/openings/italian-game/`, en cours de relecture). `content/openings/test-opening/` reste une ouverture minimale, aux lignes courtes, sur laquelle s'appuient les tests e2e. Les exemples valides et invalides utilisés par les tests sont dans `scripts/__fixtures__/`.

## Déploiement

Le site est hébergé sur **GitHub Pages** (offre gratuite). Pages a été préféré à Vercel parce que le site est 100 % statique : il n'a pas besoin des fonctions serveur de Vercel, et tout reste dans le dépôt, sans compte externe ni token à gérer.

- Les jobs `pages-build` (export statique + téléversement) puis `deploy` (publication) de `.github/workflows/ci.yml` publient `out/` à chaque push sur `main`, une fois les jobs `checks` et `e2e` verts.
- Pages sert le site dans un sous-dossier (`/TrainingChess/`) : le build de déploiement reçoit ce préfixe par la variable `NEXT_BASE_PATH`, reprise comme `basePath` dans `next.config.ts`. En local et pour les tests e2e, la variable est absente et le site est servi à la racine.
- Pour tester localement un build préfixé : `NEXT_BASE_PATH=/TrainingChess pnpm build`.
- Prérequis, une seule fois : dans *Settings → Pages* du dépôt, choisir la source **GitHub Actions**.

## Stack

Next.js (App Router, export statique) · TypeScript strict · Tailwind CSS · chessops · chessground · Zustand · Zod · Vitest · Playwright.

Le site est **100 % statique** : aucun backend, aucune base de données, aucun appel d'API au runtime.

## Conventions

- Code en anglais, interface en français.
- Tous les textes affichés vivent dans [`src/lib/strings.ts`](src/lib/strings.ts) : aucun texte en dur dans le JSX (vérifié par la règle ESLint `react/jsx-no-literals` sur `src/app` et `src/features`). Les attributs comme `aria-label` ou `alt` viennent aussi de ce fichier.

## Licence

[GPL-3.0](LICENSE), imposée par [chessground](https://github.com/lichess-org/chessground) et [chessops](https://github.com/niklasf/chessops).
