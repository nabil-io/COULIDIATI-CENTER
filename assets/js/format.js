/* COULIDIATI CENTER — helpers purs (JS sans dépendance) */
(function (global) {
  'use strict';

  function formatPrice(n) {
    var num = Number(n) || 0;
    return new Intl.NumberFormat('fr-FR').format(Math.round(num)).replace(/\u202f|\u00a0/g, ' ') + ' FCFA';
  }

  var STATE_LABELS = {
    'neuf-scelle': 'Neuf scellé',
    'venu-usa': 'Venu USA',
    'occasion-locale': 'Occasion locale',
    autre: 'Autre'
  };
  var CONDITION_LABELS = {
    'neuf-scelle': 'Neuf scellé',
    'comme-neuf': 'Comme neuf',
    'tres-bon': 'Très bon état',
    bon: 'Bon état'
  };
  var CONDITION_DESCS = {
    'neuf-scelle': 'Jamais ouvert, blister d’origine.',
    'comme-neuf': 'Aucune trace visible.',
    'tres-bon': 'Micro-rayures invisibles à 30 cm.',
    bon: 'Traces d’usage visibles, fonctionnement parfait.'
  };

  function stateLabel(s) { return STATE_LABELS[s] || 'Autre'; }
  function conditionLabel(c) { return CONDITION_LABELS[c] || ''; }
  function conditionDesc(c) { return CONDITION_DESCS[c] || ''; }
  function typeOf(p) { return p.type || (p.category === 'venus-usa' || p.state === 'venu-usa' ? 'usa' : 'neuf'); }
  function typeLabel(p) { return typeOf(p) === 'usa' ? 'Venu USA' : 'Neuf scellé'; }
  function displayCondition(p) {
    var c = p.condition || (p.state === 'neuf-scelle' ? 'neuf-scelle' : '');
    return conditionLabel(c) || (typeOf(p) === 'usa' ? 'Venu USA' : stateLabel(p.state));
  }
  function stateBadgeClass(s) {
    return ({ 'neuf-scelle': 'badge-neuf', 'venu-usa': 'badge-usa', 'occasion-locale': 'badge-occasion', autre: 'badge-autre' })[s] || 'badge-autre';
  }

  // crée un élément DOM ; texte toujours via textContent (anti-XSS)
  function el(tag, props, children) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        if (k === 'class') node.className = props[k];
        else if (k === 'text') node.textContent = props[k];
        else if (k === 'html') { /* volontairement non supporté : anti-XSS */ }
        else if (k === 'dataset') { Object.keys(props[k]).forEach(function (d) { node.dataset[d] = props[k][d]; }); }
        else if (k in node) { try { node[k] = props[k]; } catch (e) { node.setAttribute(k, props[k]); } }
        else node.setAttribute(k, props[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  // construction du message WhatsApp prérempli (encodeURIComponent)
  function whatsappOrderUrl(settings, product, variant) {
    var num = String((settings && settings.whatsapp) || '2290163820954').replace(/[^\d]/g, '');
    var model = (product && product.name) || '[Modèle]';
    var storage = (variant && variant.label) || '[Stockage]';
    var colors = (product && product.optional && product.optional.colors) || [];
    var color = colors.length ? colors.join('/') : '[Couleur]';
    var etat = displayCondition(product) || '[État]';
    var price = formatPrice(variant && variant.price);
    var msg = 'Bonjour COULIDIATI CENTER 👋 Je suis intéressé(e) par : ' + model + ' ' + storage + ' – ' + color + ' – ' + etat + ' – ' + price + '. Est-il toujours disponible ?';
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(msg);
  }

  global.CC = {
    formatPrice: formatPrice, stateLabel: stateLabel, stateBadgeClass: stateBadgeClass,
    conditionLabel: conditionLabel, conditionDesc: conditionDesc, typeOf: typeOf, typeLabel: typeLabel, displayCondition: displayCondition,
    el: el, clear: clear, whatsappOrderUrl: whatsappOrderUrl, STATE_LABELS: STATE_LABELS, CONDITION_LABELS: CONDITION_LABELS, CONDITION_DESCS: CONDITION_DESCS
  };
})(window);
