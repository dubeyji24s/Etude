/*
 * LOUIS · THE ATELIER BRAIN (owner, Dec 10, 2026)
 * "Louis asks how they want the house to look, any religious things they have (for example in Hinduism the gods' shelf should
 * face a certain direction), knows their budget and style, finds the products, sets them up on their screen and tells them when
 * it's done. He never says a price: he says it fits their budget."
 *
 * Pure functions only (no React, no network): readBrief() turns the member's words into a brief; planRoom() turns the brief +
 * traditions + compass into an ordered list of pieces with a place in the room. On the Étude website the server's Louis AI may
 * add to the brief first (src/integrations/novaAI.js on the site, hard monthly cap); everything here works without it.
 *
 * Room geometry: the 3D studio room has two solid walls, BACK (the wall straight ahead in the default view) and LEFT. The right
 * side and the front are open. `back` is the compass direction the back wall lies in (N, E, S, W) as the member told us.
 */
import { ecoMatchFor, isLuxury } from './ecology/ecoMatch.ts'
import { rupeesOf, toUsd } from './currency.js'


// ------------------------------------------------------------------ what the member can say

const COLOURS = {
  'sage green': '#a3b18a', 'forest green': '#2d4a35', 'emerald green': '#1f5e4a', 'navy blue': '#24304a', 'dusty pink': '#d8a9a5', 'off white': '#ece6da', 'warm white': '#efe7da',
  ivory: '#efe8dc', cream: '#ece3d2', white: '#f1efea', beige: '#d9c7a8', sand: '#d6c2a0', taupe: '#a89886', greige: '#b8b0a3',
  grey: '#8d8d8d', gray: '#8d8d8d', charcoal: '#3a3a3c', black: '#1a1a1a', ink: '#1d2030', navy: '#24304a', blue: '#4b6a9b',
  'powder blue': '#a9bfd6', teal: '#2f6f6f', green: '#5e7a5a', sage: '#a3b18a', olive: '#6b6b3a', emerald: '#1f5e4a', forest: '#2d4a35',
  terracotta: '#b5603f', rust: '#9a4a2c', clay: '#b9876a', blush: '#e8c4bd', pink: '#e3a8b0', rose: '#c98a8f', burgundy: '#6e2233',
  red: '#a8322d', mustard: '#c99a2e', gold: '#c8a96a', brass: '#b8975a', yellow: '#e5c35a', orange: '#d97b3a', lavender: '#b7a8d0',
  purple: '#6b4f8a', plum: '#5a3550', walnut: '#5a3e28', oak: '#b08a5a', brown: '#6b4a2e', chocolate: '#3f2a1e',
}
const MATERIALS = ['walnut', 'oak', 'teak', 'wood', 'wooden', 'marble', 'travertine', 'stone', 'brass', 'gold', 'bronze', 'chrome', 'steel', 'glass',
  'velvet', 'linen', 'boucle', 'bouclé', 'leather', 'rattan', 'cane', 'jute', 'wool', 'silk', 'ceramic', 'concrete', 'bamboo']
const MOODS = {
  calm: ['plant', 'candle', 'throw', 'rug'], serene: ['plant', 'candle', 'rug'], peaceful: ['plant', 'candle', 'rug'],
  cozy: ['throw', 'pillow', 'candle', 'rug', 'tablelamp'], cosy: ['throw', 'pillow', 'candle', 'rug', 'tablelamp'], warm: ['tablelamp', 'throw', 'candle'],
  minimal: ['vase', 'sculpture'], minimalist: ['vase', 'sculpture'], clean: ['vase'], bright: ['lamp', 'wallmirror', 'plant'], airy: ['plant', 'wallmirror'],
  moody: ['tablelamp', 'candle', 'wallart'], dramatic: ['wallart', 'sculpture', 'lamp'], romantic: ['candle', 'flower', 'peony'],
  luxurious: ['sculpture', 'vase', 'wallart'], luxury: ['sculpture', 'vase', 'wallart'], elegant: ['vase', 'wallart'], glam: ['wallmirror', 'sculpture'],
  boho: ['plant', 'basket', 'pillow', 'rug'], bohemian: ['plant', 'basket', 'pillow', 'rug'], coastal: ['basket', 'vase', 'plant'],
  japandi: ['plant', 'vase', 'ctable'], scandi: ['plant', 'throw', 'tablelamp'], scandinavian: ['plant', 'throw', 'tablelamp'],
  industrial: ['lamp', 'shelf'], traditional: ['wing', 'tablelamp', 'clock'], vintage: ['turntable', 'clock', 'globe'], classic: ['wing', 'clock'],
  modern: ['sculpture', 'lamp'], 'mid century': ['lamp', 'sidetable'], 'old money': ['wing', 'globe', 'books', 'tablelamp'], playful: ['beanbag', 'pillow'],
}
const NEEDS = [
  [/\b(read|reading|books?|library|novel)/, 'a reading corner', ['club', 'tablelamp', 'bookcase', 'books']],
  [/\b(work|working|wfh|office|study|studying|desk|laptop)/, 'a place to work', ['desk', 'office', 'tablelamp', 'monitor']],
  [/\b(plants?|green(ery)?|botanical|garden|jungle)/, 'greenery', ['plant', 'orchid', 'topiary']],
  [/\b(music|vinyl|records?|piano|guitar)/, 'music', ['turntable', 'bookspeakers', 'piano']],
  [/\b(gam(e|ing|er)|playstation|xbox|console)/, 'gaming', ['gaming', 'beanbag', 'monitor']],
  [/\b(movies?|films?|cinema|netflix|tv)/, 'movie nights', ['soundbar', 'recliner', 'throw']],
  [/\b(guests?|hosting|entertain(ing)?|friends|party)/, 'room for guests', ['ottoman', 'bench', 'cart']],
  [/\b(storage|organi[sz]ed|clutter|tidy)/, 'storage', ['cabinet', 'basket', 'shelf']],
  [/\b(art|gallery|paintings?|sculptures?)/, 'art', ['wallart', 'sculpture', 'vase']],
  [/\b(yoga|meditat(e|ion)|mindful|zen)/, 'a quiet corner to breathe', ['rug', 'pillow', 'candle', 'plant']],
  [/\b(coffee|espresso|tea)\b/, 'a coffee moment', ['espresso', 'kettle']],
  [/\b(wine|bar|cocktails?|whisk(e)?y)/, 'a bar', ['cart', 'barstool', 'minifridge']],
  [/\b(kids?|children|toddler|baby|play)/, 'little ones', ['beanbag', 'cube', 'nightlight']],
  [/\b(smart|tech|gadgets?|alexa|google home)/, 'smart touches', ['smartdisplay', 'speaker', 'robotvac']],
  [/\b(sleep|sleeping|restful|blackout)\b/, 'deep sleep', ['curtain', 'purifier', 'tablelamp']],
  [/\b(light|lighting|lamps?|glow)/, 'beautiful light', ['lamp', 'tablelamp', 'candle']],
  [/\b(fitness|workout|gym|exercise)/, 'a place to train', ['rug', 'mirror']],
  [/\b(mirror|dressing|getting ready|makeup|vanity)/, 'a place to get ready', ['wallmirror', 'stool']],
]
const STYLE_WORDS = {
  obsidian: /\b(dark|black|moody|obsidian|minimal(ist)?|monochrome)\b/,
  organic: /\b(warm|organic|natural|earthy|wood|linen|neutral|beige)\b/,
  tokyo: /\b(neon|cyber|tokyo|futuristic|gaming|rgb)\b/,
  milanese: /\b(milan(ese)?|quiet luxury|old money|italian|marble|elegant)\b/,
}

/** Which room the member is talking about ("our home office…", "a nursery…"); the earliest mention wins. */
const ROOM_WORDS = [
  ['office', /\b(home office|office|study room|workspace|work room|workroom)\b/],
  ['kitchen', /\b(kitchen|kitchenette|breakfast nook)\b/],
  ['kids', /\b(kids'? ?room|nursery|child'?s room|children'?s room|playroom|toddler'?s room|baby'?s room)\b/],
  ['living', /\b(living room|lounge|family room|sitting room|drawing room|tv room|den)\b/],
  ['bedroom', /\b(bedroom|master suite|guest room|sleeping room)\b/],
  ['balcony', /\b(balcony|veranda|verandah)\b/],
  ['patio', /\b(patio|terrace|backyard|deck|garden room)\b/],
]
export function roomFromText(text) {
  const t = String(text || '').toLowerCase()
  let best = null
  for (const [id, re] of ROOM_WORDS) {
    const m = t.match(re)
    if (m && (best === null || m.index < best.at)) best = { id, at: m.index }
  }
  return best?.id || ''
}

// ------------------------------------------------------------------ traditions

export const DIRS = ['N', 'E', 'S', 'W']
export const DIR_NAME = { N: 'north', E: 'east', S: 'south', W: 'west' }
const turn = (d, steps) => DIRS[(DIRS.indexOf(d) + steps + 4) % 4]
/** Which compass direction each side of the studio room lies in, from the back wall's direction. */
export const sidesOf = (back) => ({ back, left: turn(back, -1), right: turn(back, 1), front: turn(back, 2) })
const sideFacing = (back, dir) => Object.entries(sidesOf(back)).find(([, d]) => d === dir)?.[0]

/** Approximate Qibla bearings (degrees from north) by country; the screen tells the member to confirm with a compass app. */
export const QIBLA = {
  'India': 266, 'Pakistan': 258, 'Bangladesh': 278, 'Sri Lanka': 290, 'Nepal': 268, 'United Arab Emirates': 258, 'Qatar': 255,
  'Kuwait': 210, 'Oman': 290, 'Saudi Arabia (Riyadh)': 245, 'Egypt': 135, 'Turkey': 160, 'Iran': 230, 'Iraq': 195, 'Jordan': 160,
  'Morocco': 95, 'Nigeria': 70, 'Kenya': 0, 'South Africa': 25, 'United Kingdom': 119, 'France': 119, 'Germany': 136, 'Italy': 128,
  'Spain': 105, 'Netherlands': 125, 'Sweden': 141, 'Russia (Moscow)': 168, 'United States (East)': 57, 'United States (Central)': 47,
  'United States (West)': 20, 'Canada (Toronto)': 54, 'Canada (Vancouver)': 17, 'Brazil': 72, 'Indonesia': 295, 'Malaysia': 293,
  'Singapore': 293, 'Philippines': 285, 'China': 280, 'Japan': 293, 'Australia (Sydney)': 277, 'Australia (Perth)': 291, 'New Zealand': 270,
}

export const TRADITIONS = [
  { id: 'vastu', label: 'Hindu · Pooja & Vastu', short: 'Pooja', needsCompass: true,
    ask: 'Where do you pray? I will set the mandir so you face east while you pray, as Vastu asks.' },
  { id: 'islam', label: 'Muslim · Prayer space', short: 'Prayer', needsCompass: true, needsCountry: true,
    ask: 'I will lay the prayer mat towards the Qibla, keep the space clean and leave out figurative art and sculpture.' },
  { id: 'christian', label: 'Christian · Cross & prayer corner', short: 'Christian' },
  { id: 'buddhist', label: 'Buddhist · Altar', short: 'Altar', needsCompass: true },
  { id: 'jewish', label: 'Jewish · Shabbat & mezuzah', short: 'Shabbat' },
  { id: 'sikh', label: 'Sikh · Respectful place for Gutka Sahib', short: 'Sikh' },
  { id: 'fengshui', label: 'Feng shui', short: 'Feng shui', needsCompass: true },
  { id: 'kids', label: 'Little ones · child-safe', short: 'Child-safe' },
  { id: 'pets', label: 'Pets · durable & safe', short: 'Pets' },
  { id: 'access', label: 'Easy access · wide paths, nothing low to trip on', short: 'Access' },
]

// ------------------------------------------------------------------ reading the brief

const norm = (s) => ` ${String(s || '').toLowerCase().replace(/[^a-z0-9#' -]+/g, ' ').replace(/\s+/g, ' ')} `

/** The member's own words -> a brief (rules only; the site's AI may add to it). */
export function readBrief(text, extra = {}) {
  const t = norm(text)
  // longest colour names first, so "sage green" is one colour, not "sage" and "green"
  let rest = t
  const colours = []
  for (const c of Object.keys(COLOURS).sort((a, b) => b.length - a.length)) {
    if (rest.includes(` ${c} `) || rest.includes(` ${c}s `) || rest.includes(` ${c}-`)) {
      colours.push(c)
      rest = rest.split(` ${c}`).join(' ')
    }
  }
  const materials = MATERIALS.filter((m) => t.includes(` ${m} `)).map((m) => (m === 'wooden' ? 'wood' : m === 'bouclé' ? 'boucle' : m))
  // a word that is a material (walnut, brass, gold…) is said once, as a material
  for (let i = colours.length - 1; i >= 0; i--) if (materials.includes(colours[i])) colours.splice(i, 1)
  const moods = Object.keys(MOODS).filter((m) => t.includes(` ${m} `))
  const needs = NEEDS.filter(([re]) => re.test(t)).map(([, label, kinds]) => ({ label, kinds }))
  const wallWord = /\b(walls?|paint(ed)?)\b/.test(t)
  // "sage green walls" -> the colour named closest to the word wall(s)
  let wallColor = ''
  if (wallWord && colours.length) {
    const at = t.search(/\bwalls?\b|\bpaint/)
    wallColor = COLOURS[colours.slice().sort((a, b) => Math.abs(t.indexOf(a) - at) - Math.abs(t.indexOf(b) - at))[0]]
  }
  const style = Object.entries(STYLE_WORDS).find(([, re]) => re.test(t))?.[0] || ''
  const traditions = new Set(extra.traditions || [])
  if (/\b(pooja|puja|mandir|temple|vastu|ganesh|ganesha|lakshmi|krishna|shiva|diya|idol|murti|hindu)/.test(t)) traditions.add('vastu')
  if (/\b(namaz|salah|salat|qibla|prayer mat|musalla|janamaz|quran|islam(ic)?|muslim)/.test(t)) traditions.add('islam')
  if (/\b(cross|crucifix|jesus|christian|bible|rosary|church)/.test(t)) traditions.add('christian')
  if (/\b(buddha|buddhist|butsudan|altar)/.test(t)) traditions.add('buddhist')
  if (/\b(shabbat|mezuzah|menorah|jewish|judaism)/.test(t)) traditions.add('jewish')
  if (/\b(sikh|gurbani|gutka|waheguru)/.test(t)) traditions.add('sikh')
  if (/\b(feng ?shui|chi|qi)\b/.test(t)) traditions.add('fengshui')
  if (/\b(kids?|children|toddler|baby)\b/.test(t)) traditions.add('kids')
  if (/\b(dog|cat|pets?|puppy|kitten)\b/.test(t)) traditions.add('pets')
  if (/\b(wheelchair|elderly|grandparents?|accessib|walker)\b/.test(t)) traditions.add('access')
  const words = t.split(' ').filter((w) => w.length > 3)
  // ECO OR LUXURY (owner, Dec 19, 2026): the member's words can choose for them; the consultation asks otherwise
  const eco = ECO_WORDS.test(t) ? 'eco' : /\b(luxur\w*|opulent|lavish|glamorous|grand)\b/.test(t) ? 'luxury' : extra.eco || ''
  // a budget written in the brief ("…under 2 lakh", "₹80,000 for this room") is kept — read the same way as everywhere else
  const inr = rupeesOf(text)
  const budget = inr ? toUsd(inr) : null
  return { text: String(text || '').trim(), colours, materials, moods, needs, wallColor, style, room: roomFromText(text), traditions: [...traditions], words: words.filter((w) => !/\d/.test(w)), eco, budget }
}

/** Words that ask for eco-friendly pieces ("sustainable", "natural materials", "plastic-free", "paryavaran"). */
export const ECO_WORDS = /\b(eco|eco friendly|eco-friendly|ecofriendly|sustainab\w*|biodegradable|compostable|environment\w*|earth friendly|planet friendly|natural materials?|natural fibres?|natural fibers?|plastic free|plastic-free|non toxic|non-toxic|organic cotton|zero waste|green living|paryavaran)\b/

/** Eco · Luxury · Balance: how much a piece's material counts. A leaf only from the product's real material name. */
export function ecoScore(p, pref) {
  const m = ecoMatchFor(p)
  if (pref === 'eco') return m ? (m.level === 'strong' ? 3 : 1.5) : 0
  if (pref === 'luxury') return isLuxury(p) ? 1.5 : 0
  return m?.level === 'strong' ? 0.6 : 0 // balance: a gentle nudge, never over the member's own words
}

/** Adds what the site's AI understood (if anything) to the rules' brief. */
export function mergeAi(brief, ai) {
  if (!ai || typeof ai !== 'object') return brief
  const b = { ...brief }
  const list = (x) => (Array.isArray(x) ? x.map((s) => String(s).toLowerCase().trim()).filter(Boolean).slice(0, 12) : [])
  b.colours = [...new Set([...b.colours, ...list(ai.colours).filter((c) => COLOURS[c])])]
  b.materials = [...new Set([...b.materials, ...list(ai.materials)])]
  b.moods = [...new Set([...b.moods, ...list(ai.moods).filter((m) => MOODS[m])])]
  const kinds = list(ai.pieces)
  if (kinds.length) b.needs = [...b.needs, { label: 'what you described', kinds }]
  if (!b.wallColor && /^#[0-9a-f]{6}$/i.test(ai.wallColor || '')) b.wallColor = ai.wallColor
  b.traditions = [...new Set([...b.traditions, ...list(ai.traditions).filter((x) => TRADITIONS.some((t) => t.id === x))])]
  b.words = [...new Set([...b.words, ...list(ai.keywords).flatMap((k) => k.split(/\s+/))])]
  if (ai.summary) b.aiSummary = String(ai.summary).slice(0, 280)
  return b
}

// ------------------------------------------------------------------ the plan

export const TRADITION_PIECES = {
  vastu: [['console', 'Your mandir', 'altar'], ['candle', 'A diya for the mandir', 'altar-side'], ['flower', 'Fresh flowers for the mandir', 'altar-side'], ['pillow', 'A cushion to sit and pray', 'altar-front']],
  islam: [['rug', 'Prayer mat towards the Qibla', 'qibla'], ['shelf', 'A clean, high shelf for the Quran', 'wall']],
  christian: [['wallart', 'A cross for the prayer wall', 'hang'], ['candle', 'Prayer candles', 'free']],
  buddhist: [['console', 'Your altar, raised above eye level of the seat', 'altar'], ['candle', 'Altar candles', 'altar-side'], ['orchid', 'Fresh flowers for the altar', 'altar-side'], ['bowl', 'Offering bowl', 'altar-side']],
  jewish: [['candle', 'Shabbat candles', 'free'], ['console', 'A sideboard for Shabbat', 'wall']],
  sikh: [['shelf', 'A raised, clean shelf for Gutka Sahib', 'wall'], ['rug', 'A clean floor covering to sit on', 'free']],
  fengshui: [['plant', 'A living plant for the wealth corner', 'corner'], ['flower', 'Fresh flowers for the wealth corner', 'corner']],
}

/** Tips Louis says out loud (and adds to the room notes); honest about what the 3D room can and can't do. */
function traditionNotes(trads, back, room, country) {
  const notes = []
  const s = back ? sidesOf(back) : null
  const sides = s || {}
  if (trads.includes('vastu')) {
    if (!back) notes.push('Tell me which way your far wall faces and I will turn the mandir so you face east while you pray.')
    else {
      const side = altarSide(back)
      const dir = sides[side] || s[side]
      notes.push(dir === 'E'
        ? (side === 'right' ? 'The mandir stands free on the open east side of the room, so you face east while you pray.' : `The mandir is on your east wall, so you face east while you pray. North-east is the most auspicious corner.`)
        : `In this view your east side is the open front of the room, so the mandir is on the north side: facing north while you pray is the next-best direction in Vastu. In your real home, the east wall is best.`)
      if (room === 'bedroom' && s.back !== 'S') notes.push(`Vastu prefers sleeping with your head to the south; your bed's head is on the ${DIR_NAME[s.back]} wall. Turning it is worth considering in your real home.`)
      notes.push('Keep the mandir off the floor, away from the bathroom wall, and never under a staircase.')
    }
  }
  if (trads.includes('islam')) {
    const q = QIBLA[country]
    notes.push(q != null ? `The prayer mat points to the Qibla at about ${q}° from north from ${country}. Please confirm with a Qibla compass app.` : 'Choose your country and I will turn the prayer mat towards the Qibla.')
    notes.push('I kept figurative art and sculpture out of the room, and the prayer space clear.')
  }
  if (trads.includes('buddhist')) notes.push('The Buddha should sit higher than you when seated, never on the floor, and not facing a bathroom door.')
  if (trads.includes('jewish')) notes.push('Your mezuzah goes on the right doorpost as you enter, in the upper third, tilted inward. I placed Shabbat candles where they can burn safely.')
  if (trads.includes('christian')) notes.push('The cross hangs at eye level on a quiet wall, with candles nearby.')
  if (trads.includes('sikh')) notes.push('Gutka Sahib sits on a raised, clean shelf, wrapped in cloth; never on the floor.')
  if (trads.includes('fengshui')) {
    notes.push('A living plant and fresh flowers sit in the far-left corner from the door, the traditional wealth corner. A small water feature there is traditional too.')
    if (room === 'bedroom') notes.push('No mirror faces the bed, and the bed keeps a solid wall behind it.')
  }
  if (trads.includes('kids')) notes.push('No glass or sharp-edged pieces at child height; tall pieces get an anti-tip kit at setup.')
  if (trads.includes('pets')) notes.push('Durable, washable pieces; no toxic plants like lilies.')
  if (trads.includes('access')) notes.push('Paths kept wide and clear; nothing low to trip on.')
  return notes
}

const AVOID = {
  islam: new Set(['sculpture', 'bust']),
  kids: new Set(['vase', 'sculpture', 'candle', 'wallmirror', 'mirror']),
  pets: new Set(['candle', 'lily']),
  access: new Set(['ottoman', 'beanbag', 'rug', 'pillow']),
}

/**
 * products: the catalogue finds [{id, name, cat3d, price, keywords, styles}]; owned: kinds already in the room.
 * Returns { pieces: [{product, why, place}], notes, summary }. Never more than the budget left.
 */
export function planRoom({ brief, products, room, style, budgetLeft, back, country, owned = [] }) {
  const trads = brief.traditions
  const avoid = new Set(trads.flatMap((t) => [...(AVOID[t] || [])]))
  if (trads.includes('fengshui') && room === 'bedroom') avoid.add('wallmirror').add('mirror')
  const byKind = new Map()
  // a "kind" is a 3D category (chair, rug…) or a shape inside one (club, console, orchid…)
  const add = (k, p) => k && (byKind.get(k) || byKind.set(k, []).get(k)).push(p)
  // a shape name can mean different things in different 3D kinds (a 'console' table vs an Xbox 'console'): a word that names a
  // piece of furniture always means the furniture; electronics answer only to words no furniture uses (soundbar, turntable)
  const TECH = new Set(['gadget', 'tech', 'tv', 'appliance'])
  const techShapes = new Map()
  for (const p of products) {
    add(p.cat3d, p)
    if (!p.shape || p.shape === 'base' || p.shape === p.cat3d) continue
    if (TECH.has(p.cat3d)) (techShapes.get(p.shape) || techShapes.set(p.shape, []).get(p.shape)).push(p)
    else add(p.shape, p)
  }
  for (const [k, ps] of techShapes) if (!byKind.has(k)) byKind.set(k, ps)

  // 1. what the room needs, in order: traditions first, then the member's needs, then the mood's finishing touches
  const wanted = []
  const want = (kind, why, place, sacred) => {
    if (!byKind.has(kind) || (!sacred && avoid.has(kind))) return
    if (wanted.some((w) => w.kind === kind && w.place === place)) return
    wanted.push({ kind, why, place, sacred })
  }
  for (const t of trads) for (const [kind, why, place] of TRADITION_PIECES[t] || []) want(kind, why, place, true)
  for (const n of brief.needs) for (const k of n.kinds) want(k, `For ${n.label}`, 'free')
  for (const m of brief.moods) for (const k of MOODS[m]) want(k, `For a ${m} feel`, 'free')
  if (wanted.length < 5) for (const k of ['rug', 'tablelamp', 'plant', 'wallart', 'throw', 'vase']) want(k, 'A finishing touch', 'free')

  // 2. the best product of each kind: the member's words, colours and materials, the style; within the budget left
  const words = new Set([...brief.words, ...brief.colours, ...brief.materials, ...brief.moods])
  const score = (p) => {
    let s = 0
    for (const w of words) if (w.length > 3 && p.keywords?.includes(w)) s += 2
    if (p.styles?.includes(style)) s += 1
    if (p.badge) s += 0.5
    s += Math.min(1, (p.rating || 4.5) - 4)
    s += ecoScore(p, brief.eco)
    return s
  }
  let left = budgetLeft === Infinity || budgetLeft == null ? Infinity : Math.max(0, budgetLeft)
  const picked = []
  const noEco = []
  const used = new Set()
  const max = Math.min(10, Math.max(6, wanted.length))
  for (const w of wanted) {
    if (picked.length >= max) break
    if (!w.sacred && owned.filter((k) => k === w.kind).length >= 1) continue
    const share = left === Infinity ? Infinity : w.sacred ? left : left / Math.max(2, max - picked.length)
    // Eco first / Luxury first really means FIRST: a natural-material (or luxury) piece wins whenever one fits; then the brief decides
    const rank = (p) => (brief.eco === 'eco' ? { strong: 2, partial: 1 }[ecoMatchFor(p)?.level] || 0 : brief.eco === 'luxury' ? (isLuxury(p) ? 1 : 0) : 0)
    let pool = byKind.get(w.kind)
    // a shape with no eco version (a club chair): Eco first widens to any piece of the same kind (any chair) that is eco
    if (brief.eco === 'eco' && !pool.some((p) => ecoMatchFor(p))) {
      const wider = (byKind.get(pool[0]?.cat3d) || []).filter((p) => ecoMatchFor(p))
      if (wider.length) pool = wider
    }
    const options = pool.filter((p) => !used.has(p.id)).sort((a, b) => rank(b) - rank(a) || score(b) - score(a))
    const fit = options.find((p) => (p.price || 0) <= share) || (w.sacred ? options.filter((p) => (p.price || 0) <= left).sort((a, b) => (a.price || 0) - (b.price || 0))[0] : null)
    if (!fit) continue
    used.add(fit.id)
    if (left !== Infinity) left -= fit.price || 0
    const eco = ecoMatchFor(fit)
    picked.push({ product: fit, why: w.why, place: placeFor(w.place, back, country), eco: eco ? { slug: eco.slug, label: eco.label, level: eco.level } : null })
    if (brief.eco === 'eco' && !eco && !pool.some((p) => ecoMatchFor(p))) noEco.push(KIND_WORD[fit.cat3d] || fit.cat3d)
  }

  const notes = traditionNotes(trads, back, room, country)
  if (brief.eco === 'eco' && picked.length) {
    const n = picked.filter((p) => p.eco).length
    notes.unshift(
      `${n} of ${picked.length} pieces are made of natural materials — they carry a leaf in your room list.` +
        (noEco.length ? ` Our catalogue has no natural-material ${[...new Set(noEco)].join(', ')} yet, so I chose the best one for your brief.` : '') +
        ' Tap a leaf to see how each one ends its life.'
    )
  }
  const skipped = wanted.filter((w) => !picked.some((p) => p.why === w.why)).length
  if (skipped && left !== Infinity) notes.unshift(picked.length ? `Your room already uses most of its budget, so I chose only what fits. Raise the budget per room and I will add ${wanted.find((w) => !picked.some((p) => p.why === w.why))?.why.replace(/^For /, '').toLowerCase() || 'more'}.` : 'Your room already uses your whole budget. Raise it, or remove a piece, and I will compose the rest.')
  const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  const mood = and(brief.moods.slice(0, 2))
  const parts = [
    `${mood ? `A ${mood} ` : 'A '}${room === 'living' ? 'living room' : room === 'kids' ? "child's room" : room}`,
    brief.colours.length ? ` in ${and(brief.colours.slice(0, 3))}` : '',
    brief.materials.length ? `, layered with ${and(brief.materials.slice(0, 3))}` : '',
    brief.needs.length ? `; ${and(brief.needs.slice(0, 3).map((n) => n.label))}` : '',
    trads.length ? `; arranged to honour ${and(trads.map((t) => TRADITIONS.find((x) => x.id === t)?.label.split(' · ').pop().toLowerCase()))}` : '',
  ]
  const summary = (brief.aiSummary || `${parts.join('')}.`) + (brief.eco === 'eco' ? ' Natural materials first.' : brief.eco === 'luxury' ? ' Luxury first.' : '')
  return { pieces: picked, notes, summary }
}

/** The mandir/altar stands on the room's east side (you face east while praying); if east is the open front of this view,
 * north is the next-best direction in Vastu. Unknown compass: the far wall. */
const KIND_WORD = { tablelamp: 'table lamp', wallart: 'wall art', wallmirror: 'wall mirror', sidetable: 'side table', wallshelf: 'wall shelf' }

function altarSide(back) {
  if (!back) return 'back'
  const east = sideFacing(back, 'E')
  return east !== 'front' ? east : sideFacing(back, 'N')
}

/** Where a piece goes, as a side of the room + facing; App.jsx turns it into coordinates. */
function placeFor(place, back, country) {
  if (place === 'altar' || place === 'altar-side' || place === 'altar-front') {
    // the devotee faces east (Vastu) — the altar stands on the room's east side; north if east is not known
    return { kind: place, side: altarSide(back) }
  }
  if (place === 'qibla') {
    const q = QIBLA[country]
    if (q == null || !back) return { kind: 'free' }
    const backDeg = { N: 0, E: 90, S: 180, W: 270 }[back]
    return { kind: 'qibla', rel: ((q - backDeg) * Math.PI) / 180 } // radians clockwise from "towards the back wall"
  }
  return { kind: place }
}
