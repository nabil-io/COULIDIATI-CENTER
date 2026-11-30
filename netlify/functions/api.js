// ============================================================
// COULIDIATI CENTER — API (Netlify Function)
// Site + admin en HTML/CSS/JS pur. Aucun service externe.
// ============================================================

const crypto = require('crypto');
const config = require('./_config');
const auth = require('./auth');
const store = require('./store');
const seed = require('./seed');

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function json(statusCode, obj, extraHeaders) {
  return { statusCode, headers: Object.assign({}, JSON_HEADERS, extraHeaders || {}), body: JSON.stringify(obj) };
}

function err(statusCode, message) {
  return json(statusCode, { error: message });
}

function slugify(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function isInt(n) {
  return typeof n === 'number' && Number.isInteger(n);
}

// ---------- validation ----------
function clampStr(v, max) {
  return String(v == null ? '' : v).slice(0, max);
}

function validateProductInput(body, categories, { partial = false } = {}) {
  const errors = [];
  const out = {};
  const MAX_NAME = config.MAX_NAME_LENGTH || 160;
  const MAX_DESC = config.MAX_DESCRIPTION_LENGTH || 4000;
  const MAX_VARIANTS = config.MAX_VARIANTS || 24;
  const MAX_IMG = config.MAX_IMAGES_PER_PRODUCT || 4;

  if (body.name != null || !partial) {
    const name = clampStr(body.name, MAX_NAME).trim();
    if (!name) errors.push('nom requis');
    out.name = name;
  }
  if (body.category != null || !partial) {
    const cat = String(body.category || '');
    const known = categories.some((c) => c.id === cat);
    if (!known) errors.push('catégorie inconnue');
    out.category = cat;
  }
  if (body.state != null || !partial) {
    const st = String(body.state || 'autre');
    const okStates = seed.STATES.map((s) => s.id);
    out.state = okStates.includes(st) ? st : 'autre';
  }
  if (body.type != null || !partial) {
    const t = String(body.type || 'neuf');
    out.type = (seed.TYPES || []).some((x) => x.id === t) ? t : 'neuf';
  }
  if (body.condition != null) {
    const c = String(body.condition || '');
    const ok = (seed.CONDITIONS || []).some((x) => x.id === c);
    out.condition = c === '' || ok ? c : '';
  }
  if (body.variants != null || !partial) {
    const variants = Array.isArray(body.variants) ? body.variants : [];
    if (variants.length === 0) errors.push('au moins une variante requise');
    if (variants.length > MAX_VARIANTS) errors.push('trop de variantes');
    const cleanVariants = variants.map((v) => {
      const label = clampStr(v && v.label, 80).trim() || 'Standard';
      let price = v && v.price;
      if (typeof price === 'string') price = price.replace(/[^\d]/g, '');
      price = Number(price);
      if (!isInt(price) || price < 0) errors.push('prix entier positif requis');
      return { label, price: isInt(price) && price >= 0 ? price : 0 };
    });
    out.variants = cleanVariants;
  }
  if (body.description != null) out.description = clampStr(body.description, MAX_DESC);
  if (body.photos != null) {
    const photos = Array.isArray(body.photos) ? body.photos : [];
    if (photos.length > MAX_IMG) errors.push('trop d’images');
    out.photos = photos.slice(0, MAX_IMG).map((p) => ({
      id: clampStr(p && p.id, 100),
      src: clampStr(p && p.src, 500),
      alt: clampStr(p && p.alt, 200),
    })).filter((p) => p.src);
  }
  if (body.optional != null) {
    const o = body.optional || {};
    const battery = o.batteryPct == null || o.batteryPct === '' ? null : Number(o.batteryPct);
    const stock = o.stockQty == null || o.stockQty === '' ? null : Number(o.stockQty);
    out.optional = {
      colors: Array.isArray(o.colors) ? o.colors.slice(0, 24).map((c) => clampStr(c, 60)) : (o.colors ? String(o.colors).split(',').map((c) => c.trim()).filter(Boolean).slice(0, 24) : []),
      ram: clampStr(o.ram, 60),
      batteryPct: battery != null && !Number.isNaN(battery) ? Math.max(0, Math.min(100, Math.round(battery))) : null,
      cosmetic: clampStr(o.cosmetic, 200),
      warranty: clampStr(o.warranty, 200),
      stockQty: stock != null && !Number.isNaN(stock) ? Math.max(0, Math.round(stock)) : null,
      unlock: clampStr(o.unlock, 200),
      boxContents: clampStr(o.boxContents, 400),
    };
  }
  if (body.visible != null) out.visible = !!body.visible;
  if (body.soldOut != null) out.soldOut = !!body.soldOut;
  if (body.isNew != null) out.isNew = !!body.isNew;
  if (body.featured != null) out.featured = !!body.featured;
  return { errors, out };
}

// ---------- public helpers ----------
function publicCatalog(catalog) {
  const cats = (catalog.categories || []).filter((c) => !c.hidden);
  const visibleProducts = (catalog.products || []).filter((p) => p.visible !== false);
  const usedCatIds = new Set(visibleProducts.map((p) => p.category));
  // catégories vides masquées côté public
  const publicCats = cats.filter((c) => usedCatIds.has(c.id) || c.id === 'troc').sort((a, b) => (a.order || 0) - (b.order || 0));
  return {
    settings: catalog.settings,
    categories: publicCats,
    products: visibleProducts,
    conditions: seed.CONDITIONS,
    types: seed.TYPES,
    version: catalog.version,
  };
}

// ---------- auth middleware ----------
async function requireAdmin(event) {
  if (!(await auth.isAuthenticated(event))) return err(401, 'non autorisé');
  if (!auth.hasCsrfHeader(event)) return err(403, 'en-tête anti-CSRF manquant');
  return null;
}

function parseBody(event) {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// ---------- routes ----------
exports.handler = async (event) => {
  const method = (event.httpMethod || 'GET').toUpperCase();
  let path = event.path || '';
  // Netlify passe le chemin complet ; normaliser
  path = path.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/';
  const segments = path.split('/').filter(Boolean);

  try {
    // ---------- public ----------
    if (method === 'GET' && segments[0] === 'catalog' && segments.length === 1) {
      const catalog = await store.loadCatalog();
      return json(200, publicCatalog(catalog));
    }

    if (method === 'GET' && segments[0] === 'img' && segments.length === 2) {
      const img = await store.getImage(segments[1]);
      if (!img) return err(404, 'image introuvable');
      return {
        statusCode: 200,
        headers: { 'Content-Type': img.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
        body: img.data.toString('base64'),
        isBase64Encoded: true,
      };
    }

    // ---------- auth ----------
    if (method === 'POST' && segments[0] === 'login' && segments.length === 1) {
      const ip = auth.clientIp(event);
      const status = await auth.rateLimitStatus(ip);
      if (status.blocked) {
        const mins = Math.ceil(status.retryAfterMs / 60000);
        return err(429, `Trop d'essais. Réessayez dans ${mins} minute(s).`);
      }
      const body = parseBody(event);
      if (!body || typeof body.password !== 'string') return err(400, 'mot de passe requis');
      const ok = await auth.checkPassword(body.password);
      if (!ok) {
        await auth.registerFailure(ip);
        // message clair après trop d'essais ratés
        const after = await auth.rateLimitStatus(ip);
        if (after.blocked) return err(429, `Trop d'essais. Bloqué 15 minutes. Réessayez plus tard.`);
        return err(401, 'Mot de passe incorrect.');
      }
      await auth.clearFailures(ip);
      const cookie = await auth.createSessionCookie();
      return json(200, { ok: true, mustChangeCode: !(await store.getStoredAdminHash()) }, { 'Set-Cookie': cookie });
    }

    if (method === 'POST' && segments[0] === 'logout' && segments.length === 1) {
      return json(200, { ok: true }, { 'Set-Cookie': auth.clearSessionCookie() });
    }

    // ---------- admin : routes d'écriture (session + CSRF) ----------
    if (segments[0] === 'products' && segments.length <= 2) {
      if (method === 'GET') {
        // admin liste : non exposé publiquement ; nécessite session
        const guard = await requireAdmin(event);
        if (guard) return guard;
        const catalog = await store.loadCatalog();
        return json(200, { products: catalog.products, categories: catalog.categories, version: catalog.version });
      }
      if (method === 'POST' || method === 'PUT' || method === 'DELETE') {
        const guard = await requireAdmin(event);
        if (guard) return guard;
        const body = parseBody(event);
        if (!body) return err(400, 'JSON invalide');

        if (method === 'DELETE') {
          const id = segments[1] || body.id;
          if (!id) return err(400, 'id requis');
          const res = await store.updateCatalog((c) => {
            const idx = c.products.findIndex((p) => p.id === id);
            if (idx === -1) return false;
            c.products.splice(idx, 1);
            return c;
          });
          if (!res.ok) return err(res.cancelled ? 404 : 409, res.cancelled ? 'produit introuvable' : 'conflit de version, réessayez');
          return json(200, { ok: true, version: res.catalog.version });
        }

        // validation contre les catégories existantes
        const catalogNow = await store.loadCatalog();
        const { errors, out } = validateProductInput(body, catalogNow.categories || [], { partial: method === 'PUT' });
        if (errors.length) return err(422, errors.join(' ; '));

        if (method === 'POST') {
          // création
          const baseId = slugify(body.id || out.name || 'produit');
          let id = baseId || 'produit';
          const existing = new Set((catalogNow.products || []).map((p) => p.id));
          let n = 1;
          while (existing.has(id)) id = `${baseId}-${++n}`;
          const now = new Date().toISOString();
          const product = Object.assign(
            { id, type: 'neuf', condition: '', description: '', photos: [], optional: { colors: [], ram: '', batteryPct: null, cosmetic: '', warranty: '', stockQty: null, unlock: '', boxContents: '' }, visible: true, soldOut: false, isNew: false, featured: false, createdAt: now, updatedAt: now },
            out,
            { id, updatedAt: now }
          );
          const res = await store.updateCatalog((c) => { c.products.push(product); return c; });
          if (!res.ok) return err(409, 'conflit de version, réessayez');
          return json(201, { ok: true, product, version: res.catalog.version });
        }

        // PUT : modification
        const id = segments[1] || body.id;
        if (!id) return err(400, 'id requis');
        const res = await store.updateCatalog((c) => {
          const idx = c.products.findIndex((p) => p.id === id);
          if (idx === -1) return false;
          c.products[idx] = Object.assign({}, c.products[idx], out, { id, updatedAt: new Date().toISOString() });
          return c;
        });
        if (!res.ok) return err(res.cancelled ? 404 : 409, res.cancelled ? 'produit introuvable' : 'conflit de version, réessayez');
        return json(200, { ok: true, version: res.catalog.version });
      }
    }

    // upload image admin
    if (method === 'POST' && segments[0] === 'upload' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const contentType = ((event.headers || {})['content-type'] || (event.headers || {})['Content-Type'] || '').split(';')[0].trim().toLowerCase();
      if (!config.ALLOWED_IMAGE_TYPES.includes(contentType)) return err(415, 'type image non supporté (JPEG/PNG/WebP)');
      const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64') : Buffer.from(event.body || '', 'binary');
      if (raw.length === 0) return err(400, 'image vide');
      if (raw.length > (config.MAX_IMAGE_BYTES || 1048576)) return err(413, 'image trop lourde (1 Mo max)');
      // vérification magique minimale
      if (!looksLikeImage(raw, contentType)) return err(415, 'contenu image invalide');
      const id = crypto.randomBytes(16).toString('hex');
      await store.putImage(id, raw, contentType);
      return json(201, { ok: true, id, src: `/api/img/${id}` });
    }

    // catégories admin
    if (method === 'PUT' && segments[0] === 'categories' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const body = parseBody(event);
      if (!body || !Array.isArray(body.categories)) return err(400, 'categories requises');
      const cats = body.categories.map((c, i) => ({
        id: slugify(c.id || c.name) || `categorie-${i + 1}`,
        name: clampStr(c.name, 120).trim() || `Catégorie ${i + 1}`,
        order: isInt(c.order) ? c.order : i,
        hidden: !!c.hidden,
      }));
      // ids uniques
      const ids = new Set();
      for (const c of cats) { let base = c.id; let k = c.id; let n = 1; while (ids.has(k)) k = `${base}-${++n}`; c.id = k; ids.add(k); }
      const res = await store.updateCatalog((c) => { c.categories = cats; return c; });
      if (!res.ok) return err(409, 'conflit de version, réessayez');
      return json(200, { ok: true, categories: cats, version: res.catalog.version });
    }

    // réglages admin
    if (method === 'PUT' && segments[0] === 'settings' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const body = parseBody(event);
      if (!body) return err(400, 'JSON invalide');
      const textKeys = ['name','slogan','logoUrl','whatsapp','whatsappDisplay','email','city','landmark','mapUrl','hours','deliveryZones','deliveryRates','payment','paymentMethods','guarantee','reassurance','trocRules','homeText','currency'];
      const boolKeys = ['showLandmark','showMap','showHours','showDeliveryRates','showPaymentMethods','showGuarantee'];
      const patch = {};
      for (const k of textKeys) if (body[k] != null) patch[k] = clampStr(body[k], ['homeText','trocRules','deliveryZones','deliveryRates','payment','paymentMethods','guarantee','reassurance','mapUrl'].includes(k) ? 4000 : 300);
      for (const k of boolKeys) if (body[k] != null) patch[k] = !!body[k];
      const res = await store.updateCatalog((c) => { c.settings = Object.assign({}, c.settings, patch); return c; });
      if (!res.ok) return err(409, 'conflit de version, réessayez');
      return json(200, { ok: true, settings: res.catalog.settings, version: res.catalog.version });
    }

    // changer le mot de passe admin
    if (method === 'POST' && segments[0] === 'change-code' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const body = parseBody(event);
      if (!body || typeof body.oldPassword !== 'string' || typeof body.newPassword !== 'string') return err(400, 'ancien et nouveau mot de passe requis');
      if (body.newPassword.length < 12) return err(422, 'nouveau mot de passe trop court (12 minimum)');
      const ok = await auth.checkPassword(body.oldPassword);
      if (!ok) return err(401, 'ancien mot de passe incorrect');
      const hash = auth.makeHash(body.newPassword);
      await store.setStoredAdminHash(hash);
      return json(200, { ok: true });
    }

    // sauvegarde / restauration
    if (method === 'GET' && segments[0] === 'export' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const catalog = await store.loadCatalog();
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="coulidiati-catalogue-backup.json"', 'Cache-Control': 'no-store' },
        body: JSON.stringify(catalog, null, 2),
      };
    }
    if (method === 'POST' && segments[0] === 'import' && segments.length === 1) {
      const guard = await requireAdmin(event);
      if (guard) return guard;
      const body = parseBody(event);
      const incoming = body && body.catalog ? body.catalog : body;
      if (!incoming || !Array.isArray(incoming.products) || !Array.isArray(incoming.categories) || !incoming.settings) return err(422, 'sauvegarde invalide');
      // validation légère produits
      const cats = incoming.categories;
      for (const p of incoming.products) {
        const { errors } = validateProductInput(p, cats, {});
        if (errors.length) return err(422, `produit ${p.id || ''} : ${errors.join(' ; ')}`);
      }
      const res = await store.updateCatalog((c) => {
        c.settings = Object.assign({}, seed.SETTINGS, incoming.settings);
        c.categories = incoming.categories;
        c.products = incoming.products;
        return c;
      });
      if (!res.ok) return err(409, 'conflit de version, réessayez');
      return json(200, { ok: true, version: res.catalog.version });
    }

    return err(404, 'route inconnue');
  } catch (e) {
    // ne pas exposer de stack trace / secret
    return err(500, 'erreur serveur');
  }
};

function looksLikeImage(buf, contentType) {
  if (buf.length < 12) return false;
  const b = buf;
  // JPEG FF D8 FF
  if (contentType === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  // PNG
  if (contentType === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  // WebP : RIFF....WEBP
  if (contentType === 'image/webp') return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  return false;
}
