# Licences et crédits — COULIDIATI CENTER

Projet construit from scratch. Aucun code ni design copié d'une source payante, verrouillée ou à licence floue. Aucun nom de marque tierce utilisé comme propre. Vérification au 2026-11-29.

## Code du projet
- Code site + admin + fonctions serveur : original, sous licence du propriétaire du projet (COULIDIATI CENTER).
- Aucune bibliothèque JS chargée à l'exécution ; aucun CDN ; aucun service tiers.

## Polices (locales, woff2, sans CDN)
- **Inter** — SIL Open Font License 1.1 (OFL). https://github.com/rsms/inter . Fichier `assets/fonts/Inter.woff2`. Sous-ensemble latin. Utilisée pour le texte.
- **Sora** — SIL Open Font License 1.1 (OFL). https://github.com/sora-xor/sora-font . Fichier `assets/fonts/Sora.woff2`. Sous-ensemble latin. Utilisée pour les titres. (Les lettres du logo « CC » sont **vectorisées** à partir des contours Sora : outlines, pas de police chargée.)
- Repli système si la police n'est pas disponible.

## Logo
- **COULIDIATI CENTER** — monogramme « CC » original, construit en SVG (géométrie vectorielle, lettres Sora vectorisées), bleu électrique #2F5BFF + accent soleil #FFC53D. Skill `logo-design` (MIT, © 2026 kaankiziltug, https://github.com/kaankiziltug/logo-design-skill) utilisé comme méthode de construction + scripts `svg_audit`, `render_png`, `export_variants`. Aucun logo de la bibliothèque recopié (marques tierces = étude seule). Favicon carré dérivé. Logo provisoire, remplaçable depuis l'admin. **Recherche de marque professionnelle recommandée avant dépôt.**
- Skill `logo-design` : MIT. © 2026 kaankiziltug. Licence conservée.

## Photos produits
- Photos des produits extraites du cahier des charges fourni par la boutique (COULIDIATI CENTER), pages 4-8. Originaux archivés dans `assets/products/original/`, versions compressées 1200 px max / JPEG q0.8 dans `assets/products/`. Recadrage produit sur photos Samsung. Numéros de série / IMEI **floutés systématiquement**. Aucune photo inventée ; produits en arrière-plan non repris comme produits.
- Capture conversation vendeur (`reference/conversation-vendeur.png`) : information seulement, non publiée sur le site public.

## Hébergement & fonctions
- Netlify Functions + Netlify Blobs : fournis par l'hébergeur, sans compte ni jeton supplémentaire. `@netlify/blobs` — licence MIT. https://github.com/netlify/blobs
- Node.js runtime. Aucune dépendance supplémentaire côté site.

## MCP / skills (outillage de développement, pas livré au client)
- `mora-master-agent`, `logo-design` (MIT), autres skills OpenCode : usage interne uniquement.
- Images compressées côté navigateur (Canvas), aucune lib externe.

## Vérification
- Scanner `gitleaks` (secrets), `semgrep`, `osv-scanner`/`npm audit`, revue OWASP Top 10. Aucun secret dans le dépôt ni dans les fichiers servis. `_config.js` ne contient qu'un hachage scrypt (jamais un mot de passe en clair). Clé de session générée au premier démarrage, stockée dans Netlify Blobs, jamais dans le dépôt.
