// ============================================================
// COULIDIATI CENTER — configuration du serveur
// ------------------------------------------------------------
// SÉCURITÉ : aucun mot de passe n'est écrit ici en clair.
// Le mot de passe admin est transformé en hachage scrypt.
//
//   1. Choisir un mot de passe long et impossible à deviner
//      (PAS « coulidiati », PAS le nom de la boutique, PAS « 123456 »).
//   2. Lancer :  node tools/make-hash.js
//      Le script demande le mot de passe et écrit le hachage ci-dessous.
//   3. Ne JAMAIS committer le mot de passe en clair.
//
// Variable d'environnement Netlify ADMIN_CODE_HASH (si elle existe)
// est PRIORITAIRE sur cette valeur.
// Un mot de passe changé depuis l'espace admin est stocké haché
// dans Netlify Blobs et prend le dessus sur tout le reste.
// ============================================================

module.exports = {
  // Hachage scrypt du mot de passe admin. VIDE par défaut : rien n'est
  // pré-rempli, aucun mot de passe par défaut n'existe. Rempli par
  // tools/make-hash.js. Tant qu'il est vide, la connexion admin est refusée.
  ADMIN_CODE_HASH: 'scrypt$16384$8$1$TXsxfb4jOCVUUM3H4CtbXw==$cD4tv5IbKKUrGqAZz6PMnAR1WJEscB4zK7K2z2O+Kd53nqhXl3oUwW641QjPVzNCRA8xMW/Eum0oAjtmL5ka/w==',

  // Nom du store Netlify Blobs.
  BLOBS_STORE_NAME: 'coulidiati-center',

  // Durée de session admin en heures.
  SESSION_HOURS: 12,

  // Limitation des essais : nb d'échecs avant blocage, durée du blocage (minutes).
  MAX_LOGIN_FAILURES: 5,
  LOGIN_BLOCK_MINUTES: 15,

  // Limites de validation.
  MAX_NAME_LENGTH: 160,
  MAX_DESCRIPTION_LENGTH: 4000,
  MAX_VARIANTS: 24,
  MAX_IMAGES_PER_PRODUCT: 4,
  MAX_IMAGE_BYTES: 1024 * 1024, // 1 Mo
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
};
