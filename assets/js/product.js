/* COULIDIATI CENTER — fiche produit : galerie, variantes, commande WhatsApp */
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
  var optionalEl = document.getElementById('optional');
  var shareEl = document.getElementById('share');

  // ---------- galerie à glissement + zoom ----------
  function renderGallery() {
    CC.clear(galleryEl);
    var photos = product.photos && product.photos.length ? product.photos : [{ src: '/assets/brand/logo.svg', alt: product.name }];
    var track = CC.el('div', { class: 'gallery-track' });
    var dots = CC.el('div', { class: 'gallery-dots' });
    var thumbs = CC.el('div', { class: 'gallery-thumbs' });
    photos.forEach(function (ph, i) {
      var img = CC.el('img', { alt: ph.alt || product.name, loading: i === 0 ? 'eager' : 'lazy', width: 800, height: 800 });
      img.src = ph.src;
      var slide = CC.el('div', { class: 'gallery-slide' }, [img]);
      img.addEventListener('click', function () { openZoom(ph.src, ph.alt || product.name); });
      track.appendChild(slide);
      var dot = CC.el('button', { type: 'button', class: 'gallery-dot', 'aria-label': 'Photo ' + (i + 1), 'aria-current': i === 0 ? 'true' : 'false' });
      dot.addEventListener('click', function () { slide.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
      dots.appendChild(dot);
      var thumbBtn = CC.el('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), 'aria-current': i === 0 ? 'true' : 'false' }, [CC.el('img', { alt: '', src: ph.src })]);
      thumbBtn.addEventListener('click', function () { slide.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
      thumbs.appendChild(thumbBtn);
    });
    galleryEl.appendChild(track);
    if (photos.length > 1) { galleryEl.appendChild(dots); galleryEl.appendChild(thumbs); }
    // suivi du défilement horizontal
    track.addEventListener('scroll', function () {
      var idx = Math.round(track.scrollLeft / track.clientWidth);
      Array.prototype.forEach.call(dots.children, function (d, i) { d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
      Array.prototype.forEach.call(thumbs.children, function (d, i) { d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    });
  }

  function openZoom(src, alt) {
    var ov = CC.el('div', { class: 'zoom-overlay', role: 'dialog', 'aria-label': 'Image agrandie' }, [CC.el('img', { src: src, alt: alt })]);
    ov.addEventListener('click', function () { ov.remove(); });
    function onKey(e) { if (e.key === 'Escape') { ov.remove(); document.removeEventListener('keydown', onKey); } }
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
  }

  // ---------- variantes + prix ----------
  function renderVariants() {
    CC.clear(variantsEl);
    (product.variants || []).forEach(function (v, i) {
      var b = CC.el('button', { type: 'button', class: 'variant', text: v.label, 'aria-pressed': i === 0 ? 'true' : 'false' });
      b.addEventListener('click', function () {
        selectedVariant = v;
        Array.prototype.forEach.call(variantsEl.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        updatePrice(); updateOrder();
      });
      variantsEl.appendChild(b);
    });
  }
  function updatePrice() { priceEl.textContent = CC.formatPrice(selectedVariant.price); }

  // ---------- commande WhatsApp ----------
  function updateOrder() {
    if (product.soldOut) { orderEl.setAttribute('aria-disabled', 'true'); orderEl.classList.add('is-disabled'); orderEl.href = '#'; return; }
    orderEl.href = CC.whatsappOrderUrl(settings, product, selectedVariant, productUrl);
  }

  // ---------- champs facultatifs (affichés seulement s'ils sont remplis) ----------
  function renderOptional() {
    if (!optionalEl) return;
    CC.clear(optionalEl);
    var o = product.optional || {};
    var rows = [];
    if (o.colors && o.colors.length) rows.push(['Couleurs', o.colors.join(', ')]);
    if (o.ram) rows.push(['RAM', o.ram]);
    if (o.batteryPct != null && o.batteryPct !== '') rows.push(['Batterie', o.batteryPct + ' %']);
    if (o.cosmetic) rows.push(['État esthétique', o.cosmetic]);
    if (o.warranty) rows.push(['Garantie', o.warranty]);
    if (o.stockQty != null && o.stockQty !== '') rows.push(['Quantité en stock', String(o.stockQty)]);
    rows.forEach(function (r) { optionalEl.appendChild(CC.el('dt', { text: r[0] })); optionalEl.appendChild(CC.el('dd', { text: r[1] })); });
  }

  // ---------- partage ----------
  function share() {
    var data = { title: product.name + ' · COULIDIATI CENTER', text: product.name + ' — ' + CC.formatPrice(selectedVariant.price), url: productUrl };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    if (navigator.clipboard) { navigator.clipboard.writeText(productUrl).then(function () { toast('Lien copié'); }).catch(function () {}); }
  }
  function toast(msg) { var t = CC.el('div', { class: 'toast', text: msg }); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800); }

  // réglages boutique pour le numéro WhatsApp
  fetch('/api/catalog').then(function (r) { return r.json(); }).then(function (c) {
    if (c && c.settings) { settings = c.settings; updateOrder(); }
  }).catch(function () { updateOrder(); });

  if (shareEl) shareEl.addEventListener('click', share);

  renderGallery(); renderVariants(); renderOptional(); updatePrice(); updateOrder();
})();
