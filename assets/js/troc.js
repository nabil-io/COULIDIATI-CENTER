/* COULIDIATI CENTER — page Troc : Web Share API avec fichiers + repli wa.me */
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

  // réglages boutique
  fetch('/api/catalog').then(function (r) { return r.json(); }).then(function (c) {
    var s = (c && c.settings) || {};
    whatsapp = String(s.whatsapp || whatsapp).replace(/[^\d]/g, '');
    var waHref = 'https://wa.me/' + whatsapp;
    ['header-wa', 'f-wa'].forEach(function (id) { var e = document.getElementById(id); if (e) e.href = waHref; });
    var tr = document.getElementById('troc-rules'); if (tr && s.trocRules) tr.textContent = s.trocRules;
  }).catch(function () {});

  photosInput.addEventListener('change', function () {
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
    CC.clear(preview);
    files.forEach(function (f, i) {
      var url = URL.createObjectURL(f);
      var img = CC.el('img', { alt: '', src: url });
      img.addEventListener('load', function () { URL.revokeObjectURL(url); });
      var rm = CC.el('button', { type: 'button', 'aria-label': 'Retirer la photo ' + (i + 1), text: '×' });
      rm.addEventListener('click', function () { files.splice(i, 1); renderPreview(); });
      preview.appendChild(CC.el('div', { class: 'thumb' }, [img, rm]));
    });
  }

  function value(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }

  function buildText() {
    var lines = [
      'Bonjour, je souhaite faire un troc :',
      '',
      'Téléphone actuel : ' + value('f-modele'),
      'Stockage : ' + (value('f-stockage') || 'non renseigné'),
      'Batterie : ' + (value('f-batterie') ? value('f-batterie') + ' %' : 'non renseignée'),
      'État général : ' + (value('f-etat') || 'non renseigné'),
      'Défauts : ' + (value('f-defauts') || 'aucun signalé'),
      'Modèle souhaité : ' + (value('f-souhaite') || 'non renseigné'),
      'Photos : ' + files.length + ' photo(s)'
    ];
    return lines.join('\n');
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    errorEl.hidden = true;
    if (!value('f-modele')) { showError('Indiquez votre téléphone actuel.'); document.getElementById('f-modele').focus(); return; }
    if (files.length > MAX_PHOTOS) { showError('Jusqu’à 5 photos maximum.'); return; }

    var text = buildText();
    sendBtn.disabled = true;

    // partage natif avec fichiers si possible
    var shareData = { title: 'Troc · COULIDIATI CENTER', text: text, files: files };
    if (navigator.canShare && navigator.canShare(shareData) && files.length > 0) {
      navigator.share(shareData).then(function () { sendBtn.disabled = false; }).catch(function () { sendBtn.disabled = false; waFallback(text); });
      return;
    }
    if (navigator.share && files.length === 0) {
      navigator.share({ title: shareData.title, text: text }).then(function () { sendBtn.disabled = false; }).catch(function () { sendBtn.disabled = false; waFallback(text); });
      return;
    }
    waFallback(text);
    sendBtn.disabled = false;
  });

  function waFallback(text) {
    var msg = text + '\n\n(Je joins les photos de mon téléphone.)';
    var url = 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank', 'noopener');
  }

  function showError(msg) { errorEl.textContent = msg; errorEl.hidden = false; }
})();
