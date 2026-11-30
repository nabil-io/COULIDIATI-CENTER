/* COULIDIATI CENTER — accueil : catalogue, filtres, recherche, tri, sections */
(function () {
  'use strict';
  var CC = window.CC;

  var state = { catalog: null, brand: '', type: '', budget: '', storage: '', condition: '', sort: 'default', query: '' };

  var grid = document.getElementById('catalog-grid');
  var statusEl = document.getElementById('catalog-status');
  var countEl = document.getElementById('result-count');
  var brandEl = document.getElementById('brand-filter');
  var typeEl = document.getElementById('type-filter');
  var budgetEl = document.getElementById('budget-filter');
  var storageEl = document.getElementById('storage-filter');
  var conditionEl = document.getElementById('condition-filter');
  var sortEl = document.getElementById('sort');
  var searchEl = document.getElementById('search');
  var featuredGrid = document.getElementById('featured-grid');

  function brandOf(name) {
    var n = (name || '').toLowerCase();
    if (n.indexOf('samsung') === 0 || n.indexOf('galaxy') >= 0) return 'Samsung';
    if (n.indexOf('iphone') === 0 || n.indexOf('apple') === 0) return 'Apple';
    return 'Autre';
  }
  function minPrice(p) { return Math.min.apply(null, (p.variants || [{ price: 0 }]).map(function (v) { return v.price; })); }
  function maxPrice(p) { return Math.max.apply(null, (p.variants || [{ price: 0 }]).map(function (v) { return v.price; })); }
  function typeOf(p) { return CC.typeOf ? CC.typeOf(p) : (p.category === 'venus-usa' || p.state === 'venu-usa' ? 'usa' : 'neuf'); }

  function badgeFor(p) {
    var badges = [];
    var t = typeOf(p);
    badges.push(CC.el('span', { class: 'badge ' + (t === 'usa' ? 'badge-usa' : 'badge-neuf'), text: t === 'usa' ? 'Venu USA' : 'Neuf scellé' }));
    if (p.isNew) badges.push(CC.el('span', { class: 'badge badge-new', text: 'Nouveau' }));
    if (p.soldOut) badges.push(CC.el('span', { class: 'badge badge-out', text: 'Épuisé' }));
    else if (p.optional && p.optional.stockQty === 1) badges.push(CC.el('span', { class: 'badge badge-low', text: 'Plus que 1' }));
    return badges;
  }

  function waHref(p) {
    var settings = (state.catalog && state.catalog.settings) || {};
    var v = (p.variants && p.variants[0]) || { label: '', price: 0 };
    return CC.whatsappOrderUrl(settings, p, v);
  }

  function card(p) {
    var img = CC.el('img', { alt: (p.photos && p.photos[0] && p.photos[0].alt) || p.name, loading: 'lazy', width: 600, height: 600, decoding: 'async' });
    img.src = (p.photos && p.photos[0] && p.photos[0].src) || '/assets/brand/logo.svg';
    var t = typeOf(p);
    var cond = CC.displayCondition ? CC.displayCondition(p) : CC.stateLabel(p.state);
    var variants = p.variants || [];
    var storageTxt = variants.length > 1 ? variants.map(function (v) { return v.label; }).join(' / ') : ((variants[0] && variants[0].label) || '');
    var min = minPrice(p); var max = maxPrice(p);
    var priceText = CC.formatPrice(min) + (max > min ? ' et plus' : '');
    var battery = (t === 'usa' && p.optional && p.optional.batteryPct != null && p.optional.batteryPct !== '') ? ('Batterie ' + p.optional.batteryPct + ' %') : '';

    var metaParts = [storageTxt, cond, battery].filter(Boolean);
    var meta = CC.el('p', { class: 'card-meta', text: metaParts.join(' · ') });

    var waBtn = CC.el('a', {
      class: 'btn btn-whatsapp btn-sm card-wa' + (p.soldOut ? ' is-disabled' : ''),
      href: p.soldOut ? '#' : waHref(p),
      text: p.soldOut ? 'Indisponible' : 'Commander sur WhatsApp',
      rel: 'noopener',
      'aria-label': (p.soldOut ? 'Indisponible : ' : 'Commander sur WhatsApp : ') + p.name
    });
    if (p.soldOut) waBtn.setAttribute('aria-disabled', 'true');
    waBtn.addEventListener('click', function (e) { e.stopPropagation(); if (p.soldOut) e.preventDefault(); });

    var bodyChildren = [
      CC.el('div', { class: 'badges' }, badgeFor(p)),
      CC.el('h3', { class: 'card-name', text: p.name }),
      meta,
      CC.el('p', { class: 'card-price', text: priceText }),
      CC.el('p', { class: 'card-availability ' + (p.soldOut ? 'is-out' : 'is-ok'), text: p.soldOut ? 'Épuisé' : (p.optional && p.optional.stockQty === 1 ? 'Plus que 1 disponible' : 'Disponible') }),
      waBtn
    ];

    var inner = CC.el('div', { class: 'card' + (p.soldOut ? ' is-soldout' : '') }, [
      CC.el('a', { class: 'card-media-link', href: '/produit/' + encodeURIComponent(p.id), 'aria-label': 'Voir ' + p.name }, [
        CC.el('div', { class: 'card-media' }, [img])
      ]),
      CC.el('div', { class: 'card-body' }, bodyChildren)
    ]);
    inner.classList.add('reveal');
    return inner;
  }

  function applyFilters(products) {
    var q = state.query.trim().toLowerCase();
    var out = products.filter(function (p) { return p.visible !== false; });
    if (state.brand) out = out.filter(function (p) { return brandOf(p.name) === state.brand; });
    if (state.type) out = out.filter(function (p) { return typeOf(p) === state.type; });
    if (state.budget) {
      var parts = state.budget.split('-').map(Number);
      out = out.filter(function (p) { var pr = minPrice(p); return pr >= parts[0] && pr < parts[1]; });
    }
    if (state.storage) out = out.filter(function (p) { return (p.variants || []).some(function (v) { return (v.label || '').toLowerCase().indexOf(state.storage.toLowerCase()) !== -1; }); });
    if (state.condition) out = out.filter(function (p) { return (p.condition || '') === state.condition; });
    if (q) out = out.filter(function (p) { return (p.name + ' ' + (p.description || '') + ' ' + (p.variants || []).map(function (v) { return v.label; }).join(' ')).toLowerCase().indexOf(q) !== -1; });
    if (state.sort === 'price-asc') out.sort(function (a, b) { return minPrice(a) - minPrice(b); });
    else if (state.sort === 'price-desc') out.sort(function (a, b) { return minPrice(b) - minPrice(a); });
    else if (state.sort === 'new') out.sort(function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || ''); });
    return out;
  }

  function renderCatalog() {
    if (!state.catalog) return;
    var products = state.catalog.products || [];
    var filtered = applyFilters(products);
    CC.clear(grid); CC.clear(statusEl);
    countEl.textContent = filtered.length + (filtered.length > 1 ? ' téléphones trouvés' : ' téléphone trouvé');
    if (filtered.length === 0) {
      var wa = 'https://wa.me/' + String(((state.catalog.settings || {}).whatsapp) || '2290163820954').replace(/[^\d]/g, '');
      var msg = 'Bonjour COULIDIATI CENTER 👋 Je cherche un téléphone qui n\'est pas dans le catalogue. Pouvez-vous m\'aider ?';
      var empty = CC.el('div', { class: 'empty' }, [
        CC.el('h3', { text: 'Aucun téléphone trouvé' }),
        CC.el('p', { text: 'Essayez d\'élargir votre recherche ou vos filtres. On peut aussi vous aider à trouver le modèle qu\'il vous faut.' }),
        CC.el('a', { class: 'btn btn-whatsapp', href: wa + '?text=' + encodeURIComponent(msg), rel: 'noopener', text: 'Nous écrire sur WhatsApp' })
      ]);
      statusEl.appendChild(empty);
      return;
    }
    filtered.forEach(function (p) { grid.appendChild(card(p)); });
    observeReveal();
  }

  function renderFeatured() {
    if (!featuredGrid || !state.catalog) return;
    var items = (state.catalog.products || []).filter(function (p) { return p.visible !== false && p.featured && !p.soldOut; });
    if (!items.length) items = (state.catalog.products || []).filter(function (p) { return p.visible !== false && !p.soldOut; }).slice(0, 4);
    CC.clear(featuredGrid);
    items.slice(0, 4).forEach(function (p) { featuredGrid.appendChild(card(p)); });
    observeReveal();
  }

  function renderBrands() {
    var brands = {};
    (state.catalog.products || []).forEach(function (p) { if (p.visible !== false) brands[brandOf(p.name)] = true; });
    var keys = Object.keys(brands).sort();
    if (!brandEl) return;
    while (brandEl.options.length > 1) brandEl.remove(1);
    keys.forEach(function (b) { brandEl.appendChild(CC.el('option', { value: b, text: b })); });
  }

  function renderStorages() {
    if (!storageEl) return;
    var storages = {};
    (state.catalog.products || []).forEach(function (p) {
      if (p.visible === false) return;
      (p.variants || []).forEach(function (v) { var l = (v.label || '').trim(); if (l && l.toLowerCase() !== 'à renseigner') storages[l] = true; });
    });
    var keys = Object.keys(storages).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
    while (storageEl.options.length > 1) storageEl.remove(1);
    keys.forEach(function (s) { storageEl.appendChild(CC.el('option', { value: s, text: s })); });
  }

  function applySettings(s) {
    if (!s) return;
    var wa = String(s.whatsapp || '2290163820954').replace(/[^\d]/g, '');
    var waHref = 'https://wa.me/' + wa;
    var waDisplay = s.whatsappDisplay || ('+' + wa);
    var heroText = document.getElementById('hero-text'); if (heroText && s.homeText) heroText.textContent = s.homeText;

    ['header-wa', 'fab-wa', 'f-wa', 'contact-wa-btn'].forEach(function (id) { var e = document.getElementById(id); if (e) e.href = waHref; });
    var waInfo = document.getElementById('info-wa'); if (waInfo) { waInfo.href = waHref; waInfo.textContent = waDisplay; }
    var fWa = document.getElementById('f-wa'); if (fWa) fWa.textContent = waDisplay;

    var email = s.email || 'Coulidiatisalmon6@gmail.com';
    var emailEl = document.getElementById('info-email'); if (emailEl) { emailEl.textContent = email; emailEl.href = 'mailto:' + email; }
    var fEmail = document.getElementById('f-email'); if (fEmail) fEmail.textContent = email;
    var fEmailLink = document.getElementById('f-email-link'); if (fEmailLink) fEmailLink.href = 'mailto:' + email;

    setText('info-city', s.city || 'Parakou (Bénin)');
    setText('f-city', s.city || 'Parakou (Bénin)');
    // repère / carte
    var showLandmark = s.showLandmark !== false;
    var landmark = s.landmark || 'Parakou, Bénin (adresse précise communiquée sur WhatsApp)';
    setText('info-landmark', landmark);
    setText('f-landmark', landmark);
    var landmarkRow = document.getElementById('info-landmark-row'); if (landmarkRow) landmarkRow.hidden = !showLandmark;
    var fLandmark = document.getElementById('f-landmark'); if (fLandmark) fLandmark.hidden = !showLandmark;
    var mapUrl = (s.mapUrl || '').trim();
    var showMap = !!s.showMap && /^https?:\/\//i.test(mapUrl);
    var mapRow = document.getElementById('info-map-row'); if (mapRow) mapRow.hidden = !showMap;
    var fMapRow = document.getElementById('f-map-row'); if (fMapRow) fMapRow.hidden = !showMap;
    var mapLink = document.getElementById('info-map-link'); if (mapLink) mapLink.href = showMap ? mapUrl : '#';
    var fMapLink = document.getElementById('f-map-link'); if (fMapLink) fMapLink.href = showMap ? mapUrl : '#';

    // horaires
    var showHours = s.showHours !== false;
    var hours = s.hours || 'Lundi – Samedi : 8h00 – 20h00 · Dimanche : 8h00 – 12h00';
    setText('info-hours', hours);
    setText('f-hours', hours);
    var hoursRow = document.getElementById('info-hours-row'); if (hoursRow) hoursRow.hidden = !showHours;
    var fHours = document.getElementById('f-hours'); if (fHours) fHours.hidden = !showHours;

    setText('info-delivery', s.deliveryZones || 'Livraison partout au Bénin et au Burkina Faso.');
    var rates = s.deliveryRates || '';
    var showRates = !!s.showDeliveryRates && !!rates.trim();
    var ratesEl = document.getElementById('info-delivery-rates'); if (ratesEl) { ratesEl.textContent = rates; ratesEl.hidden = !showRates; }
    setText('faq-delivery-rates', showRates ? ('Tarifs : ' + rates) : '');

    // paiement
    var showPay = s.showPaymentMethods !== false;
    var pay = s.paymentMethods || s.payment || 'Mobile Money et espèces (à confirmer sur WhatsApp selon votre commande).';
    var payRow = document.getElementById('info-payment-row'); if (payRow) payRow.hidden = !showPay;
    setText('info-payment-text', pay);
    var faqPayItem = document.getElementById('faq-payment-item'); if (faqPayItem) faqPayItem.hidden = !showPay;
    setText('faq-payment', pay + '. La commande se fait via WhatsApp, pas de paiement en ligne sur le site.');
    var payWrap = document.getElementById('reassurance-payment'); if (payWrap) payWrap.hidden = !showPay;

    // garantie
    var showGuar = s.showGuarantee !== false;
    var guar = s.guarantee || 'Téléphones vérifiés avant remise. Garantie vendeur selon le modèle — les conditions exactes vous sont confirmées sur WhatsApp avant l’achat.';
    setText('faq-guarantee', guar + ' Vous pouvez aussi nous demander les détails sur WhatsApp avant de commander.');
    var faqGuarItem = document.getElementById('faq-guarantee-item'); if (faqGuarItem) faqGuarItem.hidden = !showGuar;
    var guarWrap = document.getElementById('reassurance-guarantee'); if (guarWrap) guarWrap.hidden = !showGuar;

    setText('f-name', s.name || 'COULIDIATI CENTER');
    setText('f-slogan', s.slogan || '');
    if (s.logoUrl) { var logo = document.querySelector('.brand-logo'); if (logo) logo.src = s.logoUrl; var hl = document.getElementById('hero-logo'); if (hl) hl.src = s.logoUrl; }
    var bn = document.querySelector('.brand-name'); if (bn && s.name) bn.textContent = s.name;
    var fy = document.getElementById('f-year'); if (fy) fy.textContent = String(new Date().getFullYear());
  }
  function setText(id, txt) { var e = document.getElementById(id); if (e && txt != null) e.textContent = txt; }

  // reveal on scroll
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var io = null;
  function observeReveal() {
    var els = document.querySelectorAll('.reveal:not(.in)');
    if (reduceMotion) { Array.prototype.forEach.call(els, function (n) { n.classList.add('in'); }); return; }
    if (!io) io = new IntersectionObserver(function (entries) { entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { threshold: 0.08 });
    Array.prototype.forEach.call(els, function (n) { io.observe(n); });
  }

  function load() {
    if (grid) grid.setAttribute('aria-busy', 'true');
    fetch('/api/catalog', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (data) {
        state.catalog = data;
        if (grid) grid.setAttribute('aria-busy', 'false');
        applySettings(data.settings);
        renderBrands();
        renderStorages();
        renderFeatured();
        renderCatalog();
      })
      .catch(function () {
        if (grid) grid.setAttribute('aria-busy', 'false');
        if (grid) CC.clear(grid);
        if (countEl) countEl.textContent = '';
        var msg = CC.el('div', { class: 'empty' }, [
          CC.el('h3', { text: 'Catalogue momentanément indisponible' }),
          CC.el('p', { text: 'Nous n\'arrivons pas à charger les téléphones pour le moment. Réessayez dans un instant ou écrivez-nous sur WhatsApp.' }),
          CC.el('button', { class: 'btn btn-primary', type: 'button', text: 'Réessayer' })
        ]);
        msg.querySelector('button').addEventListener('click', load);
        if (statusEl) { CC.clear(statusEl); statusEl.appendChild(msg); }
        if (featuredGrid) { CC.clear(featuredGrid); featuredGrid.appendChild(CC.el('p', { class: 'muted-note', text: 'Offres indisponibles pour le moment.' })); }
      });
  }

  // events
  if (searchEl) searchEl.addEventListener('input', function () { state.query = searchEl.value; renderCatalog(); });
  if (brandEl) brandEl.addEventListener('change', function () { state.brand = brandEl.value; renderCatalog(); });
  if (typeEl) typeEl.addEventListener('change', function () { state.type = typeEl.value; renderCatalog(); });
  if (budgetEl) budgetEl.addEventListener('change', function () { state.budget = budgetEl.value; renderCatalog(); });
  if (storageEl) storageEl.addEventListener('change', function () { state.storage = storageEl.value; renderCatalog(); });
  if (conditionEl) conditionEl.addEventListener('change', function () { state.condition = conditionEl.value; renderCatalog(); });
  if (sortEl) sortEl.addEventListener('change', function () { state.sort = sortEl.value; renderCatalog(); });

  // filter panel toggle (mobile)
  var filterToggle = document.getElementById('filter-toggle');
  var filterPanel = document.getElementById('filter-panel');
  if (filterToggle && filterPanel) {
    filterToggle.addEventListener('click', function () {
      var open = filterPanel.classList.toggle('open');
      filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // header scroll + progress + back-top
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

  // mobile menu
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('nav');
  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); navToggle.setAttribute('aria-label', 'Ouvrir le menu'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); } });
  }

  // scroll-spy
  var spyLinks = Array.prototype.slice.call(document.querySelectorAll('[data-spy]'));
  function updateSpy() {
    var pos = window.scrollY + 140;
    var current = null;
    spyLinks.forEach(function (a) { var sec = document.getElementById(a.getAttribute('data-spy')); if (sec && sec.offsetTop <= pos) current = a; });
    spyLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
    if (window.scrollY >= 120 && current) current.setAttribute('aria-current', 'true');
  }
  window.addEventListener('scroll', updateSpy, { passive: true });
  updateSpy();

  load();
})();
