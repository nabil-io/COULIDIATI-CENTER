/* COULIDIATI CENTER — page d'accueil : catalogue, filtres, recherche, tri */
(function () {
  'use strict';
  var CC = window.CC;

  var state = { catalog: null, category: '', brand: '', budget: '', sort: 'default', query: '' };

  var grid = document.getElementById('catalog-grid');
  var statusEl = document.getElementById('catalog-status');
  var countEl = document.getElementById('result-count');
  var pillsEl = document.getElementById('category-pills');
  var brandEl = document.getElementById('brand-filter');
  var budgetEl = document.getElementById('budget-filter');
  var sortEl = document.getElementById('sort');
  var searchEl = document.getElementById('search');

  function skeletons(n) {
    CC.clear(grid);
    for (var i = 0; i < n; i++) grid.appendChild(CC.el('div', { class: 'skeleton skel-card' }));
  }

  function brandOf(name) {
    var n = (name || '').toLowerCase();
    if (n.indexOf('samsung') === 0 || n.indexOf('galaxy') >= 0) return 'Samsung';
    if (n.indexOf('iphone') === 0 || n.indexOf('apple') === 0) return 'Apple';
    return 'Autre';
  }

  function minPrice(p) { return Math.min.apply(null, (p.variants || [{ price: 0 }]).map(function (v) { return v.price; })); }

  function badgeFor(p) {
    var badges = [];
    if (p.state === 'neuf-scelle') badges.push(CC.el('span', { class: 'badge badge-neuf', text: 'Neuf scellé' }));
    if (p.state === 'venu-usa') badges.push(CC.el('span', { class: 'badge badge-usa', text: 'Venu USA' }));
    if (p.state === 'occasion-locale') badges.push(CC.el('span', { class: 'badge badge-occasion', text: 'Occasion locale' }));
    if (p.isNew) badges.push(CC.el('span', { class: 'badge badge-new', text: 'Nouvel arrivage' }));
    if (p.soldOut) badges.push(CC.el('span', { class: 'badge badge-out', text: 'Épuisé' }));
    return badges;
  }

  function card(p) {
    var img = CC.el('img', { alt: p.name, loading: 'lazy', width: 600, height: 600 });
    img.src = (p.photos && p.photos[0] && p.photos[0].src) || '/assets/brand/logo.svg';
    if (p.photos && p.photos[0] && p.photos[0].alt) img.alt = p.photos[0].alt;
    var variantTxt = (p.variants || []).length > 1 ? (p.variants.length + ' variantes') : ((p.variants && p.variants[0] && p.variants[0].label) || '');
    var link = CC.el('a', { class: 'card', href: '/produit/' + encodeURIComponent(p.id) }, [
      CC.el('div', { class: 'card-media' }, [img]),
      CC.el('div', { class: 'card-body' }, [
        CC.el('div', { class: 'badges' }, badgeFor(p)),
        CC.el('span', { class: 'card-name', text: p.name }),
        variantTxt ? CC.el('span', { class: 'card-variant', text: variantTxt }) : null,
        CC.el('span', { class: 'card-price', text: CC.formatPrice(minPrice(p)) + ((p.variants || []).length > 1 ? ' et plus' : '') })
      ])
    ]);
    link.classList.add('reveal');
    return link;
  }

  function applyFilters(products) {
    var q = state.query.trim().toLowerCase();
    var out = products.filter(function (p) { return p.visible !== false; });
    if (state.category) out = out.filter(function (p) { return p.category === state.category; });
    if (state.brand) out = out.filter(function (p) { return brandOf(p.name) === state.brand; });
    if (state.budget) {
      var parts = state.budget.split('-').map(Number);
      out = out.filter(function (p) { var pr = minPrice(p); return pr >= parts[0] && pr < parts[1]; });
    }
    if (q) out = out.filter(function (p) { return (p.name + ' ' + (p.description || '') + ' ' + (p.variants || []).map(function (v) { return v.label; }).join(' ')).toLowerCase().indexOf(q) !== -1; });
    if (state.sort === 'price-asc') out.sort(function (a, b) { return minPrice(a) - minPrice(b); });
    else if (state.sort === 'price-desc') out.sort(function (a, b) { return minPrice(b) - minPrice(a); });
    else if (state.sort === 'name') out.sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); });
    return out;
  }

  function renderCatalog() {
    if (!state.catalog) return;
    var products = state.catalog.products || [];
    var filtered = applyFilters(products);
    CC.clear(grid);
    CC.clear(statusEl);
    countEl.textContent = filtered.length + (filtered.length > 1 ? ' produits trouvés' : ' produit trouvé');
    if (filtered.length === 0) {
      var empty = CC.el('div', { class: 'empty' }, [
        CC.el('h3', { text: 'Aucun produit trouvé' }),
        CC.el('p', { text: 'Essayez une autre recherche, une autre catégorie ou un autre budget.' })
      ]);
      statusEl.appendChild(empty);
      // on garde la grille vide
      return;
    }
    filtered.forEach(function (p) { grid.appendChild(card(p)); });
    observeReveal();
  }

  function renderPills() {
    var cats = (state.catalog.categories || []).filter(function (c) { return !c.hidden; });
    var products = state.catalog.products || [];
    var used = {};
    products.forEach(function (p) { if (p.visible !== false) used[p.category] = true; });
    cats = cats.filter(function (c) { return used[c.id]; }); // catégories vides masquées
    CC.clear(pillsEl);
    var all = CC.el('button', { class: 'pill', type: 'button', text: 'Toutes', 'aria-pressed': state.category === '' ? 'true' : 'false' });
    all.addEventListener('click', function () { state.category = ''; syncPills(); renderCatalog(); });
    pillsEl.appendChild(all);
    cats.forEach(function (c) {
      var b = CC.el('button', { class: 'pill', type: 'button', text: c.name, 'aria-pressed': state.category === c.id ? 'true' : 'false' });
      b.addEventListener('click', function () { state.category = c.id; syncPills(); renderCatalog(); });
      pillsEl.appendChild(b);
    });
  }
  function syncPills() { renderPills(); }

  function renderBrands() {
    var brands = {};
    (state.catalog.products || []).forEach(function (p) { if (p.visible !== false) brands[brandOf(p.name)] = true; });
    var keys = Object.keys(brands).sort();
    while (brandEl.options.length > 1) brandEl.remove(1);
    keys.forEach(function (b) { brandEl.appendChild(CC.el('option', { value: b, text: b })); });
  }

  function renderNew() {
    var items = (state.catalog.products || []).filter(function (p) { return p.visible !== false && p.isNew && !p.soldOut; });
    var sec = document.getElementById('nouveaux');
    var ng = document.getElementById('new-grid');
    CC.clear(ng);
    if (items.length === 0) { sec.hidden = true; return; }
    sec.hidden = false;
    items.slice(0, 8).forEach(function (p) { ng.appendChild(card(p)); });
    observeReveal();
  }

  function applySettings(s) {
    if (!s) return;
    setText('hero-title', s.slogan || 'Vos téléphones, neufs ou venus USA, au meilleur prix');
    setText('hero-text', s.homeText || '');
    setText('info-city', s.city || 'Parakou (Bénin)');
    setText('info-delivery', s.deliveryZones || '');
    setText('info-delivery-rates', s.deliveryRates || '');
    setText('f-name', s.name || 'COULIDIATI CENTER');
    setText('f-slogan', s.slogan || '');
    setText('f-email', s.email || '');
    var wa = String(s.whatsapp || '2290163820954').replace(/[^\d]/g, '');
    var waHref = 'https://wa.me/' + wa;
    ['header-wa', 'fab-wa', 'f-wa'].forEach(function (id) { var e = document.getElementById(id); if (e) e.href = waHref; });
    var waInfo = document.getElementById('info-wa'); if (waInfo) { waInfo.href = waHref; waInfo.textContent = s.whatsappDisplay || ('+' + wa); }
    var email = document.getElementById('info-email'); if (email && s.email) { email.textContent = s.email; email.href = 'mailto:' + s.email; }
    var pay = document.getElementById('info-payment');
    if (pay) { if (s.payment && s.payment.trim()) { pay.textContent = 'Paiement : ' + s.payment; pay.hidden = false; } else { pay.hidden = true; } }
    if (s.logoUrl) { var logo = document.querySelector('.brand-logo'); if (logo) logo.src = s.logoUrl; var hl = document.getElementById('hero-logo'); if (hl) hl.src = s.logoUrl; }
    if (s.name) { var bn = document.querySelector('.brand-name'); if (bn) bn.textContent = s.name; }
  }
  function setText(id, txt) { var e = document.getElementById(id); if (e) e.textContent = txt; }

  // apparition au défilement (respecte prefers-reduced-motion)
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var io = null;
  function observeReveal() {
    if (reduceMotion) { Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (n) { n.classList.add('in'); }); return; }
    if (!io) io = new IntersectionObserver(function (entries) { entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { threshold: 0.08 });
    Array.prototype.forEach.call(document.querySelectorAll('.reveal:not(.in)'), function (n) { io.observe(n); });
  }

  function load() {
    skeletons(8);
    grid.setAttribute('aria-busy', 'true');
    fetch('/api/catalog', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (data) {
        state.catalog = data;
        grid.setAttribute('aria-busy', 'false');
        applySettings(data.settings);
        renderPills();
        renderBrands();
        renderNew();
        renderCatalog();
      })
      .catch(function () {
        grid.setAttribute('aria-busy', 'false');
        CC.clear(grid);
        countEl.textContent = '';
        var msg = CC.el('div', { class: 'empty' }, [
          CC.el('h3', { text: 'Catalogue indisponible' }),
          CC.el('p', { text: 'Le catalogue ne peut pas être chargé pour le moment. Réessayez dans un instant.' }),
          CC.el('button', { class: 'btn btn-primary', type: 'button', text: 'Réessayer' })
        ]);
        msg.querySelector('button').addEventListener('click', load);
        CC.clear(statusEl); statusEl.appendChild(msg);
      });
  }

  if (searchEl) searchEl.addEventListener('input', function () { state.query = searchEl.value; renderCatalog(); });
  if (brandEl) brandEl.addEventListener('change', function () { state.brand = brandEl.value; renderCatalog(); });
  if (budgetEl) budgetEl.addEventListener('change', function () { state.budget = budgetEl.value; renderCatalog(); });
  if (sortEl) sortEl.addEventListener('change', function () { state.sort = sortEl.value; renderCatalog(); });

  // ================= repérage + finitions =================
  // barre de progression scroll + header + retour haut
  var bar = document.getElementById('scroll-bar');
  var header = document.getElementById('header');
  var backTop = document.getElementById('back-top');
  function onScroll() {
    var doc = document.documentElement;
    var max = (doc.scrollHeight - doc.clientHeight) || 1;
    var pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
    if (bar) bar.style.width = pct + '%';
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
    if (backTop) backTop.classList.toggle('show', window.scrollY > 500);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  if (backTop) backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });

  // menu mobile
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('nav');
  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); } });
  }

  // scroll-spy : surligner la section courante (repérage sans changer la structure)
  var spyLinks = Array.prototype.slice.call(document.querySelectorAll('[data-spy]'));
  function updateSpy() {
    var pos = window.scrollY + 130;
    var current = null;
    spyLinks.forEach(function (a) { var sec = document.getElementById(a.getAttribute('data-spy')); if (sec && sec.offsetTop <= pos) current = a; });
    spyLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
    if (window.scrollY >= 120 && current) current.setAttribute('aria-current', 'true');
  }
  window.addEventListener('scroll', updateSpy, { passive: true });
  updateSpy();

  load();
})();
