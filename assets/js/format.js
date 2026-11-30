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
  function stateLabel(s) { return STATE_LABELS[s] || 'Autre'; }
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
  function whatsappOrderUrl(settings, product, variant, productUrl) {
    var num = String((settings && settings.whatsapp) || '2290163820954').replace(/[^\d]/g, '');
    var lines = [
      'Bonjour, je souhaite commander :',
      'Modèle : ' + (product.name || ''),
      'État : ' + stateLabel(product.state),
      'Stockage choisi : ' + ((variant && variant.label) || ''),
      'Prix : ' + formatPrice(variant && variant.price),
      'Lien : ' + (productUrl || '')
    ];
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  global.CC = { formatPrice: formatPrice, stateLabel: stateLabel, stateBadgeClass: stateBadgeClass, el: el, clear: clear, whatsappOrderUrl: whatsappOrderUrl, STATE_LABELS: STATE_LABELS };
})(window);
