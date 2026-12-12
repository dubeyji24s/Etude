/*
 * ROOM ADJUSTMENT IN MY HOME (owner, Dec 12, 2026): "in the blueprint we have to check how much space each room has and give them
 * the option of room adjustment; if they want AI to adjust, Louis first asks questions — religion (Hindu: the mandir faces a certain
 * direction, sleep with the head in a certain direction; similar things for other religions), the space, the budget — and then picks
 * the products that fit their space, budget and beliefs, only from amazon.in".
 *
 * Pure functions: the room's size, the compass on the plan, what Louis puts in a room of that use, size and budget.
 * Placement itself is homeLayout.layoutRoom (with `prefer` hints for directions).
 */
import { QIBLA, TRADITION_PIECES } from './louis.js'

/** Room size from the traced plan: area (m²) and the approximate width × depth of its bounding box (m). */
export function roomSize(room) {
  const a = room.aspect || 1
  return { area: room.area, w: Math.sqrt(room.area * a), d: Math.sqrt(room.area / a) }
}

export const USES = [
  { id: 'bedroom', label: 'Bedroom' },
  { id: 'living', label: 'Living room' },
  { id: 'dining', label: 'Dining' },
  { id: 'office', label: 'Home office' },
  { id: 'kids', label: "Child's room" },
  { id: 'guest', label: 'Guest room' },
  { id: 'prayer', label: 'Prayer / pooja room' },
]
export const useOf = (type) => (['bedroom', 'living', 'dining', 'office', 'kids'].includes(type) ? type : type === 'kitchen' ? 'dining' : 'living')

/** The religions and needs Louis asks about in a home room (the studio's list, bed-direction notes added). */
export const FAITHS = [
  { id: 'vastu', label: 'Hindu · Vastu', tip: 'Mandir on the east side (north-east is best), so you face east while you pray; sleep with your head to the south.' },
  { id: 'islam', label: 'Muslim', tip: 'Prayer mat towards the Qibla, a clean high shelf for the Quran, no figurative sculpture; many prefer the bed’s feet not to point to the Qibla.' },
  { id: 'christian', label: 'Christian', tip: 'A cross at eye level on a quiet wall, with prayer candles.' },
  { id: 'sikh', label: 'Sikh', tip: 'Gutka Sahib on a raised, clean shelf, never on the floor.' },
  { id: 'buddhist', label: 'Buddhist', tip: 'An altar raised above seated eye level, never on the floor.' },
  { id: 'jain', label: 'Jain', tip: 'A small shrine facing east or north, kept clean and away from the bathroom wall.' },
  { id: 'jewish', label: 'Jewish', tip: 'Shabbat candles in a safe place; the mezuzah on the right doorpost.' },
  { id: 'fengshui', label: 'Feng shui', tip: 'Bed with a solid wall behind it, no mirror facing the bed, a plant in the wealth corner.' },
  { id: 'kids', label: 'Little ones', tip: 'No glass or sharp corners at child height.' },
  { id: 'pets', label: 'Pets', tip: 'Durable, washable pieces; no toxic plants.' },
]
const AVOID = { islam: ['sculpture'], kids: ['vase', 'sculpture', 'candle', 'wallmirror', 'mirror'], pets: ['candle'], fengshui: [] }

/** North on the plan ('top' | 'right' | 'bottom' | 'left') as pixel vectors (y grows downwards). */
export function compass(northSide = 'top') {
  const north = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] }[northSide] || [0, -1]
  const east = [-north[1], north[0]] // a quarter turn clockwise on screen
  return { north, east }
}
/** The yaw (layoutRoom convention: front = [sin, cos]) that faces a compass bearing (degrees clockwise from north). */
export function yawFor(bearing, c) {
  const r = (bearing * Math.PI) / 180
  const v = [c.north[0] * Math.cos(r) + c.east[0] * Math.sin(r), c.north[1] * Math.cos(r) + c.east[1] * Math.sin(r)]
  return Math.atan2(v[0], v[1])
}

const has = (p, re) => re.test(`${p.name} ${p.keywords || ''}`)
// what a room of each use is made of, most important first (k = kind test, w = share of the budget)
const NEEDS = {
  bedroom: [
    { id: 'bed', why: 'The bed', k: (p) => p.cat3d === 'bed' && p.shape !== 'kids', w: 3, anchor: true, amz: { name: 'Queen Size Bed Frame', cat3d: 'bed' } },
    { id: 'night', why: 'A bedside table', k: (p) => p.cat3d === 'sidetable', w: 0.6 },
    { id: 'store', why: 'Storage for clothes', k: (p) => p.cat3d === 'cabinet' && has(p, /dresser|wardrobe|chest|drawer|armoire/i), w: 1.2, minArea: 9, amz: { name: '2 Door Wooden Wardrobe', cat3d: 'cabinet' } },
    { id: 'lamp', why: 'Soft bedside light', k: (p) => p.cat3d === 'tablelamp' || (p.cat3d === 'lamp' && !has(p, /floor|arc|tripod/i)), w: 0.3 },
    { id: 'rug', why: 'A rug underfoot', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.6, minArea: 10 },
    { id: 'chair', why: 'A reading chair', k: (p) => p.cat3d === 'chair' && /lounge|slipper|club|barrel|wing/.test(p.shape || ''), w: 0.8, minArea: 15 },
    { id: 'plant', why: 'Something living', k: (p) => p.cat3d === 'plant', w: 0.15, minArea: 8 },
  ],
  guest: null, // = bedroom
  living: [
    { id: 'sofa', why: 'The sofa', k: (p) => p.cat3d === 'sofa' && !/futon|daybed/.test(p.shape || ''), w: 3, anchor: true, amz: { name: '3 Seater Fabric Sofa', cat3d: 'sofa' } },
    { id: 'coffee', why: 'A coffee table', k: (p) => p.cat3d === 'table' && has(p, /coffee|cocktail/i), w: 0.7 },
    { id: 'tv', why: 'The TV wall', k: (p) => p.cat3d === 'tv' || (p.cat3d === 'cabinet' && has(p, /tv|media/i)), w: 1, minArea: 12 },
    { id: 'rug', why: 'A rug to anchor the seating', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.7 },
    { id: 'chair', why: 'An accent chair', k: (p) => p.cat3d === 'chair' && /lounge|slipper|club|barrel|wing|swivel/.test(p.shape || ''), w: 0.9, minArea: 15 },
    { id: 'lamp', why: 'A floor lamp', k: (p) => p.cat3d === 'lamp' && has(p, /floor|arc|tripod/i), w: 0.3 },
    { id: 'side', why: 'A side table', k: (p) => p.cat3d === 'sidetable', w: 0.3, minArea: 13 },
    { id: 'plant', why: 'Something living', k: (p) => p.cat3d === 'plant', w: 0.15 },
  ],
  dining: [
    { id: 'table', why: 'The dining table', k: (p) => p.cat3d === 'table' && has(p, /dining|kitchen table|round/i) && !has(p, /coffee|side|console/i), w: 2, anchor: true, amz: { name: 'Wooden Dining Table', cat3d: 'table' } },
    { id: 'chairs', why: 'Dining chairs', k: (p) => p.cat3d === 'chair' && (p.shape === 'dining' || /wishbone|windsor|cane|shell/.test(p.shape || '')), w: 1.6, count: (a) => (a >= 14 ? 6 : 4), amz: { name: 'Wooden Dining Chair', cat3d: 'chair' } },
    { id: 'sideboard', why: 'A sideboard', k: (p) => p.cat3d === 'cabinet' && has(p, /sideboard|buffet|credenza/i), w: 1, minArea: 12 },
    { id: 'rug', why: 'A rug under the table', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.5, minArea: 12 },
    { id: 'plant', why: 'Something living', k: (p) => p.cat3d === 'plant', w: 0.15 },
  ],
  office: [
    { id: 'desk', why: 'The desk', k: (p) => p.cat3d === 'desk', w: 2, anchor: true, amz: { name: 'Computer Desk', cat3d: 'desk' } },
    { id: 'chair', why: 'A chair you can sit in all day', k: (p) => p.cat3d === 'chair' && /office|swivel/.test(p.shape || ''), w: 1.4, amz: { name: 'Office Desk Chair', cat3d: 'chair' } },
    { id: 'books', why: 'Shelves', k: (p) => p.cat3d === 'bookcase' || (p.cat3d === 'shelf' && has(p, /book|shelf/i)), w: 0.8, minArea: 7 },
    { id: 'lamp', why: 'A desk lamp', k: (p) => p.cat3d === 'tablelamp' || (p.cat3d === 'lamp' && has(p, /desk|task/i)), w: 0.25 },
    { id: 'rug', why: 'A rug', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.4, minArea: 10 },
    { id: 'plant', why: 'Something living', k: (p) => p.cat3d === 'plant', w: 0.15 },
  ],
  kids: [
    { id: 'bed', why: 'Their bed', k: (p) => p.cat3d === 'bed' && (p.shape === 'kids' || has(p, /kid|twin|single|bunk|toddler/i)), w: 2, anchor: true, amz: { name: 'Single Bed Frame', cat3d: 'bed' } },
    { id: 'desk', why: 'A desk for homework', k: (p) => p.cat3d === 'desk' && !has(p, /standing|executive/i), w: 0.8, minArea: 8 },
    { id: 'books', why: 'Low shelves for books and toys', k: (p) => p.cat3d === 'bookcase' || p.cat3d === 'cube', w: 0.6 },
    { id: 'bean', why: 'A bean bag to flop on', k: (p) => p.shape === 'beanbag', w: 0.4, minArea: 9 },
    { id: 'rug', why: 'A soft play rug', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.4 },
    { id: 'light', why: 'A night light', k: (p) => p.shape === 'nightlight', w: 0.1 },
  ],
  prayer: [
    { id: 'rug', why: 'A clean floor covering to sit on', k: (p) => p.cat3d === 'rug' && p.shape !== 'runner', w: 0.5 },
    { id: 'lamp', why: 'Soft light', k: (p) => p.cat3d === 'tablelamp' || p.cat3d === 'candle', w: 0.2 },
  ],
}
NEEDS.guest = NEEDS.bedroom

// the tradition pieces of louis.js, as kind tests on the catalogue (a mandir is a console / raised shelf, a prayer mat a rug…)
const KIND_TEST = {
  console: (p) => (p.cat3d === 'table' && p.shape === 'console') || (p.cat3d === 'cabinet' && has(p, /console|sideboard/i)),
  candle: (p) => p.cat3d === 'candle',
  flower: (p) => p.cat3d === 'flower',
  orchid: (p) => p.shape === 'orchid',
  pillow: (p) => p.cat3d === 'pillow' || p.cat3d === 'ottoman',
  rug: (p) => p.cat3d === 'rug' && (p.shape === 'runner' || has(p, /runner|small|mat|2x3|3x5/i) || p.size?.[0] <= 1.4),
  shelf: (p) => p.cat3d === 'wallshelf' || (p.cat3d === 'shelf' && has(p, /wall|floating/i)),
  wallart: (p) => p.cat3d === 'wallart',
  bowl: (p) => p.cat3d === 'bowl',
  plant: (p) => p.cat3d === 'plant',
}
const PLACE_PREFER = { altar: 'eastWall', 'altar-side': 'eastWall', 'altar-front': 'eastWall', qibla: 'qibla' }

/**
 * What Louis puts in this room. products: catalogue pieces (only those with an exact amazon.in link are used);
 * sizeOf(p) -> [w, h, d] m. Returns { pieces: [{product, why, prefer, yaw}], notes, skipped, total }.
 */
export function furnishRoom({ use, area, budget, faiths = [], northSide = 'top', country = 'India', products, sizeOf, styleId, amazonFor, colorOf }) {
  const shop = products.filter((p) => /amazon\.in\/dp\//.test(p.amazonAffiliateUrl || '') && p.cat3d)
  const avoid = new Set(faiths.flatMap((f) => AVOID[f] || []))
  const c = compass(northSide)
  const wanted = []
  // 1. the room's sacred pieces first (they are never left out for decor), then what its use needs, in order
  const trads = faiths.filter((f) => TRADITION_PIECES[f] || f === 'jain')
  for (const f of trads) {
    for (const [kind, why, place] of TRADITION_PIECES[f === 'jain' ? 'vastu' : f] || []) {
      const t = KIND_TEST[kind]
      // a real janamaz from amazon.in beats a runner rug for the prayer mat
      const amz = place === 'qibla' ? { name: 'Janamaz Prayer Mat', cat3d: 'rug', first: true } : null
      if (t) wanted.push({ id: `${f}-${kind}-${place}`, why: /mandir/i.test(why) && kind === 'console' ? `A raised stand for your ${f === 'jain' ? 'shrine' : 'mandir'}, off the floor` : why, k: t, w: 0.5, sacred: true, place, amz })
    }
  }
  for (const n of NEEDS[use] || NEEDS.living) if (!n.minArea || area >= n.minArea) wanted.push(n)

  // 2. a piece of each kind within its share of the budget; the room's size limits how big the main piece may be
  const unlimited = !Number.isFinite(budget)
  let left = unlimited ? Infinity : budget
  const weightLeft = () => wanted.filter((w) => !w.done).reduce((s, w) => s + w.w, 0)
  const pieces = []
  const used = new Set()
  const skipped = []
  let floor = 0
  const floorMax = area * 0.42 // keep well over half the floor free to walk
  for (const w of wanted) {
    const share = unlimited ? Infinity : (left * w.w) / Math.max(w.w, weightLeft())
    w.done = true
    const n = w.count ? w.count(area) : 1
    let opts = shop.filter((p) => w.k(p) && !used.has(p.id) && !(avoid.has(p.cat3d) || avoid.has(p.shape)))
    // no studio piece of this kind is on amazon.in (or a real one is better, like a janamaz): the real amazon.in listing itself,
    // drawn with the closest studio model of its kind (its size and an estimated price)
    if ((!opts.length || w.amz?.first) && w.amz && amazonFor) {
      const tpl = products.filter((p) => w.k(p) || p.cat3d === w.amz.cat3d).filter((p) => w.k(p)).sort((a, b) => (a.price || 0) - (b.price || 0))
      const model = tpl[tpl.length >> 1] || tpl[0]
      const m = amazonFor({ ...w.amz, q: w.amz.name })
      if (m && model && !used.has(m.id)) opts = [{ ...model, id: m.id, name: m.name, brand: m.brand || '', amazonAffiliateUrl: m.amazonAffiliateUrl, amazonColor: colorOf ? colorOf(m.name, m.brand) : null, fromShelf: true }]
    }
    if (!opts.length) {
      skipped.push(`${w.why} (none on amazon.in this month)`)
      continue
    }
    const fp = (p) => {
      const s = sizeOf(p)
      return w.k === KIND_TEST.rug || p.cat3d === 'rug' ? 0 : s[0] * s[2] * n
    }
    // the main piece must leave room: a king bed in a 9 m² room is not a choice
    const room = opts.filter((p) => floor + fp(p) <= floorMax || (w.anchor && fp(p) <= area * 0.32))
    if (!room.length) {
      skipped.push(`${w.why} (not enough floor space)`)
      continue
    }
    const score = (p) => (p.styles?.length === 1 && p.styles[0] === styleId ? 1 : 0) + (p.rating || 4.5) + (p.badge ? 0.3 : 0) + (p.amazonColor ? 0.2 : 0)
    const fits = room.filter((p) => (p.price || 0) * n <= share).sort((a, b) => score(b) - score(a) || (b.price || 0) - (a.price || 0))
    const pick = fits[0] || (w.sacred || w.anchor ? room.filter((p) => (p.price || 0) * n <= left).sort((a, b) => (a.price || 0) - (b.price || 0))[0] : null)
    if (!pick) {
      skipped.push(`${w.why} (over the budget for this room)`)
      continue
    }
    used.add(pick.id)
    if (!unlimited) left -= (pick.price || 0) * n
    floor += fp(pick)
    const prefer = w.place ? PLACE_PREFER[w.place] || null : w.anchor && use !== 'dining' && (faiths.includes('vastu') || faiths.includes('jain')) && (use === 'bedroom' || use === 'guest' || use === 'kids') ? 'headSouth' : null
    const yaw = w.place === 'qibla' && QIBLA[country] != null ? yawFor(QIBLA[country], c) : null
    for (let i = 0; i < n; i++) pieces.push({ product: pick, why: w.why, prefer, yaw, sacred: !!w.sacred })
  }

  // 3. what Louis says: honest about directions, space and budget
  const notes = []
  const sideName = { top: 'the top of your plan', right: 'the right of your plan', bottom: 'the bottom of your plan', left: 'the left of your plan' }[northSide]
  if (faiths.includes('vastu') || faiths.includes('jain')) {
    if (pieces.some((p) => p.prefer === 'eastWall')) notes.push(`The ${faiths.includes('vastu') ? 'mandir' : 'shrine'} stands on the east wall (north is ${sideName}), so you face east while you pray. North-east is the most auspicious corner; keep it off the floor and away from the bathroom wall.`)
    if (pieces.some((p) => p.prefer === 'headSouth')) notes.push('The bed is turned so you sleep with your head to the south, as Vastu asks (never to the north).')
  }
  if (faiths.includes('islam')) {
    notes.push(QIBLA[country] != null ? `The prayer mat points to the Qibla, about ${QIBLA[country]}° from north from ${country}. Please confirm with a Qibla compass app.` : 'Tell me your country and I will turn the prayer mat towards the Qibla.')
    notes.push('I left figurative sculpture out and kept the prayer space clear.')
  }
  for (const f of ['christian', 'sikh', 'buddhist', 'jewish', 'fengshui', 'kids', 'pets']) if (faiths.includes(f)) notes.push(FAITHS.find((x) => x.id === f).tip)
  if (skipped.length) notes.push(`Left out: ${skipped.join('; ')}.`)
  const total = pieces.reduce((s, p) => s + (p.product.price || 0), 0)
  return { pieces, notes, skipped, total, floorPct: Math.round((floor / Math.max(1, area)) * 100) }
}
