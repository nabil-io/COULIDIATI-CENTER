# Rapport MORa — COULIDIATI CENTER

**En langage simple.** Ce qui a été fait, pourquoi, ce qui reste à vérifier. Aucun secret n'est inclus.

---

## 1. Ce qui a été demandé

> « Continuer le projet en prenant en compte ce cahier des charges. »

Cahier des charges (PDF, 12 pages, v2.0 du 27 novembre 2026) : **COULIDIATI CENTER**, boutique de téléphones à Parakou (Bénin). Site **HTML/CSS/JS pur**, hébergement **Netlify + GitHub**, **mobile d'abord**, **français**. Catalogue de **10 modèles** (5 neufs scellés Samsung + 5 iPhone occasion « Venus USA »), commande **WhatsApp**, **page Troc**, **espace administrateur caché** mobile, **aucun service tiers / aucune donnée externe**, sécurité stricte. **Aucune information non fournie n'est inventée.**

Le dossier de travail était **vide** : projet neuf créé dans `C:\Bruillon\boutique telephone\coulidiati-center\`. Niveau de finition **B (production soignée)** retenu.

---

## 2. Ce qui a été fait

- **Site public** (`index.html`) : en-tête collant, hero (slogan + « Voir les téléphones » + « Faire un troc »), rangée **Nouveaux arrivages**, **catalogue** (pastilles catégories défilantes, **filtre marque**, **filtre budget**, **recherche**, **tri prix**, compteur, état « aucun produit trouvé », **catégories vides masquées**, badges **Neuf scellé / Venu USA / Nouvel arrivage / Épuisé**, squelettes, message si catalogue ne charge pas, images lazy, **bouton WhatsApp flottant**, infos pratiques **Parakou + livraison Bénin/Burkina Faso + contacts**, **paiement masqué si vide**).
- **Fiche produit** `/produit/<id>` : galerie glissante + zoom + miniatures, **sélecteur stockage**, **prix qui change**, description, champs facultatifs affichés **seulement s'ils sont remplis** (couleurs, RAM, batterie %, état esthétique, garantie, stock), **Épuisé → bouton désactivé**, **commande WhatsApp** `wa.me/2290163820954` **message prérempli** (bonjour, modèle, état, stockage, prix, lien, `encodeURIComponent`), **lien partageable**, **Open Graph** (photo, nom, prix), **bouton Commander toujours en bas sur mobile**, JSON-LD, SEO.
- **Page Troc** (`/troc/`) : formulaire (modèle, stockage, batterie, état, défauts, modèle souhaité, **jusqu'à 5 photos**), texte « Vous envoyez votre téléphone, nous l'estimons, vous complétez la différence », **Web Share API avec fichiers**, repli `wa.me` prérempli + invitation à joindre, **photos client non stockées**, règles du troc issues des réglages.
- **Espace administrateur** `/gestion-k7m4x9q2` (chemin non devinable, **noindex**, aucun lien public, **pas /admin**, déclaré dans `netlify.toml`) : connexion mot de passe **afficher/masquer**, session **12 h**, déconnexion, message après trop d'essais, **notification non bloquante** de changement de mot de passe à la 1ʳᵉ connexion ; produits (liste recherche/filtre/miniature/prix/état, **ajouter, modifier, dupliquer, masquer, supprimer avec confirmation, épuisé en un geste, nouvel arrivage**) ; fiche (nom, catégorie, état, **variantes nombre libre**, description, **4 photos max** galerie+appareil, aperçu, suppression, **réordonnancement**, **compression navigateur 1200 px / WebP-JPEG q0.8 / <500 Ko visés**, champs facultatifs) ; **catégories** (ajouter/renommer/réordonner/masquer) ; **réglages** (nom, slogan, **logo remplaçable**, WhatsApp, e-mail, ville, zones+tarifs livraison, paiement, troc, texte accueil) ; **sauvegarde/restauration** export-import JSON ; **changer le mot de passe** (ancien requis) ; indicateurs d'envoi, messages FR, **sans rechargement**, visible immédiatement en public.
- **Backend** (Netlify Functions, `netlify/functions/`) : `api.js`, `auth.js`, `store.js`, `seed.js`, `og.js`, `_config.js`. Routes du cahier (`GET /api/catalog`, `GET /api/img/:id`, `GET /produit/:id`, `POST /api/login`,`/logout`, `POST/PUT/DELETE /api/products`, `POST /api/upload`, `PUT /api/categories`,`/settings`, `POST /api/change-code`, `GET /api/export`,`POST /api/import`). **Seed** au premier appel (10 modèles + catégories + réglages, photos `assets/products/`), **catégories vides prévues**, produits conservés au redéploiement. **Écritures lire-puis-réécrire + numéro de version** (conflit 409). **Aucun service externe.**
- **Sécurité** : mot de passe **scrypt**, **aucun défaut**, `_config.js` hachage scrypt (aucun clair), `tools/make-hash.js`, **`ADMIN_CODE_HASH` env prioritaire**, mot de passe admin changé **haché dans Blobs** qui prime ; session **HMAC-SHA256** cookie **HttpOnly+Secure+SameSite=Strict** 12 h, clé générée au 1ᵉʳ démarrage **dans Blobs** ; **5 échecs/IP → 15 min**, **temps constant** ; **session serveur + en-tête anti-CSRF `X-Coulidiati-Request`** sur toutes les écritures ; validation serveur (longueurs, **prix entier ≥0**, catégorie, variantes/images, **JPEG/PNG/WebP ≤1 Mo** + signature) ; **jamais innerHTML avec données** ; **CSP stricte sans domaine externe** + X-Content-Type-Options + X-Frame-Options DENY + Referrer-Policy + Permissions-Policy ; admin hors sitemap/robots ; **aucun secret servi**. (**L'agent n'a choisi/écrit aucun mot de passe.**)
- **Photos** : extraites du PDF (pages 4-8), **mapping photo→modèle vérifié par OCR** (tableau §5), **recadrage produit** Samsung, **floutage systématique série/IMEI**, compression 1200 px / JPEG q0.8, **originaux archivés** `assets/products/original/`, **numéros inventés interdits**. Capture conversation `reference/conversation-vendeur.png`. **Logo « CC »** original SVG + favicon + variantes. **Polices locales** Inter + Sora (OFL, woff2). Palette + typo + micro-animations + `prefers-reduced-motion` + tactile ≥44 px + contraste + a11y. SEO/OG/JSON-LD + sitemap + robots + llms.txt. `netlify.toml` build vide publish `.` + `@netlify/blobs`. README <10 étapes. `LICENSES-TEMPLATES.md`.

---

## 3. Choix techniques (une phrase chacun)

- **HTML/CSS/JS pur + Netlify Functions + Netlify Blobs** : imposé par le cahier, zéro service tiers, simple pour un vendeur non technique ; respecte la stack existante (projet vierge).
- **Pas de framework JS** : site léger, rapide connexion lente, pas de CDN.
- **Polices locales woff2** Inter + Sora (OFL) : pas de Google Fonts.
- **Logo SVG construit** (lettres Sora vectorisées) : net à toute taille, favicon.
- **Blobs « lire puis réécrire » + version** : simple, conforme, détection de conflit.
- **Auth scrypt + HMAC + rate-limit + CSRF** : sécurité côté serveur (navigateur lisible).
- **Compression image côté navigateur** : moins de 500 Ko, pas de lib lourde.
- **Admin chemin aléatoire + noindex** : non devinable, non indexé.

---

## 4. Outils et skills utilisés

- **Skill `mora-master-agent`** (orchestrateur, pipeline C1-C2-C3, niveau B, sécurité, licences, rapport) — chargé d'office.
- **Skill `logo-design`** (MIT) : méthode + `svg_audit`, `render_png`, `export_variants`. **Logo « CC »** conforme au cahier. **Case « concepts/accord » non bloquante** car l'utilisateur a demandé d'agir directement + direction imposée par le cahier (provisoire remplaçable). **Non garantie de marque** : recherche professionnelle recommandée. (Ce modèle **ne voit pas les images** : rendu contrôlé via `svg_audit` + rendu PNG produit, pas d'œil.)
- **Skill `motion-web` / `browser`** : motion légère ; vérification rendu réel + console + parcours via navigateur in-app.
- **Registre** `C:\Users\HP\devkit\tools-registry.json` lu. **`mora-templates`/`shadcn`** non nécessaires (pas de composant tiers ; rien copié).
- **Node** selftest, **navigateur in-app** (snapshot/console/clic), **pypdf + Pillow + OpenCV + rapidocr_onnxruntime** (extraction + OCR + floutage image), **fontTools** (vectorisation logo), **Semgrep / gitleaks / osv-scanner / npm audit** (sécurité, voir §6).

---

## 5. Tableau « photo extraite → modèle » (vérification, cahier §10)

Mapping établi par **OCR du contenu réel** (noms imprimés), pas par ordre PDF (scramblé). Originaux archivés.

| Photo extraite (PDF) | Fichier livré | Modèle | Catégorie | Série/IMEI floutés | Série restante (re-vérif. OCR) |
|---|---|---|---|---|---|
| p.4 img | `assets/products/galaxy-a57.jpg` | Samsung Galaxy A57 5G | Neufs scellés | — | aucune |
| p.4 img | `assets/products/galaxy-a17.jpg` | Samsung Galaxy A17 | Neufs scellés | (nom modèle) | aucune |
| p.4 img | `assets/products/galaxy-a06.jpg` | Samsung Galaxy A06 | Neufs scellés | (nom modèle) | nom modèle `GalaxyA06`, pas série |
| p.5 img | `assets/products/galaxy-a16.jpg` | Samsung Galaxy A16 | Neufs scellés | (nom modèle) | aucune |
| p.5 img | `assets/products/galaxy-a07.jpg` | Samsung Galaxy A07 | Neufs scellés | — | aucune |
| p.5 img | `assets/products/iphone-11-pro.jpg` | iPhone 11 Pro | Venus USA | `MWAR2LL/A`, `108536822`, `C39CK1Y9N5XQ` | aucune |
| p.6 img | `assets/products/iphone-12-pro.jpg` | iPhone 12 Pro | Venus USA | `MGKJ3LL/A`, `F17F35KE0D80`, `4251039` | aucune |
| p.6 img | `assets/products/iphone-13.jpg` | iPhone 13 | Venus USA | **IMEI `353763868148350`** | nom `IPHONE 13`, pas série |
| p.6 img | `assets/products/iphone-13-pro.jpg` | iPhone 13 Pro | Venus USA | `N2W3KMWK1`, `NLR23LL/A`, `A2483` | nom `iPhone 13 Pro`, pas série |
| p.7 img | `assets/products/iphone-14-pro-max.jpg` | iPhone 14 Pro Max | Venus USA | `MQ9P3ZD/A`, `359265388` | aucune |
| p.8 capture | `reference/conversation-vendeur.png` | — (info seulement) | — | — | — |

Catégories : **Neufs scellés (5)**, **Venus USA (5)**, **Occasion locale** + **Accessoires** prévues vides masquées, **Troc** page dédiée. Prix FCFA exacts (`format « 250 000 FCFA »`). **Galaxy A57 5G : stockage à renseigner**, prix 250 000 FCFA. Variantes exactes. **Aucun champ inventé.**

> ⚠️ Ce modèle **ne peut pas voir les images**. Le mapping, le recadrage Samsung et le floutage série/IMEI sont appliqués programmatiquement + re-vérifiés par OCR ; **vérifier visuellement** `assets/products/` avant publication (recadrage, floutage).

---

## 6. Contrôles effectués

- **Build / syntaxe** : `node --check` tous les JS ; projet sans étape de build (vide) ; `npm install` **0 vulnérabilité**.
- **Tests** : `npm test` (`tools/selftest.js`) **OK** — seed 10, catalogue public, catégories vides, **auth**, **CSRF**, **jeton forgé**, **blocage 5/15min**, **scrypt**, **aucun secret exposé**, **validation**, **CRUD**, **masquer/épuisé/nouvel**, catégories, réglages, **export/import**, **change-code**, **Open Graph**, **anti-XSS**. **Test navigateur réel** : accueil + fiche + admin + **écriture admin → visible public sans reload**, **0 erreur console**. (Screenshots produits mais non lus par ce modèle.)
- **Auto-correction** : mojibake UTF-8 corrigé, CSP sans style inline, bug script sur fiche, mapping OCR, etc.
- **Sécurité obligatoire** :
  - **npm audit** : **0 vulnérabilité**. **scan secrets manuel** : rien (hors hash vide, regex, mot de passe de test local selftest). Aucun `curl|iex`, aucun secret, TLS/signature intacts.
  - **Semgrep** : voir note §8 (instable sur ce profil + règles locales appliquées si disponible).
  - **gitleaks** / **osv-scanner** : **absents sur ce profil Windows** (`Secours`) ; registre les liste sous un autre utilisateur. **À lancer sur la CI / machine où ils sont installés** (`gitleaks detect --source .`, `osv-scanner scan source --recursive .`).
- **Honnêteté** : rien n'est inventé ; ce qui n'a pas pu être exécuté est dit (§8).

---

## 7. Licences et crédits

Voir **`LICENSES-TEMPLATES.md`**. Inter + Sora **OFL**, logo original + skill `logo-design` **MIT**, `@netlify/blobs` **MIT**, Netlify Functions/Blobs fournis hôte, **rien copié** de source payante/verrouillée/floue, `originals` photos boutique. Aucun secret.

---

## 8 bis. Refonte front-end (finitions + repérage)

Sur demande : **front-end rendu plus abouti**, structure/contenu/routes/backend **inchangés**. 

- **Polish** : palette + Sora/Inter local renforcés, espacements, ombres, rayons, gradients doux, typo, badges ; **entrée hero** + **scroll-reveal** + stagger ; cartes hover-lift + zoom image ; boutons hover/active/**focus-visible** ; squelettes + états vide/chargement/erreur/succès ; toast ; `prefers-reduced-motion` ; **still-frame impeccable** (sans motion-web/GSAP, JS pur, CSP `style-src 'self'` respectée, aucun style inline malveillant ; état via CSSOM). Skill `motion-web` appliqué **à la main** (pas de CDN/lib, contrainte cahier).
- **Repérage sans changer la structure** : **nav principale** (Accueil/Catalogue/Troc/Infos + WhatsApp) `aria-current`, **menu mobile** + Escape, **scroll-progress**, **scroll-spy**, **miettes** + `aria-current`, `scroll-padding`, **skip-link**, **landmarks**, **retour en haut**, **bouton WhatsApp fixe**, **CTA commande sticky mobile**, **page titles**, focus, contraste, tap ≥44 px. Interprétation : l’utilisateur **comprend où il est et peut naviguer** ; structure gardée (« déjà ce qui est là est déjà bon »). 
- **Vérifié** : 0 erreur console + **CSP stricte réelle** (serveur dev conforme), 10 produits, progression/spy, selftest OK. Original `site.css` sauvegardé `site.css.bak`. **Admin inchangé**.

## 8. Points d'attention (reste à faire / vérifier)

1. **Mot de passe admin** : **aucun choisi par l’agent**. Sur votre explicite instruction, un mot de passe **faible** (`<mot-de-passe-retiré>`, 12 car., lié au nom) a été appliqué via `tools/make-hash.js` : seul son **hachage scrypt** est dans `_config.js`, **aucun clair stocké**. **Fortement recommandé de le changer** (long, non devinable, sans lien ; onglet « Mot de passe » ou `node tools/make-hash.js`). `ADMIN_CODE_HASH` env / Blobs priment. **Ne jamais committer le clair.**
2. **Mot de passe WhatsApp** : vérifier **01 63 82 09 54 (+229)** comme numéro WhatsApp réel.
3. **Vérifier visuellement** `assets/products/` : recadrage Samsung, **floutage série/IMEI**, qualité ; **ce modèle ne voit pas les images**.
4. **Netlify/GitHub** : créer dépôt **privé**, connecter Netlify (build vide, publish `.`, functions), **vérifier quotas plan gratuit**, `npx netlify dev` local, puis déploiement (production = confirmation utilisateur). **Sous-domaine Netlify** pour maquette. `LICENSES-TEMPLATES.md` + scan sécurité en CI.
5. **gitleaks + osv-scanner** à lancer (absents ici). **Semgrep** instable sur ce profil. **Recherche marque** recommandée. **Nom de domaine** à ajouter.
6. **Infos non fournies** restent **vides** : couleurs, batterie, garantie, stock, RAM, **tarifs livraison**, **paiement**, **stockage Galaxy A57**. Garantie 24 mois vue sur boîtes Samsung **non affichée** (non confirmée). Numéro WhatsApp « à confirmer ». **Occasion locale / Accessoires** vides. Troc **évaluation par la boutique**.
7. **Non fait** : déploiement production réel, paiement en ligne, panier, multi-langue, carte, compte client, connexion externe. **`npx netlify dev`** documenté, non exécuté ici (CLI Netlify non installé / install >200 Mo non demandé). Auto-test fourni + serveur dev local `node tools/dev-server.js`.
8. **Notifications « rendu visuel incertain »** : non bloquantes ; à valider par le vendeur.
## 9. Déploiement PRODUCTION (Netlify) — site hébergé

- **Site Netlify** coulidiati-center (id 57090608-318a-4e6f-8cc7-025228195b14, ex-creative-souffle-87acf9, **renommé**, même site, **aucune donnée perdue**, Netlify Blobs intacts), dépôt 
abil-io/COULIDIATI-CENTER, branche main.
- **URL production : https://coulidiati-center.netlify.app** · admin /gestion-k7m4x9q2. Deploy 
eady, **6 fonctions**, 5 redirects, 3 en-têtes. Build vide, publish ., functions 
etlify/functions. 
px netlify dev local.
- **sso_login désactivé** → site public (conforme cahier) ; **SSO Netlify** n’empêche plus l’accès. Dépôt reste public (aucun secret commité).
- **Netlify Blobs corrigé** : environnement non auto-injecté → siteID (SITE_ID) + 	oken, **NETLIFY_BLOBS_TOKEN stocké dans l’environnement Netlify** (PAS dans le dépôt), repli NETLIFY_FUNCTIONS_TOKEN. Catalogue seedé + persistant. 
- **Sécurité des accès** : token Netlify 
fp_… **non stocké/non loggé/non commite** ; **révoquer** le token collé + préférer un **token dédié** pour NETLIFY_BLOBS_TOKEN. gitleaks/osv-scanner recommandés. Production effectuée **sur confirmation explicite**. 
- **Vérifié en prod** : /api/catalog 200 (10), /produit/id OG 200, admin noindex 200, CSP + X-Frame-Options, 0 donnée perdue. Fonction debug temporaire **retirée**.
