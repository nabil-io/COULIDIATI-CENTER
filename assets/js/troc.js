/* COULIDIATI CENTER — page Troc : estimation via WhatsApp */
(function () {
  'use strict';
  var CC = window.CC;
  var MAX_PHOTOS = 5;

  var form = document.getElementById('troc-form');
  var photosInput = document.getElementById('f-photos');
  var preview = document.getElementById('photo-preview');
  var errorEl = document.getElementById('form-error');
  var sendBtn = document.getElementById('send-wa');
  var whatsapp = '2290163820954';
  var files = [];

  // préremplir le modèle souhaité depuis l'URL
  var params = new URLSearchParams(window.location.search || '');
  var want = params.get('want');
  if (want) { var w = document.getElementById('f-souhaite'); if (w) w.value = want; }

  fetch('/api/catalog').then(function (r) { return r.json(); }).then(function (c) {
    var s = (c && c.settings) || {};
    whatsapp = String(s.whatsapp || whatsapp).replace(/[^\d]/g, '');
    var waHref = 'https://wa.me/' + whatsapp;
    ['header-wa', 'f-wa', 'fab-wa'].forEach(function (id) { var e = document.getElementById(id); if (e) e.href = waHref; });
    var tr = document.getElementById('troc-rules'); if (tr && s.trocRules) tr.textContent = s.trocRules;
  }).catch(function () {});

  if (photosInput) photosInput.addEventListener('change', function () {
    var incoming = Array.prototype.slice.call(photosInput.files || []);
    incoming.forEach(function (f) {
      if (files.length >= MAX_PHOTOS) return;
      if (!/^image\//.test(f.type)) return;
      files.push(f);
    });
    photosInput.value = '';
    renderPreview();
  });

  function renderPreview() {
    if (!preview) return;
    CC.clear(preview);
    files.forEach(function (f, i) {
      var url = URL.createObjectURL(f);
      var img = CC.el('img', { alt: 'Aperçu photo ' + (i + 1), src: url });
      img.addEventListener('load', function () { URL.revokeObjectURL(url); });
      var rm = CC.el('button', { type: 'button', 'aria-label': 'Retirer la photo ' + (i + 1), text: '×' });
      rm.addEventListener('click', function () { files.splice(i, 1); renderPreview(); });
      preview.appendChild(CC.el('div', { class: 'thumb' }, [img, rm]));
    });
  }

  function value(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function checked(id) { var e = document.getElementById(id); return e ? e.checked : false; }

  function buildText() {
    var lines = [
      'Bonjour COULIDIATI CENTER 👋',
      'Je souhaite faire un troc :',
      '',
      'Téléphone actuel : ' + value('f-modele'),
      'Stockage : ' + (value('f-stockage') || 'non renseigné'),
      'État général : ' + (value('f-etat') || 'non renseigné'),
      'Batterie : ' + (value('f-batterie') ? value('f-batterie') + ' %' : 'non renseignée'),
      'Écran fissuré : ' + (value('f-ecran') || 'non renseigné'),
      'Face ID / Touch ID : ' + (value('f-faceid') || 'non renseigné'),
      'Modèle souhaité : ' + (value('f-souhaite') || 'non renseigné'),
      'Détails / défauts : ' + (value('f-defauts') || 'aucun signalé'),
      'Photos : ' + files.length + ' photo(s)'
    ];
    return lines.join('\n');
  }

  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (errorEl) errorEl.hidden = true;
    if (!value('f-modele')) { showError('Indiquez le modèle de votre téléphone actuel.'); var m = document.getElementById('f-modele'); if (m) m.focus(); return; }
    if (files.length > MAX_PHOTOS) { showError('Jusqu’à 5 photos maximum.'); return; }

    var text = buildText();
    if (sendBtn) sendBtn.disabled = true;

    var shareData = { title: 'Troc · COULIDIATI CENTER', text: text, files: files };
    if (navigator.canShare && navigator.canShare(shareData) && files.length > 0) {
      navigator.share(shareData).then(function () { if (sendBtn) sendBtn.disabled = false; }).catch(function () { if (sendBtn) sendBtn.disabled = false; waFallback(text); });
      return;
    }
    if (navigator.share && files.length === 0) {
      navigator.share({ title: shareData.title, text: text }).then(function () { if (sendBtn) sendBtn.disabled = false; }).catch(function () { if (sendBtn) sendBtn.disabled = false; waFallback(text); });
      return;
    }
    waFallback(text);
    if (sendBtn) sendBtn.disabled = false;
  });

  function waFallback(text) {
    var msg = text + (files.length ? '\n\n(Je joins les photos de mon téléphone dans la conversation.)' : '');
    var url = 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank', 'noopener');
  }

  function showError(msg) { if (errorEl) { errorEl.textContent = msg; errorEl.hidden = false; } }
})();
