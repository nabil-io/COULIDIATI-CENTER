// ============================================================
// COULIDIATI CENTER "” page produit partageable (/produit/:id)
// Renvoie une page HTML publique avec balises Open Graph
// (photo, nom, prix) pour l'aperÃ§u des liens partagÃ©s.
// XSS : aucun innerHTML avec du texte des donnÃ©es cÃ´tÃ© client ;
// ici, Ã©chappement HTML systÃ©matique.
// ============================================================

const store = require('./store');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(n) {
  return new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f|\u00a0/g, ' ') + ' FCFA';
}

exports.handler = async (event) => {
  const path = event.path || '';
  const m = path.match(/\/produit\/([^/?#]+)/);
  const id = m ? decodeURIComponent(m[1]) : '';
  const base = process.env.URL || '';

  try {
    const catalog = await store.loadCatalog();
    const settings = catalog.settings || {};
    const product = (catalog.products || []).find((p) => p.id === id && p.visible !== false);

    if (!product) {
      return {
        statusCode: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: shell(settings, {
          title: 'Produit introuvable · COULIDIATI CENTER',
          desc: 'Ce produit n’est plus disponible.',
          url: `${base}/produit/${esc(id)}`,
          image: `${base}/assets/brand/logo.png`,
          body: '<main class="wrap"><h1>Produit introuvable</h1><p>Ce produit n’est plus disponible.</p><p><a class="btn" href="/">Voir le catalogue</a></p></main>',
        }),
      };
    }

    const variant = (product.variants && product.variants[0]) || { label: '', price: 0 };
    const minPrice = Math.min.apply(null, (product.variants || [{ price: 0 }]).map((v) => v.price));
    const photo = (product.photos && product.photos[0]) || null;
    const image = photo ? (photo.src.startsWith('http') ? photo.src : base + photo.src) : `${base}/assets/brand/logo.png`;
    const title = `${product.name} · COULIDIATI CENTER`;
    const priceText = `${formatPrice(minPrice)}${product.variants && product.variants.length > 1 ? ' et plus' : ''}`;
    const typeTxt = (product.type === 'usa' || product.state === 'venu-usa') ? 'Venu USA' : 'Neuf scellé';
    const condMap = { 'neuf-scelle':'Neuf scellé','comme-neuf':'Comme neuf','tres-bon':'Très bon état','bon':'Bon état' };
    const condTxt = condMap[product.condition] || (typeTxt === 'Venu USA' ? 'Venu USA' : stateLabel(product.state));
    const desc = `${product.name} – ${priceText}. ${condTxt}. COULIDIATI CENTER à Parakou. Livraison Bénin et Burkina Faso. Commandez sur WhatsApp.`;
    const url = `${base}/produit/${encodeURIComponent(product.id)}`;

    // donnÃ©es produit embarquÃ©es (Ã©chappÃ©es) pour hydratation client
    const dataJson = JSON.stringify({
      id: product.id,
      name: product.name,
      state: product.state,
      type: product.type || '',
      condition: product.condition || '',
      variants: product.variants || [],
      description: product.description || '',
      photos: product.photos || [],
      optional: product.optional || {},
      soldOut: !!product.soldOut,
      featured: !!product.featured,
      category: product.category,
    }).replace(/</g, '\\u003c');

    const whatsapp = (settings.whatsapp || '2290163820954').replace(/[^\d]/g, '');

    const bodyHtml = `
<main class="wrap product-page">
  <nav class="crumbs" aria-label="Fil d'Ariane"><a href="/">Accueil</a> <span aria-hidden="true">/</span> <a href="/#catalogue">Catalogue</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(product.name)}</span></nav>
  <article class="product" id="product-root">
    <div class="gallery" id="gallery" aria-label="Galerie photos"></div>
    <div class="product-info">
      <div class="badges">
        <span class="badge ${typeTxt === 'Venu USA' ? 'badge-usa' : 'badge-neuf'}">${esc(typeTxt)}</span>
        ${product.soldOut ? '<span class="badge badge-out">Épuisé</span>' : '<span class="badge" style="background:#EAF7F1;color:#166534">Disponible</span>'}
      </div>
      <h1>${esc(product.name)}</h1>
      <p class="product-state">${esc(condTxt)}${(product.optional && product.optional.batteryPct != null && product.optional.batteryPct !== '' && typeTxt === 'Venu USA') ? ' · Batterie ' + esc(String(product.optional.batteryPct)) + ' %' : ''}</p>
      <p class="variant-label">Stockage</p>
      <div class="variants" id="variants" role="group" aria-label="Choix du stockage"></div>
      <p class="price" id="price">${esc(priceText)}</p>
      <div class="product-actions">
        <a id="order" class="btn btn-whatsapp btn-block ${product.soldOut ? 'is-disabled' : ''}" ${product.soldOut ? 'aria-disabled="true"' : ''} href="#" rel="noopener">Commander sur WhatsApp</a>
        <a id="troc-link" class="btn btn-ghost btn-block" href="/troc/">Proposer un troc pour ce téléphone</a>
        <button type="button" id="share" class="btn btn-ghost btn-block">Partager ce produit</button>
      </div>
      <dl class="specs" id="specs"></dl>
      ${product.description ? `<div class="product-desc"><h2>Description</h2><p>${esc(product.description)}</p></div>` : ''}
    </div>
  </article>
  <section class="similar" aria-labelledby="sim-title">
    <h2 id="sim-title">Produits similaires</h2>
    <div class="grid" id="similar-grid"></div>
  </section>
</main>
<div class="order-sticky">
  <a id="order-sticky" class="btn btn-whatsapp btn-block ${product.soldOut ? 'is-disabled' : ''}" ${product.soldOut ? 'aria-disabled="true"' : ''} href="#" rel="noopener">Commander sur WhatsApp</a>
</div>
<script type="application/json" id="product-data">${dataJson}</script>
<script src="/assets/js/format.js" defer></script>
<script src="/assets/js/product.js" defer></script>
`;

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
      body: shell(settings, { title, desc, url, image, body: bodyHtml, whatsapp, shareUrl: url }),
    };
  } catch (e) {
    return { statusCode: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'erreur serveur' };
  }
};

function stateLabel(state) {
  return ({ 'neuf-scelle': 'Neuf scellÃ©', 'venu-usa': 'Venu USA', 'occasion-locale': 'Occasion locale', autre: 'Autre' })[state] || 'Autre';
}

function shell(settings, o) {
  const name = esc(settings.name || 'COULIDIATI CENTER');
  const city = esc(settings.city || 'Parakou (Bénin)');
  const wa = esc((settings.whatsapp || '2290163820954').replace(/[^\d]/g, ''));
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${esc(o.url)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="${name}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${esc(o.url)}">
<meta property="og:image" content="${esc(o.image)}">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="${esc(o.image)}">
<link rel="icon" href="/assets/brand/favicon.ico">
<link rel="icon" type="image/svg+xml" href="/assets/brand/favicon.svg">
<link rel="stylesheet" href="/assets/css/site.css">
<script type="application/ld+json">${jsonLd(settings, o)}</script>
</head>
<body class="has-sticky-order">
<a class="skip-link" href="#product-root">Aller au produit</a>
<header class="header" id="header">
  <a class="brand" href="/" aria-label="${name} — accueil">
    <img class="brand-logo" src="${esc(settings.logoUrl || '/assets/brand/logo.svg')}" alt="" width="40" height="40">
    <span class="brand-name">${name}</span>
  </a>
  <nav class="nav nav-static" aria-label="Navigation principale">
    <a class="nav-link" href="/#catalogue">Catalogue</a>
    <a class="nav-link" href="/troc/">Troc</a>
    <a class="nav-link" href="/#contact">Contact</a>
    <a class="btn btn-whatsapp header-wa" href="https://wa.me/${wa}" rel="noopener">WhatsApp</a>
  </nav>
</header>
${o.body}
<footer class="footer"><div class="wrap footer-bottom"><p>${name} · ${city} · <a href="https://wa.me/${wa}" rel="noopener">WhatsApp</a></p></div></footer>
<a class="fab-wa" href="https://wa.me/${wa}" aria-label="Discuter sur WhatsApp" rel="noopener">
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2Zm5.5 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.2-.7-2.7-1.1-4.4-3.9-4.5-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.5c-.1.2-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1.1.9 2 1.2 2.3 1.3.2.1.4.1.5-.1l.7-.9c.2-.2.3-.2.5-.1l1.8.9c.3.1.4.2.4.3 0 .1 0 .5-.2 1Z"/></svg>
</a>
</body>
</html>`;
}

function jsonLd(settings, o) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: o.title,
    url: o.url,
    inLanguage: 'fr',
    isPartOf: { '@type': 'WebSite', name: settings.name || 'COULIDIATI CENTER', url: process.env.URL || '' },
  };
  return JSON.stringify(ld).replace(/</g, '\\u003c');
}
