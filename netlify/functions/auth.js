// ============================================================
// COULIDIATI CENTER — authentification admin
// - mot de passe haché scrypt (tools/make-hash.js)
// - ADMIN_CODE_HASH env prioritaire ; mot de passe changé en
//   admin (haché dans Blobs) prend le dessus ; _config.js sinon
// - session : jeton signé HMAC-SHA256, cookie HttpOnly, Secure,
//   SameSite=Strict, 12 h. Clé générée au premier démarrage,
//   stockée dans Blobs, jamais dans le dépôt.
// - limitation : 5 échecs par IP → blocage 15 min, comparaison à temps constant
// - en-tête personnalisé anti-CSRF sur toutes les routes d'écriture
// ============================================================

const crypto = require('crypto');
const config = require('./_config');
const store = require('./store');

const SESSION_COOKIE = 'cc_session';
const CSRF_HEADER = 'x-coulidiati-request';
const SCRYPT_KEYLEN = 64;

// ---- hachage scrypt ----
// Format : scrypt$N$r$p$saltB64$hashB64
function hashPassword(password, salt, params) {
  const N = (params && params.N) || 16384;
  const r = (params && params.r) || 8;
  const p = (params && params.p) || 1;
  const saltBuf = salt || crypto.randomBytes(16);
  const derived = crypto.scryptSync(Buffer.from(String(password), 'utf8'), saltBuf, SCRYPT_KEYLEN, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${saltBuf.toString('base64')}$${derived.toString('base64')}`;
}

function makeHash(password) {
  return hashPassword(password);
}

function verifyPassword(password, stored) {
  try {
    if (!stored || typeof stored !== 'string') return false;
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = parseInt(parts[1], 10);
    const r = parseInt(parts[2], 10);
    const p = parseInt(parts[3], 10);
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    const derived = crypto.scryptSync(Buffer.from(String(password), 'utf8'), salt, expected.length, { N, r, p });
    return timingSafeEqual(derived, expected);
  } catch (e) {
    return false;
  }
}

function timingSafeEqual(a, b) {
  const bufA = Buffer.isBuffer(a) ? a : Buffer.from(String(a));
  const bufB = Buffer.isBuffer(b) ? b : Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // comparaison quand même à temps constant sur des tailles égales
    const len = Math.max(bufA.length, bufB.length, 1);
    const pa = Buffer.alloc(len);
    const pb = Buffer.alloc(len);
    bufA.copy(pa);
    bufB.copy(pb);
    crypto.timingSafeEqual(pa, pb);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

// ---- quel hachage utiliser ----
async function effectiveAdminHash() {
  // 1) mot de passe changé depuis l'admin (Blobs) : prend le dessus
  const stored = await store.getStoredAdminHash();
  if (stored) return stored;
  // 2) variable d'environnement Netlify : prioritaire
  if (process.env.ADMIN_CODE_HASH && process.env.ADMIN_CODE_HASH.trim()) return process.env.ADMIN_CODE_HASH.trim();
  // 3) _config.js
  return (config.ADMIN_CODE_HASH || '').trim();
}

async function checkPassword(password) {
  const hash = await effectiveAdminHash();
  if (!hash) return false; // aucun mot de passe configuré → refus
  return verifyPassword(password, hash);
}

// ---- sessions signées ----
async function signToken(payloadObj, secret) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function verifyToken(token, secret) {
  try {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const idx = token.lastIndexOf('.');
    const payload = token.slice(0, idx);
    const sig = token.slice(idx + 1);
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!timingSafeEqual(sig, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  String(header)
    .split(';')
    .forEach((part) => {
      const i = part.indexOf('=');
      if (i === -1) return;
      const k = part.slice(0, i).trim();
      const v = part.slice(i + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch (e) {
        out[k] = v;
      }
    });
  return out;
}

async function createSessionCookie() {
  const secret = await store.getSecret();
  const hours = config.SESSION_HOURS || 12;
  const token = await signToken({ exp: Date.now() + hours * 3600 * 1000, v: 1 }, secret);
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${hours * 3600}`;
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

async function isAuthenticated(event) {
  const cookies = parseCookies(event.headers && (event.headers.cookie || event.headers.Cookie));
  const token = cookies[SESSION_COOKIE];
  if (!token) return false;
  const secret = await store.getSecret();
  const data = await verifyToken(token, secret);
  return !!data;
}

function hasCsrfHeader(event) {
  const h = event.headers || {};
  const val = h[CSRF_HEADER] || h[CSRF_HEADER.toLowerCase()] || h['X-Coulidiati-Request'];
  return val === '1' || val === 'true';
}

// ---- limitation des essais (5 échecs / IP, blocage 15 min) ----
function clientIp(event) {
  const h = event.headers || {};
  return (
    (h['x-nf-client-connection-ip'] ||
      h['X-NF-Client-Connection-IP'] ||
      (h['x-forwarded-for'] || '').split(',')[0].trim() ||
      h['client-ip'] ||
      'unknown').toString()
  );
}

async function rateLimitStatus(ip) {
  const s = store.store();
  const key = 'ratelimit:' + ip;
  let rec = null;
  try {
    rec = await s.get(key, { type: 'json' });
  } catch (e) {
    rec = null;
  }
  const now = Date.now();
  if (rec && rec.blockedUntil && rec.blockedUntil > now) {
    return { blocked: true, retryAfterMs: rec.blockedUntil - now, rec };
  }
  return { blocked: false, rec };
}

async function registerFailure(ip) {
  const s = store.store();
  const key = 'ratelimit:' + ip;
  const max = config.MAX_LOGIN_FAILURES || 5;
  const blockMs = (config.LOGIN_BLOCK_MINUTES || 15) * 60 * 1000;
  let rec = null;
  try {
    rec = await s.get(key, { type: 'json' });
  } catch (e) {
    rec = null;
  }
  const now = Date.now();
  const count = (rec && rec.count ? rec.count : 0) + 1;
  const out = { count, blockedUntil: 0 };
  if (count >= max) {
    out.blockedUntil = now + blockMs;
  }
  try {
    await s.setJSON(key, out);
  } catch (e) {
    /* best effort */
  }
  return out;
}

async function clearFailures(ip) {
  try {
    await store.store().delete('ratelimit:' + ip);
  } catch (e) {
    /* ignore */
  }
}

module.exports = {
  SESSION_COOKIE,
  CSRF_HEADER,
  makeHash,
  verifyPassword,
  timingSafeEqual,
  effectiveAdminHash,
  checkPassword,
  createSessionCookie,
  clearSessionCookie,
  isAuthenticated,
  hasCsrfHeader,
  parseCookies,
  clientIp,
  rateLimitStatus,
  registerFailure,
  clearFailures,
};
