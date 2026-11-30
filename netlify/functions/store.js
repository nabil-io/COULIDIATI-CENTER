// ============================================================
// COULIDIATI CENTER — persistance (Netlify Blobs)
// Un seul « fichier » catalogue JSON. Écritures « lire puis
// réécrire » avec numéro de version pour détecter un conflit.
// Les produits ajoutés par le vendeur sont conservés à chaque
// redéploiement (Blobs ≠ contenu du dépôt).
// ============================================================

const { getStore } = require('@netlify/blobs');
const config = require('./_config');
const seed = require('./seed');

const CATALOG_KEY = 'catalog';
const SECRET_KEY = 'secret';
const ADMIN_HASH_KEY = 'admin-hash';
const IMG_PREFIX = 'img:';

function store() {
  const opts = { name: config.BLOBS_STORE_NAME, consistency: 'strong' };
  // Environnement Netlify Blobs non injecté automatiquement ici →
  // fournir siteID + token explicitement, SANS jamais committer le token.
  const siteID = process.env.SITE_ID || process.env.NETLIFY_SITE_ID || NETLIFY_SITE_ID;
  const token = process.env.NETLIFY_BLOBS_TOKEN || process.env.NETLIFY_FUNCTIONS_TOKEN || process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_API_TOKEN;
  if (siteID && token) { opts.siteID = siteID; opts.token = token; }
  return getStore(opts);
}

// ID du site Netlify (non secret). Le token vient de l'environnement.
const NETLIFY_SITE_ID = '57090608-318a-4e6f-8cc7-025228195b14';

function emptyCatalog() {
  return {
    version: 0,
    settings: Object.assign({}, seed.SETTINGS),
    categories: seed.CATEGORIES.map((c) => Object.assign({}, c)),
    products: [],
  };
}

function freshCatalog() {
  const c = emptyCatalog();
  c.products = seed.PRODUCTS.map((p) => JSON.parse(JSON.stringify(p)));
  return c;
}

function normalizeProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const type = p.type || (p.category === 'venus-usa' || p.state === 'venu-usa' ? 'usa' : 'neuf');
  const condition = p.condition || (p.state === 'neuf-scelle' ? 'neuf-scelle' : type === 'neuf' ? 'neuf-scelle' : '');
  const optional = Object.assign({ colors: [], ram: '', batteryPct: null, cosmetic: '', warranty: '', stockQty: null, unlock: '', boxContents: '' }, p.optional || {});
  // migrate old `payment` into paymentMethods if present
  return Object.assign({}, p, {
    type,
    condition,
    featured: !!p.featured,
    optional,
    variants: Array.isArray(p.variants) ? p.variants : [],
    photos: Array.isArray(p.photos) ? p.photos : [],
    visible: p.visible !== false,
    soldOut: !!p.soldOut,
    isNew: !!p.isNew,
  });
}

// Charge le catalogue. Si le stockage est vide → seed des 10 modèles.
async function loadCatalog() {
  const s = store();
  let raw = null;
  try {
    raw = await s.get(CATALOG_KEY, { type: 'json' });
  } catch (e) {
    raw = null;
  }
  if (!raw || typeof raw !== 'object') {
    const fresh = freshCatalog();
    fresh.version = 1;
    try {
      await s.setJSON(CATALOG_KEY, fresh);
    } catch (e) {
      /* écriture best-effort */
    }
    return fresh;
  }
  // garantir les champs minimaux + migration douce (aucune donnée perdue)
  raw.settings = Object.assign({}, seed.SETTINGS, raw.settings || {});
  if (!raw.settings.paymentMethods && raw.settings.payment) raw.settings.paymentMethods = raw.settings.payment;
  // migrer anciens placeholders "À COMPLÉTER" vers valeurs pro par défaut
  const oldPlaceholders = {
    landmark: '[À COMPLÉTER : repère / quartier]',
    hours: '[À COMPLÉTER : horaires]',
    paymentMethods: '[À COMPLÉTER : moyens de paiement]',
    guarantee: '[À COMPLÉTER : garantie]',
  };
  for (const k of Object.keys(oldPlaceholders)) {
    if (raw.settings[k] === oldPlaceholders[k]) raw.settings[k] = seed.SETTINGS[k];
  }
  if (typeof raw.settings.reassurance === 'string' && raw.settings.reassurance.indexOf('[À COMPLÉTER]') !== -1) {
    raw.settings.reassurance = seed.SETTINGS.reassurance;
  }
  // booléens d'affichage: défaut true si absent
  ['showLandmark','showMap','showHours','showDeliveryRates','showPaymentMethods','showGuarantee'].forEach(function (k) {
    if (typeof raw.settings[k] !== 'boolean') raw.settings[k] = seed.SETTINGS[k] !== undefined ? !!seed.SETTINGS[k] : true;
  });
  if (!raw.settings.mapUrl) raw.settings.mapUrl = '';
  raw.categories = Array.isArray(raw.categories) ? raw.categories : seed.CATEGORIES.slice();
  raw.products = Array.isArray(raw.products) ? raw.products.map(normalizeProduct) : [];
  raw.version = typeof raw.version === 'number' ? raw.version : 0;
  return raw;
}

// Écriture « lire puis réécrire » avec numéro de version.
// `mutator(catalog)` modifie le catalogue (peut renvoyer une nouvelle valeur).
// Renvoie { ok:true, catalog } ou { ok:false, conflict:true }.
async function updateCatalog(mutator) {
  const s = store();
  const current = await loadCatalog();
  const readVersion = current.version;
  const draft = JSON.parse(JSON.stringify(current));
  const result = await mutator(draft);
  if (result === false) {
    return { ok: false, cancelled: true, catalog: current };
  }
  const next = result && typeof result === 'object' ? result : draft;
  // relire avant écriture pour détecter un conflit de version
  let latest = null;
  try {
    latest = await s.get(CATALOG_KEY, { type: 'json' });
  } catch (e) {
    latest = null;
  }
  const latestVersion = latest && typeof latest.version === 'number' ? latest.version : readVersion;
  if (latestVersion !== readVersion) {
    return { ok: false, conflict: true, catalog: latest || current };
  }
  next.version = readVersion + 1;
  await s.setJSON(CATALOG_KEY, next);
  return { ok: true, catalog: next };
}

// ---- secrets ----
async function getSecret() {
  const s = store();
  let secret = null;
  try {
    secret = await s.get(SECRET_KEY, { type: 'text' });
  } catch (e) {
    secret = null;
  }
  if (!secret) {
    // clé générée au premier démarrage, stockée dans Blobs, jamais dans le dépôt
    const crypto = require('crypto');
    secret = crypto.randomBytes(48).toString('base64url');
    try {
      await s.set(SECRET_KEY, secret);
    } catch (e) {
      /* best effort */
    }
  }
  return secret;
}

async function getStoredAdminHash() {
  const s = store();
  try {
    return await s.get(ADMIN_HASH_KEY, { type: 'text' });
  } catch (e) {
    return null;
  }
}

async function setStoredAdminHash(hash) {
  await store().set(ADMIN_HASH_KEY, hash);
}

// ---- images uploadées ----
async function putImage(id, buffer, contentType) {
  await store().set(IMG_PREFIX + id, buffer, { metadata: { contentType } });
}
async function getImage(id) {
  const s = store();
  try {
    const blob = await s.getWithMetadata(IMG_PREFIX + id, { type: 'arrayBuffer' });
    if (!blob) return null;
    return { data: Buffer.from(blob.data), contentType: (blob.metadata && blob.metadata.contentType) || 'application/octet-stream' };
  } catch (e) {
    return null;
  }
}
async function deleteImage(id) {
  try {
    await store().delete(IMG_PREFIX + id);
  } catch (e) {
    /* ignore */
  }
}

module.exports = {
  store,
  loadCatalog,
  updateCatalog,
  getSecret,
  getStoredAdminHash,
  setStoredAdminHash,
  putImage,
  getImage,
  deleteImage,
  CATALOG_KEY,
};
