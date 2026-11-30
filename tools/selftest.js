#!/usr/bin/env node
/* COULIDIATI CENTER — auto-test hors ligne des fonctions (Blobs simulé) */
'use strict';
const Module = require('module');
const assert = require('assert');

// ---- store Netlify Blobs simulé ----
const mem = new Map();
const fakeStore = {
  async get(k, opts) {
    if (!mem.has(k)) return null;
    const v = mem.get(k);
    if (opts && opts.type === 'json') return typeof v === 'string' ? JSON.parse(v) : v;
    if (opts && opts.type === 'arrayBuffer') return v;
    return typeof v === 'string' ? v : v.toString('utf8');
  },
  async setJSON(k, v) { mem.set(k, JSON.stringify(v)); },
  async set(k, v) { mem.set(k, v); },
  async delete(k) { mem.delete(k); },
  async getWithMetadata(k, opts) {
    if (!mem.has(k)) return null;
    return { data: mem.get(k), metadata: mem.get(k + '::meta') || {} };
  },
};

const origLoad = Module._load;
Module._load = function (request) {
  if (request === '@netlify/blobs') return { getStore: () => fakeStore };
  return origLoad.apply(this, arguments);
};

const api = require('../netlify/functions/api.js').handler;
const auth = require('../netlify/functions/auth.js');
const og = require('../netlify/functions/og.js').handler;

function ev(method, path, body, opts) {
  opts = opts || {};
  return {
    httpMethod: method,
    path: path,
    body: body ? JSON.stringify(body) : null,
    isBase64Encoded: false,
    headers: Object.assign({ 'content-type': 'application/json' }, opts.headers || {}),
  };
}

async function call(method, path, body, opts) {
  const res = await api(ev(method, path, body, opts));
  let data = null; try { data = JSON.parse(res.body); } catch (e) { data = res.body; }
  return { status: res.statusCode, data, headers: res.headers || {} };
}

(async () => {
  // ---- seed + catalogue public ----
  let r = await call('GET', '/api/catalog');
  assert.strictEqual(r.status, 200, 'catalog 200');
  assert.strictEqual(r.data.products.length, 10, '10 modèles seed');
  assert(r.data.categories.some((c) => c.id === 'neufs-scelles'), 'cat neufs');
  // catégories vides masquées
  assert(!r.data.categories.some((c) => c.id === 'occasion-locale'), 'cat vide masquée');
  assert(!r.data.categories.some((c) => c.id === 'accessoires'), 'accessoires vide masqué');
  // prix
  const a17 = r.data.products.find((p) => p.id === 'samsung-galaxy-a17');
  assert.strictEqual(a17.variants[0].price, 110000);
  assert.strictEqual(a17.variants[1].price, 135000);
  const a57 = r.data.products.find((p) => p.id === 'samsung-galaxy-a57-5g');
  assert.strictEqual(a57.variants[0].price, 250000);
  const p14 = r.data.products.find((p) => p.id === 'iphone-14-pro-max');
  assert.strictEqual(p14.variants[1].price, 350000);
  // aucun champ inventé
  assert.deepStrictEqual(a57.optional.colors, [], 'couleurs vides');
  assert.strictEqual(a57.optional.batteryPct, null, 'batterie null');

  // ---- routes d'écriture refusées sans session ----
  r = await call('POST', '/api/products', { name: 'X', category: 'neufs-scelles', variants: [{ label: '1', price: 1 }] }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'POST products 401 sans session');
  r = await call('PUT', '/api/settings', { name: 'Hack' }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'PUT settings 401');
  r = await call('DELETE', '/api/products/samsung-galaxy-a17', null, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'DELETE 401');
  r = await call('PUT', '/api/categories', { categories: [] }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'PUT categories 401');
  r = await call('POST', '/api/upload', 'x', { headers: { 'x-coulidiati-request': '1', 'content-type': 'image/png' } });
  assert.strictEqual(r.status, 401, 'upload 401');
  r = await call('GET', '/api/export', null, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'export 401');
  r = await call('POST', '/api/import', {}, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'import 401');
  r = await call('POST', '/api/change-code', { oldPassword: 'x', newPassword: 'yyyyyyyyyyyy' }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'change-code 401');

  // ---- connexion ----
  // pas de mot de passe configuré → refus
  r = await call('POST', '/api/login', { password: 'whatever' }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'login sans hash configuré refusé');

  // configurer un hash scrypt (jamais un mot de passe en clair dans le code)
  const testPwd = 'T3st-Passw0rd-very-long!'; // valeur de test locale, pas un secret du projet
  const hash = auth.makeHash(testPwd);
  assert(hash.startsWith('scrypt$'), 'format scrypt');
  assert(!hash.includes(testPwd), 'mot de passe non réversible');
  process.env.ADMIN_CODE_HASH = hash;

  // mauvais mot de passe
  mem.delete('ratelimit:unknown');
  for (let i = 0; i < 4; i++) {
    r = await call('POST', '/api/login', { password: 'mauvais' }, { headers: { 'x-coulidiati-request': '1' } });
    assert.strictEqual(r.status, 401, 'mauvais mdp refusé');
  }
  // 5e échec → blocage 15 min
  r = await call('POST', '/api/login', { password: 'mauvais' }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 429, 'blocage après 5 échecs');
  // bon mot de passe pendant blocage → toujours bloqué
  r = await call('POST', '/api/login', { password: testPwd }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 429, 'bloqué 15 min');
  // nettoyer le blocage pour la suite
  mem.delete('ratelimit:unknown');

  // bon mot de passe
  r = await call('POST', '/api/login', { password: testPwd }, { headers: { 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 200, 'login ok');
  const setCookie = r.headers['Set-Cookie'] || '';
  assert(setCookie.includes('HttpOnly'), 'cookie HttpOnly');
  assert(setCookie.includes('Secure'), 'cookie Secure');
  assert(setCookie.includes('SameSite=Strict'), 'cookie SameSite=Strict');
  assert(setCookie.includes('Max-Age=' + 12 * 3600), 'session 12h');
  const cookie = setCookie.split(';')[0];
  const authHeaders = { cookie, 'x-coulidiati-request': '1' };

  // session sans CSRF header → refus
  r = await call('PUT', '/api/settings', { name: 'X' }, { headers: { cookie } });
  assert.strictEqual(r.status, 403, 'CSRF header requis');
  // jeton invalide
  r = await call('PUT', '/api/settings', { name: 'X' }, { headers: { cookie: 'cc_session=forged.value', 'x-coulidiati-request': '1' } });
  assert.strictEqual(r.status, 401, 'jeton forgé refusé');

  // ---- produits admin ----
  // validation prix
  r = await call('POST', '/api/products', { name: 'Bad', category: 'neufs-scelles', variants: [{ label: 'x', price: -5 }] }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'prix négatif rejeté');
  r = await call('POST', '/api/products', { name: 'Bad', category: 'neufs-scelles', variants: [{ label: 'x', price: 1.5 }] }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'prix non entier rejeté');
  r = await call('POST', '/api/products', { name: 'Bad', category: 'inconnue', variants: [{ label: 'x', price: 1 }] }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'catégorie inconnue rejetée');
  r = await call('POST', '/api/products', { name: 'Bad', category: 'neufs-scelles', variants: [] }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'au moins une variante');
  // trop d'images
  r = await call('POST', '/api/products', { name: 'Bad', category: 'neufs-scelles', variants: [{ label: 'x', price: 1 }], photos: [1, 2, 3, 4, 5].map(() => ({ src: '/x', id: 'x', alt: '' })) }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'max 4 images');

  // création
  r = await call('POST', '/api/products', { name: 'Test Phone', category: 'neufs-scelles', state: 'neuf-scelle', variants: [{ label: '128 Go', price: 100000 }], description: 'ok', optional: { batteryPct: 95 } }, { headers: authHeaders });
  assert.strictEqual(r.status, 201, 'création produit');
  const newId = r.data.product.id;
  assert.strictEqual(r.data.product.optional.batteryPct, 95);
  assert.strictEqual(r.data.product.soldOut, false);

  // modification + épuisé + masqué
  r = await call('PUT', '/api/products/' + newId, { soldOut: true, visible: false }, { headers: authHeaders });
  assert.strictEqual(r.status, 200);
  // produit masqué absent du public
  r = await call('GET', '/api/catalog');
  assert(!r.data.products.some((p) => p.id === newId), 'produit masqué non public');
  // épuisé reste visible si visible
  r = await call('PUT', '/api/products/' + newId, { visible: true }, { headers: authHeaders });
  r = await call('GET', '/api/catalog');
  const found = r.data.products.find((p) => p.id === newId);
  assert(found && found.soldOut === true, 'épuisé visible');
  // suppression avec confirmation côté client ; API supprime
  r = await call('DELETE', '/api/products/' + newId, null, { headers: authHeaders });
  assert.strictEqual(r.status, 200);

  // ---- catégories ----
  r = await call('PUT', '/api/categories', { categories: [
    { id: 'neufs-scelles', name: 'Neufs scellés', order: 1, hidden: false },
    { id: 'venus-usa', name: 'Venus USA', order: 2, hidden: false },
    { id: 'occasion-locale', name: 'Occasion locale', order: 3, hidden: false },
    { id: 'accessoires', name: 'Accessoires', order: 4, hidden: false },
    { id: 'x', name: 'X', order: 5, hidden: false }, { id: '', name: 'Y', order: 6, hidden: true }
  ] }, { headers: authHeaders });
  assert.strictEqual(r.status, 200);

  // ---- réglages ----
  r = await call('PUT', '/api/settings', { payment: 'Mobile Money', deliveryRates: 'Bénin 1500 FCFA' }, { headers: authHeaders });
  assert.strictEqual(r.status, 200);
  r = await call('GET', '/api/catalog');
  assert.strictEqual(r.data.settings.payment, 'Mobile Money');
  // champ secret non accepté
  r = await call('PUT', '/api/settings', { ADMIN_CODE_HASH: 'x' }, { headers: authHeaders });
  r = await call('GET', '/api/catalog');
  assert(!JSON.stringify(r.data).includes('scrypt$'), 'aucun secret exposé');

  // ---- export / import ----
  r = await call('GET', '/api/export', null, { headers: authHeaders });
  assert.strictEqual(r.status, 200, 'export ok');
  const backup = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  assert(backup && Array.isArray(backup.products), 'backup produits');
  r = await call('POST', '/api/import', { catalog: backup }, { headers: authHeaders });
  assert.strictEqual(r.status, 200, 'import ok');
  // import invalide
  r = await call('POST', '/api/import', { catalog: { products: [], categories: [] } }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'import invalide rejeté');

  // ---- change-code ----
  r = await call('POST', '/api/change-code', { oldPassword: 'mauvais', newPassword: 'NewLongPassword123!' }, { headers: authHeaders });
  assert.strictEqual(r.status, 401, 'ancien mdp requis');
  r = await call('POST', '/api/change-code', { oldPassword: testPwd, newPassword: 'court' }, { headers: authHeaders });
  assert.strictEqual(r.status, 422, 'nouveau trop court');
  r = await call('POST', '/api/change-code', { oldPassword: testPwd, newPassword: 'NewLongPassword123!' }, { headers: authHeaders });
  assert.strictEqual(r.status, 200, 'change-code ok');
  // nouveau mdp effectif, stocké haché
  assert(mem.has('admin-hash'), 'hash stocké blobs');
  assert(!mem.get('admin-hash').includes('NewLongPassword123!'), 'nouveau mdp haché');
  r = await call('POST', '/api/logout', {}, { headers: authHeaders });
  assert.strictEqual(r.status, 200);

  // ---- Open Graph produit ----
  const ogRes = await og(ev('GET', '/produit/samsung-galaxy-a17', null));
  assert.strictEqual(ogRes.statusCode, 200);
  assert(ogRes.body.includes('og:image'), 'OG image');
  assert(ogRes.body.includes('og:title'), 'OG title');
  assert(ogRes.body.includes('Samsung Galaxy A17'), 'nom produit');
  assert(ogRes.body.includes('110 000 FCFA') || ogRes.body.includes('110000'), 'prix OG');
  assert(!/<script[^>]*>[^<]*(alert|onerror)/i.test(ogRes.body), 'pas d’XSS');
  const og404 = await og(ev('GET', '/produit/inexistant', null));
  assert.strictEqual(og404.statusCode, 404);

  // ---- XSS : nom de produit malveillant ----
  const evilCookie = cookie; // session admin valide
  let login = await api(ev('POST', '/api/login', { password: 'NewLongPassword123!' }, { headers: { 'x-coulidiati-request': '1' } }));
  const freshCookie = ((login.headers || {})['Set-Cookie'] || '').split(';')[0];
  await api(ev('POST', '/api/products', { name: '<img src=x onerror=alert(1)>', category: 'neufs-scelles', variants: [{ label: 'x', price: 1 }] }, { headers: { cookie: freshCookie || evilCookie, 'x-coulidiati-request': '1' } }));
  const ogEvil = await og(ev('GET', '/produit/img-src-x-onerror-alert-1', null));
  assert(!ogEvil.body.includes('<img src=x onerror=alert(1)>'), 'nom échappé en OG');

  // ---- anti-CSRF constant-time + timingSafeEqual ----
  assert(auth.timingSafeEqual('abc', 'abc'));
  assert(!auth.timingSafeEqual('abc', 'abd'));

  console.log('✅ SELFTEST OK — toutes les assertions passent');
})().catch((e) => { console.error('❌ SELFTEST FAIL:', e.message); console.error(e.stack); process.exit(1); });
