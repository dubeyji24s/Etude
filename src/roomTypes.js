/*
 * ÉTUDE · ROOMS OF THE WORLD (owner, Dec 9, 2026: "there should be an option to search, and they can search for any type of room
 * in the world, and we should have that type").
 *
 * Each room type is drawn from one of the seven 3D bases (bedroom, office, living, kitchen, kids, patio, balcony), then given the
 * pieces that define it.
 * A search that matches nothing here still gets a room: guessRoom() picks the closest base from the words typed.
 */

/**
 * A piece: [name, 3D kind (or model shape), colour, [width, height, depth] m, where, shape].
 * where = [x, z, facing in degrees (0 faces the room's front, 180 faces the back wall, 90 faces right, -90 faces left), height of its base].
 * Studio walls: back wall z = -3, left wall x = -3.2; the open floor runs to about x 4.5 and z 1.5.
 *
 * Owner, Dec 11, 2026: a room type is REDESIGNED as that room, not the base room with a few extras dropped in. So each type
 * switches OFF the base pieces that do not belong (`off`: a home cinema has no sofa, coffee table or small TV), can force base
 * switches (`on`) and places its signature pieces deliberately: facing what they should face, at the right spacing.
 */
const P = (name, cat3d, color, size, at, shape) => ({ name, cat3d, color, size, ...(at ? { at } : {}), ...(shape ? { shape } : {}) })
/** Facing (degrees) from (x, z) towards (tx, tz). */
const look = (x, z, tx, tz) => Math.round((Math.atan2(tx - x, tz - z) * 180) / Math.PI)

// Base pieces by room (for `off`)
const LIVING_ALL = ['sofa', 'coffeetable', 'accentchair', 'pouf', 'sidetable', 'plant', 'art', 'console', 'tv', 'tvlight', 'floorlamp', 'rug']
const BED_ALL = ['bed', 'bedding', 'nightstand', 'lighting', 'console', 'mirror', 'nookdesk', 'nookchair', 'nookmirror', 'nooklaptop', 'accentchair', 'floorlamp', 'bench', 'rug', 'art']
const NOOK = ['nookdesk', 'nookchair', 'nookmirror', 'nooklaptop']
const DESK_SET = ['desk', 'display', 'peripherals', 'chair', 'desklamp', 'coffee']
const KITCHEN_RUN = ['cabinets', 'upper', 'fridge', 'range', 'sink', 'espresso', 'mixer', 'herbs', 'runner']
const KIDS_BED = ['kidsbed', 'kidsbedding']

// A home cinema: two rows of theatre recliners, the back row raised on a riser, all centred on and facing one big screen.
// Living base (Dec 11): sofa at x 0.9…2.0 facing the left (TV) wall, coffee table at (-0.45, -1.25), armchair at (-0.6, -2.55).
const LT = [-0.45, -1.25]
const CIN = { x: 0.45, front: -0.85, back: 0.62 }
const seatPair = (x, z, y = 0) => P('Leather Theater Recliners (pair)', 'recliner', '#2a2320', [2.0, 1.02, 0.98], [x, z, 180, y], 'theater')

export const ROOM_TYPES = [
  // ---- Living & entertaining
  { id: 'home-cinema', name: 'Home Cinema', base: 'living', aka: ['home theater', 'home theatre', 'media room', 'movie room', 'screening room', 'tv room', 'cinema'],
    off: LIVING_ALL,
    extras: [
      P('120" Cinema Projector Screen', 'tv', '#151515', [2.6, 1.46, 0.05], [CIN.x, -2.98, 0, 0.78], 'cinema'),
      P('Dolby Atmos Soundbar', 'soundbar', '#151515', [1.3, 0.08, 0.14], [CIN.x, -2.88, 0, 0.6]),
      P('Tower Speaker', 'speaker', '#151515', [0.3, 1.1, 0.32], [-1.35, -2.75, 0], 'speaker'),
      P('Tower Speaker', 'speaker', '#151515', [0.3, 1.1, 0.32], [2.25, -2.75, 0], 'speaker'),
      P('Cinema Carpet', 'rug', '#2b2226', [5.6, 0.02, 3.9], [CIN.x, -0.55, 0], 'flat'),
      P('Carpeted Seating Riser', 'riser', '#2b2226', [4.9, 0.2, 1.35], [CIN.x, CIN.back, 0]),
      seatPair(CIN.x - 1.15, CIN.front), seatPair(CIN.x + 1.15, CIN.front),
      seatPair(CIN.x - 1.15, CIN.back, 0.2), seatPair(CIN.x + 1.15, CIN.back, 0.2),
      P('Snack Bar Cabinet', 'cabinet', '#1c1a1a', [1.6, 0.9, 0.45], [-2.95, -1.75, 90]),
      P('Beverage Fridge', 'minifridge', '#151515', [0.6, 0.85, 0.6], [-2.88, -0.55, 90]),
      P('Blackout Velvet Curtains', 'curtain', '#2a1d22', [1.8, 2.75, 0.12], [-3.1, 0.95, 90]),
    ] },
  { id: 'formal-living', name: 'Formal Living Room', base: 'living', aka: ['drawing room', 'parlour', 'parlor', 'salon', 'sitting room', 'front room', 'reception room'],
    off: ['console', 'tv', 'tvlight', 'pouf', 'accentchair'],
    extras: [
      P('Stage Piano on Stand', 'piano', '#0d0d0d', [1.4, 0.95, 0.4], [-2.55, -2.45, 45]),
      P('Wingback Chair', 'wing', '#5a4632', [0.82, 1.08, 0.86], [-1.65, -1.85, look(-1.65, -1.85, ...LT)]),
      P('Wingback Chair', 'wing', '#5a4632', [0.82, 1.08, 0.86], [-1.65, -0.65, look(-1.65, -0.65, ...LT)]),
      P('Crystal Table Lamp', 'tablelamp', '#e8e4dc', [0.35, 0.65, 0.35], [1.4, 0.5, 0, 0.5]),
      P('Marble Console Table', 'table', '#eeeae2', [1.4, 0.8, 0.4], [-2.95, -1.25, 90], 'console'),
    ] },
  { id: 'family-room', name: 'Family Room', base: 'living', aka: ['den', 'great room', 'lounge', 'hangout room', 'rec room', 'recreation room'],
    off: ['accentchair', 'pouf', 'plant'],
    extras: [
      P('Power Recliner', 'recliner', '#6b5a48', [0.95, 1.02, 0.98], [-0.55, -2.4, look(-0.55, -2.4, -3.2, -1.25)]),
      P('Oversized Bean Bag', 'beanbag', '#8a7a66', [1.0, 0.7, 1.0], [-1.25, 0.35, look(-1.25, 0.35, -3.2, -1.25)]),
      P('Board Game Shelf', 'bookcase', '#7a5a3a', [0.9, 1.8, 0.35], [3.45, -2.8, 0]),
      P('Throw Blanket Basket', 'basket', '#c8b48e', [0.45, 0.45, 0.45], [2.3, 0.45, 0]),
    ] },
  { id: 'game-room', name: 'Game Room', base: 'living', aka: ['games room', 'gaming room', 'arcade room', 'man cave', 'billiards room', 'pool room', 'esports room'],
    off: ['coffeetable', 'pouf', 'accentchair', 'sidetable', 'plant', 'floorlamp', 'art'],
    extras: [
      P('Arcade Cabinet', 'cabinet', '#1a1a2e', [0.7, 1.75, 0.75], [2.85, -2.6, 0]),
      P('Arcade Cabinet', 'cabinet', '#2e1a2a', [0.7, 1.75, 0.75], [3.7, -2.6, 0]),
      P('Gaming Chair', 'gaming', '#151515', [0.7, 1.3, 0.7], [-1.0, 0.25, look(-1.0, 0.25, -3.2, -1.25)]),
      P('Gaming Console', 'gadget', '#f2f2f2', [0.4, 0.1, 0.3], [-2.98, -0.75, 90, 0.665], 'console'),
      P('VR Headset', 'vr', '#ececec', [0.2, 0.12, 0.2], [-2.98, -1.85, 90, 0.665]),
      P('Neon Wall Art', 'wallart', '#7a5ea8', [1.4, 0.9, 0.04], [0.45, -2.98, 0, 1.45]),
      P('Gaming Rug', 'rug', '#2a2a3a', [3.6, 0.02, 2.8], [-0.4, -1.25, 0], 'flat'),
    ] },
  { id: 'music-room', name: 'Music Room', base: 'living', aka: ['music studio', 'recording studio', 'piano room', 'practice room', 'listening room', 'vinyl room'],
    off: ['tv', 'tvlight', 'pouf', 'plant', 'floorlamp'],
    extras: [
      P('Upright Piano', 'piano', '#1b1410', [1.5, 1.25, 0.6], [3.15, -2.65, 0]),
      P('Turntable', 'turntable', '#2b2b2b', [0.45, 0.15, 0.35], [-2.98, -1.25, 90, 0.665]),
      P('Bookshelf Speakers', 'bookspeakers', '#3a2a1e', [0.2, 0.3, 0.25], [-2.98, -1.95, 90, 0.665]),
      P('Studio Headphones', 'headphones', '#151515', [0.2, 0.22, 0.1]),
    ] },
  { id: 'library', name: 'Home Library', base: 'living', aka: ['library', 'reading room', 'book room', 'reading nook', 'book nook'],
    off: ['console', 'tv', 'tvlight', 'pouf', 'accentchair', 'plant'],
    extras: [
      P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4], [-2.98, -2.15, 90]),
      P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4], [-2.98, -0.9, 90]),
      P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4], [3.35, -2.78, 0]),
      P('Leather Club Chair', 'club', '#5a3a22', [0.86, 0.76, 0.9], [-1.6, -0.2, look(-1.6, -0.2, ...LT)]),
      P('Library Globe', 'globe', '#a88a5a', [0.45, 0.95, 0.45], [-2.3, 0.35, 0]),
    ] },
  { id: 'bar', name: 'Home Bar & Lounge', base: 'living', aka: ['bar', 'wine bar', 'cocktail lounge', 'basement bar', 'speakeasy', 'pub', 'whisky room', 'cigar lounge'],
    off: ['console', 'tv', 'tvlight', 'pouf', 'accentchair'],
    extras: [
      P('Bar Counter', 'cabinet', '#3b2a1c', [2.4, 1.05, 0.6], [-2.88, -1.45, 90]),
      P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45], [-2.2, -2.15, -90]),
      P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45], [-2.2, -1.45, -90]),
      P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45], [-2.2, -0.75, -90]),
      P('Wine Fridge', 'minifridge', '#151515', [0.6, 0.85, 0.6], [-2.88, 0.05, 90]),
      P('Bar Cart', 'cart', '#b8975a', [0.8, 0.85, 0.45], [3.4, -1.55, -90]),
    ] },
  { id: 'wine-cellar', name: 'Wine Cellar', base: 'living', aka: ['wine cellar', 'wine room', 'cellar', 'tasting room'],
    off: ['sofa', 'coffeetable', 'accentchair', 'pouf', 'sidetable', 'plant', 'console', 'tv', 'tvlight', 'floorlamp', 'art'],
    extras: [
      P('Wine Rack Wall', 'cube', '#4a3020', [1.8, 2.1, 0.4], [-1.55, -2.78, 0]),
      P('Wine Rack Wall', 'cube', '#4a3020', [1.8, 2.1, 0.4], [0.45, -2.78, 0]),
      P('Wine Rack Wall', 'cube', '#4a3020', [1.8, 2.1, 0.4], [2.45, -2.78, 0]),
      P('Wine Rack Wall', 'cube', '#4a3020', [1.8, 2.1, 0.4], [-2.98, -1.0, 90]),
      P('Tasting Barrel Table', 'sidetable', '#6b4a2e', [0.6, 1.0, 0.6], [0.45, -1.0, 0], 'drum'),
      P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45], [-0.2, -0.55, look(-0.2, -0.55, 0.45, -1.0)]),
      P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45], [1.1, -0.55, look(1.1, -0.55, 0.45, -1.0)]),
      P('Wine Fridge', 'minifridge', '#151515', [0.6, 0.85, 0.6], [3.75, -2.7, 0]),
    ] },
  { id: 'sunroom', name: 'Sunroom', base: 'living', aka: ['sun room', 'conservatory', 'solarium', 'garden room', 'orangery', 'florida room', 'winter garden'],
    off: ['console', 'tv', 'tvlight', 'pouf', 'accentchair', 'floorlamp'],
    extras: [
      P('Rattan Egg Chair', 'egg', '#c8a87a', [0.95, 1.9, 0.95], [-0.7, -2.45, look(-0.7, -2.45, ...LT)]),
      P('Fiddle-Leaf Fig', 'plant', '#3f6b3a', [0.6, 1.8, 0.6], [-2.7, 0.35, 0]),
      P('Olive Topiary', 'topiary', '#5e7552', [0.5, 1.4, 0.5], [2.6, -2.6, 0]),
      P('Fiddle-Leaf Fig', 'plant', '#3f6b3a', [0.6, 1.8, 0.6], [-2.7, -2.5, 0]),
      P('Orchid', 'orchid', '#f2f0f4', [0.25, 0.6, 0.25]),
    ] },
  { id: 'majlis', name: 'Majlis', base: 'living', aka: ['majlis', 'diwan', 'divan room', 'arabic sitting room', 'guest majlis'],
    off: ['sofa', 'coffeetable', 'accentchair', 'pouf', 'sidetable', 'console', 'tv', 'tvlight', 'floorlamp', 'rug', 'plant'],
    extras: [
      P('Hand-Knotted Rug', 'rug', '#8a3b2a', [4.4, 0.02, 3.2], [0.2, -1.35, 0], 'pattern'),
      P('Floor Cushion Seating', 'ottoman', '#7a2e2e', [3.0, 0.35, 0.8], [0.2, -2.55, 0], 'flat'),
      P('Floor Cushion Seating', 'ottoman', '#7a2e2e', [2.4, 0.35, 0.8], [-2.75, -1.1, 90], 'flat'),
      P('Floor Cushion Seating', 'ottoman', '#7a2e2e', [2.4, 0.35, 0.8], [2.95, -1.1, -90], 'flat'),
      P('Low Brass Tray Table', 'ctable', '#b8975a', [0.9, 0.35, 0.9], [0.2, -1.25, 0]),
      P('Incense Burner', 'vase', '#b8975a', [0.2, 0.35, 0.2], [0.2, -1.25, 0, 0.35]),
      P('Brass Lantern', 'lantern', '#b8975a', [0.3, 0.6, 0.3], [-2.75, -2.65, 0]),
      P('Brass Lantern', 'lantern', '#b8975a', [0.3, 0.6, 0.3], [2.95, -2.65, 0]),
    ] },
  { id: 'tatami', name: 'Tatami Room', base: 'living', aka: ['tatami', 'washitsu', 'japanese room', 'zen room', 'tea room', 'tea ceremony room'],
    off: ['sofa', 'coffeetable', 'accentchair', 'pouf', 'sidetable', 'console', 'tv', 'tvlight', 'floorlamp', 'rug', 'plant'],
    extras: [
      P('Tatami Mats', 'rug', '#c9b98a', [3.6, 0.03, 2.7], [0.45, -1.45, 0], 'flat'),
      P('Low Tea Table', 'ctable', '#5a3e28', [1.0, 0.35, 0.7], [0.45, -1.45, 0]),
      P('Zabuton Floor Cushion', 'ottoman', '#3a4a3a', [0.6, 0.12, 0.6], [0.45, -2.2, 0], 'round'),
      P('Zabuton Floor Cushion', 'ottoman', '#3a4a3a', [0.6, 0.12, 0.6], [0.45, -0.7, 0], 'round'),
      P('Zabuton Floor Cushion', 'ottoman', '#3a4a3a', [0.6, 0.12, 0.6], [-0.45, -1.45, 0], 'round'),
      P('Zabuton Floor Cushion', 'ottoman', '#3a4a3a', [0.6, 0.12, 0.6], [1.35, -1.45, 0], 'round'),
      P('Bonsai', 'plant', '#486a3e', [0.4, 0.5, 0.4], [-2.55, -2.6, 0]),
      P('Paper Floor Lantern', 'lamp', '#f2ead8', [0.4, 0.9, 0.4], [2.85, -2.6, 0]),
    ] },
  { id: 'gallery', name: 'Art Gallery Room', base: 'living', aka: ['gallery', 'art room', 'collector room', 'exhibition room', 'museum room'],
    off: ['sofa', 'coffeetable', 'accentchair', 'pouf', 'sidetable', 'plant', 'console', 'tv', 'tvlight', 'floorlamp', 'rug'],
    extras: [
      P('Gallery Artwork', 'wallart', '#d8c3a0', [1.4, 1.0, 0.04], [-1.95, -2.98, 0, 1.25]),
      P('Gallery Artwork', 'wallart', '#8a6a9a', [1.4, 1.0, 0.04], [2.85, -2.98, 0, 1.25]),
      P('Gallery Artwork', 'wallart', '#c87a5a', [1.6, 1.1, 0.04], [-3.18, -1.25, 90, 1.2]),
      P('Marble Pedestal', 'pedestal', '#eeeae2', [0.4, 1.0, 0.4], [-0.9, -1.6, 0]),
      P('Bronze Sculpture', 'sculpture', '#6b4a2e', [0.4, 0.7, 0.3], [-0.9, -1.6, 0, 1.0]),
      P('Marble Pedestal', 'pedestal', '#eeeae2', [0.4, 1.0, 0.4], [1.8, -1.6, 0]),
      P('Bronze Sculpture', 'sculpture', '#b8975a', [0.4, 0.7, 0.3], [1.8, -1.6, 0, 1.0]),
      P('Gallery Bench', 'bench', '#3b2a1c', [1.6, 0.45, 0.5], [0.45, -0.2, 0]),
    ] },
  { id: 'dining-room', name: 'Dining Room', base: 'kitchen', aka: ['dining', 'formal dining', 'dining hall', 'supper room', 'banquet room'],
    off: [...KITCHEN_RUN, 'island', 'stools', 'tv'],
    extras: [
      P('Dining Table for 8', 'table', '#4a3020', [2.4, 0.76, 1.0], [0, -1.05, 0], 'dining'),
      ...[-0.75, 0, 0.75].flatMap((x) => [
        P('Upholstered Dining Chair', 'chair', '#8a6a46', [0.5, 0.9, 0.55], [x, -1.83, 0], 'dining'),
        P('Upholstered Dining Chair', 'chair', '#8a6a46', [0.5, 0.9, 0.55], [x, -0.27, 180], 'dining'),
      ]),
      P('Upholstered Dining Chair', 'chair', '#8a6a46', [0.5, 0.9, 0.55], [-1.55, -1.05, 90], 'dining'),
      P('Upholstered Dining Chair', 'chair', '#8a6a46', [0.5, 0.9, 0.55], [1.55, -1.05, -90], 'dining'),
      P('Sideboard', 'table', '#3b2a1c', [1.8, 0.8, 0.45], [0, -2.75, 0], 'console'),
      P('China Cabinet', 'cabinet', '#3b2a1c', [1.2, 2.0, 0.45], [-2.95, -1.05, 90]),
      P('Dining Room Artwork', 'wallart', '#d8c3a0', [1.4, 0.9, 0.04], [0, -2.98, 0, 1.35]),
    ] },
  { id: 'breakfast-nook', name: 'Breakfast Nook', base: 'kitchen', aka: ['breakfast room', 'nook', 'banquette', 'eat-in kitchen'],
    off: ['island', 'stools', 'tv', 'pendants'],
    extras: [
      P('Banquette Bench', 'bench', '#8a6a46', [1.5, 0.45, 0.5], [-2.9, -0.75, 90]),
      P('Round Pedestal Table', 'table', '#e8e2d8', [0.9, 0.75, 0.9], [-2.05, -0.75, 0], 'round'),
      P('Wishbone Chair', 'wishbone', '#8a6a46', [0.55, 0.76, 0.5], [-1.3, -0.75, -90]),
      P('Wishbone Chair', 'wishbone', '#8a6a46', [0.55, 0.76, 0.5], [-2.05, 0.05, 180]),
      P('Wishbone Chair', 'wishbone', '#8a6a46', [0.55, 0.76, 0.5], [-2.05, -1.55, 0]),
    ] },
  // ---- Kitchens & service
  { id: 'butlers-pantry', name: "Butler's Pantry", base: 'kitchen', aka: ['pantry', 'scullery', 'larder', 'walk-in pantry', 'prep kitchen'],
    off: ['island', 'stools', 'tv', 'pendants', 'range'],
    extras: [
      P('Pantry Shelving', 'bookcase', '#e8e2d8', [1.4, 2.1, 0.4], [-2.98, -1.55, 90]),
      P('Pantry Shelving', 'bookcase', '#e8e2d8', [1.4, 2.1, 0.4], [-2.98, -0.1, 90]),
      P('Coffee Station', 'espresso', '#2a2a2a', [0.35, 0.4, 0.4]),
      P('Storage Baskets', 'basket', '#c8b48e', [0.45, 0.3, 0.35], [-1.8, -0.8, 0]),
      P('Prep Table', 'table', '#c8a87a', [1.6, 0.9, 0.7], [0, -1.05, 0], 'dining'),
    ] },
  { id: 'outdoor-kitchen', name: 'Outdoor Kitchen', base: 'patio', aka: ['bbq area', 'barbecue area', 'grill area', 'summer kitchen', 'outdoor bar'],
    off: ['patioseating', 'firepit', 'umbrella'],
    extras: [
      P('Built-in Grill Island', 'cabinet', '#6a6a6a', [2.4, 0.9, 0.8], [0.4, -2.55, 0]),
      P('Outdoor Bar Stool', 'barstool', '#8a6a46', [0.45, 0.75, 0.45], [-0.2, -1.8, 180]),
      P('Outdoor Bar Stool', 'barstool', '#8a6a46', [0.45, 0.75, 0.45], [1.0, -1.8, 180]),
      P('Outdoor Fridge', 'minifridge', '#b0b0b0', [0.6, 0.85, 0.6], [2.0, -2.6, 0]),
      P('Outdoor Dining Table', 'table', '#8a6a46', [1.8, 0.75, 0.9], [0.4, -0.2, 0], 'dining'),
    ] },
  { id: 'laundry', name: 'Laundry Room', base: 'kitchen', aka: ['laundry', 'utility room', 'wash room', 'mud room', 'mudroom', 'boot room'],
    off: ['island', 'stools', 'tv', 'pendants', 'range', 'espresso', 'mixer', 'herbs', 'runner'],
    extras: [
      P('Washer & Dryer Pair', 'washer', '#f2f2f2', [1.3, 0.9, 0.65], [-2.85, -1.35, 90]),
      P('Folding Counter Cabinet', 'cabinet', '#e8e2d8', [1.6, 0.9, 0.6], [0, -1.05, 0]),
      P('Laundry Baskets', 'basket', '#c8b48e', [0.5, 0.5, 0.4], [-2.2, -0.2, 0]),
      P('Entry Bench', 'bench', '#8a6a46', [1.2, 0.45, 0.4], [-2.95, 0.25, 90]),
    ] },
  // ---- Bedrooms & private rooms
  { id: 'guest-room', name: 'Guest Bedroom', base: 'bedroom', aka: ['guest room', 'spare room', 'spare bedroom', 'guest suite'],
    off: ['bench', 'art', 'accentchair', 'floorlamp', ...NOOK],
    extras: [
      P('Luggage Bench', 'bench', '#6b4a2e', [0.9, 0.45, 0.4], [0.4, -0.35, 0]),
      P('Guest Wardrobe', 'cabinet', '#e8e2d8', [1.6, 2.1, 0.6], [-2.88, -1.2, 90]),
      P('Upholstered Headboard Panel Art', 'wallart', '#d8c3a0', [1.2, 0.8, 0.04], [2.9, -2.98, 0, 1.3]),
      P('Fresh Flowers', 'peony', '#f2c8cc', [0.3, 0.5, 0.3]),
      P('Reading Chair', 'club', '#8a7a66', [0.86, 0.76, 0.9], [2.9, -0.9, look(2.9, -0.9, 0.4, -1.8)]),
    ] },
  { id: 'teen-room', name: "Teen's Bedroom", base: 'bedroom', aka: ['teen room', 'teenager room', 'teenage bedroom', 'dorm room', 'college dorm', 'student room', 'hostel room'],
    off: ['accentchair', 'floorlamp', 'nookmirror', 'nooklaptop', 'console', 'mirror', 'bench'],
    extras: [
      P('Gaming Monitor', 'monitor', '#151515', [0.6, 0.45, 0.2], [-2.95, -1.35, 90, 0.76]),
      P('Bean Bag', 'beanbag', '#4a4a5a', [0.9, 0.7, 0.9], [-1.5, 0.2, look(-1.5, 0.2, -3.2, -1.35)]),
      P('LED Wall Shelf', 'wallshelf', '#f2f2f2', [0.9, 0.04, 0.25]),
      P('Neon Wall Art', 'wallart', '#7a5ea8', [1.0, 0.7, 0.04], [2.9, -2.98, 0, 1.3]),
      P('Gaming Rug', 'rug', '#3a3a4a', [1.8, 0.02, 1.4], [-1.9, -0.6, 0], 'flat'),
    ] },
  { id: 'nursery', name: 'Nursery', base: 'kids', aka: ['nursery', 'baby room', 'baby nursery', "infant's room", 'newborn room'],
    off: [...KIDS_BED, 'kidsdesk', 'kidschair', 'tent', 'beanbag'],
    extras: [
      P('Convertible Crib', 'crib', '#f2efe8', [1.35, 1.0, 0.75], [-1.45, -2.55, 0]),
      P('Nursing Glider Rocker', 'rocker', '#e8e2d8', [0.75, 1.0, 0.85], [1.9, -0.55, look(1.9, -0.55, -1.45, -2.55)]),
      P('Changing Dresser', 'cabinet', '#f2efe8', [1.0, 0.9, 0.5], [1.5, -2.72, 0]),
      P('Cloud Night Light', 'nightlight', '#fff7e0', [0.3, 0.2, 0.1]),
    ] },
  { id: 'playroom', name: 'Playroom', base: 'kids', aka: ['play room', 'toy room', 'kids playroom', 'activity room', 'montessori room'],
    off: [...KIDS_BED, 'tent', 'beanbag'],
    extras: [
      P('Toy Storage Cubes', 'cube', '#e8e2d8', [1.0, 1.0, 0.4], [-1.9, -2.78, 0]),
      P('Toy Storage Cubes', 'cube', '#e8e2d8', [1.0, 1.0, 0.4], [-0.8, -2.78, 0]),
      P('Play Teepee', 'shell', '#f2ead8', [1.2, 1.6, 1.2], [3.0, -2.0, look(3.0, -2.0, 0.6, -1.0)]),
      P('Kids Bean Bag', 'beanbag', '#d9a6a6', [0.7, 0.55, 0.7], [1.9, -0.2, look(1.9, -0.2, 0.2, -1.2)]),
      P('Kids Play Table', 'table', '#f2efe8', [0.8, 0.5, 0.8], [-0.3, -1.1, 0], 'round'),
    ] },
  { id: 'walk-in-closet', name: 'Walk-in Closet', base: 'bedroom', aka: ['walk in closet', 'closet', 'dressing room', 'wardrobe room', 'boutique closet', 'dressing area'],
    off: BED_ALL.filter((s) => s !== 'rug'),
    extras: [
      P('Glass-Front Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6], [-1.6, -2.68, 0]),
      P('Glass-Front Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6], [0.3, -2.68, 0]),
      P('Glass-Front Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6], [2.2, -2.68, 0]),
      P('Glass-Front Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6], [-2.88, -0.8, 90]),
      P('Dressing Island', 'table', '#3b2a1c', [1.4, 0.9, 0.7], [0.3, -1.0, 0], 'console'),
      P('Full-Length Mirror', 'mirror', '#d8d4cc', [0.7, 1.8, 0.05], [3.4, -1.2, -90]),
      P('Velvet Pouf', 'ottoman', '#b88a7a', [0.5, 0.42, 0.5], [1.7, -0.25, 0]),
    ] },
  { id: 'vanity-room', name: 'Vanity & Makeup Room', base: 'bedroom', aka: ['vanity', 'makeup room', 'beauty room', 'glam room'],
    off: ['bed', 'bedding', 'nightstand', 'lighting', 'bench', 'console', 'mirror', 'art', ...NOOK],
    extras: [
      P('Vanity Desk', 'table', '#f2efe8', [1.4, 0.76, 0.5], [0.4, -2.72, 0], 'console'),
      P('Hollywood Vanity Mirror', 'wallmirror', '#f2f2f2', [0.8, 1.0, 0.05], [0.4, -2.98, 0, 1.05]),
      P('Vanity Stool', 'stool', '#e8d8d0', [0.45, 0.45, 0.45], [0.4, -2.05, 0]),
      P('Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6], [-2.88, -1.3, 90]),
      P('Orchid', 'orchid', '#f2f0f4', [0.25, 0.6, 0.25], [0.95, -2.72, 0, 0.76]),
    ] },
  { id: 'bathroom', name: 'Spa Bathroom', base: 'bedroom', aka: ['bathroom', 'bath', 'en suite', 'ensuite', 'master bath', 'powder room', 'washroom', 'restroom', 'toilet'],
    off: BED_ALL,
    extras: [
      P('Freestanding Soaking Tub', 'bathtub', '#f7f5f0', [1.7, 0.6, 0.8], [1.6, -2.4, 0]),
      P('Double Vanity with Mirror', 'bathvanity', '#e8e2d8', [1.5, 0.85, 0.55], [-2.9, -1.3, 90]),
      P('Wall-Hung Toilet', 'toilet', '#f7f5f0', [0.4, 0.8, 0.6], [-0.75, -2.65, 0]),
      P('Teak Bath Stool', 'stool', '#8a6a46', [0.4, 0.45, 0.3], [2.85, -2.05, 0]),
      P('Towel Basket', 'basket', '#e8e2d8', [0.4, 0.4, 0.4], [0.2, -2.7, 0]),
      P('Bath Mat', 'rug', '#e8e2d8', [1.1, 0.02, 0.6], [1.6, -1.55, 0], 'flat'),
      P('Eucalyptus Plant', 'plant', '#5e7552', [0.35, 0.8, 0.35], [3.55, -2.6, 0]),
    ] },
  { id: 'home-spa', name: 'Home Spa', base: 'bedroom', aka: ['spa', 'sauna', 'steam room', 'hammam', 'wellness room', 'massage room', 'relaxation room'],
    off: BED_ALL,
    extras: [
      P('Cedar Sauna Bench', 'bench', '#a87a4a', [2.2, 0.45, 0.55], [-0.4, -2.7, 0]),
      P('Massage Table', 'bench', '#e8e2d8', [1.9, 0.75, 0.75], [0.6, -1.2, 90]),
      P('Freestanding Soaking Tub', 'bathtub', '#f7f5f0', [1.7, 0.6, 0.8], [2.9, -1.6, 90]),
      P('Aroma Diffuser', 'vase', '#e8e2d8', [0.15, 0.2, 0.15], [-1.2, -2.7, 0, 0.45]),
      P('Candles', 'candle', '#f2ead8', [0.1, 0.2, 0.1], [0.3, -2.7, 0, 0.45]),
      P('Air Purifier', 'purifier', '#f2f2f2', [0.3, 0.6, 0.3], [-2.7, -0.4, 0]),
      P('Spa Floor Mat', 'rug', '#d8cfc0', [2.4, 0.02, 3.0], [0.6, -1.2, 0], 'flat'),
    ] },
  { id: 'meditation', name: 'Meditation Room', base: 'bedroom', aka: ['meditation', 'yoga room', 'zen den', 'mindfulness room', 'quiet room'],
    off: BED_ALL.filter((s) => s !== 'rug' && s !== 'art'),
    extras: [
      P('Meditation Cushion', 'ottoman', '#c8b48e', [0.55, 0.15, 0.55], [0.4, -1.55, 0], 'round'),
      P('Low Altar Bench', 'bench', '#6b4a2e', [1.2, 0.4, 0.35], [0.4, -2.78, 0]),
      P('Singing Bowl', 'bowl', '#b8975a', [0.2, 0.1, 0.2], [0.05, -2.78, 0, 0.4]),
      P('Candles', 'candle', '#f2ead8', [0.1, 0.2, 0.1], [0.8, -2.78, 0, 0.4]),
      P('Yoga Mat', 'rug', '#4a5a4a', [0.7, 0.01, 1.8], [2.4, -1.4, 0], 'flat'),
      P('Peace Lily', 'plant', '#3f6b3a', [0.5, 0.8, 0.5], [-2.6, -2.55, 0]),
    ] },
  { id: 'prayer-room', name: 'Prayer Room', base: 'bedroom', aka: ['pooja room', 'puja room', 'mandir', 'prayer room', 'chapel', 'altar room', 'musalla', 'prayer corner', 'shrine room'],
    off: BED_ALL.filter((s) => s !== 'rug' && s !== 'art'),
    extras: [
      P('Carved Wooden Altar', 'table', '#6b4a2e', [1.2, 0.9, 0.45], [0.4, -2.75, 0], 'console'),
      P('Brass Lamp', 'lantern', '#b8975a', [0.2, 0.35, 0.2], [0.0, -2.75, 0, 0.9]),
      P('Fresh Flowers', 'flower', '#f2b84a', [0.3, 0.4, 0.3], [0.8, -2.75, 0, 0.9]),
      P('Floor Cushion', 'ottoman', '#8a3b2a', [0.6, 0.12, 0.6], [0.0, -1.55, 0], 'round'),
      P('Floor Cushion', 'ottoman', '#8a3b2a', [0.6, 0.12, 0.6], [0.8, -1.55, 0], 'round'),
    ] },
  // ---- Work & making
  { id: 'study', name: 'Study', base: 'office', aka: ['study room', 'homework room', 'den office', 'writing room', 'den study'],
    on: { bookshelf: true },
    off: ['accentchair', 'desklamp', 'display', 'peripherals', 'coffee', 'slats'],
    extras: [
      P('Banker Desk Lamp', 'tablelamp', '#2e4a3a', [0.3, 0.4, 0.25], [-0.6, -2.55, 0, 0.76]),
      P('Leather Writing Set', 'books', '#5a3a22', [0.35, 0.12, 0.25], [0.35, -2.45, 0, 0.76]),
      P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4], [3.35, -2.78, 0]),
      P('Leather Reading Chair', 'club', '#5a3a22', [0.86, 0.76, 0.9], [2.3, -1.1, look(2.3, -1.1, 0, -2.0)]),
      P('Reading Floor Lamp', 'lamp', '#2e4a3a', [0.4, 1.55, 0.4], [2.95, -1.75, 0]),
      P('Library Globe', 'globe', '#a88a5a', [0.45, 0.95, 0.45], [1.6, -0.25, 0]),
    ] },
  { id: 'craft-room', name: 'Craft & Hobby Room', base: 'office', aka: ['craft room', 'hobby room', 'sewing room', 'art studio', 'atelier', 'maker space', 'workshop', 'painting studio', 'pottery studio'],
    off: ['display', 'peripherals', 'coffee', 'accentchair'],
    extras: [
      P('Large Work Table', 'table', '#c8a87a', [1.8, 0.9, 0.9], [0.4, -0.7, 0], 'dining'),
      P('Work Stool', 'stool', '#8a6a46', [0.38, 0.65, 0.38], [-0.25, 0.0, 0]),
      P('Work Stool', 'stool', '#8a6a46', [0.38, 0.65, 0.38], [1.05, 0.0, 0]),
      P('Storage Cart', 'cart', '#f2f2f2', [0.45, 0.8, 0.4], [1.75, -2.5, 0]),
      P('Pegboard Shelf', 'wallshelf', '#e8e2d8', [1.0, 0.04, 0.25]),
    ] },
  { id: 'podcast-studio', name: 'Podcast & Content Studio', base: 'office', aka: ['podcast studio', 'streaming room', 'youtube studio', 'content studio', 'content creator room'],
    off: ['accentchair', 'coffee'],
    extras: [
      P('Ring Light & Camera', 'camera', '#151515', [0.3, 1.6, 0.3], [1.35, -1.25, look(1.35, -1.25, 0, -1.7)]),
      P('Studio Headphones', 'headphones', '#151515', [0.2, 0.22, 0.1], [0.65, -2.5, 0, 0.76]),
      P('Acoustic Art Panel', 'wallart', '#2a2a2a', [1.0, 1.0, 0.04], [-3.18, -1.8, 90, 1.0]),
      P('Guest Chair', 'office', '#151515', [0.65, 1.1, 0.65], [-1.25, -1.55, look(-1.25, -1.55, 0, -1.7)]),
    ] },
  { id: 'reception', name: 'Home Reception & Lobby', base: 'office', aka: ['reception', 'lobby', 'waiting room', 'foyer', 'entryway', 'entrance hall', 'hallway', 'vestibule'],
    off: [...DESK_SET, 'credenza', 'bookshelf', 'slats'],
    extras: [
      P('Console Table', 'table', '#3b2a1c', [1.4, 0.8, 0.4], [0, -2.78, 0], 'console'),
      P('Round Wall Mirror', 'wallmirror', '#d8d4cc', [0.9, 0.9, 0.04], [0, -2.98, 0, 1.15]),
      P('Table Lamp', 'tablelamp', '#e8e4dc', [0.35, 0.6, 0.35], [-0.45, -2.78, 0, 0.8]),
      P('Entry Bench', 'bench', '#8a6a46', [1.2, 0.45, 0.4], [-2.95, -1.25, 90]),
      P('Waiting Lounge Chair', 'club', '#5a3a22', [0.86, 0.76, 0.9], [0.9, -0.6, look(0.9, -0.6, -0.4, -1.2)]),
    ] },
  // ---- Fitness
  { id: 'home-gym', name: 'Home Gym', base: 'office', aka: ['gym', 'fitness room', 'workout room', 'exercise room', 'weight room', 'pilates studio', 'boxing room'],
    off: [...DESK_SET, 'credenza', 'bookshelf', 'accentchair', 'rug', 'slats'],
    extras: [
      P('Smart Treadmill', 'treadmill', '#151515', [0.9, 1.4, 1.8], [-1.85, -1.85, 180]),
      P('Dumbbell Rack', 'cabinet', '#2a2a2a', [1.2, 0.8, 0.4], [0.6, -2.75, 0]),
      P('Weight Bench', 'bench', '#151515', [0.35, 0.45, 1.2], [0.6, -1.35, 0]),
      P('Yoga Mat', 'rug', '#4a5a4a', [0.7, 0.01, 1.8], [2.2, -1.3, 0], 'flat'),
      P('Floor Mirror', 'mirror', '#d8d4cc', [1.0, 1.9, 0.05], [2.4, -2.95, 0]),
      P('Gym Floor Tiles', 'rug', '#2a2a2a', [5.4, 0.02, 3.2], [0.3, -1.4, 0], 'flat'),
    ] },
  // ---- Outdoors
  { id: 'rooftop', name: 'Rooftop Terrace', base: 'patio', aka: ['rooftop', 'roof terrace', 'roof deck', 'roof garden', 'terrace', 'sky deck', 'chhat'],
    on: { lights: true, planters: true, pergola: false },
    off: ['firepit', 'umbrella', 'outdoorrug'],
    extras: [
      P('Fire Pit', 'firepit', '#4a4a4a', [1.0, 0.45, 1.0], [0.6, -0.05, 0]),
      P('Outdoor Lounge Sofa', 'outdoor', '#d8d0c4', [2.2, 0.75, 0.9], [0.6, 1.1, 180]),
      P('Outdoor Rug', 'rug', '#8a8478', [3.8, 0.02, 3.6], [0.6, -0.4, 0], 'flat'),
      P('Lantern', 'lantern', '#f2ead8', [0.3, 0.6, 0.3], [3.2, -2.5, 0]),
    ] },
  { id: 'pool-deck', name: 'Pool Deck', base: 'patio', aka: ['pool', 'poolside', 'pool deck', 'pool house', 'cabana', 'lido'],
    on: { umbrella: true },
    off: ['patioseating', 'firepit', 'pergola', 'outdoorrug'],
    extras: [
      P('Plunge Pool', 'pool', '#3f9fb5', [4.2, 0.12, 2.0], [0.2, -1.45, 0]),
      P('Sun Lounger', 'chaise', '#f2ead8', [0.7, 0.4, 1.9], [-1.0, 0.65, 180]),
      P('Sun Lounger', 'chaise', '#f2ead8', [0.7, 0.4, 1.9], [0.0, 0.65, 180]),
      P('Sun Lounger', 'chaise', '#f2ead8', [0.7, 0.4, 1.9], [1.0, 0.65, 180]),
    ] },
  { id: 'porch', name: 'Front Porch', base: 'patio', aka: ['porch', 'veranda', 'verandah', 'deck', 'stoop', 'lanai', 'courtyard', 'aangan'],
    on: { pergola: false },
    off: ['firepit', 'umbrella', 'outdoorrug'],
    extras: [
      P('Porch Rocker', 'rocker', '#e8e2d8', [0.7, 1.05, 0.9], [-1.75, -2.2, look(-1.75, -2.2, 0.6, -1.0)]),
      P('Porch Rocker', 'rocker', '#e8e2d8', [0.7, 1.05, 0.9], [-1.85, -0.65, look(-1.85, -0.65, 0.6, -1.4)]),
      P('Hammock', 'hammock', '#e8e2d8', [2.8, 1.2, 1.2], [2.9, 0.4, 0]),
      P('Lantern', 'lantern', '#2a2a2a', [0.3, 0.6, 0.3], [-2.75, -2.65, 0]),
      P('Doormat Runner', 'rug', '#6b4a2e', [1.2, 0.02, 0.6], [0.6, 0.9, 0], 'flat'),
    ] },
  { id: 'garden', name: 'Garden', base: 'patio', aka: ['garden', 'backyard', 'back garden', 'yard', 'lawn', 'flower garden', 'zen garden', 'kitchen garden'],
    on: { planters: true },
    off: ['patioseating', 'firepit', 'umbrella', 'outdoorrug', 'pergola'],
    extras: [
      P('Garden Bench', 'bench', '#8a6a46', [1.5, 0.8, 0.6], [0.6, -2.55, 0]),
      P('Peony Bed', 'peony', '#f2c8cc', [0.6, 0.6, 0.6], [-0.9, -1.5, 0]),
      P('Peony Bed', 'peony', '#f2c8cc', [0.6, 0.6, 0.6], [-0.9, -0.5, 0]),
      P('Lavender Planter', 'lavender', '#8a7ab0', [0.6, 0.5, 0.6], [2.1, -1.5, 0]),
      P('Lavender Planter', 'lavender', '#8a7ab0', [0.6, 0.5, 0.6], [2.1, -0.5, 0]),
      P('Tulips', 'tulips', '#e04a4a', [0.4, 0.4, 0.4], [0.6, -1.0, 0]),
      P('Olive Topiary', 'topiary', '#5e7552', [0.5, 1.4, 0.5], [3.4, -2.5, 0]),
    ] },
  { id: 'gazebo', name: 'Gazebo & Pergola', base: 'patio', aka: ['gazebo', 'pergola', 'pavilion', 'summer house', 'garden pavilion'],
    on: { pergola: true },
    off: ['patioseating', 'umbrella', 'firepit'],
    extras: [
      P('Outdoor Dining Table', 'table', '#8a6a46', [2.0, 0.75, 1.0], [0.7, -1.4, 0], 'dining'),
      ...[0.15, 1.25].flatMap((x) => [
        P('Outdoor Dining Chair', 'chair', '#8a6a46', [0.5, 0.85, 0.55], [x, -2.15, 0], 'dining'),
        P('Outdoor Dining Chair', 'chair', '#8a6a46', [0.5, 0.85, 0.55], [x, -0.65, 180], 'dining'),
      ]),
      P('Hanging Egg Chair', 'egg', '#c8a87a', [0.95, 1.9, 0.95], [3.4, -0.6, look(3.4, -0.6, 0.7, -1.4)]),
    ] },
  { id: 'small-balcony', name: 'Juliet Balcony', base: 'balcony', aka: ['juliet balcony', 'small balcony', 'loggia', 'apartment balcony', 'flat balcony'],
    off: ['balseating', 'oxygenplants', 'outdoorrug', 'lantern'],
    extras: [P('Bistro Set', 'bistro', '#2a2a2a', [0.6, 0.75, 0.6], [0.2, -1.6, 0]), P('Railing Planter', 'planterbox', '#6b4a2e', [0.8, 0.25, 0.25]), P('Potted Olive', 'topiary', '#5e7552', [0.5, 1.4, 0.5], [1.5, -2.5, 0])] },
  // ---- Kids
  { id: 'kids-study', name: "Kids' Study Corner", base: 'kids', aka: ['kids study', 'homework corner', 'learning room', 'school room', 'study corner'],
    off: [...KIDS_BED, 'tent', 'beanbag'],
    extras: [
      P('Second Kids Desk', 'desk', '#e8e2d8', [1.0, 0.65, 0.55], [-1.55, -2.65, 0]),
      P('Kids Desk Stool', 'stool', '#d9a6a6', [0.35, 0.45, 0.35], [-1.55, -2.0, 0]),
      P('Whiteboard', 'wallart', '#f2f2f2', [1.2, 0.8, 0.04], [-1.55, -2.98, 0, 1.1]),
      P('Kids Bookcase', 'bookcase', '#e8e2d8', [0.9, 1.2, 0.3], [3.0, -2.8, 0]),
      P('Desk Lamp', 'tablelamp', '#f2f2f2', [0.2, 0.4, 0.2], [-1.2, -2.65, 0, 0.65]),
      P('Reading Floor Cushion', 'ottoman', '#d9a6a6', [0.7, 0.2, 0.7], [2.4, -0.6, 0], 'round'),
    ] },
]

const BASE_WORDS = [
  ['kids', /\b(kid|kids|child|children|baby|toddler|play|nursery|toy)\b/],
  ['kitchen', /\b(kitchen|cook|pantry|dining|bar|cafe|caf[eé]|bakery|laundry|utility|scullery|eat)\b/],
  ['office', /\b(office|study|work|desk|studio|gym|fitness|craft|hobby|library|reception|lobby|clinic|salon)\b/],
  ['patio', /\b(garden|yard|patio|terrace|roof|rooftop|porch|deck|pool|outdoor|courtyard|lawn|veranda|gazebo|pergola)\b/],
  ['balcony', /\b(balcony|loggia)\b/],
  ['bedroom', /\b(bed|bedroom|sleep|closet|dressing|bath|bathroom|spa|sauna|suite|guest|nap|vanity|prayer|pooja|puja|meditation)\b/],
]
const norm = (s) => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()

/** Best matches for what the member typed, best first (up to 8). */
export function searchRooms(q) {
  const t = norm(q)
  if (!t) return []
  const words = t.split(' ').filter((w) => w.length > 1 && !['room', 'the', 'a', 'my', 'for', 'and', 'of'].includes(w))
  return ROOM_TYPES.map((r) => {
    const names = [r.name, ...r.aka].map(norm)
    let score = 0
    for (const n of names) {
      if (n === t) score = Math.max(score, 100)
      else if (n.startsWith(t) || t.startsWith(n)) score = Math.max(score, 60)
      else if (n.includes(t) || t.includes(n)) score = Math.max(score, 40)
      const hit = words.filter((w) => n.split(' ').some((x) => x === w || x.startsWith(w) || (w.length > 4 && w.startsWith(x)))).length
      if (hit) score = Math.max(score, 10 + hit * 12)
    }
    return { r, score }
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8).map((x) => x.r)
}

/** Any room at all: a known type, or a new one built on the closest base from the words typed. */
export function guessRoom(q) {
  const hit = searchRooms(q)[0]
  if (hit) return hit
  const t = norm(q)
  const base = (BASE_WORDS.find(([, re]) => re.test(t)) || ['living'])[0]
  const name = t.replace(/\b\w/g, (c) => c.toUpperCase()) || 'Your Room'
  return { id: `custom-${t.replace(/\s+/g, '-').slice(0, 40)}`, name: /room|suite|studio|garden|deck|terrace|porch|hall|nook|corner|closet|bath/i.test(name) ? name : `${name} Room`, base, aka: [], extras: [], custom: true }
}
