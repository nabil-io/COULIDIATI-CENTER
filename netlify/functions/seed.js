// ============================================================
// COULIDIATI CENTER — données de départ
// Au premier appel, si le stockage est vide, les fonctions
// remplissent les catégories et les 10 modèles ci-dessous.
// Photos servies depuis assets/products/.
// Règle absolue : aucune information inventée. Champs non fournis
// par le vendeur restent vides (couleurs, batterie, garantie, stock…).
// ============================================================

const SETTINGS = {
  name: 'COULIDIATI CENTER',
  slogan: 'Vos téléphones, neufs ou venus USA, au meilleur prix',
  logoUrl: '/assets/brand/logo.svg',
  whatsapp: '2290163820954', // +229 01 63 82 09 54
  whatsappDisplay: '01 63 82 09 54 (+229)',
  email: 'Coulidiatisalmon6@gmail.com',
  city: 'Parakou (Bénin)',
  deliveryZones: 'Livraison partout au Bénin et au Burkina Faso.',
  deliveryRates: '', // tarifs non communiqués : champ libre
  payment: '', // non communiqué : champ libre, masqué s'il est vide
  trocRules:
    "Le client envoie son téléphone, la boutique l'estime, le client complète l'argent nécessaire pour l'échanger contre le modèle voulu.",
  homeText:
    'COULIDIATI CENTER, votre boutique de téléphones à Parakou. Neufs scellés, iPhone venus USA, et troc.',
  currency: 'FCFA',
};

const CATEGORIES = [
  { id: 'neufs-scelles', name: 'Neufs scellés', order: 1, hidden: false },
  { id: 'venus-usa', name: 'Venus USA', order: 2, hidden: false },
  { id: 'occasion-locale', name: 'Occasion locale', order: 3, hidden: false },
  { id: 'accessoires', name: 'Accessoires', order: 4, hidden: false },
  { id: 'troc', name: 'Troc', order: 5, hidden: true }, // page dédiée, pas une catégorie produit
];

// États possibles d'un produit.
const STATES = [
  { id: 'neuf-scelle', label: 'Neuf scellé' },
  { id: 'venu-usa', label: 'Venu USA' },
  { id: 'occasion-locale', label: 'Occasion locale' },
  { id: 'autre', label: 'Autre' },
];

function product(p) {
  return Object.assign(
    {
      id: p.id,
      name: p.name,
      category: p.category,
      state: p.state,
      variants: p.variants, // [{ label, price }] price = entier FCFA
      description: p.description || '',
      photos: p.photos || [], // [{ id, src, alt }]
      optional: {
        colors: [],
        ram: '',
        batteryPct: null,
        cosmetic: '',
        warranty: '',
        stockQty: null,
      },
      visible: true,
      soldOut: false,
      isNew: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    p
  );
}

const PRODUCTS = [
  product({
    id: 'samsung-galaxy-a57-5g',
    name: 'Samsung Galaxy A57 5G',
    category: 'neufs-scelles',
    state: 'neuf-scelle',
    // « 5G » est le réseau, pas le stockage. Stockage à renseigner.
    variants: [{ label: 'À renseigner', price: 250000 }],
    photos: [{ id: 'galaxy-a57', src: '/assets/products/galaxy-a57.jpg', alt: 'Samsung Galaxy A57 5G scellé' }],
  }),
  product({
    id: 'samsung-galaxy-a17',
    name: 'Samsung Galaxy A17',
    category: 'neufs-scelles',
    state: 'neuf-scelle',
    variants: [
      { label: '128 Go', price: 110000 },
      { label: '256 Go', price: 135000 },
    ],
    photos: [{ id: 'galaxy-a17', src: '/assets/products/galaxy-a17.jpg', alt: 'Samsung Galaxy A17 scellé' }],
  }),
  product({
    id: 'samsung-galaxy-a06',
    name: 'Samsung Galaxy A06',
    category: 'neufs-scelles',
    state: 'neuf-scelle',
    variants: [
      { label: '64 Go', price: 70000 },
      { label: '128 Go', price: 80000 },
    ],
    photos: [{ id: 'galaxy-a06', src: '/assets/products/galaxy-a06.jpg', alt: 'Samsung Galaxy A06 scellé' }],
  }),
  product({
    id: 'samsung-galaxy-a16',
    name: 'Samsung Galaxy A16',
    category: 'neufs-scelles',
    state: 'neuf-scelle',
    variants: [
      { label: '128 Go', price: 95000 },
      { label: '256 Go', price: 125000 },
    ],
    photos: [{ id: 'galaxy-a16', src: '/assets/products/galaxy-a16.jpg', alt: 'Samsung Galaxy A16 scellé' }],
  }),
  product({
    id: 'samsung-galaxy-a07',
    name: 'Samsung Galaxy A07',
    category: 'neufs-scelles',
    state: 'neuf-scelle',
    variants: [
      { label: '64 Go', price: 75000 },
      { label: '128 Go', price: 85000 },
    ],
    photos: [{ id: 'galaxy-a07', src: '/assets/products/galaxy-a07.jpg', alt: 'Samsung Galaxy A07 scellé' }],
  }),
  product({
    id: 'iphone-11-pro',
    name: 'iPhone 11 Pro',
    category: 'venus-usa',
    state: 'venu-usa',
    variants: [
      { label: '64 Go', price: 135000 },
      { label: '256 Go', price: 155000 },
    ],
    photos: [{ id: 'iphone-11-pro', src: '/assets/products/iphone-11-pro.jpg', alt: 'iPhone 11 Pro venu USA' }],
  }),
  product({
    id: 'iphone-12-pro',
    name: 'iPhone 12 Pro',
    category: 'venus-usa',
    state: 'venu-usa',
    variants: [
      { label: '128 Go', price: 170000 },
      { label: '256 Go', price: 190000 },
    ],
    photos: [{ id: 'iphone-12-pro', src: '/assets/products/iphone-12-pro.jpg', alt: 'iPhone 12 Pro venu USA' }],
  }),
  product({
    id: 'iphone-13',
    name: 'iPhone 13',
    category: 'venus-usa',
    state: 'venu-usa',
    variants: [
      { label: '128 Go', price: 180000 },
      { label: '256 Go', price: 200000 },
    ],
    photos: [{ id: 'iphone-13', src: '/assets/products/iphone-13.jpg', alt: 'iPhone 13 venu USA' }],
  }),
  product({
    id: 'iphone-13-pro',
    name: 'iPhone 13 Pro',
    category: 'venus-usa',
    state: 'venu-usa',
    variants: [
      { label: '128 Go', price: 230000 },
      { label: '256 Go', price: 250000 },
    ],
    photos: [{ id: 'iphone-13-pro', src: '/assets/products/iphone-13-pro.jpg', alt: 'iPhone 13 Pro venu USA' }],
  }),
  product({
    id: 'iphone-14-pro-max',
    name: 'iPhone 14 Pro Max',
    category: 'venus-usa',
    state: 'venu-usa',
    variants: [
      { label: '128 Go', price: 330000 },
      { label: '256 Go', price: 350000 },
    ],
    photos: [{ id: 'iphone-14-pro-max', src: '/assets/products/iphone-14-pro-max.jpg', alt: 'iPhone 14 Pro Max venu USA' }],
  }),
];

module.exports = { SETTINGS, CATEGORIES, STATES, PRODUCTS };
