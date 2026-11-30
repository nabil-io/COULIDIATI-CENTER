/* COULIDIATI CENTER — espace administrateur (mobile d'abord) */
(function () {
  'use strict';
  var CC = window.CC;
  var app = document.getElementById('app');
  var current = 'products';
  var cache = { products: [], categories: [], settings: {} };
  var CONDITIONS = [
    { id: 'neuf-scelle', label: 'Neuf scellé' },
    { id: 'comme-neuf', label: 'Comme neuf' },
    { id: 'tres-bon', label: 'Très bon état' },
    { id: 'bon', label: 'Bon état' }
  ];
  function typeOf(p) { return p.type || (p.category === 'venus-usa' || p.state === 'venu-usa' ? 'usa' : 'neuf'); }
  function condLabel(c) { var f = CONDITIONS.filter(function (x) { return x.id === c; })[0]; return f ? f.label : ''; }

  // ---------------- API ----------------
  function api(path, opts) {
    opts = opts || {};
    var headers = opts.headers || {};
    headers['X-Coulidiati-Request'] = '1';
    if (opts.body && !(opts.body instanceof Blob) && !(opts.body instanceof ArrayBuffer)) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    opts.headers = headers;
    opts.credentials = 'same-origin';
    return fetch('/api' + path, opts).then(function (res) {
      if (res.status === 401) { renderLogin(); throw new Error('non autorisé'); }
      return res.text().then(function (txt) {
        var data = null; try { data = txt ? JSON.parse(txt) : {}; } catch (e) { data = {}; }
        if (!res.ok) { var e = new Error((data && data.error) || ('erreur ' + res.status)); e.status = res.status; throw e; }
        return data;
      });
    });
  }

  // ---------------- image compression navigateur ----------------
  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, (maxSide || 1200) / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = ch;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        var mime = 'image/webp';
        var test = document.createElement('canvas'); test.width = test.height = 1;
        if (!test.toDataURL('image/webp').startsWith('data:image/webp')) mime = 'image/jpeg';
        function attempt(q, tries) {
          canvas.toBlob(function (blob) {
            if (!blob) { reject(new Error('compression impossible')); return; }
            if (blob.size > 500 * 1024 && tries < 3 && q > 0.4) { attempt(q - 0.15, tries + 1); return; }
            resolve({ blob: blob, mime: mime, width: cw, height: ch });
          }, mime, q || quality || 0.8);
        }
        attempt(quality || 0.8, 0);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image illisible')); };
      img.src = url;
    });
  }

  function uploadImage(blob, mime) {
    return api('/upload', { method: 'POST', body: blob, headers: { 'Content-Type': mime } }).then(function (r) { return r.src; });
  }

  // ---------------- écrans ----------------
  function renderLogin(msg) {
    CC.clear(app);
    var pwd = CC.el('input', { type: 'password', id: 'pwd', autocomplete: 'current-password', 'aria-label': 'Mot de passe', required: true });
    var toggle = CC.el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Afficher', 'aria-pressed': 'false' });
    toggle.addEventListener('click', function () { var show = pwd.type === 'password'; pwd.type = show ? 'text' : 'password'; toggle.textContent = show ? 'Masquer' : 'Afficher'; toggle.setAttribute('aria-pressed', show ? 'true' : 'false'); });
    var errBox = CC.el('p', { class: 'notice error', role: 'alert', hidden: true });
    var submit = CC.el('button', { type: 'submit', class: 'btn btn-primary btn-block', text: 'Se connecter' });
    var form = CC.el('form', { class: 'admin-form' }, [
      CC.el('h1', { text: 'Administration' }),
      CC.el('p', { class: 'muted-note', text: 'Espace réservé à COULIDIATI CENTER.' }),
      msg ? CC.el('p', { class: 'notice info', text: msg }) : null,
      CC.el('div', { class: 'field' }, [CC.el('label', { for: 'pwd', text: 'Mot de passe' }), CC.el('div', { class: 'flex gap-8' }, [pwd, toggle])]),
      errBox, submit
    ]);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault(); errBox.hidden = true; submit.disabled = true;
      fetch('/api/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Coulidiati-Request': '1' }, body: JSON.stringify({ password: pwd.value }) })
        .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, status: res.status, data: d }; }); })
        .then(function (r) {
          submit.disabled = false;
          if (!r.ok) { errBox.textContent = (r.data && r.data.error) || 'Connexion refusée.'; errBox.hidden = false; return; }
          renderApp(r.data && r.data.mustChangeCode);
        })
        .catch(function () { submit.disabled = false; errBox.textContent = 'Erreur réseau.'; errBox.hidden = false; });
    });
    app.appendChild(CC.el('div', { class: 'admin-login' }, [CC.el('div', { class: 'admin-login-card' }, [form])]));
  }

  function renderApp(mustChangeCode) {
    CC.clear(app);
    var topbar = CC.el('div', { class: 'admin-top' }, [
      CC.el('h1', { text: 'COULIDIATI CENTER · Admin' }),
      CC.el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Déconnexion', id: 'logout' })
    ]);
    var nav = CC.el('nav', { class: 'admin-nav', 'aria-label': 'Sections' });
    var tabs = [['products', 'Produits'], ['categories', 'Catégories'], ['settings', 'Réglages'], ['backup', 'Sauvegarde'], ['password', 'Mot de passe']];
    tabs.forEach(function (t) {
      var b = CC.el('button', { type: 'button', text: t[1], 'aria-current': current === t[0] ? 'true' : 'false' });
      b.addEventListener('click', function () { current = t[0]; renderTab(nav); });
      nav.appendChild(b);
    });
    var notice = CC.el('div', { id: 'app-notice' });
    if (mustChangeCode) notice.appendChild(CC.el('div', { class: 'admin-main' }, [CC.el('p', { class: 'notice info', text: 'Conseil : vous pouvez changer votre mot de passe dans l’onglet « Mot de passe ».' })]));
    var main = CC.el('main', { class: 'admin-main', id: 'app-main' });
    app.appendChild(CC.el('div', { class: 'admin-shell' }, [topbar, nav, notice, main]));
    document.getElementById('logout').addEventListener('click', function () {
      fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'X-Coulidiati-Request': '1' } }).then(function () { renderLogin(); });
    });
    renderTab(nav);
  }

  function renderTab(nav) {
    Array.prototype.forEach.call(nav.children, function (c, i) { c.setAttribute('aria-current', tabIndex(current) === i ? 'true' : 'false'); });
    var main = document.getElementById('app-main'); CC.clear(main);
    if (current === 'products') renderProducts(main);
    else if (current === 'categories') renderCategories(main);
    else if (current === 'settings') renderSettings(main);
    else if (current === 'backup') renderBackup(main);
    else if (current === 'password') renderPassword(main);
  }
  function tabIndex(name) { return ({ products: 0, categories: 1, settings: 2, backup: 3, password: 4 })[name] || 0; }

  function toast(msg, isError) { var t = CC.el('div', { class: 'toast' + (isError ? ' error' : ''), text: msg }); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }

  // ================= PRODUITS =================
  function renderProducts(main) {
    var search = CC.el('input', { type: 'search', id: 'p-search', placeholder: 'Rechercher un produit…', 'aria-label': 'Rechercher un produit', class: 'grow' });
    var typeF = CC.el('select', { id: 'p-type' }, [CC.el('option', { value: '', text: 'Tous types' }), CC.el('option', { value: 'neuf', text: 'Neuf scellé' }), CC.el('option', { value: 'usa', text: 'Venu USA' })]);
    var statusF = CC.el('select', { id: 'p-status' }, [CC.el('option', { value: '', text: 'Tous statuts' }), CC.el('option', { value: 'visible', text: 'Visible' }), CC.el('option', { value: 'hidden', text: 'Masqué' }), CC.el('option', { value: 'soldout', text: 'Épuisé' }), CC.el('option', { value: 'featured', text: 'En vedette' })]);
    var add = CC.el('button', { type: 'button', class: 'btn btn-primary', id: 'p-add', text: '+ Ajouter un produit' });
    var toolbar = CC.el('div', { class: 'admin-toolbar' }, [search, typeF, statusF, add]);
    var list = CC.el('div', { class: 'admin-card', id: 'p-list' });
    var editorWrap = CC.el('div', { id: 'p-editor' });
    main.appendChild(toolbar); main.appendChild(list); main.appendChild(editorWrap);
    add.addEventListener('click', function () { openEditor(null); });
    function doRender() { renderList(list, search.value, typeF.value, statusF.value); }
    search.addEventListener('input', doRender); typeF.addEventListener('change', doRender); statusF.addEventListener('change', doRender);
    loadProducts(doRender);
  }

  function loadProducts(cb) {
    api('/products', { method: 'GET', headers: { 'X-Coulidiati-Request': '1' } }).then(function (d) { cache.products = d.products || []; cache.categories = d.categories || []; if (cb) cb(); }).catch(function (e) { toast(e.message, true); });
  }

  function renderList(list, query, typeFilter, statusFilter) {
    CC.clear(list);
    var q = (query || '').trim().toLowerCase();
    var items = cache.products.filter(function (p) {
      if (q && (p.name + ' ' + (p.variants || []).map(function (v) { return v.label; }).join(' ')).toLowerCase().indexOf(q) === -1) return false;
      if (typeFilter && typeOf(p) !== typeFilter) return false;
      if (statusFilter === 'visible' && p.visible === false) return false;
      if (statusFilter === 'hidden' && p.visible !== false) return false;
      if (statusFilter === 'soldout' && !p.soldOut) return false;
      if (statusFilter === 'featured' && !p.featured) return false;
      return true;
    });
    if (items.length === 0) { list.appendChild(CC.el('p', { class: 'hint', text: 'Aucun produit.' })); return; }
    items.forEach(function (p) {
      var thumb = CC.el('img', { class: 'admin-thumb', alt: '', src: (p.photos && p.photos[0] && p.photos[0].src) || '/assets/brand/logo.svg', width: 56, height: 56 });
      var price = (p.variants && p.variants[0]) ? CC.formatPrice(p.variants[0].price) : '—';
      var meta = [typeOf(p) === 'usa' ? 'Venu USA' : 'Neuf scellé', condLabel(p.condition) || CC.stateLabel(p.state), p.visible === false ? 'masqué' : 'visible', p.soldOut ? 'épuisé' : null, p.featured ? 'en vedette' : null, p.isNew ? 'nouveau' : null].filter(Boolean).join(' · ');
      var row = CC.el('div', { class: 'admin-row' }, [
        thumb,
        CC.el('div', { class: 'admin-row-main' }, [CC.el('strong', { text: p.name }), CC.el('p', { class: 'hint', text: price + ' · ' + meta })]),
        CC.el('div', { class: 'admin-actions' }, actionButtons(p))
      ]);
      list.appendChild(row);
    });
  }

  function actionButtons(p) {
    return [
      btn('Modifier', function () { openEditor(p); }),
      btn('Dupliquer', function () { duplicate(p); }),
      btn(p.featured ? 'Retirer vedette' : 'En vedette', function () { patch(p, { featured: !p.featured }); }),
      btn(p.soldOut ? 'Disponible' : 'Épuisé', function () { patch(p, { soldOut: !p.soldOut }); }),
      btn(p.visible === false ? 'Afficher' : 'Masquer', function () { patch(p, { visible: p.visible === false }); }),
      btn('Supprimer', function () { removeProduct(p); }, true)
    ];
  }
  function btn(label, fn, danger) { var b = CC.el('button', { type: 'button', class: 'btn btn-ghost btn-sm' + (danger ? ' btn-danger' : ''), text: label }); b.addEventListener('click', fn); return b; }

  function patch(p, changes) {
    var body = Object.assign({}, p, changes);
    api('/products/' + encodeURIComponent(p.id), { method: 'PUT', body: body }).then(function () { toast('Enregistré'); loadProducts(function () { renderList(document.getElementById('p-list'), ''); }); }).catch(function (e) { toast(e.message, true); });
  }

  function duplicate(p) {
    var copy = JSON.parse(JSON.stringify(p)); delete copy.id; copy.name = p.name + ' (copie)'; copy.visible = false; copy.isNew = false;
    api('/products', { method: 'POST', body: copy }).then(function () { toast('Dupliqué'); loadProducts(function () { renderList(document.getElementById('p-list'), ''); }); }).catch(function (e) { toast(e.message, true); });
  }

  function removeProduct(p) {
    if (!window.confirm('Supprimer définitivement « ' + p.name + ' » ?')) return;
    api('/products/' + encodeURIComponent(p.id), { method: 'DELETE' }).then(function () { toast('Supprimé'); loadProducts(function () { renderList(document.getElementById('p-list'), ''); }); }).catch(function (e) { toast(e.message, true); });
  }

  // ---------- éditeur produit ----------
  function openEditor(p) {
    var wrap = document.getElementById('p-editor'); CC.clear(wrap);
    var isNew = !p;
    var model = p ? JSON.parse(JSON.stringify(p)) : {
      name: '', category: (cache.categories[0] || {}).id || 'neufs-scelles', type: 'neuf', state: 'neuf-scelle', condition: 'neuf-scelle',
      variants: [{ label: '128 Go', price: 0 }], description: '', photos: [],
      optional: { colors: [], ram: '', batteryPct: null, cosmetic: '', warranty: '', stockQty: null, unlock: '', boxContents: '' },
      visible: true, soldOut: false, isNew: false, featured: false
    };
    model.optional = Object.assign({ colors: [], ram: '', batteryPct: null, cosmetic: '', warranty: '', stockQty: null, unlock: '', boxContents: '' }, model.optional || {});
    model.photos = (model.photos || []).slice(0, 4);
    model.variants = (model.variants && model.variants.length ? model.variants : [{ label: '', price: 0 }]);
    model.type = model.type || typeOf(model);
    model.condition = model.condition || (model.type === 'neuf' ? 'neuf-scelle' : '');

    var form = CC.el('form', { class: 'admin-card admin-form' }, [CC.el('h2', { text: isNew ? 'Nouveau produit' : 'Modifier : ' + model.name })]);
    function field(labelText, inputEl, hint) { var c = [CC.el('label', { text: labelText }), inputEl]; if (hint) c.push(CC.el('p', { class: 'field-hint', text: hint })); return CC.el('div', { class: 'field' }, c); }

    var nameIn = CC.el('input', { type: 'text', value: model.name, required: true, maxlength: 160 });
    var typeSel = CC.el('select', {}, [CC.el('option', { value: 'neuf', text: 'Neuf scellé', selected: model.type === 'neuf' }), CC.el('option', { value: 'usa', text: 'Venu USA', selected: model.type === 'usa' })]);
    var condSel = CC.el('select', {}, [CC.el('option', { value: '', text: '— Choisir —', selected: !model.condition })].concat(CONDITIONS.map(function (c) { return CC.el('option', { value: c.id, text: c.label, selected: model.condition === c.id }); })));
    var catSel = CC.el('select', {}); cache.categories.filter(function (c) { return c.id !== 'troc'; }).forEach(function (c) { catSel.appendChild(CC.el('option', { value: c.id, text: c.name, selected: c.id === model.category })); });
    var descIn = CC.el('textarea', { maxlength: 4000 }); descIn.value = model.description || '';

    form.appendChild(field('Nom du modèle *', nameIn));
    form.appendChild(CC.el('div', { class: 'grid-2' }, [field('Type', typeSel), field('État (grille)', condSel)]));
    form.appendChild(CC.el('div', { class: 'grid-2' }, [field('Catégorie interne', catSel), field('Description', descIn)]));

    // variantes
    var varList = CC.el('div', { class: 'variant-editor' });
    function renderVariants() {
      CC.clear(varList);
      model.variants.forEach(function (v, i) {
        var lIn = CC.el('input', { type: 'text', value: v.label || '', placeholder: 'Stockage (ex. 128 Go)', class: 'v-label', 'aria-label': 'Stockage' });
        var pIn = CC.el('input', { type: 'number', min: 0, step: 1, value: v.price, placeholder: 'Prix FCFA', class: 'v-price', 'aria-label': 'Prix FCFA' });
        lIn.addEventListener('input', function () { v.label = lIn.value; });
        pIn.addEventListener('input', function () { v.price = parseInt(pIn.value, 10) || 0; });
        var rm = btn('✕', function () { model.variants.splice(i, 1); if (!model.variants.length) model.variants.push({ label: '', price: 0 }); renderVariants(); });
        varList.appendChild(CC.el('div', { class: 'variant-row' }, [lIn, pIn, rm]));
      });
    }
    renderVariants();
    var addVar = CC.el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: '+ Ajouter une variante' });
    addVar.addEventListener('click', function () { model.variants.push({ label: '', price: 0 }); renderVariants(); });
    form.appendChild(CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Variantes (stockage + prix) *' }), varList, addVar]));

    // photos
    var photoList = CC.el('div', { class: 'photo-editor' });
    var photoErr = CC.el('p', { class: 'field-error', hidden: true });
    var fileIn = CC.el('input', { type: 'file', accept: 'image/*', multiple: true, 'aria-label': 'Ajouter des photos' });
    var uploadStatus = CC.el('p', { class: 'field-hint' });
    function renderPhotos() {
      CC.clear(photoList);
      model.photos.forEach(function (ph, i) {
        var img = CC.el('img', { alt: '', src: ph.src, width: 88, height: 88 });
        var del = CC.el('button', { type: 'button', class: 'photo-del', 'aria-label': 'Supprimer la photo', text: '×' });
        del.addEventListener('click', function () { model.photos.splice(i, 1); renderPhotos(); refreshPreview(); });
        var up = CC.el('button', { type: 'button', text: '↑', 'aria-label': 'Monter' });
        var down = CC.el('button', { type: 'button', text: '↓', 'aria-label': 'Descendre' });
        up.addEventListener('click', function () { if (i > 0) { var t = model.photos[i - 1]; model.photos[i - 1] = model.photos[i]; model.photos[i] = t; renderPhotos(); refreshPreview(); } });
        down.addEventListener('click', function () { if (i < model.photos.length - 1) { var t = model.photos[i + 1]; model.photos[i + 1] = model.photos[i]; model.photos[i] = t; renderPhotos(); refreshPreview(); } });
        photoList.appendChild(CC.el('div', { class: 'photo-item' }, [img, del, CC.el('div', { class: 'photo-moves' }, [up, down])]));
      });
    }
    renderPhotos();
    fileIn.addEventListener('change', function () {
      var filesArr = Array.prototype.slice.call(fileIn.files || []); fileIn.value = '';
      var room = 4 - model.photos.length;
      if (room <= 0) { photoErr.textContent = '4 photos maximum.'; photoErr.hidden = false; return; }
      photoErr.hidden = true;
      var todo = filesArr.slice(0, room);
      uploadStatus.textContent = 'Compression et envoi…';
      var chain = Promise.resolve();
      todo.forEach(function (f) {
        chain = chain.then(function () { return compressImage(f, 1200, 0.8).then(function (c) { return uploadImage(c.blob, c.mime); }).then(function (src) { model.photos.push({ id: src.split('/').pop(), src: src, alt: nameIn.value || 'Produit' }); renderPhotos(); refreshPreview(); }); });
      });
      chain.then(function () { uploadStatus.textContent = ''; }).catch(function (e) { uploadStatus.textContent = ''; photoErr.textContent = e.message || 'Échec image'; photoErr.hidden = false; });
    });
    form.appendChild(CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Photos (jusqu’à 4) *' }), photoList, fileIn, uploadStatus, photoErr, CC.el('p', { class: 'field-hint', text: 'Compression automatique : 1200 px max, WebP/JPEG ~0,8. Utilisez des photos nettes sur fond uniforme.' })]));

    // champs produit
    var o = model.optional;
    var colorsIn = CC.el('input', { type: 'text', value: (o.colors || []).join(', '), placeholder: 'ex. Noir, Bleu' });
    var stockIn = CC.el('input', { type: 'number', min: 0, value: o.stockQty == null ? '' : o.stockQty, placeholder: 'ex. 3' });
    var batIn = CC.el('input', { type: 'number', min: 0, max: 100, value: o.batteryPct == null ? '' : o.batteryPct, placeholder: 'ex. 88' });
    var batField = field('Santé batterie % (venu USA)', batIn, 'Affiché uniquement pour les venus USA.');
    var unlockIn = CC.el('input', { type: 'text', value: o.unlock || '', placeholder: 'ex. Tous opérateurs / iCloud libre' });
    var boxIn = CC.el('input', { type: 'text', value: o.boxContents || '', placeholder: 'ex. Boîte, câble, facture' });
    var warIn = CC.el('input', { type: 'text', value: o.warranty || '', placeholder: 'ex. 3 mois (ou laisser vide pour utiliser le réglage global)' });

    function syncType() { batField.style.display = typeSel.value === 'usa' ? '' : 'none'; if (typeSel.value === 'neuf' && !condSel.value) condSel.value = 'neuf-scelle'; }
    typeSel.addEventListener('change', syncType); syncType();

    form.appendChild(CC.el('div', { class: 'grid-2' }, [field('Couleur(s)', colorsIn), field('Quantité en stock', stockIn)]));
    form.appendChild(CC.el('div', { class: 'grid-2' }, [batField, field('Déblocage', unlockIn)]));
    form.appendChild(CC.el('div', { class: 'grid-2' }, [field('Contenu de la boîte', boxIn), field('Garantie (produit)', warIn)]));

    // flags
    var visIn = CC.el('input', { type: 'checkbox', checked: model.visible !== false });
    var soldIn = CC.el('input', { type: 'checkbox', checked: !!model.soldOut });
    var newIn = CC.el('input', { type: 'checkbox', checked: !!model.isNew });
    var featIn = CC.el('input', { type: 'checkbox', checked: !!model.featured });
    form.appendChild(CC.el('div', { class: 'check-row' }, [
      CC.el('label', {}, [visIn, document.createTextNode(' Visible sur le site')]),
      CC.el('label', {}, [soldIn, document.createTextNode(' Épuisé')]),
      CC.el('label', {}, [newIn, document.createTextNode(' Nouvel arrivage')]),
      CC.el('label', {}, [featIn, document.createTextNode(' En vedette (accueil)')])
    ]));

    // preview
    var previewBox = CC.el('div', { class: 'admin-preview' }, [CC.el('h3', { text: 'Aperçu de la carte' }), CC.el('div', { id: 'card-preview' })]);
    function refreshPreview() {
      var pv = document.getElementById('card-preview'); if (!pv) return;
      CC.clear(pv);
      var tmp = {
        id: model.id || 'preview', name: nameIn.value || 'Nom du produit', type: typeSel.value, condition: condSel.value,
        state: typeSel.value === 'usa' ? 'venu-usa' : 'neuf-scelle',
        variants: model.variants.length ? model.variants : [{ label: '128 Go', price: 0 }],
        photos: model.photos.length ? model.photos : [{ src: '/assets/brand/logo.svg', alt: '' }],
        optional: { batteryPct: batIn.value === '' ? null : Number(batIn.value), stockQty: stockIn.value === '' ? null : Number(stockIn.value) },
        soldOut: soldIn.checked, featured: featIn.checked, isNew: newIn.checked, visible: true
      };
      pv.appendChild(previewCard(tmp));
    }
    form.appendChild(previewBox);
    [nameIn, typeSel, condSel, batIn, stockIn, visIn, soldIn, newIn, featIn].forEach(function (el) { el.addEventListener('input', refreshPreview); el.addEventListener('change', refreshPreview); });

    var save = CC.el('button', { type: 'submit', class: 'btn btn-primary', text: 'Enregistrer' });
    var cancel = CC.el('button', { type: 'button', class: 'btn btn-ghost', text: 'Annuler' });
    cancel.addEventListener('click', function () { CC.clear(wrap); });
    form.appendChild(CC.el('div', { class: 'flex gap-8 flex-wrap mt-16' }, [save, cancel]));

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!nameIn.value.trim()) { toast('Le nom est requis', true); return; }
      var validVariants = model.variants.filter(function (v) { return (v.label || '').trim(); });
      if (!validVariants.length) { toast('Ajoutez au moins une variante avec un stockage', true); return; }
      for (var i = 0; i < validVariants.length; i++) { var pr = parseInt(validVariants[i].price, 10); if (isNaN(pr) || pr < 0) { toast('Prix invalide', true); return; } }
      var bat = batIn.value === '' ? null : Number(batIn.value);
      if (bat !== null && (isNaN(bat) || bat < 0 || bat > 100)) { toast('Batterie : 0 à 100', true); return; }
      save.disabled = true;
      var body = {
        name: nameIn.value.trim(), category: catSel.value, type: typeSel.value,
        state: typeSel.value === 'usa' ? 'venu-usa' : (condSel.value || 'neuf-scelle'),
        condition: condSel.value, description: descIn.value,
        variants: validVariants.map(function (v) { return { label: (v.label || '').trim(), price: parseInt(v.price, 10) || 0 }; }),
        photos: model.photos.slice(0, 4),
        optional: {
          colors: colorsIn.value.split(',').map(function (c) { return c.trim(); }).filter(Boolean),
          ram: o.ram || '', batteryPct: bat, cosmetic: o.cosmetic || '', warranty: warIn.value.trim(),
          stockQty: stockIn.value === '' ? null : Math.max(0, parseInt(stockIn.value, 10) || 0),
          unlock: unlockIn.value.trim(), boxContents: boxIn.value.trim()
        },
        visible: visIn.checked, soldOut: soldIn.checked, isNew: newIn.checked, featured: featIn.checked
      };
      var req = isNew ? api('/products', { method: 'POST', body: body }) : api('/products/' + encodeURIComponent(model.id), { method: 'PUT', body: Object.assign({}, model, body) });
      req.then(function () { toast('Produit enregistré'); CC.clear(wrap); loadProducts(function () { renderList(document.getElementById('p-list'), document.getElementById('p-search').value, document.getElementById('p-type').value, document.getElementById('p-status').value); }); })
        .catch(function (e) { toast(e.message, true); save.disabled = false; });
    });

    wrap.appendChild(form); refreshPreview(); wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function previewCard(p) {
    var img = CC.el('img', { alt: p.name, src: (p.photos[0] && p.photos[0].src) || '/assets/brand/logo.svg', width: 400, height: 400 });
    var t = typeOf(p);
    var min = Math.min.apply(null, p.variants.map(function (v) { return v.price; }));
    var max = Math.max.apply(null, p.variants.map(function (v) { return v.price; }));
    return CC.el('div', { class: 'card' }, [
      CC.el('div', { class: 'card-media' }, [img]),
      CC.el('div', { class: 'card-body' }, [
        CC.el('div', { class: 'badges' }, [CC.el('span', { class: 'badge ' + (t === 'usa' ? 'badge-usa' : 'badge-neuf'), text: t === 'usa' ? 'Venu USA' : 'Neuf scellé' })]),
        CC.el('h3', { class: 'card-name', text: p.name }),
        CC.el('p', { class: 'card-meta', text: [p.variants.map(function (v) { return v.label; }).join(' / '), condLabel(p.condition), (t === 'usa' && p.optional.batteryPct != null ? 'Batterie ' + p.optional.batteryPct + ' %' : '')].filter(Boolean).join(' · ') }),
        CC.el('p', { class: 'card-price', text: CC.formatPrice(min) + (max > min ? ' et plus' : '') }),
        CC.el('span', { class: 'btn btn-whatsapp btn-sm btn-block', text: 'Commander sur WhatsApp' })
      ])
    ]);
  }

  // ================= CATÉGORIES =================
  function renderCategories(main) {
    var list = CC.el('div', { class: 'admin-card', id: 'c-list' });
    var addRow = CC.el('div', { class: 'admin-toolbar' }, [
      CC.el('input', { type: 'text', id: 'c-name', placeholder: 'Nom de la catégorie', class: 'grow' }),
      btn('+ Ajouter', function () { var inp = document.getElementById('c-name'); if (!inp.value.trim()) return; cache.categories.push({ id: '', name: inp.value.trim(), order: cache.categories.length, hidden: false }); inp.value = ''; renderCatList(list); })
    ]);
    main.appendChild(addRow); main.appendChild(list);
    var save = CC.el('button', { type: 'button', class: 'btn btn-primary', text: 'Enregistrer les catégories' });
    save.addEventListener('click', saveCategories); main.appendChild(save);
    api('/products', { method: 'GET', headers: { 'X-Coulidiati-Request': '1' } }).then(function (d) { cache.categories = d.categories || []; renderCatList(list); }).catch(function (e) { toast(e.message, true); });
  }

  function renderCatList(list) {
    CC.clear(list);
    cache.categories.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    cache.categories.forEach(function (c, i) {
      var nameIn = CC.el('input', { type: 'text', value: c.name, 'aria-label': 'Nom', class: 'grow' });
      nameIn.addEventListener('input', function () { c.name = nameIn.value; });
      var hid = CC.el('input', { type: 'checkbox', checked: !!c.hidden, 'aria-label': 'Masquer' }); hid.addEventListener('change', function () { c.hidden = hid.checked; });
      var up = btn('↑', function () { if (i > 0) { var t = cache.categories[i - 1]; cache.categories[i - 1] = cache.categories[i]; cache.categories[i] = t; reorder(list); } });
      var down = btn('↓', function () { if (i < cache.categories.length - 1) { var t = cache.categories[i + 1]; cache.categories[i + 1] = cache.categories[i]; cache.categories[i] = t; reorder(list); } });
      var rm = btn('Supprimer', function () { cache.categories.splice(i, 1); renderCatList(list); }, true);
      list.appendChild(CC.el('div', { class: 'admin-row' }, [nameIn, CC.el('label', {}, [hid, document.createTextNode(' masquer')]), CC.el('div', { class: 'admin-actions' }, [up, down, rm])]));
    });
  }
  function reorder(list) { cache.categories.forEach(function (c, i) { c.order = i; }); renderCatList(list); }
  function saveCategories() { cache.categories.forEach(function (c, i) { c.order = i; }); api('/categories', { method: 'PUT', body: { categories: cache.categories } }).then(function () { toast('Catégories enregistrées'); }).catch(function (e) { toast(e.message, true); }); }

  // ================= RÉGLAGES =================
  function renderSettings(main) {
    fetch('/api/catalog').then(function (r) { return r.json(); }).then(function (c) { cache.settings = c.settings || {}; renderSettingsForm(main, cache.settings); }).catch(function () { toast('Réglages indisponibles', true); renderSettingsForm(main, {}); });
  }

  function renderSettingsForm(main, s) {
    CC.clear(main);
    var form = CC.el('form', { class: 'admin-card admin-form' }, [CC.el('h2', { text: 'Réglages de la boutique' })]);
    function f(label, key, type, ph, hint) {
      var inp = CC.el(type === 'textarea' ? 'textarea' : 'input', { id: 's-' + key, name: key, type: type === 'textarea' ? undefined : (type || 'text'), placeholder: ph || '' });
      if (type === 'textarea') { inp.value = s[key] == null ? '' : String(s[key]); } else { inp.value = s[key] == null ? '' : String(s[key]); }
      var kids = [CC.el('label', { for: 's-' + key, text: label }), inp];
      if (hint) kids.push(CC.el('p', { class: 'field-hint', text: hint }));
      return { inp: inp, wrap: CC.el('div', { class: 'field' }, kids) };
    }
    var fields = {};
    function addToggle(key, label, hint) {
      var inp = CC.el('input', { type: 'checkbox', id: 's-' + key, name: key });
      inp.checked = s[key] !== false;
      var kids = [CC.el('label', { class: 'check-row single-check' }, [inp, document.createTextNode(' ' + label)])];
      if (hint) kids.push(CC.el('p', { class: 'field-hint', text: hint }));
      var wrap = CC.el('div', { class: 'field' }, kids);
      fields[key] = inp; form.appendChild(wrap); return inp;
    }

    [
      ['Nom de la boutique', 'name', 'text'],
      ['Slogan / accroche', 'slogan', 'text'],
      ['Texte d’accueil', 'homeText', 'textarea']
    ].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });

    form.appendChild(CC.el('h3', { class: 'settings-group-title', text: 'Contact' }));
    [
      ['WhatsApp (numéro international sans +)', 'whatsapp', 'text', '2290163820954'],
      ['Affichage WhatsApp', 'whatsappDisplay', 'text', '01 63 82 09 54 (+229)'],
      ['E-mail', 'email', 'email'],
      ['Ville', 'city', 'text', 'Parakou (Bénin)']
    ].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });

    form.appendChild(CC.el('h3', { class: 'settings-group-title', text: 'Repère & horaires' }));
    addToggle('showLandmark', 'Afficher le repère / quartier sur le site');
    [['Repère / quartier', 'landmark', 'text', 'Ex. Quartier Zongo, près du marché Arzèkè', 'Adresse ou repère affiché dans Contact et le pied de page.']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });
    addToggle('showMap', 'Afficher un lien Google Maps', 'Activez uniquement si vous avez un lien Google Maps valide.');
    [['Lien Google Maps', 'mapUrl', 'text', 'https://maps.google.com/...', 'Collez ici le lien de partage Google Maps.']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });
    addToggle('showHours', 'Afficher les horaires');
    [['Horaires', 'hours', 'text', 'Lundi – Samedi : 8h00 – 20h00 · Dimanche : 8h00 – 12h00']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });

    form.appendChild(CC.el('h3', { class: 'settings-group-title', text: 'Livraison & paiement' }));
    [['Zones de livraison', 'deliveryZones', 'textarea'], ['Tarifs de livraison', 'deliveryRates', 'textarea', '', 'Laissez vide si vous confirmez les tarifs sur WhatsApp.']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });
    addToggle('showDeliveryRates', 'Afficher les tarifs de livraison sur le site', 'Désactivez si vous préférez confirmer les tarifs uniquement sur WhatsApp.');
    addToggle('showPaymentMethods', 'Afficher les moyens de paiement');
    [['Moyens de paiement', 'paymentMethods', 'textarea', '', 'Ex. Mobile Money, espèces, virement — confirmé sur WhatsApp.']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });

    form.appendChild(CC.el('h3', { class: 'settings-group-title', text: 'Confiance & troc' }));
    addToggle('showGuarantee', 'Afficher la garantie sur le site');
    [['Garantie', 'guarantee', 'textarea', '', 'Conditions de garantie affichées sur le site et en FAQ.']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });
    [['Texte de réassurance', 'reassurance', 'textarea', '', 'Court texte de confiance (optionnel).'],
     ['Règles du troc', 'trocRules', 'textarea']].forEach(function (def) { var x = f(def[0], def[1], def[2], def[3], def[4]); fields[def[1]] = x.inp; form.appendChild(x.wrap); });

    var logoPrev = CC.el('img', { src: s.logoUrl || '/assets/brand/logo.svg', alt: '', width: 56, height: 56 });
    var logoIn = CC.el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Remplacer le logo' });
    var logoUrlIn = CC.el('input', { type: 'text', id: 's-logoUrl', name: 'logoUrl', value: s.logoUrl || '', placeholder: '/assets/brand/logo.svg' });
    logoIn.addEventListener('change', function () { var file = logoIn.files && logoIn.files[0]; if (!file) return; compressImage(file, 512, 0.9).then(function (c) { return uploadImage(c.blob, c.mime); }).then(function (src) { logoUrlIn.value = src; logoPrev.src = src; toast('Logo chargé'); }).catch(function (e) { toast(e.message, true); }); });
    form.appendChild(CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Logo' }), logoPrev, logoIn, logoUrlIn]));
    fields.logoUrl = logoUrlIn;

    var save = CC.el('button', { type: 'submit', class: 'btn btn-primary', text: 'Enregistrer les réglages' });
    form.appendChild(save);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault(); save.disabled = true;
      var patch = {};
      Object.keys(fields).forEach(function (k) {
        var inp = fields[k];
        patch[k] = inp.type === 'checkbox' ? !!inp.checked : inp.value;
      });
      api('/settings', { method: 'PUT', body: patch }).then(function () { toast('Réglages enregistrés'); }).catch(function (e) { toast(e.message, true); }).then(function () { save.disabled = false; });
    });
    main.appendChild(form);
  }

  // ================= SAUVEGARDE =================
  function renderBackup(main) {
    var card = CC.el('div', { class: 'admin-card' }, [CC.el('h2', { text: 'Sauvegarde et restauration' })]);
    var exp = CC.el('button', { type: 'button', class: 'btn btn-primary', text: 'Exporter le catalogue' });
    exp.addEventListener('click', function () { window.location.href = '/api/export'; });
    var fileIn = CC.el('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Restaurer une sauvegarde' });
    var rest = btn('Restaurer la sauvegarde', function () {
      var file = fileIn.files && fileIn.files[0]; if (!file) { toast('Choisissez un fichier .json', true); return; }
      if (!window.confirm('Restaurer cette sauvegarde ? Le catalogue actuel sera remplacé.')) return;
      var reader = new FileReader();
      reader.onload = function () { var data; try { data = JSON.parse(reader.result); } catch (e) { toast('Fichier invalide', true); return; } api('/import', { method: 'POST', body: { catalog: data } }).then(function () { toast('Catalogue restauré'); }).catch(function (e) { toast(e.message, true); }); };
      reader.readAsText(file);
    });
    card.appendChild(CC.el('p', { class: 'hint', text: 'Exportez un fichier .json de sauvegarde, restaurez-le en un bouton.' }));
    card.appendChild(exp); card.appendChild(CC.el('hr')); card.appendChild(fileIn); card.appendChild(rest);
    main.appendChild(card);
  }

  // ================= MOT DE PASSE =================
  function renderPassword(main) {
    var oldIn = CC.el('input', { type: 'password', autocomplete: 'current-password', required: true });
    var newIn = CC.el('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: 12 });
    var confIn = CC.el('input', { type: 'password', autocomplete: 'new-password', required: true });
    var form = CC.el('form', { class: 'admin-card' }, [
      CC.el('h2', { text: 'Changer le mot de passe' }),
      CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Ancien mot de passe' }), oldIn]),
      CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Nouveau mot de passe (12 caractères minimum)' }), newIn]),
      CC.el('div', { class: 'field' }, [CC.el('label', { text: 'Confirmer le nouveau mot de passe' }), confIn]),
      CC.el('button', { type: 'submit', class: 'btn btn-primary', text: 'Changer le mot de passe' })
    ]);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (newIn.value !== confIn.value) { toast('Les nouveaux mots de passe diffèrent', true); return; }
      if (newIn.value.length < 12) { toast('Nouveau mot de passe trop court', true); return; }
      api('/change-code', { method: 'POST', body: { oldPassword: oldIn.value, newPassword: newIn.value } }).then(function () { toast('Mot de passe changé'); oldIn.value = newIn.value = confIn.value = ''; }).catch(function (e) { toast(e.message, true); });
    });
    main.appendChild(form);
  }

  // ---------------- boot ----------------
  renderLogin();
})();
