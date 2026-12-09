/*
 * ÉTUDE · ROOMS OF THE WORLD (owner, Dec 9, 2026: "there should be an option to search, and they can search for any type of room
 * in the world, and we should have that type").
 *
 * Each room type is drawn from one of the seven 3D bases (bedroom, office, living, kitchen, kids, patio, balcony), then given the
 * pieces that define it. A piece is [name, 3D model, colour, [width, height, depth] in metres].
 * A search that matches nothing here still gets a room: guessRoom() picks the closest base from the words typed.
 */

const P = (name, cat3d, color, size) => ({ name, cat3d, color, size })

export const ROOM_TYPES = [
  // ---- Living & entertaining
  { id: 'home-cinema', name: 'Home Cinema', base: 'living', aka: ['home theater', 'home theatre', 'media room', 'movie room', 'screening room', 'tv room'],
    extras: [P('Leather Power Recliner', 'recliner', '#2a2320', [0.95, 1.02, 0.98]), P('Leather Power Recliner', 'recliner', '#2a2320', [0.95, 1.02, 0.98]), P('Dolby Atmos Soundbar', 'soundbar', '#151515', [1.2, 0.08, 0.14]), P('Tower Speaker', 'speaker', '#151515', [0.25, 1.1, 0.3]), P('Popcorn Cart', 'cart', '#8c1c1c', [0.5, 1.4, 0.4])] },
  { id: 'formal-living', name: 'Formal Living Room', base: 'living', aka: ['drawing room', 'parlour', 'parlor', 'salon', 'sitting room', 'front room', 'reception room'],
    extras: [P('Grand Piano', 'piano', '#0d0d0d', [1.5, 1.0, 1.9]), P('Wingback Chair', 'wing', '#5a4632', [0.8, 1.1, 0.85]), P('Crystal Table Lamp', 'tablelamp', '#e8e4dc', [0.35, 0.65, 0.35])] },
  { id: 'family-room', name: 'Family Room', base: 'living', aka: ['den', 'great room', 'lounge', 'hangout room', 'rec room', 'recreation room'],
    extras: [P('Oversized Bean Bag', 'beanbag', '#8a7a66', [1.0, 0.7, 1.0]), P('Board Game Shelf', 'bookcase', '#7a5a3a', [0.9, 1.8, 0.35]), P('Throw Blanket Basket', 'basket', '#c8b48e', [0.45, 0.45, 0.45])] },
  { id: 'game-room', name: 'Game Room', base: 'living', aka: ['games room', 'gaming room', 'arcade room', 'man cave', 'billiards room', 'pool room', 'esports room'],
    extras: [P('Gaming Chair', 'office', '#151515', [0.7, 1.3, 0.7]), P('Gaming Console', 'gaming', '#f2f2f2', [0.4, 0.1, 0.3]), P('VR Headset', 'vr', '#ececec', [0.2, 0.12, 0.2]), P('Arcade Cabinet', 'cabinet', '#1a1a2e', [0.7, 1.75, 0.75])] },
  { id: 'music-room', name: 'Music Room', base: 'living', aka: ['music studio', 'recording studio', 'piano room', 'practice room', 'listening room', 'vinyl room'],
    extras: [P('Upright Piano', 'piano', '#1b1410', [1.5, 1.25, 0.6]), P('Turntable', 'turntable', '#2b2b2b', [0.45, 0.15, 0.35]), P('Bookshelf Speakers', 'bookspeakers', '#3a2a1e', [0.2, 0.3, 0.25]), P('Studio Headphones', 'headphones', '#151515', [0.2, 0.22, 0.1])] },
  { id: 'library', name: 'Home Library', base: 'living', aka: ['library', 'reading room', 'book room', 'reading nook', 'book nook'],
    extras: [P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4]), P('Floor-to-Ceiling Bookcase', 'bookcase', '#3b2a1c', [1.2, 2.3, 0.4]), P('Leather Club Chair', 'club', '#5a3a22', [0.85, 0.8, 0.85]), P('Library Globe', 'globe', '#a88a5a', [0.45, 0.95, 0.45])] },
  { id: 'bar', name: 'Home Bar & Lounge', base: 'living', aka: ['bar', 'wine bar', 'cocktail lounge', 'basement bar', 'speakeasy', 'pub', 'whisky room', 'cigar lounge'],
    extras: [P('Bar Cart', 'cart', '#b8975a', [0.8, 0.85, 0.45]), P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45]), P('Leather Bar Stool', 'barstool', '#3a2418', [0.45, 0.75, 0.45]), P('Wine Fridge', 'minifridge', '#151515', [0.6, 0.85, 0.6])] },
  { id: 'wine-cellar', name: 'Wine Cellar', base: 'living', aka: ['wine cellar', 'wine room', 'cellar', 'tasting room'],
    extras: [P('Wine Rack Wall', 'shelf', '#4a3020', [1.8, 2.1, 0.4]), P('Wine Fridge', 'minifridge', '#151515', [0.6, 0.85, 0.6]), P('Tasting Barrel Table', 'barrel', '#6b4a2e', [0.6, 1.0, 0.6])] },
  { id: 'sunroom', name: 'Sunroom', base: 'living', aka: ['sun room', 'conservatory', 'solarium', 'garden room', 'orangery', 'florida room', 'winter garden'],
    extras: [P('Rattan Egg Chair', 'egg', '#c8a87a', [0.95, 1.9, 0.95]), P('Fiddle-Leaf Fig', 'plant', '#3f6b3a', [0.6, 1.8, 0.6]), P('Orchid', 'orchid', '#f2f0f4', [0.25, 0.6, 0.25]), P('Olive Topiary', 'topiary', '#5e7552', [0.5, 1.4, 0.5])] },
  { id: 'majlis', name: 'Majlis', base: 'living', aka: ['majlis', 'diwan', 'divan room', 'arabic sitting room', 'guest majlis'],
    extras: [P('Floor Cushion Seating', 'pillow', '#7a2e2e', [1.8, 0.35, 0.8]), P('Brass Lantern', 'lantern', '#b8975a', [0.3, 0.6, 0.3]), P('Hand-Knotted Rug', 'rug', '#8a3b2a', [3.0, 0.02, 2.0]), P('Incense Burner', 'vase', '#b8975a', [0.2, 0.35, 0.2])] },
  { id: 'tatami', name: 'Tatami Room', base: 'living', aka: ['tatami', 'washitsu', 'japanese room', 'zen room', 'tea room', 'tea ceremony room'],
    extras: [P('Low Tea Table', 'ctable', '#5a3e28', [1.0, 0.35, 0.7]), P('Zabuton Floor Cushion', 'pillow', '#3a4a3a', [0.6, 0.12, 0.6]), P('Bonsai', 'plant', '#486a3e', [0.4, 0.5, 0.4]), P('Paper Lantern', 'lamp', '#f2ead8', [0.4, 0.6, 0.4])] },
  { id: 'gallery', name: 'Art Gallery Room', base: 'living', aka: ['gallery', 'art room', 'collector room', 'exhibition room', 'museum room'],
    extras: [P('Gallery Artwork', 'wallart', '#d8c3a0', [1.4, 1.0, 0.04]), P('Marble Pedestal', 'pedestal', '#eeeae2', [0.4, 1.0, 0.4]), P('Bronze Sculpture', 'sculpture', '#6b4a2e', [0.4, 0.7, 0.3])] },
  { id: 'dining-room', name: 'Dining Room', base: 'kitchen', aka: ['dining', 'formal dining', 'dining hall', 'supper room', 'banquet room'],
    extras: [P('Dining Table for 8', 'dining', '#4a3020', [2.4, 0.76, 1.0]), P('Crystal Chandelier', 'lamp', '#e8e4dc', [0.8, 0.8, 0.8]), P('Sideboard', 'console', '#3b2a1c', [1.8, 0.8, 0.45])] },
  { id: 'breakfast-nook', name: 'Breakfast Nook', base: 'kitchen', aka: ['breakfast room', 'nook', 'banquette', 'eat-in kitchen'],
    extras: [P('Round Pedestal Table', 'round', '#e8e2d8', [0.9, 0.75, 0.9]), P('Wishbone Chair', 'wishbone', '#8a6a46', [0.55, 0.76, 0.5]), P('Wishbone Chair', 'wishbone', '#8a6a46', [0.55, 0.76, 0.5])] },
  // ---- Kitchens & service
  { id: 'butlers-pantry', name: "Butler's Pantry", base: 'kitchen', aka: ['pantry', 'scullery', 'larder', 'walk-in pantry', 'prep kitchen'],
    extras: [P('Pantry Shelving', 'shelf', '#e8e2d8', [1.4, 2.1, 0.4]), P('Coffee Station', 'espresso', '#2a2a2a', [0.35, 0.4, 0.4]), P('Storage Baskets', 'basket', '#c8b48e', [0.45, 0.3, 0.35])] },
  { id: 'outdoor-kitchen', name: 'Outdoor Kitchen', base: 'patio', aka: ['bbq area', 'barbecue area', 'grill area', 'summer kitchen', 'outdoor bar'],
    extras: [P('Built-in Grill Island', 'cabinet', '#6a6a6a', [2.0, 0.9, 0.8]), P('Outdoor Bar Stool', 'barstool', '#8a6a46', [0.45, 0.75, 0.45]), P('Outdoor Fridge', 'minifridge', '#b0b0b0', [0.6, 0.85, 0.6])] },
  { id: 'laundry', name: 'Laundry Room', base: 'kitchen', aka: ['laundry', 'utility room', 'wash room', 'mud room', 'mudroom', 'boot room'],
    extras: [P('Folding Counter Cabinet', 'cabinet', '#e8e2d8', [1.6, 0.9, 0.6]), P('Laundry Baskets', 'basket', '#c8b48e', [0.5, 0.5, 0.4]), P('Entry Bench', 'bench', '#8a6a46', [1.2, 0.45, 0.4])] },
  // ---- Bedrooms & private rooms
  { id: 'guest-room', name: 'Guest Bedroom', base: 'bedroom', aka: ['guest room', 'spare room', 'spare bedroom', 'guest suite'],
    extras: [P('Luggage Bench', 'bench', '#6b4a2e', [0.9, 0.45, 0.4]), P('Fresh Flowers', 'peony', '#f2c8cc', [0.3, 0.5, 0.3])] },
  { id: 'teen-room', name: "Teen's Bedroom", base: 'bedroom', aka: ['teen room', 'teenager room', 'teenage bedroom', 'dorm room', 'college dorm', 'student room', 'hostel room'],
    extras: [P('Gaming Desk Setup', 'monitor', '#151515', [0.6, 0.45, 0.2]), P('Bean Bag', 'beanbag', '#4a4a5a', [0.9, 0.7, 0.9]), P('LED Wall Shelf', 'wallshelf', '#f2f2f2', [0.9, 0.04, 0.25])] },
  { id: 'nursery', name: 'Nursery', base: 'kids', aka: ['nursery', 'baby room', 'baby nursery', "infant's room", 'newborn room'],
    extras: [P('Nursing Glider Rocker', 'rocker', '#e8e2d8', [0.75, 1.0, 0.85]), P('Changing Dresser', 'cabinet', '#f2efe8', [1.0, 0.9, 0.5]), P('Cloud Night Light', 'nightlight', '#fff7e0', [0.3, 0.2, 0.1])] },
  { id: 'playroom', name: 'Playroom', base: 'kids', aka: ['play room', 'toy room', 'kids playroom', 'activity room', 'montessori room'],
    extras: [P('Toy Storage Cubes', 'cube', '#e8e2d8', [1.0, 1.0, 0.4]), P('Play Teepee', 'shell', '#f2ead8', [1.2, 1.6, 1.2]), P('Kids Bean Bag', 'beanbag', '#d9a6a6', [0.7, 0.55, 0.7])] },
  { id: 'walk-in-closet', name: 'Walk-in Closet', base: 'bedroom', aka: ['walk in closet', 'closet', 'dressing room', 'wardrobe room', 'boutique closet', 'dressing area'],
    extras: [P('Glass-Front Wardrobe', 'cabinet', '#e8e2d8', [1.8, 2.3, 0.6]), P('Dressing Island', 'console', '#3b2a1c', [1.4, 0.9, 0.7]), P('Full-Length Mirror', 'mirror', '#d8d4cc', [0.7, 1.8, 0.05]), P('Velvet Pouf', 'ottoman', '#b88a7a', [0.5, 0.42, 0.5])] },
  { id: 'vanity-room', name: 'Vanity & Makeup Room', base: 'bedroom', aka: ['vanity', 'makeup room', 'beauty room', 'glam room'],
    extras: [P('Hollywood Vanity Mirror', 'wallmirror', '#f2f2f2', [0.8, 1.0, 0.05]), P('Vanity Stool', 'stool', '#e8d8d0', [0.45, 0.45, 0.45]), P('Orchid', 'orchid', '#f2f0f4', [0.25, 0.6, 0.25])] },
  { id: 'bathroom', name: 'Spa Bathroom', base: 'bedroom', aka: ['bathroom', 'bath', 'en suite', 'ensuite', 'master bath', 'powder room', 'washroom', 'restroom', 'toilet'],
    extras: [P('Wall Mirror', 'wallmirror', '#d8d4cc', [0.9, 1.0, 0.04]), P('Teak Bath Stool', 'stool', '#8a6a46', [0.4, 0.45, 0.3]), P('Towel Basket', 'basket', '#e8e2d8', [0.4, 0.4, 0.4]), P('Eucalyptus Plant', 'plant', '#5e7552', [0.35, 0.8, 0.35])] },
  { id: 'home-spa', name: 'Home Spa', base: 'bedroom', aka: ['spa', 'sauna', 'steam room', 'hammam', 'wellness room', 'massage room', 'relaxation room'],
    extras: [P('Cedar Bench', 'bench', '#a87a4a', [1.6, 0.45, 0.5]), P('Aroma Diffuser', 'vase', '#e8e2d8', [0.15, 0.2, 0.15]), P('Candles', 'candle', '#f2ead8', [0.1, 0.2, 0.1]), P('Air Purifier', 'purifier', '#f2f2f2', [0.3, 0.6, 0.3])] },
  { id: 'meditation', name: 'Meditation Room', base: 'bedroom', aka: ['meditation', 'yoga room', 'zen den', 'mindfulness room', 'quiet room'],
    extras: [P('Meditation Cushion', 'pillow', '#c8b48e', [0.5, 0.15, 0.5]), P('Singing Bowl', 'bowl', '#b8975a', [0.2, 0.1, 0.2]), P('Peace Lily', 'plant', '#3f6b3a', [0.5, 0.8, 0.5]), P('Candles', 'candle', '#f2ead8', [0.1, 0.2, 0.1])] },
  { id: 'prayer-room', name: 'Prayer Room', base: 'bedroom', aka: ['pooja room', 'puja room', 'mandir', 'prayer room', 'chapel', 'altar room', 'musalla', 'prayer corner', 'shrine room'],
    extras: [P('Carved Wooden Altar', 'console', '#6b4a2e', [1.0, 0.9, 0.45]), P('Brass Lamp', 'lantern', '#b8975a', [0.2, 0.35, 0.2]), P('Floor Cushion', 'pillow', '#8a3b2a', [0.6, 0.12, 0.6]), P('Fresh Flowers', 'flower', '#f2b84a', [0.3, 0.4, 0.3])] },
  // ---- Work & making
  { id: 'study', name: 'Study', base: 'office', aka: ['study room', 'homework room', 'den office', 'writing room', 'den study'],
    extras: [P('Leather Reading Chair', 'club', '#5a3a22', [0.85, 0.8, 0.85]), P('Banker Desk Lamp', 'tablelamp', '#2e4a3a', [0.3, 0.4, 0.25]), P('Library Globe', 'globe', '#a88a5a', [0.45, 0.95, 0.45])] },
  { id: 'craft-room', name: 'Craft & Hobby Room', base: 'office', aka: ['craft room', 'hobby room', 'sewing room', 'art studio', 'atelier', 'maker space', 'workshop', 'painting studio', 'pottery studio'],
    extras: [P('Large Work Table', 'table', '#c8a87a', [1.8, 0.9, 0.9]), P('Storage Cart', 'cart', '#f2f2f2', [0.45, 0.8, 0.4]), P('Pegboard Shelf', 'wallshelf', '#e8e2d8', [1.0, 0.04, 0.25])] },
  { id: 'podcast-studio', name: 'Podcast & Content Studio', base: 'office', aka: ['podcast studio', 'streaming room', 'youtube studio', 'content studio', 'content creator room'],
    extras: [P('Ring Light & Camera', 'camera', '#151515', [0.3, 1.6, 0.3]), P('Studio Headphones', 'headphones', '#151515', [0.2, 0.22, 0.1]), P('Ultrawide Monitor', 'monitor', '#151515', [0.9, 0.45, 0.2])] },
  { id: 'reception', name: 'Home Reception & Lobby', base: 'office', aka: ['reception', 'lobby', 'waiting room', 'foyer', 'entryway', 'entrance hall', 'hallway', 'vestibule'],
    extras: [P('Console Table', 'console', '#3b2a1c', [1.4, 0.8, 0.4]), P('Round Wall Mirror', 'wallmirror', '#d8d4cc', [0.9, 0.9, 0.04]), P('Entry Bench', 'bench', '#8a6a46', [1.2, 0.45, 0.4])] },
  // ---- Fitness
  { id: 'home-gym', name: 'Home Gym', base: 'office', aka: ['gym', 'fitness room', 'workout room', 'exercise room', 'weight room', 'pilates studio', 'boxing room'],
    extras: [P('Smart Treadmill', 'tower', '#151515', [0.9, 1.4, 1.8]), P('Dumbbell Rack', 'shelf', '#2a2a2a', [1.2, 0.8, 0.4]), P('Yoga Mat', 'rug', '#4a5a4a', [0.7, 0.01, 1.8]), P('Floor Mirror', 'mirror', '#d8d4cc', [1.0, 1.9, 0.05])] },
  // ---- Outdoors
  { id: 'rooftop', name: 'Rooftop Terrace', base: 'patio', aka: ['rooftop', 'roof terrace', 'roof deck', 'roof garden', 'terrace', 'sky deck', 'chhat'],
    extras: [P('Fire Pit', 'firepit', '#4a4a4a', [1.0, 0.45, 1.0]), P('Outdoor Lounge Sofa', 'outdoor', '#d8d0c4', [2.2, 0.75, 0.9]), P('String Lights', 'lantern', '#f2ead8', [0.2, 0.3, 0.2])] },
  { id: 'pool-deck', name: 'Pool Deck', base: 'patio', aka: ['pool', 'poolside', 'pool deck', 'pool house', 'cabana', 'lido'],
    extras: [P('Sun Lounger', 'chaise', '#f2ead8', [0.7, 0.4, 1.9]), P('Sun Lounger', 'chaise', '#f2ead8', [0.7, 0.4, 1.9]), P('Cantilever Umbrella', 'umbrella', '#e8e2d8', [3.0, 2.6, 3.0])] },
  { id: 'porch', name: 'Front Porch', base: 'patio', aka: ['porch', 'veranda', 'verandah', 'deck', 'stoop', 'lanai', 'courtyard', 'aangan'],
    extras: [P('Porch Rocker', 'rocker', '#e8e2d8', [0.7, 1.05, 0.9]), P('Hammock', 'hammock', '#e8e2d8', [2.8, 1.2, 1.2]), P('Lantern', 'lantern', '#2a2a2a', [0.3, 0.6, 0.3])] },
  { id: 'garden', name: 'Garden', base: 'patio', aka: ['garden', 'backyard', 'back garden', 'yard', 'lawn', 'flower garden', 'zen garden', 'kitchen garden'],
    extras: [P('Peony Bed', 'peony', '#f2c8cc', [0.6, 0.6, 0.6]), P('Lavender Planter', 'lavender', '#8a7ab0', [0.6, 0.5, 0.6]), P('Tulips', 'tulips', '#e04a4a', [0.4, 0.4, 0.4]), P('Garden Bench', 'bench', '#8a6a46', [1.5, 0.8, 0.6])] },
  { id: 'gazebo', name: 'Gazebo & Pergola', base: 'patio', aka: ['gazebo', 'pergola', 'pavilion', 'summer house', 'garden pavilion'],
    extras: [P('Outdoor Dining Set', 'dining', '#8a6a46', [2.0, 0.75, 1.0]), P('Hanging Egg Chair', 'egg', '#c8a87a', [0.95, 1.9, 0.95])] },
  { id: 'small-balcony', name: 'Juliet Balcony', base: 'balcony', aka: ['juliet balcony', 'small balcony', 'loggia', 'apartment balcony', 'flat balcony'],
    extras: [P('Bistro Set', 'bistro', '#2a2a2a', [0.6, 0.75, 0.6]), P('Railing Planter', 'planterbox', '#6b4a2e', [0.8, 0.25, 0.25])] },
  // ---- Kids
  { id: 'kids-study', name: "Kids' Study Corner", base: 'kids', aka: ['kids study', 'homework corner', 'learning room', 'school room', 'study corner'],
    extras: [P('Kids Desk', 'desk', '#e8e2d8', [1.0, 0.65, 0.55]), P('Book Ledges', 'wallshelf', '#e8e2d8', [0.9, 0.04, 0.15]), P('Desk Lamp', 'tablelamp', '#f2f2f2', [0.2, 0.4, 0.2])] },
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
