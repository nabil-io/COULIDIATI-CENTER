# COULIDIATI CENTER

Boutique de téléphones en ligne + espace administrateur. **HTML / CSS / JavaScript pur**, hébergement **Netlify** relié à **GitHub**, mobile d'abord, en français. Aucune connexion externe, aucun service tiers, aucune police/bibliothèque/script chargé depuis un CDN.

- **Site public** : catalogue, fiches produit, troc, commande WhatsApp.
- **Admin caché** : `/gestion-k7m4x9q2` (chemin non devinable, noindex, aucun lien public). Le vendeur gère tout seul depuis son téléphone. Toute modification est visible immédiatement sur le site public, **sans redéploiement**, sans toucher à GitHub ni Netlify.
- **Fonctions** Netlify (`netlify/functions/`) + stockage **Netlify Blobs**. Build vide, dossier de publication `.`.

---

## Mettre en ligne (moins de 10 étapes)

> Le **mot de passe admin n'est écrit nulle part dans le code**. C'est vous qui le choisissez ; seul son **hachage scrypt** est enregistré.

1. **Choisir un mot de passe admin** : long (≥ 16 caractères), impossible à deviner, sans lien avec le nom de la boutique. Le garder en sécurité (gestionnaire de mots de passe).
2. **Cloner ce dépôt** sur votre machine (ou déposer les fichiers sur un dépôt GitHub **privé**).
3. **Installer Node.js** (version récente) si besoin, puis dans le dossier du projet : `npm install`.
4. **Générer le hachage** du mot de passe : `node tools/make-hash.js`. Le script demande le mot de passe (2×) et **écrit le hachage scrypt dans `netlify/functions/_config.js`** (`ADMIN_CODE_HASH`). Il n'écrit **jamais** le mot de passe en clair. (Option `--hash-only` : afficher sans écrire.)
   - Variante : définir la variable d'environnement Netlify **`ADMIN_CODE_HASH`** avec ce hachage ; elle est **prioritaire**.
   - Un mot de passe changé depuis l'admin est stocké haché dans Netlify Blobs et **prend le dessus**.
5. **Envoyer sur GitHub** : `git add -A`, `git commit -m "COULIDIATI CENTER"`, `git push`. Vérifier que **aucun mot de passe en clair** n'est committé (seul le hachage l'est).
6. **Connecter à Netlify** : Netlify → *Add new site* → *Import from Git* → choisir le dépôt **privé**. Commande de build **vide**, dossier de publication **`.`**, fonctions `netlify/functions`. Netlify détecte `netlify.toml`. **Aucun compte ni jeton supplémentaire** pour Netlify Functions + Blobs.
7. **Déployer**. Vérifier les **quotas du plan gratuit Netlify** (fonctions, Blobs) au déploiement.
8. **Ouvrir l'admin** : `https://<votre-site>.netlify.app/gestion-k7m4x9q2` → se connecter avec le mot de passe choisi à l'étape 1. Une notification propose (sans imposer) de le changer.
9. **Renseigner les infos** : WhatsApp, e-mail, ville, livraison, paiement, slogan, logo… dans *Réglages*. Vérifier **01 63 82 09 54 (+229)** comme numéro WhatsApp.
10. **C'est prêt.** (Sous-domaine Netlify pour la maquette ; nom de domaine à ajouter ensuite.)

---

## Tester en local

```bash
npm install
npx netlify dev
```

Puis ouvrir `http://localhost:8888`. Netlify CLI fournit Netlify Functions + Blobs en local. **Aucune variable secrète n'est requise en plus.** Définir `ADMIN_CODE_HASH` localement si besoin (même hachage).

## Auto-test

```bash
npm test
```
(`node tools/selftest.js` — teste seed, catalogue public, auth, CSRF, rate-limit, validation, CRUD, catégories, réglages, export/import, change-code, Open Graph, anti-XSS, avec un store Blobs simulé. Aucun réseau requis.)

## Structure

```
coulidiati-center/
  index.html               site public
  troc/index.html          page troc
  gestion-k7m4x9q2/        espace admin (chemin non devinable, noindex)
  assets/css/ assets/js/ assets/fonts/   (polices locales woff2)
  assets/products/         photos (1200 px, q0.8) + original/ (archive)
  assets/brand/            logo.svg, favicon, variantes
  reference/               capture conversation vendeur
  netlify/functions/       api.js auth.js store.js seed.js og.js _config.js
  tools/make-hash.js       génère le hachage scrypt du mot de passe
  tools/selftest.js        auto-test hors ligne
  netlify.toml package.json README.md
```

## API

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/catalog` | public | réglages, catégories, produits visibles |
| `GET /api/img/:id` | public | image envoyée par l'admin |
| `GET /produit/:id` | public | page produit + balises Open Graph |
| `POST /api/login`, `POST /api/logout` | public/admin | session |
| `POST/PUT/DELETE /api/products` | admin | créer, modifier, supprimer |
| `POST /api/upload` | admin | enregistrer une image compressée |
| `PUT /api/categories`, `PUT /api/settings` | admin | catégories et réglages |
| `POST /api/change-code` | admin | changer le mot de passe |
| `GET /api/export`, `POST /api/import` | admin | sauvegarde / restauration |

**Sécurité** : session `HMAC-SHA256`, cookie `HttpOnly` + `Secure` + `SameSite=Strict`, 12 h ; **5 échecs par IP → blocage 15 min**, comparaison à temps constant ; **en-tête anti-CSRF `X-Coulidiati-Request: 1`** sur toutes les écritures ; validation serveur (longueurs, prix entier positif, catégorie existante, variantes/images limitées, images JPEG/PNG/WebP ≤ 1 Mo) ; **jamais d'`innerHTML` avec du texte des données** ; en-têtes `Content-Security-Policy` stricte (aucun domaine externe), `X-Content-Type-Options`, `X-Frame-Options DENY`, `Referrer-Policy`, `Permissions-Policy` ; admin absent du sitemap/robots ; **aucun secret dans le code servi**. Écritures « lire puis réécrire » avec **numéro de version** pour détecter un conflit.

## Commande / troc

- **Commande WhatsApp** : `wa.me/2290163820954` message prérempli (bonjour, modèle, état, stockage choisi, prix, lien produit), `encodeURIComponent`. Pas de panier ni paiement en ligne.
- **Troc** : formulaire → **Web Share API avec fichiers** ; repli `wa.me` prérempli + invitation à joindre les photos. **Photos client non stockées.**

## Crédits

Voir [`LICENSES-TEMPLATES.md`](LICENSES-TEMPLATES.md). Polices Inter + Sora (OFL, locales). Logo « CC » original (skill `logo-design`, MIT). Aucun service tiers.
