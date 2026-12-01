import type { NextConfig } from "next";

/**
 * Préfixe des URL quand le site est servi dans un sous-dossier : GitHub Pages
 * publie le dépôt sur `https://<compte>.github.io/<dépôt>/`. La CI le fournit
 * au build de déploiement ; vide en local et pour les tests e2e.
 */
const basePath = process.env.NEXT_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Site 100 % statique : `next build` produit un export HTML/JS dans `out/`.
  output: "export",
  basePath,
  // Chaque route devient `route/index.html`, servi tel quel par n'importe quel hébergeur statique.
  trailingSlash: true,
  // L'optimisation d'images par défaut nécessite un serveur.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
