# Opening Trainer

[![CI](https://github.com/KyNaOo/TrainingChess/actions/workflows/ci.yml/badge.svg)](https://github.com/KyNaOo/TrainingChess/actions/workflows/ci.yml)
[![Licence : GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue.svg)](LICENSE)

Site web gratuit et open source pour **apprendre une ouverture d'échecs en une session**. Pas de compte, pas de connexion : on choisit une ouverture et on joue tout de suite sur l'échiquier.

**▶ Site en ligne : https://kynaoo.github.io/TrainingChess/**

![Démo : choix de la Partie italienne, Tuto avec une variante, entraînement avec une ligne ratée puis rejouée, bilan](docs/demo.gif)

> 🚧 Projet en cours de construction : voir les [issues](https://github.com/KyNaOo/TrainingChess/issues) et les milestones pour la feuille de route. Le contenu rédigé avec l'aide d'une IA affiche le badge « Contenu en cours de relecture » tant qu'un joueur compétent ne l'a pas relu.

## Le parcours

1. **Tableau de bord** : une carte par ouverture (nom, camp, niveau, nombre de lignes, miniature de la position caractéristique), triées par popularité. Filtres par camp et par niveau, recherche par nom (casse et accents ignorés).
2. **Clic sur une ouverture** (`/openings/<id>`, par exemple [`/openings/italian-game`](https://kynaoo.github.io/TrainingChess/openings/italian-game/)) : un seul écran.
   - Un **grand échiquier jouable tout de suite**, en **entraînement** : l'adversaire répond selon les lignes de l'ouverture, l'utilisateur doit retrouver ses coups. Première erreur : « Pas tout à fait ». Deuxième : une flèche montre le bon coup, et la ligne ratée revient en fin de file.
   - Le bouton **Tuto** : une flèche verte montre le coup à jouer et le panneau explique pourquoi en une phrase. Quand l'adversaire a plusieurs réponses prévues, une flèche et un bouton par variante permettent de choisir celle à explorer ; ◀ revient en arrière pour essayer une autre branche.
   - Les boutons ◀◀ ◀ ▶ ▶▶ (et les touches ← →) pour revoir les coups joués.
   - Un panneau à droite (en dessous sur mobile) : résumé repliable de l'ouverture, consigne, retours « Bon coup » / « Pas tout à fait » annoncés aux lecteurs d'écran.
3. **Bilan**, quand chaque ligne a été réussie : taux de coups trouvés du premier coup, lignes les plus ratées, « Recommencer » ou « Choisir une autre ouverture ».

La session vit en mémoire : recharger la page la recommence. Seuls les ouvertures terminées et leur meilleur score sont gardés, dans le navigateur (`localStorage`), pour afficher un badge « Terminée » sur le tableau de bord ; si le stockage est bloqué, le site fonctionne sans.

## Installation locale

Prérequis : Node.js ≥ 22 et [pnpm](https://pnpm.io/installation) (la version est fixée par le champ `packageManager` de `package.json`).

```bash
git clone https://github.com/KyNaOo/TrainingChess.git
cd TrainingChess
pnpm install
pnpm dev                                  # http://localhost:3000
```

Pour les tests end-to-end, installer une fois le navigateur : `pnpm exec playwright install chromium`.

| Commande | Rôle |
|---|---|
| `pnpm dev` | Génère le contenu puis lance le serveur de développement |
| `pnpm build` | Génère le contenu puis produit l'export statique dans `out/` |
| `pnpm content:build` | Valide `content/openings/` et écrit `src/generated/openings.json` |
| `pnpm lint` | ESLint, y compris la règle de dépendance `app → features → domain` |
| `pnpm typecheck` | Vérification TypeScript stricte |
| `pnpm test` | Tests unitaires (Vitest) |
| `pnpm test:e2e` | Tests end-to-end (Playwright, desktop et mobile) sur l'export statique |

Avant de considérer une tâche terminée : `pnpm lint && pnpm typecheck && pnpm test && pnpm content:build`.

Deux paramètres d'URL rendent une session reproductible, pour les tests : `?seed=42` fixe l'ordre de la file d'entraînement, `?delay=0` supprime l'attente avant les coups adverses. Une page de démo de l'échiquier existe aussi sur `/demo/board` (coups, promotion, flèches, miniature).

## Architecture

```mermaid
flowchart LR
  subgraph build["Au build"]
    PGN["content/openings/*/<br/>meta.json + lines.pgn"]
    CB["pnpm content:build<br/>(scripts/build-content.ts)"]
    JSON["src/generated/openings.json"]
    PGN --> CB --> JSON
  end

  subgraph runtime["Dans le navigateur (site statique)"]
    APP["src/app<br/>routes Next.js"]
    FEAT["src/features<br/>React : échiquier, écran de session, bilan"]
    DOM["src/domain<br/>TypeScript pur : échecs, contenu, session"]
    APP --> FEAT --> DOM
  end

  JSON --> APP
  CB -. "réutilise la validation" .-> DOM
```

```
content/openings/<id>/   meta.json + lines.pgn d'une ouverture
scripts/                 content:build (PGN → JSON validé) et ses fixtures
src/
  app/                   routes : tableau de bord, /openings/[id] (une page statique par ouverture)
  features/
    board/               wrapper chessground : interactif ou miniature
    dashboard/           grille des ouvertures, filtres et recherche
    session/             écran unique (SessionScreen), bilan, store Zustand, view.ts
    progress/            badge « Terminée » et meilleur score
    review/              badge « Contenu en cours de relecture »
  domain/                aucun import React ni Next
    chess/               helpers chessops : positions, SAN/UCI, commentaires PGN
    content/             schémas Zod du contenu, extraction des lignes d'un PGN, filtres du tableau de bord
    session/             arbre des coups, machine à états, file d'entraînement, score
    progress/            ouvertures terminées et meilleur score
  lib/                   chaînes d'interface (français), formatage, accès au contenu et au localStorage
tests/e2e/               Playwright
```

**Règle de dépendance** : `app` → `features` → `domain`, vérifiée par ESLint. `domain` ne dépend que de `chessops` et `zod` : ni React, ni Next, ni DOM, ni `Date.now()`, ni `Math.random()`.

## Choix techniques

### Un site 100 % statique

Le produit tient dans le navigateur : le contenu est connu au build, la session vit en mémoire, et le seul souvenir gardé (ouvertures terminées, meilleur score) reste dans le `localStorage` du navigateur. Next.js produit donc un export statique (`output: "export"`) : une page HTML par ouverture, hébergée gratuitement, sans backend, sans base de données ni appel d'API au runtime. Il n'y a rien à maintenir côté serveur ni à sécuriser, et le site est rapide partout.

### Un contenu en PGN, validé au build

Les lignes sont écrites en PGN, au format des études Lichess : on peut les rédiger et les vérifier dans une étude Lichess, puis exporter le fichier. Les commentaires portent les explications, `[%cal]` les flèches, `[%csl]` les cases surlignées, et `{ # Nom }` nomme une variante. Le guide [Ajouter une ouverture](#ajouter-une-ouverture) détaille le format.

Le contenu est la valeur du site : un coup faux est un bug bloquant. `pnpm content:build` **rejoue chaque coup** avec chessops et fait échouer le build (et donc la CI) avec un message précis (ouverture, ligne, numéro de coup) si :

- `meta.json` est invalide, ou son `id` diffère du nom du dossier ;
- un coup est illégal ;
- un nœud où c'est au joueur de jouer propose plusieurs coups (l'entraînement serait ambigu) ;
- `keyPosition` n'est pas atteinte dans la ligne principale ;
- l'ouverture n'a pas 3 à 8 lignes, ou une ligne n'a pas 6 à 14 coups du joueur ;
- le résumé dépasse 200 caractères ou une explication de coup 100 caractères : le panneau est étroit, on doit jouer plus que lire.

Le JSON généré est revalidé par Zod au chargement : une erreur de génération ne peut pas arriver à l'écran. Un test unitaire charge aussi tout le contenu réel.

### Une session testable sans navigateur

Toute la logique de session est du TypeScript pur, dans `src/domain/session/` :

- `tree.ts` reconstruit l'**arbre des coups** à partir des lignes : les débuts communs sont fusionnés, les variantes se séparent là où les lignes divergent.
- `trainer.ts` est une **machine à états** : un réducteur `transition(context, state, event)` sans effet de bord. L'entraînement, la revue des coups et le Tuto en sont des états ; un événement sans effet renvoie exactement le même objet.
- L'aléatoire et le temps sont **injectés** : l'ordre de la file vient d'une graine (`queue.ts`), et c'est l'interface qui envoie le coup adverse après un délai. Les tests fixent donc l'ordre et n'attendent jamais.

Côté React, le store Zustand n'est qu'une enveloppe du réducteur, et `features/session/view.ts` calcule ce que l'écran affiche (flèches, consigne, retours), testé lui aussi sans navigateur. Les composants ne font qu'afficher.

Les tests suivent ce découpage : la plupart sont des tests unitaires Vitest (domaine, script de contenu, vue), et des tests Playwright, sur desktop et mobile, couvrent le parcours complet sur l'export statique.

### Des bibliothèques de Lichess

[chessops](https://github.com/niklasf/chessops) gère les règles, SAN/UCI et le parsing PGN avec variantes et commentaires. [chessground](https://github.com/lichess-org/chessground) est l'échiquier de Lichess : léger, tactile, avec flèches et cases surlignées. Les deux sont faits pour fonctionner ensemble, ce qui évite d'écrire des règles d'échecs.

## Ajouter une ouverture

Chaque ouverture vit dans `content/openings/<id>/` : `meta.json` (métadonnées et résumé) et `lines.pgn` (une seule partie PGN, avec la ligne principale et les variantes). Aucun code à écrire : la carte du tableau de bord et la page `/openings/<id>` sont générées au build.

Ouvertures disponibles, toutes en cours de relecture : la **Partie italienne** (Blancs, `content/openings/italian-game/`), la **Défense Caro-Kann** (Noirs, `content/openings/caro-kann/`), le **Gambit Dame** (Blancs, `content/openings/queens-gambit/`), la **Partie espagnole** (Blancs, `content/openings/ruy-lopez/`), la **Défense sicilienne** (Noirs, `content/openings/sicilian-defense/`), la **Défense française** (Noirs, `content/openings/french-defense/`), le **Système de Londres** (Blancs, `content/openings/london-system/`), la **Défense scandinave** (Noirs, `content/openings/scandinavian-defense/`), la **Défense est-indienne** (Noirs, `content/openings/kings-indian-defense/`) et la **Partie anglaise** (Blancs, `content/openings/english-opening/`). Elles servent aussi d'exemples. `content/openings/test-opening/` est une ouverture minimale, aux lignes courtes, sur laquelle s'appuient les tests e2e.

### 1. Choisir les lignes

- **3 à 8 lignes**, de **6 à 14 coups du joueur** chacune. Chaque feuille de l'arbre PGN est une ligne à apprendre.
- **Un seul coup du joueur par position** : sinon l'entraînement serait ambigu. L'adversaire, lui, peut avoir plusieurs réponses, et c'est ce qui crée les variantes.
- Uniquement de la théorie établie et courante. Si un coup adverse est une erreur (piège), le commentaire le dit.

### 2. Rédiger dans une étude Lichess

1. Créer une [étude Lichess](https://lichess.org/study) avec **un seul chapitre**, depuis la position initiale (pas de position personnalisée).
2. Jouer la ligne principale, puis revenir en arrière et jouer les autres réponses adverses : Lichess crée les variantes.
3. Commenter les coups et dessiner les flèches (clic droit et glisser) et les cases (clic droit). Vert par défaut, rouge avec Maj, bleu avec Alt, jaune avec Maj + Alt.

On peut aussi écrire le PGN à la main dans un éditeur de texte : le format est le même.

| Dans le PGN | Effet sur le site |
|---|---|
| `{ Attaque le pion e5. }` | Explication du coup, dans le panneau |
| `{ # Slave, 4...dxc4 }` | Nomme la ligne, sans explication |
| `{ # Slave, 4...dxc4 — Les Noirs prennent c4. }` | Nomme la ligne **et** explique le coup |
| `[%cal Gf3e5,Rf6e4]` | Flèches f3→e5 (verte) et f6→e4 (rouge) |
| `[%csl Gd4,Yd5]` | Cases surlignées d4 (verte) et d5 (jaune) |

Couleurs : `G` vert, `R` rouge, `Y` jaune, `B` bleu. Lichess écrit `[%cal]` et `[%csl]` tout seul quand on dessine.

**Nommer les lignes** : mettre un `#` sur le premier coup de la ligne principale, puis sur le premier coup de chaque variante. Une variante sans nom hérite de celui de la ligne dont elle part, et le build refuse les doublons. Le nom s'arrête au premier tiret entouré d'espaces ou tiret long.

```
1. e4 { # Giuoco Piano — Le pion prend le centre et libère la dame et le fou f1. [%csl Ge4] }
1... e5
2. Nf3 { Le cavalier se développe en attaquant le pion e5. [%cal Gf3e5] }
2... Nc6
3. Bc4 { Le fou vise f7, la case que seul le roi noir protège. [%cal Gc4f7] }
3... Bc5
( 3... Nf6 { # Deux cavaliers } 4. d3 { Les Blancs protègent e4 calmement. } )
4. c3
```

### 3. Écrire les explications

- En français, **une phrase courte**, 100 caractères au plus.
- Dire **pourquoi** (idée, plan, menace) plutôt que quoi : « Empêche ...b5, qui défendrait le pion c4 », pas « Le pion va en a4 ».
- Pas de commentaire sur les coups évidents (roque, repli forcé) ni sur les coups adverses, sauf pour nommer une variante ou signaler un piège.
- Textes **originaux** : ne rien copier d'un livre, d'un cours ou d'un autre site.

### 4. Exporter le PGN et créer les fichiers

Dans l'onglet de partage de l'étude, télécharger le PGN **du chapitre** (avec commentaires et variantes) et l'enregistrer sous `content/openings/<id>/lines.pgn`. Les en-têtes ajoutés par Lichess ne gênent pas.

Créer ensuite `content/openings/<id>/meta.json` :

```json
{
  "id": "italian-game",
  "name": "Partie italienne",
  "eco": ["C50", "C53", "C54"],
  "side": "white",
  "level": "beginner",
  "popularity": 1,
  "keyPosition": "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
  "summary": "Une ou deux phrases d'accroche (200 caractères au plus).",
  "reviewed": false
}
```

| Champ | Valeur |
|---|---|
| `id` | En kebab-case, identique au nom du dossier ; c'est aussi l'adresse de la page |
| `eco` | Au moins un code ECO, de `A00` à `E99` |
| `side` | Camp joué par l'utilisateur : `white` ou `black` |
| `level` | `beginner`, `intermediate` ou `advanced` |
| `popularity` | Rang sur le tableau de bord (1 = première), différent pour chaque ouverture |
| `keyPosition` | FEN de la position caractéristique, atteinte dans la **ligne principale** ; à copier sous l'échiquier de Lichess |
| `summary` | Résumé affiché en haut du panneau |
| `reviewed` | Toujours `false` à la création (voir l'étape 6) |

### 5. Valider et essayer

```bash
pnpm content:build   # rejoue chaque coup et vérifie les règles ci-dessus
pnpm dev             # puis http://localhost:3000/openings/<id>
```

En cas de problème, le message indique l'ouverture et, pour un coup, la ligne et son numéro :

| Message | Correction |
|---|---|
| `ligne 2, coup 7. Qh7 : coup illégal.` | Corriger le coup, ou le coup précédent, dans cette ligne |
| `plusieurs coups du joueur au même nœud (d4, d3)` | Garder un seul des deux coups |
| `nom de ligne en double` | Ajouter un `{ # Nom }` au premier coup de la variante |
| `lines.pgn doit contenir exactement une partie` | Exporter le chapitre, pas toute l'étude |
| `keyPosition n'est pas atteinte dans la ligne principale` | Copier la FEN d'une position de la ligne principale |

Dans le navigateur, parcourir chaque variante en **Tuto**, puis finir une session d'entraînement. Avant d'ouvrir la pull request : `pnpm lint && pnpm typecheck && pnpm test && pnpm content:build`. Penser à ajouter l'ouverture à la liste en haut de cette section.

### 6. Faire relire

Le build garantit que les coups sont légaux, pas qu'ils sont bons ni que les explications sont justes. Tant que `reviewed` vaut `false`, le site affiche le badge « Contenu en cours de relecture ».

Un joueur compétent relit chaque ligne et chaque explication, puis passe `reviewed` à `true`. Cette relecture est toujours **humaine** : un contenu rédigé par une IA reste à `false` jusque-là.

## Déploiement

Le site est hébergé sur **GitHub Pages** (offre gratuite). Pages a été préféré à Vercel parce que le site est 100 % statique : il n'a pas besoin des fonctions serveur de Vercel, et tout reste dans le dépôt, sans compte externe ni token à gérer.

- Les jobs `pages-build` (export statique + téléversement) puis `deploy` (publication) de `.github/workflows/ci.yml` publient `out/` à chaque push sur `main`, une fois les jobs `checks` et `e2e` verts.
- Pages sert le site dans un sous-dossier (`/TrainingChess/`) : le build de déploiement reçoit ce préfixe par la variable `NEXT_BASE_PATH`, reprise comme `basePath` dans `next.config.ts`. En local et pour les tests e2e, la variable est absente et le site est servi à la racine.
- Pour tester localement un build préfixé : `NEXT_BASE_PATH=/TrainingChess pnpm build`.
- Prérequis, une seule fois : dans *Settings → Pages* du dépôt, choisir la source **GitHub Actions**.

## Conventions

- Code en anglais, interface en français.
- Tous les textes affichés vivent dans [`src/lib/strings.ts`](src/lib/strings.ts) : aucun texte en dur dans le JSX (vérifié par la règle ESLint `react/jsx-no-literals` sur `src/app` et `src/features`). Les attributs comme `aria-label` ou `alt` viennent aussi de ce fichier.
- Accessibilité : échiquier et boutons nommés, retours de coups annoncés via `aria-live`, animations coupées quand le système demande de réduire les mouvements.
- Commits au format [Conventional Commits](https://www.conventionalcommits.org/fr/).

## Licence

[GPL-3.0](LICENSE).

Ce choix est imposé par les dépendances : [chessground](https://github.com/lichess-org/chessground) et [chessops](https://github.com/niklasf/chessops) sont publiées sous **GPL-3.0-or-later**. Le site les intègre dans le JavaScript envoyé au navigateur : il forme avec elles une œuvre combinée, qui doit être distribuée sous une licence compatible avec la GPL. L'ensemble du dépôt (code et contenu) est publié sous GPL-3.0 : toute version modifiée et distribuée du site doit l'être sous la même licence, avec son code source.
