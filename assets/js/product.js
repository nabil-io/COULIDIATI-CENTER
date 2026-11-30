/* COULIDIATI CENTER — fiche produit : galerie, variantes, WhatsApp, specs */
(function () {
  'use strict';
  var CC = window.CC;

  var dataEl = document.getElementById('product-data');
  if (!dataEl) return;
  var product;
  try { product = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var settings = { whatsapp: '2290163820954' };
  var selectedVariant = (product.variants && product.variants[0]) || { label: '', price: 0 };
  var productUrl = window.location.origin + '/produit/' + encodeURIComponent(product.id);

  var galleryEl = document.getElementById('gallery');
  var variantsEl = document.getElementById('variants');
  var priceEl = document.getElementById('price');
  var orderEl = document.getElementById('order');
  var trocEl = document.getElementById('troc-link');
  var specsEl = document.getElementById('specs');
  var shareEl = document.getElementById('share');
  var similarEl = document.getElementById('similar-grid');

  function typeOf(p) { return CC.typeOf ? CC.typeOf(p) : (p.category === 'venus-usa' || p.state === 'venu-usa' ? 'usa' : 'neuf'); }

  function renderGallery() {
    if (!galleryEl) return;
    CC.clear(galleryEl);
    var photos = product.photos && product.photos.length ? product.photos : [{ src: '/assets/brand/logo.svg', alt: product.name }];
    var track = CC.el('div', { class: 'gallery-track' });
    var dots = CC.el('div', { class: 'gallery-dots' });
    var thumbs = CC.el('div', { class: 'gallery-thumbs' });
    photos.forEach(function (ph, i) {
      var img = CC.el('img', { alt: ph.alt || product.name, loading: i === 0 ? 'eager' : 'lazy', width: 900, height: 900, decoding: 'async' });
      img.src = ph.src;
      var slide = CC.el('div', { class: 'gallery-slide' }, [img]);
      img.addEventListener('click', function () { openZoom(ph.src, ph.alt || product.name); });
      track.appendChild(slide);
      var dot = CC.el('button', { type: 'button', class: 'gallery-dot', 'aria-label': 'Photo ' + (i + 1), 'aria-current': i === 0 ? 'true' : 'false' });
      dot.addEventListener('click', function () { slide.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
      dots.appendChild(dot);
      var thumbBtn = CC.el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), 'aria-current': i === 0 ? 'true' : 'false' }, [CC.el('img', { alt: '', src: ph.src, loading: 'lazy' })]);
      thumbBtn.addEventListener('click', function () { slide.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
      thumbs.appendChild(thumbBtn);
    });
    galleryEl.appendChild(track);
    if (photos.length > 1) { galleryEl.appendChild(dots); galleryEl.appendChild(thumbs); }
    track.addEventListener('scroll', function () {
      var idx = Math.round(track.scrollLeft / (track.clientWidth || 1));
      Array.prototype.forEach.call(dots.children, function (d, i) { d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
      Array.prototype.forEach.call(thumbs.children, function (d, i) { d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    });
  }

  function openZoom(src, alt) {
    var ov = CC.el('div', { class: 'zoom-overlay', role: 'dialog', 'aria-label': 'Image agrandie' }, [CC.el('img', { src: src, alt: alt })]);
    function close() { ov.remove(); document.removeEventListener('keydown', onKey); }
    ov.addEventListener('click', close);
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
  }

  function renderVariants() {
    if (!variantsEl) return;
    CC.clear(variantsEl);
    (product.variants || []).forEach(function (v, i) {
      var b = CC.el('button', { type: 'button', class: 'variant', text: v.label, 'aria-pressed': i === 0 ? 'true' : 'false' });
      b.addEventListener('click', function () {
        selectedVariant = v;
        Array.prototype.forEach.call(variantsEl.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        updatePrice(); updateOrder(); updateTroc();
      });
      variantsEl.appendChild(b);
    });
  }

  function updatePrice() { if (priceEl) priceEl.textContent = CC.formatPrice(selectedVariant.price); }

  function updateOrder() {
    if (!orderEl) return;
    var href = CC.whatsappOrderUrl(settings, product, selectedVariant);
    if (product.soldOut) {
      orderEl.setAttribute('aria-disabled', 'true'); orderEl.classList.add('is-disabled'); orderEl.href = '#'; orderEl.textContent = 'Épuisé';
      var sticky = document.getElementById('order-sticky'); if (sticky) { sticky.setAttribute('aria-disabled', 'true'); sticky.classList.add('is-disabled'); sticky.href = '#'; sticky.textContent = 'Épuisé'; }
      return;
    }
    orderEl.href = href; orderEl.removeAttribute('aria-disabled'); orderEl.classList.remove('is-disabled'); orderEl.textContent = 'Commander sur WhatsApp';
    var sticky = document.getElementById('order-sticky'); if (sticky) { sticky.href = href; sticky.removeAttribute('aria-disabled'); sticky.classList.remove('is-disabled'); sticky.textContent = 'Commander sur WhatsApp'; }
  }

  function renderSpecs() {
    if (!specsEl) return;
    CC.clear(specsEl);
    var o = product.optional || {};
    var t = typeOf(product);
    var cond = CC.displayCondition ? CC.displayCondition(product) : CC.stateLabel(product.state);
    var condDesc = (CC.conditionDesc && product.condition) ? CC.conditionDesc(product.condition) : '';
    var rows = [];
    rows.push(['Stockage', (product.variants || []).map(function (v) { return v.label; }).filter(Boolean).join(' / ') || '—']);
    if (o.colors && o.colors.length) rows.push(['Couleur', o.colors.join(', ')]);
    rows.push(['État', cond + (condDesc ? ' — ' + condDesc : '')]);
    if (t === 'usa' && o.batteryPct != null && o.batteryPct !== '') rows.push(['Santé batterie', o.batteryPct + ' %']);
    if (o.unlock) rows.push(['Déblocage', o.unlock]);
    if (o.boxContents) rows.push(['Contenu de la boîte', o.boxContents]);
    var guar = o.warranty || (settings && settings.guarantee) || '';
    if (guar) rows.push(['Garantie', guar]);
    if (o.ram) rows.push(['RAM', o.ram]);
    if (o.cosmetic) rows.push(['État esthétique', o.cosmetic]);
    rows.forEach(function (r) {
      specsEl.appendChild(CC.el('dt', { text: r[0] }));
      specsEl.appendChild(CC.el('dd', { text: r[1] }));
    });
  }

  function share() {
    var data = { title: product.name + ' · COULIDIATI CENTER', text: product.name + ' — ' + CC.formatPrice(selectedVariant.price), url: productUrl };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    if (navigator.clipboard) { navigator.clipboard.writeText(productUrl).then(function () { toast('Lien copié'); }).catch(function () {}); }
  }
  function toast(msg) { var t = CC.el('div', { class: 'toast', text: msg }); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800); }

  function renderSimilar(catalog) {
    if (!similarEl) return;
    CC.clear(similarEl);
    var all = (catalog.products || []).filter(function (p) { return p.visible !== false && p.id !== product.id && !p.soldOut; });
    var same = all.filter(function (p) { return typeOf(p) === typeOf(product); });
    var pool = same.length >= 2 ? same : all;
    pool.slice(0, 4).forEach(function (p) {
      var img = CC.el('img', { alt: p.name, loading: 'lazy', width: 400, height: 400, src: (p.photos && p.photos[0] && p.photos[0].src) || '/assets/brand/logo.svg' });
      var price = Math.min.apply(null, (p.variants || [{ price: 0 }]).map(function (v) { return v.price; }));
      similarEl.appendChild(CC.el('a', { class: 'card reveal', href: '/produit/' + encodeURIComponent(p.id) }, [
        CC.el('div', { class: 'card-media' }, [img]),
        CC.el('div', { class: 'card-body' }, [
          CC.el('span', { class: 'badge ' + (typeOf(p) === 'usa' ? 'badge-usa' : 'badge-neuf'), text: typeOf(p) === 'usa' ? 'Venu USA' : 'Neuf scellé' }),
          CC.el('h3', { class: 'card-name', text: p.name }),
          CC.el('p', { class: 'card-price', text: CC.formatPrice(price) })
        ])
      ]));
    });
  }

  // load settings + catalog for whatsapp, guarantee fallback, similar
  fetch('/api/catalog').then(function (r) { return r.json(); }).then(function (c) {
    if (c && c.settings) { settings = c.settings; }
    updateOrder(); renderSpecs();
    var wa = 'https://wa.me/' + String((settings.whatsapp || '2290163820954')).replace(/[^\d]/g, '');
    Array.prototype.forEach.call(document.querySelectorAll('[data-wa-link]'), function (a) { a.href = wa; });
    var wdisp = document.getElementById('f-wa-display'); if (wdisp) wdisp.textContent = settings.whatsappDisplay || '';
    renderSimilar(c || {});
  }).catch(function () { updateOrder(); renderSpecs(); });

  if (shareEl) shareEl.addEventListener('click', share);
  function updateTroc() {
    if (!trocEl) return;
    trocEl.href = '/troc/?want=' + encodeURIComponent(product.name + ' ' + ((selectedVariant && selectedVariant.label) || ''));
  }
  updateTroc();

  renderGallery(); renderVariants(); updatePrice(); updateOrder(); renderSpecs();
})();
