/**
 * ÉTUDE — Interiors, Composed
 * ---------------------------------------------------------------------------
 * A cinematic, full-viewport 3D interior design & shopping experience.
 * Single-file React 19 app · Three.js · @react-three/fiber · drei ·
 * @react-three/postprocessing · Tailwind CSS 4.
 *
 * Flow:  Hero → Step 1 Aesthetic → Step 2 Room (bedroom / office / living)
 *        → Step 3 Budget gate → Live 3D Studio (Budget Guardian, Global Catalog,
 *        AI Photo-to-3D uploader, dual checkout: Amazon/Google or white-glove bulk)
 *
 * Every room, piece of furniture, material and texture is procedural
 * (geometry + canvas-generated maps). No models, HDRIs or images are loaded.
 * Google Fonts (Cormorant Garamond + Inter) are the only network request and
 * fall back to system serif/sans if unavailable.
 *
 * File map
 *   1. CONFIG ............ STYLES, ROOMS, GLOBAL_PRODUCT_CATALOG, docks, cameras, budgets
 *   2. COMMERCE HELPERS .. budget planner, white-glove fee, blueprint zones
 *   3. PROCEDURAL TEXTURES
 *   4. 3D ENGINE ......... shell, bedroom, office, living, catalog finds, lights, camera
 *   5. UI ................ stages, studio HUD, drawer, modals
 *   6. APP
 */

import { AMAZON_AFFILIATE_TAG, AMAZON_DISCLOSURE, amazonProduct } from './affiliate.js'
import { FAMILY_FINDS } from './catalogFamilies.js'
import { ROOM_TYPES as WORLD_ROOMS, searchRooms, guessRoom } from './roomTypes.js'
import LouisAtelier from './LouisAtelier.jsx'
import LouisConcierge from './LouisConcierge.jsx'
import { readWish, nearestStyle } from './homeWish.js'
import { components, detectWalls, morph } from './planTrace.js'
import { downloadSetupPlan } from './setupPlan.js'
import { exactFor, amazonPick, loadShelf, onShelf, shelfNow, sameProduct } from './amazonShelf.js'
import { colorOfListing } from './louisConcierge.js'
import { matchRooms, layoutRoom } from './homeLayout.js'
import { roomSize, USES, useOf, FAITHS, furnishRoom, compass } from './roomAdjust.js'
import { QIBLA } from './louis.js'
import { fmtInr, toUsd, toInr, ceilInr, rupeesOf } from './currency.js'
import { createContext, lazy, Suspense, useCallback, useContext, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ecoMatchFor, isLuxury } from './ecology/ecoMatch.ts'
import { useCatalogMode, setCatalogMode } from './ecology/ecoMode.js'
import { AUTH_LIVE, ageFrom, dobOf, idToken, resetPassword, saveDob, signIn, signInWithGoogle, signOut, signUp, watchMember } from './auth.js'
import { PRODUCT_FINDER_URL } from './firebase.config.js'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor, RoundedBox } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { RoundedBoxGeometry } from 'three-stdlib'

/* =============================================================================
 * 1. CONFIG
 * ========================================================================== */

/** Your Amazon Associates tag — applied to every generated link. */
export { AMAZON_AFFILIATE_TAG } from './affiliate.js'
// Never an Amazon search page (owner): the closest REAL listing from the monthly research, or null (the button is then hidden)
const amazonSearch = (q, cat3d) => exactFor({ q, name: q, cat3d })?.amazonAffiliateUrl || null

/**
 * Paste exact affiliate links here, keyed by product id. Ids follow
 *   `<room>.<slot>.<variant>.<style>`  (style-specific pieces), or
 *   `<room>.<slot>.<variant>`          (pieces shared by every style).
 * Anything not listed falls back to an Amazon search link with your tag.
 * Tip: open the Shop drawer and hover a product — its id is in the row's tooltip.
 */
export const AFFILIATE_LINKS = {
  // 'office.display.ultrawide': 'https://www.amazon.in/dp/B0XXXXXXX?tag=youraffiliate-21',
  // 'bedroom.bed.platform.obsidian': 'https://amzn.to/xxxxxxx',
}

/**
 * Exact products: map a product id (or its name) to its Amazon ASIN, the 10-character code in
 * every product URL (amazon.in/dp/B0XXXXXXXX). The Buy button then opens that exact product,
 * with your tag, instead of a search. No prices or ratings are copied: Amazon only allows those
 * from its own API (the Creators API, open after 10 qualifying sales in 30 days).
 */
export const EXACT_ASINS = {
  // 'office.display.ultrawide': 'B0XXXXXXXX',
  // 'Double-Stem White Phalaenopsis Orchid in Celadon Pot': 'B0XXXXXXXX',
}

/** An Amazon button that only exists when there is an exact product page to open. */
// Amazon.in only (owner, Dec 12, 2026). An old amazon.com link is never rewritten (that ASIN may not exist on amazon.in).
const EXACT_URL = /^https:\/\/(www\.)?amazon\.in\/(dp|gp\/product)\//
/** Any link we hold → an exact product page (an old saved search link is resolved to its closest real listing), or null. */
export function exactUrl(href) {
  if (!href) return null
  if (EXACT_URL.test(href)) return href
  const k = /amazon\.(?:com|in)\/s\?k=([^&]+)/.exec(href)
  return k ? amazonSearch(decodeURIComponent(k[1].replace(/\+/g, ' '))) : null
}
function AmazonLink({ href: raw, children, ...rest }) {
  const href = exactUrl(raw)
  if (!href) return null
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}

export const UI_FLAGS = {
  showSponsoredBadgesIn3D: true,
  showFeaturedPartnerAd: true,
}

export const STYLES = [
  {
    id: 'obsidian',
    index: '01',
    name: 'Obsidian Minimalist',
    tagline: 'Matte black, smoked glass, amber light and dark walnut. A room that comes alive after dusk.',
    materials: ['Matte Black', 'Smoked Glass', 'Amber LED', 'Dark Walnut'],
    swatches: [
      'linear-gradient(145deg,#26262a,#0b0b0c)',
      'linear-gradient(135deg,rgba(110,110,118,.55),rgba(14,14,16,.9))',
      'radial-gradient(circle at 50% 55%,#ffd29a 0%,#ff8a3d 38%,#2a1206 85%)',
      'repeating-linear-gradient(100deg,#4a2f1d 0 5px,#36200f 5px 8px,#5a3a22 8px 14px)',
    ],
    ui: { accent: '#ffa94d', light: false, cardBg: 'linear-gradient(170deg,#1a1715 0%,#0b0a09 70%)', arch: 'linear-gradient(180deg,#2c2724 0%,#120f0d 100%)' },
    scene: {
      wall: '#3b3734', floor: { kind: 'planks', base: '#3f2b1d', rough: 0.5, clear: 0.3 }, wood: '#4c3020',
      metal: { color: '#151517', metalness: 0.75, roughness: 0.42 }, fabric: '#36322f', fabricKind: 'linen', upholstery: '#272421',
      leather: '#17130f', chairKind: 'leather', stone: { kind: 'marble', base: '#171717', vein: '#7a736b' }, consoleTop: 'wood', fluted: false,
      bedding: '#3b3834', sheet: '#4d4944', throw: '#7a5230', rug: '#26231f', rugAccent: '#3d352d', ceramic: '#2e2c2a', curtain: '#2e2b28',
      baseboard: '#2a2724', accent: '#ffa94d', accent2: '#ff7b39', window: '#2a3550', windowI: 0.9,
      ambient: 0.14, hemi: 0.18, key: 0.9, keyColor: '#ffd9b5', env: 0.5, bg: '#090807', ledPower: 1, lampColor: '#ffc98c', lampI: 1.6,
      art: 'obsidian', books: ['#1d1b19', '#3a2a1e', '#8a6a4a', '#d9cdbb', '#26221f', '#5b4636'],
    },
  },
  {
    id: 'organic',
    index: '02',
    name: 'Warm Organic Modern',
    tagline: 'Bouclé cream, travertine, light white oak and warm brass. Sunlit, tactile, quietly generous.',
    materials: ['Bouclé Cream', 'Travertine', 'White Oak', 'Warm Brass'],
    swatches: [
      'radial-gradient(circle at 30% 30%,#fbf6ee,#e6dccb)',
      'repeating-linear-gradient(180deg,#dccbad 0 7px,#d2bf9e 7px 9px,#e2d3b8 9px 15px)',
      'repeating-linear-gradient(95deg,#d1b088 0 6px,#c5a37a 6px 9px,#d9bb94 9px 15px)',
      'linear-gradient(135deg,#e6c98f,#b08a4e 55%,#d8b979)',
    ],
    ui: { accent: '#d9a05b', light: true, cardBg: 'linear-gradient(170deg,#efe7da 0%,#d9ccb8 100%)', arch: 'linear-gradient(180deg,#fff8ec 0%,#e3d4bd 100%)' },
    scene: {
      wall: '#e6ddcf', floor: { kind: 'planks', base: '#c7a57d', rough: 0.55, clear: 0.15 }, wood: '#caa87e',
      metal: { color: '#b8925a', metalness: 1, roughness: 0.32 }, fabric: '#ece4d6', fabricKind: 'boucle', upholstery: '#e7decf',
      leather: '#8a5a33', chairKind: 'fabric', stone: { kind: 'travertine', base: '#d8c6a5' }, consoleTop: 'stone', fluted: false,
      bedding: '#eee7da', sheet: '#f7f2e9', throw: '#b98b5e', rug: '#e3d9c7', rugAccent: '#c9b89c', ceramic: '#efe9df', curtain: '#f4eee4',
      baseboard: '#d9cfc0', accent: '#ffd29a', accent2: '#ffb877', window: '#fff3dc', windowI: 1.7,
      ambient: 0.5, hemi: 0.65, key: 2.4, keyColor: '#fff0dc', env: 0.95, bg: '#d6ccbe', ledPower: 0.5, lampColor: '#ffdcae', lampI: 0.6,
      art: 'organic', books: ['#efe6d6', '#c9a77d', '#8a6a4a', '#b98b5e', '#d8cbb6', '#6e5a45'],
    },
  },
  {
    id: 'tokyo',
    index: '03',
    name: 'Neo-Tokyo Cyber Loft',
    tagline: 'Brushed titanium, slate concrete and a glacier-blue to violet glow. Night-city precision.',
    materials: ['Brushed Titanium', 'Slate Concrete', 'Glacier Blue', 'Violet Glow'],
    swatches: [
      'repeating-linear-gradient(90deg,#a3a9b1 0 2px,#8d939b 2px 3px,#b4bac2 3px 6px)',
      'radial-gradient(circle at 40% 40%,#545a63,#30343a)',
      'radial-gradient(circle at 50% 55%,#bdeaff 0%,#38bdf8 40%,#071726 88%)',
      'radial-gradient(circle at 50% 55%,#e2d6ff 0%,#a78bfa 40%,#140a2c 88%)',
    ],
    ui: { accent: '#38bdf8', light: false, cardBg: 'linear-gradient(170deg,#121722 0%,#06080d 75%)', arch: 'linear-gradient(180deg,#2a3140 0%,#0b0e15 100%)' },
    scene: {
      wall: '#464b53', floor: { kind: 'concrete', base: '#353940', rough: 0.35, clear: 0.6 }, wood: '#3b3632',
      metal: { color: '#9ba1a9', metalness: 1, roughness: 0.3 }, fabric: '#2d3139', fabricKind: 'weave', upholstery: '#24272d',
      leather: '#15171b', chairKind: 'fabric', stone: { kind: 'slate', base: '#3b3f46' }, consoleTop: 'stone', fluted: false,
      bedding: '#2f343d', sheet: '#3c424c', throw: '#5b4a8a', rug: '#23262c', rugAccent: '#38bdf8', ceramic: '#30333a', curtain: '#2b2f37',
      baseboard: '#33373d', accent: '#38bdf8', accent2: '#a78bfa', window: '#4b2d8a', windowI: 1.15,
      ambient: 0.12, hemi: 0.16, key: 0.7, keyColor: '#cfe0ff', env: 0.55, bg: '#05070c', ledPower: 1, lampColor: '#e3ecff', lampI: 1.2,
      art: 'tokyo', books: ['#1e2128', '#38bdf8', '#a78bfa', '#c7cdd6', '#2b2f37', '#4a5160'],
    },
  },
  {
    id: 'milanese',
    index: '04',
    name: 'Milanese Quiet Luxury',
    tagline: 'Espresso leather, fluted wood, champagne gold and soft alabaster. Old money, new restraint.',
    materials: ['Espresso Leather', 'Fluted Wood', 'Champagne Gold', 'Alabaster'],
    swatches: [
      'radial-gradient(circle at 35% 30%,#6b4330,#2e1b12)',
      'repeating-linear-gradient(90deg,#4a2f1f 0 4px,#2c1a10 4px 6px,#5a3a27 6px 10px)',
      'linear-gradient(135deg,#f3e2b8,#c9aa6c 55%,#ecd59d)',
      'radial-gradient(circle at 40% 35%,#fbf8f3,#e6ddd0)',
    ],
    ui: { accent: '#c9a66b', light: true, cardBg: 'linear-gradient(170deg,#ece4d8 0%,#d3c5b2 100%)', arch: 'linear-gradient(180deg,#f8f3ea 0%,#dfd3c2 100%)' },
    scene: {
      wall: '#ebe3d7', floor: { kind: 'chevron', base: '#8b6748', rough: 0.45, clear: 0.3 }, wood: '#3e2819',
      metal: { color: '#d6bd86', metalness: 1, roughness: 0.28 }, fabric: '#c6b59d', fabricKind: 'linen', upholstery: '#c1b098',
      leather: '#3c2317', chairKind: 'leather', stone: { kind: 'marble', base: '#efe9e0', vein: '#b9a78d' }, consoleTop: 'stone', fluted: true,
      bedding: '#eae2d3', sheet: '#f5f0e7', throw: '#6b4630', rug: '#cdbda6', rugAccent: '#a8916f', ceramic: '#efe8dc', curtain: '#f0e8db',
      baseboard: '#ddd3c4', accent: '#f6d7a0', accent2: '#e8b86a', window: '#ffe1b3', windowI: 1.5,
      ambient: 0.42, hemi: 0.55, key: 1.9, keyColor: '#ffe7c6', env: 0.9, bg: '#cbbdab', ledPower: 0.6, lampColor: '#ffd9a6', lampI: 0.75,
      art: 'milanese', books: ['#3e2819', '#c6b59d', '#6b4630', '#ece4d8', '#a8916f', '#2a1a10'],
    },
  },
]
const STYLE_BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]))
const STYLE_IDS = STYLES.map((s) => s.id)

/* ---------- custom rainbow palette: a 5th "style" generated from the user's gradient ---------- */

export const PALETTE_PRESETS = [
  { name: 'Rainbow Prism', stops: ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'] },
  { name: 'Sunset Coral', stops: ['#ff7e5f', '#feb47b', '#ffe1c4'] },
  { name: 'Sage & Clay', stops: ['#8fa382', '#e2d3b5', '#c07a55'] },
  { name: 'Ocean Teal', stops: ['#0f4c5c', '#2a9d8f', '#a8dadc'] },
  { name: 'Blush Rose', stops: ['#f6d5d5', '#e5989b', '#9d6b7a'] },
  { name: 'Emerald & Gold', stops: ['#0b3d2e', '#1f7a5c', '#d4af37'] },
  { name: 'Lavender Haze', stops: ['#e4d4f4', '#b8a2e3', '#a2d2ff'] },
  { name: 'Midnight Plum', stops: ['#1e1b2e', '#4a3f6b', '#b08ea2'] },
]
const DEFAULT_PALETTE = PALETTE_PRESETS[1].stops

const NAMED_COLORS = [
  ['Ivory', '#f4efe4'], ['Cream', '#efe3c8'], ['Sand', '#d9c3a0'], ['Oat', '#d8cdb8'], ['Camel', '#c19a6b'], ['Caramel', '#a86a3d'], ['Terracotta', '#c8643c'],
  ['Rust', '#a5432a'], ['Coral', '#ff7f61'], ['Peach', '#ffb38a'], ['Apricot', '#fbceb1'], ['Blush', '#f2c4c4'], ['Dusty Rose', '#c99a9e'], ['Rose', '#e5738f'],
  ['Fuchsia', '#d63384'], ['Berry', '#8e2a5a'], ['Burgundy', '#6d1a2b'], ['Red', '#d62828'], ['Tangerine', '#f77f00'], ['Marigold', '#f4a300'], ['Mustard', '#d4a72c'],
  ['Butter Yellow', '#f6e27f'], ['Lemon', '#f9e64f'], ['Olive', '#708238'], ['Moss', '#5b6b3a'], ['Sage', '#9caf88'], ['Mint', '#a8e6cf'], ['Emerald', '#1f7a5c'],
  ['Forest Green', '#1d4d36'], ['Jade', '#00a86b'], ['Teal', '#2a9d8f'], ['Aqua', '#5fd3d3'], ['Sky Blue', '#87ceeb'], ['Powder Blue', '#b8d4e8'], ['Cobalt', '#1f4fbf'],
  ['Navy', '#1d2b53'], ['Ink', '#22223b'], ['Periwinkle', '#9aa5e6'], ['Lavender', '#c8b6e2'], ['Lilac', '#d8b4e8'], ['Violet', '#7b4fbf'], ['Plum', '#5e3a5e'],
  ['Charcoal', '#36393d'], ['Slate', '#5d6873'], ['Stone Grey', '#a9a59e'], ['Black', '#141414'], ['White', '#fafafa'], ['Gold', '#d4af37'], ['Chocolate', '#4e2f1f'],
  ['Taupe', '#8b7d6b'], ['Mauve', '#a57c8f'], ['Seafoam', '#9fe2bf'], ['Turquoise', '#30c5d2'], ['Pistachio', '#b5d99c'],
].map(([n, h]) => [n, new THREE.Color(h)])
export function paletteColorName(hex) {
  const c = new THREE.Color(hex)
  let best = null
  for (const [n, k] of NAMED_COLORS) {
    const d = 2 * (c.r - k.r) ** 2 + 4 * (c.g - k.g) ** 2 + 3 * (c.b - k.b) ** 2
    if (!best || d < best.d) best = { n, d }
  }
  return best.n
}
/** Pixel (0–255 sRGB) → hex, with no colour-space conversion: the swatch is exactly the photo's colour. */
const rgbHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
const hsl = (hex) => new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace)
export const paletteCss = (stops, deg = 90) => `linear-gradient(${deg}deg, ${stops.map((c, i) => `${c} ${Math.round((i / Math.max(1, stops.length - 1)) * 100)}%`).join(', ')})`

function buildCustomStyle(stops) {
  const byL = [...stops].sort((a, b) => hsl(b).l - hsl(a).l)
  const lightest = byL[0]
  const darkest = byL[byL.length - 1]
  const bySat = [...stops].sort((a, b) => hsl(b).s * (1 - Math.abs(hsl(b).l - 0.55)) - hsl(a).s * (1 - Math.abs(hsl(a).l - 0.55)))
  const n = stops.length
  const isLight = hsl(lightest).l > 0.6
  const pop = (hex) => (hsl(hex).l < 0.45 ? shade(hex, 0.45 - hsl(hex).l) : hex)
  const accent = pop(bySat[0])
  const base = isLight ? STYLE_BY_ID.organic.scene : STYLE_BY_ID.obsidian.scene
  const names = [...new Set(stops.map(paletteColorName))]
  const scene = {
    ...base,
    wall: isLight ? mixHex(lightest, '#f4efe8', 0.72) : mixHex(darkest, '#2b2926', 0.55),
    floor: { kind: 'planks', base: isLight ? mixHex(darkest, '#b08a62', 0.72) : mixHex(darkest, '#3a2a1e', 0.65), rough: 0.5, clear: 0.2 },
    wood: isLight ? mixHex(stops[Math.floor(n / 2)], '#b08a62', 0.6) : mixHex(darkest, '#4c3020', 0.5),
    metal: { color: '#c9a66b', metalness: 1, roughness: 0.3 },
    fabric: stops[(1) % n],
    fabricKind: isLight ? 'boucle' : 'weave',
    upholstery: stops[0],
    leather: shade(stops[0], -0.12),
    chairKind: 'fabric',
    stone: { kind: 'travertine', base: mixHex(lightest, '#d8c6a5', 0.45) },
    consoleTop: 'wood',
    fluted: false,
    bedding: mixHex(lightest, '#ffffff', 0.45),
    sheet: mixHex(lightest, '#ffffff', 0.75),
    throw: stops[n - 1],
    rug: mixHex(stops[Math.floor(n / 2)], isLight ? '#ffffff' : '#1a1816', 0.45),
    rugAccent: stops[n - 1],
    ceramic: mixHex(stops[n - 1], '#ffffff', 0.25),
    curtain: mixHex(lightest, '#ffffff', 0.6),
    baseboard: shade(isLight ? mixHex(lightest, '#f4efe8', 0.72) : mixHex(darkest, '#2b2926', 0.55), -0.05),
    accent,
    accent2: pop(bySat[1 % n]),
    art: `custom:${stops.join(',')}`,
    books: [...stops, ...stops.map((c) => shade(c, -0.15))].slice(0, 6),
  }
  return {
    id: 'custom',
    custom: true,
    stops,
    index: '05',
    name: 'Your Palette',
    tagline: `${names.slice(0, 4).join(' · ')}: a room built only from your gradient.`,
    materials: names.slice(0, 4),
    swatches: [0, 1, 2, 3].map((i) => `radial-gradient(circle at 35% 30%, ${shade(stops[i % n], 0.08)}, ${stops[i % n]})`),
    ui: { accent, light: isLight, cardBg: paletteCss(stops, 170), arch: `linear-gradient(180deg, ${mixHex(lightest, '#ffffff', 0.5)} 0%, ${lightest} 100%)` },
    scene,
  }
}
const paletteCache = new Map()
let paletteKey = DEFAULT_PALETTE.join()
/** Swap the live custom palette (keeps one product cache per palette). */
export function setCustomPalette(stops) {
  const clean = (stops || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 5)
  if (clean.length < 2) return
  const key = clean.join()
  if (key === paletteKey) return
  paletteKey = key
  paletteCache.clear()
  STYLE_BY_ID.custom = buildCustomStyle(clean)
}

/** Slot → which palette-driven scene colour that piece is made in. */
const TECH_SLOTS = new Set(['tv', 'tvlight', 'display', 'peripherals', 'nooklaptop', 'cove'])
const PALETTE_ROLE = {
  sofa: ['upholstery', 'Bouclé'], bed: ['upholstery', 'Upholstered'], bench: ['upholstery', 'Upholstered'], pouf: ['fabric', 'Bouclé'],
  accentchair: ['fabric', 'Upholstered'], chair: ['fabric', 'Upholstered'], nookchair: ['fabric', 'Upholstered'],
  rug: ['rug', 'Wool'], bedding: ['bedding', 'Linen'], art: ['art', ''], plant: ['ceramic', 'Planter'], coffee: ['ceramic', 'Ceramic'],
  lighting: ['accent', 'Glass'], floorlamp: ['accent', 'Shade'], desklamp: ['accent', 'Finish'], sidetable: ['ceramic', 'Lacquer'],
}
function paletteProduct(p) {
  if (!p || TECH_SLOTS.has(p.slot)) return p
  const ck = `${paletteKey}|${p.id}`
  if (paletteCache.has(ck)) return paletteCache.get(ck)
  const st = STYLE_BY_ID.custom
  const [role, word] = PALETTE_ROLE[p.slot] || ['wood', 'Lacquer']
  let name, hex, q
  const stem = p.name.split(' — ')[0]
  if (role === 'art') {
    const a = paletteColorName(st.stops[0])
    const b = paletteColorName(st.stops[st.stops.length - 1])
    name = `"${a} to ${b}" Gradient Canvas`
    hex = st.stops[0]
    q = `${a.toLowerCase()} ${b.toLowerCase()} gradient abstract canvas wall art`
  } else {
    hex = role === 'accent' ? st.scene.accent : st.scene[role]
    const cn = paletteColorName(hex)
    name = `${stem} — ${cn} ${word}`.trim()
    q = `${cn.toLowerCase()} ${(p.q || stem).replace(/\b(charcoal|cream|ivory|graphite|taupe|oat|espresso|black|white|walnut|oak)\b/gi, '').replace(/\s+/g, ' ').trim()}`
  }
  const out = {
    ...p,
    id: `${p.id}@palette`,
    baseId: p.id,
    name,
    q,
    swatch: hex,
    styleTag: p.tier === 'signature' ? 'Your Palette' : p.styleTag,
    amazonAffiliateUrl: amazonSearch(q, p.cat3d) || p.amazonAffiliateUrl,
    amazonTitle: exactFor({ q, name: q, cat3d: p.cat3d })?.name || p.amazonTitle,
    amazonGuess: true,
    googleUrl: googleShopping(q),
    keywords: `${p.keywords} ${name.toLowerCase()} palette`,
  }
  paletteCache.set(ck, out)
  return out
}
/** Catalog finds recoloured to the nearest palette stop (plants and tech excluded). */
function paletteFind(p) {
  const ck = `${paletteKey}|find|${p.id}`
  if (paletteCache.has(ck)) return paletteCache.get(ck)
  const stops = STYLE_BY_ID.custom.stops
  const hex = stops[Math.floor(hashNum(p.id) * stops.length) % stops.length]
  const cn = paletteColorName(hex)
  const q = `${cn.toLowerCase()} ${p.q}`
  const out = { ...p, id: `${p.id}@palette`, baseId: p.id, name: `${p.name} — in ${cn}`, color: hex, swatch: hex, q, amazonAffiliateUrl: amazonSearch(q, p.cat3d) || p.amazonAffiliateUrl, amazonTitle: exactFor({ q, name: q, cat3d: p.cat3d })?.name || p.amazonTitle, amazonGuess: true, googleUrl: googleShopping(q), keywords: `${p.keywords} ${cn.toLowerCase()} palette` }
  paletteCache.set(ck, out)
  return out
}

export const ROOMS = [
  {
    id: 'bedroom',
    name: 'Master Bedroom & Lounge Suite',
    short: 'Bedroom Suite',
    desc: 'A restful suite with a statement bed, sculptural bedside lighting, a dresser, an arc floor lamp and a quiet vanity / writing nook by the window.',
    includes: ['Platform, upholstered, canopy or curved wingback bed', 'Nightstands & sculptural lamps', 'Dresser, end-of-bed bench & arc floor lamp', 'Vanity / writing desk nook'],
  },
  {
    id: 'office',
    name: 'Executive Office & Creative Studio',
    short: 'Office Studio',
    desc: 'An executive studio built around an architectural desk, pro displays, an ergonomic chair, illuminated shelving and acoustic slat walls.',
    includes: ['Cantilevered, slab or standing desk', 'Ultrawide, dual or laptop setup', 'Ergonomic chair, credenza & reading chair', 'Acoustic slats, cove LEDs, fiddle-leaf fig'],
  },
  {
    id: 'living',
    name: 'Luxury Living Room & Lounge',
    short: 'Living Lounge',
    desc: 'A sculptural lounge around a modular sectional, a stone coffee table, a floating media wall with a 77" OLED and soft architectural light.',
    includes: ['Modular, L-sectional, curved, cloud or classic 3-seater sofa', 'Travertine, glass, marble or nesting tables', 'Floating media console + OLED TV', 'Floor lamp, rug, lounge chair, pouf & olive tree'],
  },
  {
    id: 'kitchen',
    name: 'Chef\'s Kitchen & Breakfast Bar',
    short: 'Kitchen',
    desc: 'A warm working kitchen: a full cabinet run with stone counters, a French-door fridge, a range under a plaster hood, an island with stools and the appliances you actually use.',
    includes: ['Flat, shaker or fluted cabinets', 'Waterfall island, butcher block or dining table', 'Fridge, range, sink & faucet', 'Espresso machine, mixer, pendants & kitchen TV'],
  },
  {
    id: 'kids',
    name: 'Kids\' Room & Play Corner',
    short: 'Kids Room',
    desc: 'A playful, safe kids\' room with a bunk, house or captain bed, a homework desk, toy storage, a reading teepee, book ledges and a soft cloud night light.',
    includes: ['Bunk, Montessori house or captain bed', 'Kid desk & chair, toy cube storage', 'Play teepee, bean bag & round play rug', 'Book ledges, cloud night light & bunting'],
  },
  {
    id: 'patio',
    name: 'Outdoor Patio & Garden',
    short: 'Patio',
    desc: 'An outdoor living room on stone pavers: a teak sectional, loungers or a dining set, a cantilever umbrella, a fire pit, string lights, a pergola and planters of hydrangeas, roses and lavender.',
    includes: ['Outdoor sectional, sun loungers or dining for 6', 'Cantilever umbrella, fire pit & pergola', 'Hydrangea, rose & lavender planters', 'String lights & outdoor rug'],
  },
  {
    id: 'balcony',
    name: 'City Balcony Retreat',
    short: 'Balcony',
    desc: 'A small balcony that feels like a retreat: a bistro set, loveseat or hanging egg chair, railing flower boxes, oxygen plants, lanterns and string lights over a glass railing.',
    includes: ['Bistro set, loveseat or hanging egg chair', 'Railing flower boxes (luxury blooms)', 'Oxygen plants: areca, snake plant, peace lily', 'Lanterns, string lights & outdoor rug'],
  },
]
/** Running on the Étude website (not the Claude preview): The Edit and Louis live on the same site. */
const ON_SITE = !import.meta.env.VITE_ARTIFACT
// ÉTUDE ECOLOGY (owner, Dec 19, 2026): nexaedits.com/ecology — loads only when opened.
const EcologySection = lazy(() => import('./EcologySection.jsx'))
const ECO_PATH = '/ecology'
const atEcology = () => typeof window !== 'undefined' && (window.location.pathname.replace(/\/+$/, '') === ECO_PATH || window.location.hash === '#ecology')
/** Opens the Ecology page (optionally at one record) from anywhere in the app. */
export const openEcology = (slug) => window.dispatchEvent(new CustomEvent('etude-ecology', { detail: { slug } }))
const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]))

/**
 * Catalog source: one row per piece. A row either has one entry per style
 * ([name, brand, price]) or a single `all` entry shared by every style.
 * It's expanded into the flat PRODUCT_CATALOG below.
 */
const CATALOG_SOURCE = [
  // ——— BEDROOM ———
  { room: 'bedroom', slot: 'bed', variant: 'platform', category: 'Bed & Bedding', placement: 'Centered on the back wall, headboard flush to wall.',
    obsidian: ['Noir Low Platform Bed — Smoked Walnut, King', 'Umbra Atelier', 3890], organic: ['Ojai Platform Bed — Solid White Oak, King', 'Terre Studio', 3450],
    tokyo: ['Kōgen Floating Platform Bed — Titanium Edge, King', 'Kōgen Works', 4120], milanese: ['Brera Platform Bed — Espresso Oak, King', 'Casa Brera', 4680] },
  { room: 'bedroom', slot: 'bed', variant: 'upholstered', category: 'Bed & Bedding', placement: 'Centered on the back wall, headboard flush to wall.',
    obsidian: ['Noir Channel-Tufted Bed — Charcoal Velvet, King', 'Umbra Atelier', 4290], organic: ['Dune Bouclé Upholstered Bed — Cream, King', 'Terre Studio', 3980],
    tokyo: ['Shibuya Channel Bed — Graphite Weave, King', 'Kōgen Works', 3760], milanese: ['Solferino Upholstered Bed — Taupe Linen, King', 'Casa Brera', 6250] },
  { room: 'bedroom', slot: 'bed', variant: 'canopy', category: 'Bed & Bedding', placement: 'Centered on the back wall; anchor canopy posts, hang sheers at the head.',
    obsidian: ['Noir Steel Canopy Bed — Matte Black, King', 'Umbra Atelier', 3590], organic: ['Sola Canopy Bed — Brass Frame & Linen, King', 'Terre Studio', 4150],
    tokyo: ['Lumen Grid Canopy Bed — Brushed Titanium, King', 'Kōgen Works', 4390], milanese: ['Villa Canopy Bed — Champagne Brass, King', 'Casa Brera', 5890] },
  { room: 'bedroom', slot: 'bedding', variant: 'set', category: 'Bed & Bedding', placement: 'Dress bed: fitted sheet, duvet with fold-back, 4 pillows, cushion, throw at foot.', sponsored: true,
    obsidian: ['Stonewashed Linen Bedding Set — Charcoal', 'Hearth & Loom', 540], organic: ['Belgian Flax Bedding Set — Oat', 'Hearth & Loom', 520],
    tokyo: ['Sateen Bedding Set — Slate', 'Hearth & Loom', 480], milanese: ['Percale Bedding Set — Alabaster & Taupe', 'Hearth & Loom', 610] },
  { room: 'bedroom', slot: 'nightstand', variant: 'floating', category: 'Nightstands & Lighting', placement: 'Wall-mounted each side of bed, top at 62 cm; LED strip underneath.',
    obsidian: ['Floating Nightstands (Pair) — Smoked Walnut', 'Umbra Atelier', 780], organic: ['Wall-Hung Nightstands (Pair) — White Oak', 'Terre Studio', 720],
    tokyo: ['Floating Nightstands (Pair) — Smoked Oak + LED', 'Kōgen Works', 840], milanese: ['Floating Nightstands (Pair) — Espresso Oak', 'Casa Brera', 1180] },
  { room: 'bedroom', slot: 'nightstand', variant: 'stone', category: 'Nightstands & Lighting', placement: 'Each side of bed, 8 cm from the bed frame.',
    obsidian: ['Nero Marquina Drum Side Tables (Pair)', 'Umbra Atelier', 1290], organic: ['Travertine Pedestal Side Tables (Pair)', 'Terre Studio', 1160],
    tokyo: ['Slate Monolith Side Tables (Pair)', 'Kōgen Works', 1080], milanese: ['Calacatta Marble Drum Tables (Pair)', 'Casa Brera', 1690] },
  { room: 'bedroom', slot: 'nightstand', variant: 'sconce', category: 'Nightstands & Lighting', placement: 'Each side of bed; sconces hardwired at 132 cm above floor.',
    obsidian: ['Blackened Steel Bedside Tables (Pair)', 'Umbra Atelier', 690], organic: ['Oak & Brass Bedside Tables (Pair)', 'Terre Studio', 740],
    tokyo: ['Titanium Frame Bedside Tables (Pair)', 'Kōgen Works', 790], milanese: ['Espresso & Gold Bedside Tables (Pair)', 'Casa Brera', 980] },
  { room: 'bedroom', slot: 'lighting', variant: 'floating', category: 'Nightstands & Lighting', placement: 'Centered on each nightstand.', all: ['Opal Glass Orb Table Lamps (Pair)', 'Lumière Maison', 420] },
  { room: 'bedroom', slot: 'lighting', variant: 'stone', category: 'Nightstands & Lighting', placement: 'Centered on each side table.', all: ['Sculptural Stone Mushroom Lamps (Pair)', 'Lumière Maison', 560] },
  { room: 'bedroom', slot: 'lighting', variant: 'sconce', category: 'Nightstands & Lighting', placement: 'Hardwire above each nightstand (electrician included in Signature tier).', all: ['Cylinder Glass Wall Sconces (Pair)', 'Lumière Maison', 480] },
  { room: 'bedroom', slot: 'console', variant: 'base', category: 'Storage & Decor', placement: 'Back wall, right of bed; 25 cm from corner.',
    obsidian: ['Noir Six-Drawer Dresser — Smoked Walnut', 'Umbra Atelier', 2390], organic: ['Ojai Dresser — White Oak, Travertine Top', 'Terre Studio', 2640],
    tokyo: ['Kōgen Low Dresser — Smoked Oak, Slate Top', 'Kōgen Works', 2280], milanese: ['Brera Fluted Dresser — Espresso, Marble Top', 'Casa Brera', 3450] },
  { room: 'bedroom', slot: 'mirror', variant: 'round', category: 'Storage & Decor', placement: 'Centered above dresser, 165 cm to mirror center.', all: ['Round Wall Mirror 90 cm — Fine Metal Frame', 'Lumière Maison', 390] },
  { room: 'bedroom', slot: 'floorlamp', variant: 'base', category: 'Nightstands & Lighting', placement: 'Behind lounge chair; shade arcs over the seat.',
    obsidian: ['Arc Floor Lamp — Matte Black & Marble', 'Lumière Maison', 690], organic: ['Arc Floor Lamp — Brass & Travertine', 'Lumière Maison', 740],
    tokyo: ['Arc Floor Lamp — Titanium & Slate', 'Lumière Maison', 720], milanese: ['Arco Floor Lamp — Champagne & Marble', 'Lumière Maison', 890] },
  { room: 'bedroom', slot: 'cove', variant: 'base', category: 'Nightstands & Lighting', placement: 'Ceiling cove along back wall; program to the room\'s accent scene.', all: ['Architectural Cove LED Kit — Tunable White + RGB', 'Aura Systems', 189] },
  { room: 'bedroom', slot: 'nookdesk', variant: 'base', category: 'Desk Nook', placement: 'Left wall, between bookcase zone and window; 75 cm writing height.',
    obsidian: ['Compact Writing Desk — Walnut & Black Steel', 'Umbra Atelier', 890], organic: ['Writing Desk — White Oak & Brass', 'Terre Studio', 840],
    tokyo: ['Writing Desk — Smoked Oak & Titanium', 'Kōgen Works', 920], milanese: ['Scrivania Writing Desk — Espresso & Gold', 'Casa Brera', 1290] },
  { room: 'bedroom', slot: 'nookchair', variant: 'base', category: 'Desk Nook', placement: 'Tucked at writing desk.', all: ['Upholstered Desk Side Chair', 'Maison Commons', 420] },
  { room: 'bedroom', slot: 'nookmirror', variant: 'base', category: 'Desk Nook', placement: 'Left wall above desk, centered; 155 cm to center.', all: ['Arched Wall Mirror 70 × 110 cm', 'Lumière Maison', 340] },
  { room: 'bedroom', slot: 'nooklaptop', variant: 'base', category: 'Desk Nook', placement: 'On writing desk; charge cable routed down rear leg.', all: ['Pro Laptop 14" · Space Black', 'Meridian', 1999] },
  { room: 'bedroom', slot: 'rug', variant: 'base', category: 'Rug, Chair & Art', placement: 'Under lower two-thirds of bed, extending 70 cm past foot.', sponsored: true,
    obsidian: ['Hand-Knotted Wool Rug 9×12 — Charcoal', 'Hearth & Loom', 2190], organic: ['Hand-Loomed Wool & Jute Rug 9×12 — Ivory', 'Hearth & Loom', 1890],
    tokyo: ['Low-Pile Wool Rug 9×12 — Graphite', 'Hearth & Loom', 1750], milanese: ['Silk-Blend Rug 9×12 — Taupe', 'Hearth & Loom', 2890] },
  { room: 'bedroom', slot: 'accentchair', variant: 'base', category: 'Rug, Chair & Art', placement: 'Front-right corner, angled 45° toward the bed.',
    obsidian: ['Lounge Chair — Black Leather & Walnut', 'Umbra Atelier', 2190], organic: ['Bouclé Lounge Chair — Cream & Oak', 'Terre Studio', 1890],
    tokyo: ['Lounge Chair — Graphite Weave & Titanium', 'Kōgen Works', 1790], milanese: ['Poltrona Lounge Chair — Espresso Leather', 'Casa Brera', 3290] },
  { room: 'bedroom', slot: 'art', variant: 'base', category: 'Rug, Chair & Art', placement: 'Centered above bed, bottom edge 150 cm from floor.',
    obsidian: ['"Ember Horizon" Canvas 150 × 95', 'Galerie Umbra', 980], organic: ['"Desert Sun" Textured Canvas 150 × 95', 'Galerie Terre', 920],
    tokyo: ['"Neon Rain" Canvas 150 × 95', 'Galerie Kōgen', 890], milanese: ['"Lago" Plaster Relief Canvas 150 × 95', 'Galerie Brera', 1350] },

  // ——— OFFICE ———
  { room: 'office', slot: 'desk', variant: 'cantilever', category: 'Desk Architecture', placement: 'Back wall, centered; wall rail anchored into studs, waterfall leg right.',
    obsidian: ['Floating Cantilever Desk — Smoked Walnut', 'Umbra Atelier', 2890], organic: ['Cantilever Desk — White Oak', 'Terre Studio', 2650],
    tokyo: ['Cantilever Desk — Smoked Oak + Underglow', 'Kōgen Works', 2990], milanese: ['Cantilever Desk — Espresso Oak', 'Casa Brera', 3590] },
  { room: 'office', slot: 'desk', variant: 'monolith', category: 'Desk Architecture', placement: 'Back wall, centered, 22 cm off wall. Two-person lift (stone).',
    obsidian: ['Monolith Desk — Nero Marquina Marble', 'Umbra Atelier', 5890], organic: ['Monolith Desk — Honed Travertine', 'Terre Studio', 5290],
    tokyo: ['Monolith Desk — Honed Slate', 'Kōgen Works', 4690], milanese: ['Monolith Desk — Calacatta Marble', 'Casa Brera', 7450] },
  { room: 'office', slot: 'desk', variant: 'standing', category: 'Desk Architecture', placement: 'Back wall, centered, 22 cm off wall; set presets 74 / 112 cm.',
    obsidian: ['Standing Desk — Walnut & Black Frame', 'Umbra Atelier', 1890], organic: ['Standing Desk — White Oak & Brass Frame', 'Terre Studio', 1990],
    tokyo: ['Standing Desk — Smoked Oak & Titanium Frame', 'Kōgen Works', 2090], milanese: ['Standing Desk — Walnut & Champagne Frame', 'Casa Brera', 2490] },
  { room: 'office', slot: 'display', variant: 'ultrawide', category: 'Tech & Displays', placement: 'Desk center, stand 18 cm from wall; top edge at seated eye level.', sponsored: true, all: ['34" Curved OLED Ultrawide · 1800R', 'Lumen Pro', 1099] },
  { room: 'office', slot: 'display', variant: 'dual-h', category: 'Tech & Displays', placement: 'On arm, left of center, directly in front of chair.', all: ['27" 5K Studio Display', 'Lumen Pro', 899] },
  { room: 'office', slot: 'display', variant: 'dual-v', category: 'Tech & Displays', placement: 'On arm, right side, portrait, angled 20° toward user.', all: ['27" 4K Studio Display (Portrait)', 'Lumen Pro', 649] },
  { room: 'office', slot: 'display', variant: 'arm', category: 'Tech & Displays', placement: 'Clamp at rear edge, 8 cm right of center; cables through arm channels.', all: ['Dual Monitor Gas-Spring Arm', 'Kinetic Form', 229] },
  { room: 'office', slot: 'display', variant: 'laptop', category: 'Tech & Displays', placement: 'On riser, desk center, hinge 20 cm from wall.', all: ['Pro Laptop 16" · Space Black', 'Meridian', 2499] },
  { room: 'office', slot: 'display', variant: 'dock', category: 'Tech & Displays', placement: 'Riser at desk center; dock mounted under desk rear edge.', all: ['Thunderbolt Dock + Aluminium Riser', 'Kinetic Form', 329] },
  { room: 'office', slot: 'peripherals', variant: 'keyboard', category: 'Tech & Displays', placement: 'Centered on mat, 12 cm from desk front.', all: ['75% Aluminium Mechanical Keyboard', 'Keystone', 239] },
  { room: 'office', slot: 'peripherals', variant: 'mouse', category: 'Tech & Displays', placement: 'Right of keyboard on mat.', all: ['Precision Wireless Mouse', 'Keystone', 99] },
  { room: 'office', slot: 'peripherals', variant: 'mat', category: 'Tech & Displays', placement: 'Front-center of desk, 4 cm from front edge.', all: ['Merino Wool Felt Desk Mat', 'Atelier Nord', 79] },
  { room: 'office', slot: 'chair', variant: 'leather', category: 'Seating & Storage', placement: 'At desk; seat height 47 cm, tilt tension set to user.',
    obsidian: ['Executive Chair — Black Leather & Chrome', 'Umbra Atelier', 2490], organic: ['Executive Chair — Cognac Leather & Brass', 'Terre Studio', 2390],
    tokyo: ['Executive Chair — Graphite Leather & Titanium', 'Kōgen Works', 2290], milanese: ['Direttore Executive Chair — Espresso Leather', 'Casa Brera', 3890] },
  { room: 'office', slot: 'chair', variant: 'mesh', category: 'Seating & Storage', placement: 'At desk; seat height 47 cm, lumbar set to user.', sponsored: true, all: ['Ergonomic Mesh Task Chair', 'Posture Lab', 1295] },
  { room: 'office', slot: 'credenza', variant: 'base', category: 'Seating & Storage', placement: 'Back wall, right of desk; 30 cm from corner.',
    obsidian: ['Low Credenza — Smoked Walnut & Black', 'Umbra Atelier', 2690], organic: ['Low Credenza — White Oak & Travertine', 'Terre Studio', 2890],
    tokyo: ['Low Credenza — Smoked Oak & Slate', 'Kōgen Works', 2490], milanese: ['Fluted Credenza — Espresso & Marble', 'Casa Brera', 3790] },
  { room: 'office', slot: 'bookshelf', variant: 'base', category: 'Seating & Storage', placement: 'Left wall, behind desk zone; anchor to wall, LED driver in base.',
    obsidian: ['Illuminated Shelving — Walnut, Amber LED', 'Umbra Atelier', 1990], organic: ['Illuminated Shelving — White Oak', 'Terre Studio', 1890],
    tokyo: ['Illuminated Shelving — Smoked Oak, RGB LED', 'Kōgen Works', 2090], milanese: ['Illuminated Libreria — Espresso & Gold', 'Casa Brera', 2790] },
  { room: 'office', slot: 'desklamp', variant: 'base', category: 'Lighting & Atmosphere', placement: 'Front-left of desk; arm swings over keyboard.', all: ['Cantilever Architectural Desk Lamp', 'Lineal', 349] },
  { room: 'office', slot: 'cove', variant: 'base', category: 'Lighting & Atmosphere', placement: 'Ceiling cove along back wall + strip under desk rear edge.', all: ['Hidden Cove LED Strip Kit — Desk + Ceiling', 'Aura Systems', 189] },
  { room: 'office', slot: 'slats', variant: 'base', category: 'Lighting & Atmosphere', placement: 'Back wall behind desk, 250 cm wide, floor to cove.',
    obsidian: ['Acoustic Slat Wall Panels — Smoked Oak (4)', 'Hush Panel Co.', 560], organic: ['Acoustic Slat Panels — White Oak (4)', 'Hush Panel Co.', 540],
    tokyo: ['Acoustic Slat Panels — Charcoal Oak (4)', 'Hush Panel Co.', 560], milanese: ['Acoustic Slat Panels — Walnut (4)', 'Hush Panel Co.', 620] },
  { room: 'office', slot: 'coffee', variant: 'mug', category: 'Lighting & Atmosphere', placement: 'Desk front-right, off the mat.', all: ['Hand-Thrown Ceramic Pour-Over Mug', 'Kiln & Co.', 48] },
  { room: 'office', slot: 'coffee', variant: 'planter', category: 'Lighting & Atmosphere', placement: 'Desk rear-right.', all: ['Concrete Planter + Succulent', 'Kiln & Co.', 56] },
  { room: 'office', slot: 'rug', variant: 'base', category: 'Seating & Storage', placement: 'Under desk and chair; chair casters fully on rug.',
    obsidian: ['Low-Pile Wool Rug 8×10 — Charcoal', 'Hearth & Loom', 1490], organic: ['Flatweave Wool Rug 8×10 — Oat', 'Hearth & Loom', 1290],
    tokyo: ['Wool Rug 8×10 — Graphite', 'Hearth & Loom', 1390], milanese: ['Silk-Blend Rug 8×10 — Taupe', 'Hearth & Loom', 1990] },

  // ——— LIVING ROOM ——— (signature pieces generated per style from a material vocabulary)
  ...(() => {
    const V = {
      obsidian: { brand: 'Umbra Atelier', fabric: 'Charcoal Velvet', tone: 'Charcoal', wood: 'Smoked Walnut', stone: 'Nero Marquina', metal: 'Matte Black', art: 'Ember Horizon', k: 1.05 },
      organic: { brand: 'Terre Studio', fabric: 'Cream Bouclé', tone: 'Ivory', wood: 'White Oak', stone: 'Travertine', metal: 'Brushed Brass', art: 'Desert Sun', k: 1 },
      tokyo: { brand: 'Kōgen Works', fabric: 'Graphite Weave', tone: 'Graphite', wood: 'Smoked Oak', stone: 'Honed Slate', metal: 'Brushed Titanium', art: 'Neon Rain', k: 0.97 },
      milanese: { brand: 'Casa Brera', fabric: 'Espresso Leather', tone: 'Taupe', wood: 'Fluted Walnut', stone: 'Calacatta Marble', metal: 'Champagne Gold', art: 'Lago', k: 1.38 },
    }
    const row = (slot, variant, category, placement, name, price, extra = {}) => ({
      room: 'living', slot, variant, category, placement, ...extra,
      ...Object.fromEntries(STYLE_IDS.map((s) => [s, [name(V[s]), V[s].brand, Math.round((price * V[s].k) / 10) * 10]])),
    })
    return [
      row('sofa', 'modular', 'Sofa & Seating', 'Back (north) wall, centered; modules butted, 10 cm off the wall.', (v) => `Low Modular Sofa, 3 Modules — ${v.fabric}`, 5890),
      row('sofa', 'sectional', 'Sofa & Seating', 'Back (north) wall, chaise on the right; 8 cm off the wall.', (v) => `Deep L-Sectional with Chaise — ${v.fabric}`, 6490),
      row('sofa', 'curved', 'Sofa & Seating', 'Centered on the back wall, arc opening toward the room.', (v) => `Curved Crescent Sofa — ${v.fabric}`, 5490),
      row('coffeetable', 'travertine', 'Tables', 'Centered on the rug, 45 cm from the sofa seat edge.', (v) => `Monolith Block Coffee Table — ${v.stone}`, 2890),
      row('coffeetable', 'sculptural', 'Tables', 'Centered on the rug, 45 cm from the sofa seat edge.', (v) => `Sculptural Glass Coffee Table — ${v.wood} Base`, 1890),
      row('coffeetable', 'pedestal', 'Tables', 'Centered on the rug, 45 cm from the sofa seat edge.', (v) => `Round Pedestal Coffee Table — ${v.stone}`, 2390),
      row('accentchair', 'base', 'Sofa & Seating', 'Front-left, angled toward the coffee table.', (v) => `Lounge Chair — ${v.fabric} & ${v.wood}`, 2190),
      row('console', 'base', 'Media Wall', 'West wall, centered under the TV; floats 30 cm above the floor, anchored into studs.', (v) => `Floating Media Console — ${v.wood}`, 2290),
      row('floorlamp', 'base', 'Lighting', 'Right of the sofa, 20 cm from the back wall.', (v) => `Sculptural Lantern Floor Lamp — ${v.metal}`, 890),
      row('rug', 'base', 'Rug & Decor', 'Centered under the seating group; sofa front legs on the rug.', (v) => `Hand-Knotted Wool Rug 9×12 — ${v.tone}`, 2190, { sponsored: true }),
      row('art', 'base', 'Rug & Decor', 'Centered above the sofa, bottom edge 125 cm from the floor.', (v) => `"${v.art}" Large Canvas 160 × 100`, 980),
      row('sofa', 'cloud', 'Sofa & Seating', 'Back (north) wall, centered; 8 cm off the wall, arms clear of the side table.', (v) => `Cloud Deep-Seat Sofa, 3 Seats — ${v.fabric}`, 6890),
      row('sofa', 'classic', 'Sofa & Seating', 'Back (north) wall, centered; 10 cm off the wall, a compact 3-seater with room to walk around it.', (v) => `Classic Track-Arm 3-Seater Sofa — ${v.fabric}`, 3290),
      row('coffeetable', 'nesting', 'Tables', 'Centered on the rug; small table tucked front-right, pull out as needed.', (v) => `Nesting Round Coffee Tables (Set of 2) — ${v.wood} & ${v.stone}`, 1690),
      row('pouf', 'base', 'Sofa & Seating', 'In front of the coffee table, toward the room.', (v) => `Round Pouf Ottoman — ${v.fabric}`, 590),
      { ...row('bed', 'wingback', 'Bed & Bedding', 'Centered on the back wall; curved wings 5 cm off the nightstands.', (v) => `Curved Wingback Bed — ${v.fabric}, King`, 4890), room: 'bedroom' },
      { ...row('bench', 'base', 'Bed & Bedding', 'Foot of the bed, centered, 25 cm from the frame.', (v) => `Upholstered End-of-Bed Bench — ${v.fabric} & ${v.wood}`, 890), room: 'bedroom' },
      { ...row('accentchair', 'base', 'Seating & Storage', 'Front-right reading corner, angled toward the desk.', (v) => `Reading Lounge Chair — ${v.fabric} & ${v.wood}`, 1990), room: 'office' },
    ]
  })(),
  { room: 'living', slot: 'tv', variant: 'base', category: 'Media Wall', placement: 'West wall, flush mount, screen center at 120 cm; all cables in-wall.', sponsored: true, all: ['77" OLED evo 4K Smart TV', 'Lumen Pro', 2999] },
  { room: 'living', slot: 'tvlight', variant: 'base', category: 'Media Wall', placement: 'Perimeter of the TV rear panel; camera on the top bezel.', all: ['Envisual Sync TV Backlight Kit', 'Aura Systems', 129] },
  { room: 'living', slot: 'cove', variant: 'base', category: 'Lighting', placement: 'Ceiling cove along the back wall, programmed to the room\'s accent scene.', all: ['Architectural Cove LED Kit — Tunable White + RGB', 'Aura Systems', 189] },
  { room: 'living', slot: 'sidetable', variant: 'base', category: 'Rug & Decor', placement: 'Left end of the sofa, 5 cm from the arm.', all: ['Sculptural Travertine Side Table', 'Maison Commons', 390] },
  { room: 'living', slot: 'plant', variant: 'base', category: 'Rug & Decor', placement: 'North-east corner, 30 cm from both walls.', all: ['Faux Olive Tree 6 ft in Stone Planter', 'Verdant & Co.', 349] },
  { room: 'office', slot: 'plant', variant: 'base', category: 'Lighting & Atmosphere', placement: 'Left side, in front of the shelving; 40 cm from the wall.', all: ['Faux Fiddle-Leaf Fig 6 ft in Ceramic Planter', 'Verdant & Co.', 289] },

  // ——— KITCHEN & KIDS ——— (signature pieces per style from the same material vocabulary)
  ...(() => {
    const V = {
      obsidian: { brand: 'Umbra Atelier', fabric: 'Charcoal Velvet', tone: 'Charcoal', wood: 'Smoked Walnut', stone: 'Nero Marquina', metal: 'Matte Black', k: 1.05 },
      organic: { brand: 'Terre Studio', fabric: 'Cream Bouclé', tone: 'Ivory', wood: 'White Oak', stone: 'Travertine', metal: 'Brushed Brass', k: 1 },
      tokyo: { brand: 'Kōgen Works', fabric: 'Graphite Weave', tone: 'Graphite', wood: 'Smoked Oak', stone: 'Honed Slate', metal: 'Brushed Titanium', k: 0.97 },
      milanese: { brand: 'Casa Brera', fabric: 'Espresso Leather', tone: 'Taupe', wood: 'Fluted Walnut', stone: 'Calacatta Marble', metal: 'Champagne Gold', k: 1.38 },
    }
    const row = (room, slot, variant, category, placement, name, price, extra = {}) => ({
      room, slot, variant, category, placement, ...extra,
      ...Object.fromEntries(STYLE_IDS.map((s) => [s, [name(V[s]), V[s].brand, Math.round((price * V[s].k) / 10) * 10]])),
    })
    const K = (...a) => row('kitchen', ...a)
    const C = (...a) => row('kids', ...a)
    return [
      K('cabinets', 'flat', 'Cabinets & Counters', 'Back wall run, 4.2 m; levelled on adjustable legs, counter scribed to the wall.', (v) => `Handleless Slab Base Cabinets 4.2 m + ${v.stone} Counter — ${v.wood}`, 7490),
      K('cabinets', 'shaker', 'Cabinets & Counters', 'Back wall run, 4.2 m; levelled on adjustable legs, counter scribed to the wall.', (v) => `Shaker Base Cabinets 4.2 m + ${v.stone} Counter — ${v.wood}`, 6890),
      K('cabinets', 'fluted', 'Cabinets & Counters', 'Back wall run, 4.2 m; levelled on adjustable legs, counter scribed to the wall.', (v) => `Fluted Base Cabinets 4.2 m + ${v.stone} Counter — ${v.wood}`, 8290),
      K('upper', 'cabinets', 'Cabinets & Counters', 'Wall-hung 55 cm above the counter, into studs; LED strip under each run.', (v) => `Upper Wall Cabinets with Under-Cabinet LEDs — ${v.wood}`, 2890),
      K('upper', 'shelves', 'Cabinets & Counters', 'Two open shelves per run at 45 cm spacing, hidden steel brackets into studs.', (v) => `Open Floating Kitchen Shelves (4) — ${v.wood}`, 690),
      K('upper', 'glass', 'Cabinets & Counters', 'Wall-hung 55 cm above the counter, into studs; LED strip under each run.', (v) => `Glass-Front Upper Cabinets — ${v.wood} & ${v.metal}`, 3490),
      K('island', 'waterfall', 'Island & Dining', 'Centred 1.1 m in front of the counter run; leave 105 cm walkways.', (v) => `Waterfall Kitchen Island 220 cm — ${v.stone}`, 5890),
      K('island', 'butcher', 'Island & Dining', 'Centred 1.1 m in front of the counter run; leave 105 cm walkways.', (v) => `Butcher-Block Kitchen Island 220 cm — ${v.wood}`, 2490),
      K('island', 'table', 'Island & Dining', 'Centred in the room; 90 cm clearance behind every chair.', (v) => `Round Pedestal Dining Table + 4 Chairs — ${v.wood} & ${v.fabric}`, 3290),
      K('stools', 'base', 'Island & Dining', 'Three stools along the island front, 60 cm centre to centre.', (v) => `Counter Stools (Set of 3) — ${v.fabric} & ${v.metal}`, 1290),
      K('pendants', 'base', 'Lighting', 'Three pendants over the island, 75 cm above the top, 70 cm apart.', (v) => `Dome Pendant Lights (Set of 3) — ${v.metal}`, 1190),
      K('runner', 'base', 'Rug & Decor', 'Along the counter run, 25 cm from the cabinet toe-kick.', (v) => `Washable Kitchen Runner 2.5 × 0.75 m — ${v.tone}`, 290),
      C('kidsbed', 'bunk', 'Bed & Bedding', 'Back-left corner, anchored to the wall; ladder on the open side.', (v) => `Twin-over-Twin Bunk Bed with Ladder — ${v.wood}`, 1490),
      C('kidsbed', 'house', 'Bed & Bedding', 'Back-left corner, 5 cm off both walls; string lights clipped to the ridge.', (v) => `Montessori House Bed with Lights, Twin — ${v.wood}`, 990),
      C('kidsbed', 'captain', 'Bed & Bedding', 'Back-left corner, drawers facing the room.', (v) => `Captain's Bed with 3 Drawers, Twin — ${v.wood}`, 1190),
      C('kidsbedding', 'set', 'Bed & Bedding', 'Dress each bunk: fitted sheet, quilt, pillow + cushion.', (v) => `Organic Cotton Kids Quilt Set — ${v.tone}`, 190),
      C('kidsdesk', 'base', 'Desk & Study', 'Back-right, under the window light; 62 cm height for ages 5–10.', (v) => `Kids Study Desk with Drawer — ${v.wood}`, 390),
      C('kidschair', 'base', 'Desk & Study', 'At the desk.', (v) => `Kids Shell Chair — ${v.tone}`, 140),
      C('toystorage', 'base', 'Storage & Play', 'Left wall, anchored with the anti-tip kit.', (v) => `Toy Cube Organiser, 8 Bins — ${v.wood}`, 260),
      C('bookledge', 'base', 'Storage & Play', 'Back wall, three ledges at 95, 138 and 181 cm.', (v) => `Picture-Book Ledges (Set of 3) — ${v.wood}`, 150),
      C('rug', 'base', 'Storage & Play', 'Centred in the play zone.', (v) => `Round Washable Play Rug Ø 210 — ${v.tone}`, 320),
    ]
  })(),
  ...(() => {
    const V = {
      obsidian: { brand: 'Umbra Atelier', fabric: 'Charcoal Olefin', wood: 'Charred Teak', metal: 'Matte Black', k: 1.05 },
      organic: { brand: 'Terre Studio', fabric: 'Natural Sunbrella', wood: 'Grade-A Teak', metal: 'Brushed Bronze', k: 1 },
      tokyo: { brand: 'Kōgen Works', fabric: 'Graphite Olefin', wood: 'Ipe', metal: 'Titanium Grey', k: 0.97 },
      milanese: { brand: 'Casa Brera', fabric: 'Ivory Sunbrella', wood: 'Iroko', metal: 'Champagne Bronze', k: 1.38 },
    }
    const row = (room, slot, variant, category, placement, name, price) => ({
      room, slot, variant, category, placement,
      ...Object.fromEntries(STYLE_IDS.map((s) => [s, [name(V[s]), V[s].brand, Math.round((price * V[s].k) / 10) * 10]])),
    })
    return [
      row('patio', 'patioseating', 'sectional', 'Outdoor Seating', 'On the pavers facing the garden; 60 cm clear of the sliding doors.', (v) => `Outdoor L-Sectional + Coffee Table — ${v.wood} & ${v.fabric}`, 4890),
      row('patio', 'patioseating', 'lounge', 'Outdoor Seating', 'Side by side facing the lawn, 40 cm apart.', (v) => `Sun Loungers (Pair) — ${v.wood} & ${v.fabric}`, 2190),
      row('patio', 'patioseating', 'dining', 'Outdoor Seating', 'Centred on the patio, 90 cm clear behind every chair.', (v) => `Outdoor Dining Table + 6 Chairs — ${v.wood}`, 3990),
      row('patio', 'umbrella', 'base', 'Shade & Fire', 'Back-right corner; weighted base, canopy over the seating.', (v) => `Cantilever Umbrella 3 m — ${v.fabric}`, 990),
      row('patio', 'firepit', 'base', 'Shade & Fire', 'Front-right, 3 m from the house and anything flammable.', (v) => `Concrete Gas Fire Pit Table — ${v.metal} Burner`, 1290),
      row('patio', 'pergola', 'base', 'Shade & Fire', 'Over the seating, posts bolted into footings.', (v) => `Freestanding Pergola 3.8 × 3.2 m — ${v.wood}`, 3490),
      row('balcony', 'balseating', 'bistro', 'Balcony Seating', 'Centre of the balcony, chairs facing the view.', (v) => `Bistro Table + 2 Chairs — ${v.metal}`, 490),
      row('balcony', 'balseating', 'loveseat', 'Balcony Seating', 'Against the house wall, facing the railing.', (v) => `Outdoor Loveseat + Side Table — ${v.wood} & ${v.fabric}`, 1690),
      row('balcony', 'balseating', 'swing', 'Balcony Seating', 'On its own stand; never hang from the balcony ceiling without a structural check.', (v) => `Hanging Egg Chair with Stand — ${v.fabric}`, 690),
    ]
  })(),
  { room: 'patio', slot: 'planters', variant: 'base', category: 'Flowers & Plants', placement: 'Corners and along the house wall; planters on feet for drainage.', all: ['Luxury Flower Planters — Hydrangea, Garden Roses & Lavender', 'Verdant & Co.', 590] },
  { room: 'patio', slot: 'stringlights', variant: 'base', category: 'Lighting', placement: 'Hung from the house wall to a post, 2.6 m high, on a weatherproof outdoor socket.', all: ['Outdoor Edison String Lights 15 m', 'Aura Systems', 79] },
  { room: 'patio', slot: 'outdoorrug', variant: 'base', category: 'Lighting', placement: 'Under the seating group.', all: ['Outdoor Recycled-Polypropylene Rug 3 × 2.2 m', 'Hearth & Loom', 290] },
  { room: 'balcony', slot: 'railplanters', variant: 'base', category: 'Flowers & Plants', placement: 'Inside the railing, on the floor (never hung outward).', all: ['Railing Flower Boxes (3) — Seasonal Blooms', 'Verdant & Co.', 210] },
  { room: 'balcony', slot: 'oxygenplants', variant: 'base', category: 'Flowers & Plants', placement: 'Corners by the house wall, out of strong afternoon sun.', all: ['Oxygen Plant Trio — Areca Palm, Snake Plant, Peace Lily', 'Verdant & Co.', 149] },
  { room: 'balcony', slot: 'stringlights', variant: 'base', category: 'Lighting', placement: 'Along the railing top rail, plugged into a weatherproof socket.', all: ['Outdoor Globe String Lights 10 m', 'Aura Systems', 59] },
  { room: 'balcony', slot: 'outdoorrug', variant: 'base', category: 'Lighting', placement: 'Centred under the seating.', all: ['Outdoor Rug 2 × 1.4 m', 'Hearth & Loom', 129] },
  { room: 'balcony', slot: 'lantern', variant: 'base', category: 'Lighting', placement: 'Front-right corner, on the deck.', all: ['Floor Lanterns with LED Candles (2)', 'Lumière Maison', 119] },
  { room: 'kitchen', slot: 'fridge', variant: 'base', category: 'Appliances', placement: 'Far-left alcove; 2.5 cm air gap each side, water line connected by the installer.', sponsored: true, all: ['36" French-Door Refrigerator, Counter-Depth — Stainless', 'Frigida Pro', 2899] },
  { room: 'kitchen', slot: 'range', variant: 'base', category: 'Appliances', placement: 'Centre of the run; hood vented outside, 75 cm above the cooktop.', all: ['30" Induction Range + Plaster Chimney Hood', 'Frigida Pro', 2690] },
  { room: 'kitchen', slot: 'sink', variant: 'base', category: 'Appliances', placement: 'Under the window side of the run; undermount, faucet centred.', all: ['Undermount Steel Sink + Pull-Down Faucet', 'Kohlmann', 790] },
  { room: 'kitchen', slot: 'espresso', variant: 'base', category: 'Appliances', placement: 'Counter, right of the sink, near an outlet.', all: ['Espresso Machine with Grinder & Steam Wand', 'Brevia', 699] },
  { room: 'kitchen', slot: 'mixer', variant: 'base', category: 'Appliances', placement: 'Counter, left of the range.', all: ['5-qt Tilt-Head Stand Mixer', 'KitchenCraft', 449] },
  { room: 'kitchen', slot: 'herbs', variant: 'base', category: 'Rug & Decor', placement: 'Counter, against the backsplash.', all: ['Self-Watering Herb Planter + 3 Herbs', 'Verdant & Co.', 59] },
  { room: 'kitchen', slot: 'tv', variant: 'kitchen', category: 'Appliances', placement: 'Left wall on a slim tilt mount, screen centre at 150 cm, away from the cooktop.', all: ['43" 4K Smart TV (Kitchen)', 'Lumen Pro', 379] },
  { room: 'kitchen', slot: 'cove', variant: 'base', category: 'Lighting', placement: 'Ceiling cove along the back wall.', all: ['Architectural Cove LED Kit — Tunable White', 'Aura Systems', 189] },
  { room: 'kids', slot: 'tent', variant: 'base', category: 'Storage & Play', placement: 'Front-right corner, on the play rug side.', all: ['Canvas Play Teepee with Floor Mat', 'Little Nomad', 149] },
  { room: 'kids', slot: 'beanbag', variant: 'base', category: 'Storage & Play', placement: 'Reading corner, next to the teepee.', all: ['Kids Bean Bag Chair — Washable Cover', 'Cloud Nine', 89] },
  { room: 'kids', slot: 'nightlight', variant: 'base', category: 'Lighting', placement: 'Above the bed, plug-in with dimmer and timer.', all: ['Cloud LED Night Light, Dimmable', 'Little Nomad', 49] },
  { room: 'kids', slot: 'art', variant: 'kids', category: 'Storage & Play', placement: 'Draped across the back wall above the bed.', all: ['Felt Flag Bunting Garland', 'Little Nomad', 29] },
]

/**
 * Global trending alternates. Every room slot can be filled at three tiers:
 *   signature  – the style-specific atelier piece from CATALOG_SOURCE
 *   trending   – a globally trending, designer-inspired piece (badged)
 *   value      – a highly rated "Smart Buy"
 * The budget planner mixes tiers to land the best-rated room inside the user's limit.
 * Row: [room, slot, variant, tier, name, brand, price, badge, rating, reviews, searchQuery?]
 */
const ALTERNATES = [
  // ——— BEDROOM ———
  ['bedroom', 'bed', 'platform', 'trending', 'Japandi Low Platform Bed — Solid Oak, King', 'Nordhaus', 1490, '#1 Viral', 4.8, 3214, 'japandi low platform bed king solid oak'],
  ['bedroom', 'bed', 'platform', 'value', 'Low Platform Bed Frame — Walnut Finish, King', 'Hearth Home', 449, 'Smart Buy', 4.5, 8811, 'low platform bed frame king walnut'],
  ['bedroom', 'bed', 'upholstered', 'trending', 'Bouclé Channel-Tufted Bed, King', 'Atelier Commons', 1690, "Editor's Pick", 4.8, 2140, 'boucle channel tufted upholstered bed king'],
  ['bedroom', 'bed', 'upholstered', 'value', 'Channel-Tufted Upholstered Bed, King', 'Hearth Home', 529, 'Smart Buy', 4.5, 12043, 'channel tufted upholstered bed king'],
  ['bedroom', 'bed', 'canopy', 'trending', 'Minimal Metal Canopy Bed, King', 'Nordhaus', 1190, 'Trending', 4.7, 1876, 'minimal metal canopy bed king'],
  ['bedroom', 'bed', 'canopy', 'value', 'Four-Poster Canopy Bed Frame, King', 'Hearth Home', 469, 'Smart Buy', 4.4, 5320, 'four poster canopy bed frame king'],
  ['bedroom', 'bedding', 'set', 'trending', 'Stonewashed French Linen Duvet Set', 'Hearth & Loom', 289, '#1 Viral', 4.9, 18530, 'stonewashed french linen duvet cover set'],
  ['bedroom', 'bedding', 'set', 'value', 'Washed Cotton Duvet Set', 'Maison Commons', 89, 'Smart Buy', 4.6, 40211, 'washed cotton duvet cover set'],
  ['bedroom', 'nightstand', 'floating', 'trending', 'Floating Oak Nightstands with Drawer (Pair)', 'Nordhaus', 349, 'Trending', 4.7, 2650, 'floating nightstand with drawer oak'],
  ['bedroom', 'nightstand', 'floating', 'value', 'Wall-Mounted Floating Nightstands (Pair)', 'Hearth Home', 119, 'Smart Buy', 4.5, 9120, 'wall mounted floating nightstand'],
  ['bedroom', 'nightstand', 'stone', 'trending', 'Travertine-Look Drum Side Tables (Pair)', 'Atelier Commons', 459, "Editor's Pick", 4.8, 1320, 'travertine drum side table'],
  ['bedroom', 'nightstand', 'stone', 'value', 'Faux-Stone Pedestal Side Tables (Pair)', 'Hearth Home', 179, 'Smart Buy', 4.4, 3410, 'faux stone pedestal side table'],
  ['bedroom', 'nightstand', 'sconce', 'trending', 'Fluted Oak Bedside Tables (Pair)', 'Nordhaus', 389, 'Trending', 4.7, 1980, 'fluted nightstand oak'],
  ['bedroom', 'nightstand', 'sconce', 'value', 'Slim Metal Bedside Tables (Pair)', 'Hearth Home', 139, 'Smart Buy', 4.5, 6230, 'slim metal bedside table'],
  ['bedroom', 'lighting', 'floating', 'trending', 'Mushroom Glass Table Lamps (Pair)', 'Lumière Maison', 219, '#1 Viral', 4.8, 22104, 'mushroom glass table lamp'],
  ['bedroom', 'lighting', 'floating', 'value', 'Opal Globe Table Lamps (Pair)', 'Maison Commons', 69, 'Smart Buy', 4.6, 15022, 'opal globe table lamp'],
  ['bedroom', 'lighting', 'stone', 'trending', 'Alabaster Mushroom Lamps (Pair)', 'Lumière Maison', 289, 'Trending', 4.8, 4310, 'alabaster mushroom lamp'],
  ['bedroom', 'lighting', 'stone', 'value', 'Ceramic Mushroom Lamps (Pair)', 'Maison Commons', 79, 'Smart Buy', 4.5, 7404, 'ceramic mushroom table lamp'],
  ['bedroom', 'lighting', 'sconce', 'trending', 'Plug-In Glass Cylinder Sconces (Pair)', 'Lumière Maison', 159, 'Trending', 4.7, 9871, 'plug in glass wall sconce'],
  ['bedroom', 'lighting', 'sconce', 'value', 'Plug-In Wall Sconces (Pair)', 'Maison Commons', 59, 'Smart Buy', 4.5, 26330, 'plug in wall sconce'],
  ['bedroom', 'console', 'base', 'trending', 'Fluted Six-Drawer Dresser', 'Nordhaus', 1290, 'Trending', 4.7, 2266, 'fluted six drawer dresser'],
  ['bedroom', 'console', 'base', 'value', 'Six-Drawer Dresser — Oak Finish', 'Hearth Home', 399, 'Smart Buy', 4.4, 11807, 'six drawer dresser oak'],
  ['bedroom', 'mirror', 'round', 'trending', 'Asymmetric Organic Wall Mirror', 'Lumière Maison', 229, '#1 Viral', 4.8, 8540, 'asymmetrical organic wall mirror'],
  ['bedroom', 'mirror', 'round', 'value', 'Round Metal Wall Mirror 80 cm', 'Maison Commons', 69, 'Smart Buy', 4.7, 51200, 'round metal wall mirror'],
  ['bedroom', 'floorlamp', 'base', 'trending', 'Marble-Base Arc Floor Lamp', 'Lumière Maison', 389, "Editor's Pick", 4.7, 3602, 'marble arc floor lamp'],
  ['bedroom', 'floorlamp', 'base', 'value', 'Arc Floor Lamp', 'Maison Commons', 119, 'Smart Buy', 4.5, 13450, 'arc floor lamp'],
  ['bedroom', 'cove', 'base', 'trending', 'RGBIC Smart LED Strip 10 m', 'Aura Systems', 69, 'Best Seller', 4.6, 88021, 'rgbic smart led strip lights'],
  ['bedroom', 'nookdesk', 'base', 'trending', 'Oak Writing Desk with Drawer', 'Nordhaus', 449, 'Trending', 4.7, 3010, 'oak writing desk with drawer'],
  ['bedroom', 'nookdesk', 'base', 'value', 'Minimal Writing Desk', 'Hearth Home', 139, 'Smart Buy', 4.5, 24410, 'minimal writing desk'],
  ['bedroom', 'nookchair', 'base', 'trending', 'Bouclé Curved Desk Chair', 'Atelier Commons', 249, '#1 Viral', 4.7, 6120, 'boucle curved desk chair'],
  ['bedroom', 'nookchair', 'base', 'value', 'Upholstered Side Chair', 'Maison Commons', 99, 'Smart Buy', 4.5, 9540, 'upholstered side chair'],
  ['bedroom', 'nookmirror', 'base', 'trending', 'Arched Brass Wall Mirror', 'Lumière Maison', 199, 'Trending', 4.8, 7201, 'arched brass wall mirror'],
  ['bedroom', 'nookmirror', 'base', 'value', 'Arched Wall Mirror', 'Maison Commons', 79, 'Smart Buy', 4.6, 19870, 'arched wall mirror'],
  ['bedroom', 'nooklaptop', 'base', 'trending', 'Ultralight 13" Laptop', 'Meridian', 999, 'Best Seller', 4.8, 30122, 'ultralight 13 inch laptop'],
  ['bedroom', 'nooklaptop', 'base', 'value', '14" Everyday Laptop', 'Meridian', 399, 'Smart Buy', 4.4, 12011, '14 inch laptop'],
  ['bedroom', 'rug', 'base', 'trending', 'Hand-Tufted Abstract Wool Rug 9×12', 'Hearth & Loom', 899, '#1 Viral', 4.8, 4402, 'hand tufted abstract wool rug 9x12'],
  ['bedroom', 'rug', 'base', 'value', 'Washable Low-Pile Rug 9×12', 'Maison Commons', 249, 'Smart Buy', 4.6, 32010, 'washable low pile rug 9x12'],
  ['bedroom', 'accentchair', 'base', 'trending', 'Bouclé Teddy Lounge Chair', 'Atelier Commons', 649, '#1 Viral', 4.8, 10234, 'boucle teddy lounge chair'],
  ['bedroom', 'accentchair', 'base', 'value', 'Upholstered Accent Armchair', 'Maison Commons', 229, 'Smart Buy', 4.5, 15320, 'upholstered accent armchair'],
  ['bedroom', 'art', 'base', 'trending', 'Abstract Arch Canvas 150 × 95', 'Galerie Commons', 289, 'Trending', 4.8, 2310, 'large abstract arch canvas wall art'],
  ['bedroom', 'art', 'base', 'value', 'Framed Minimal Print Set', 'Galerie Commons', 79, 'Smart Buy', 4.7, 14520, 'framed minimal wall art print set'],

  // ——— OFFICE ———
  ['office', 'desk', 'cantilever', 'trending', 'Floating Walnut Desk', 'Nordhaus', 990, 'Trending', 4.7, 1450, 'floating walnut wall desk'],
  ['office', 'desk', 'cantilever', 'value', 'Wall-Mounted Floating Desk', 'Hearth Home', 229, 'Smart Buy', 4.5, 5320, 'wall mounted floating desk'],
  ['office', 'desk', 'monolith', 'trending', 'Stone-Look Pedestal Desk', 'Atelier Commons', 1490, "Editor's Pick", 4.7, 890, 'stone pedestal desk'],
  ['office', 'desk', 'monolith', 'value', 'Concrete-Look Pedestal Desk', 'Hearth Home', 499, 'Smart Buy', 4.4, 2210, 'concrete look desk'],
  ['office', 'desk', 'standing', 'trending', 'Dual-Motor Standing Desk — Walnut, 72"', 'Nordhaus', 799, '#1 Viral', 4.8, 21450, 'dual motor standing desk walnut 72'],
  ['office', 'desk', 'standing', 'value', 'Electric Standing Desk 55"', 'Hearth Home', 239, 'Smart Buy', 4.6, 61200, 'electric standing desk 55 inch'],
  ['office', 'display', 'ultrawide', 'trending', '45" Curved OLED Ultrawide Monitor', 'Lumen Pro', 999, '#1 Viral', 4.7, 6250, '45 inch curved oled ultrawide monitor'],
  ['office', 'display', 'ultrawide', 'value', '34" Curved IPS Ultrawide Monitor', 'Lumen Pro', 349, 'Smart Buy', 4.6, 18904, '34 inch curved ultrawide monitor'],
  ['office', 'display', 'dual-h', 'trending', '27" 4K IPS Display', 'Lumen Pro', 379, 'Best Seller', 4.7, 25200, '27 inch 4k ips monitor'],
  ['office', 'display', 'dual-h', 'value', '27" QHD IPS Monitor', 'Lumen Pro', 199, 'Smart Buy', 4.6, 40311, '27 inch qhd ips monitor'],
  ['office', 'display', 'dual-v', 'trending', '27" 4K IPS Display (Portrait)', 'Lumen Pro', 379, 'Best Seller', 4.7, 25200, '27 inch 4k ips monitor'],
  ['office', 'display', 'dual-v', 'value', '24" FHD Monitor (Portrait)', 'Lumen Pro', 129, 'Smart Buy', 4.6, 55012, '24 inch ips monitor'],
  ['office', 'display', 'arm', 'trending', 'Dual Gas-Spring Monitor Arm', 'Kinetic Form', 149, 'Best Seller', 4.8, 30121, 'dual gas spring monitor arm'],
  ['office', 'display', 'arm', 'value', 'Dual Monitor Desk Mount', 'Kinetic Form', 49, 'Smart Buy', 4.6, 70110, 'dual monitor desk mount'],
  ['office', 'display', 'laptop', 'trending', 'Pro Laptop 14"', 'Meridian', 1599, 'Best Seller', 4.8, 14200, 'pro laptop 14 inch'],
  ['office', 'display', 'laptop', 'value', '14" Productivity Laptop', 'Meridian', 699, 'Smart Buy', 4.5, 9310, '14 inch laptop'],
  ['office', 'display', 'dock', 'trending', 'Thunderbolt 4 Dock', 'Kinetic Form', 249, 'Trending', 4.6, 5310, 'thunderbolt 4 dock'],
  ['office', 'display', 'dock', 'value', 'USB-C Hub + Aluminium Laptop Stand', 'Kinetic Form', 59, 'Smart Buy', 4.6, 44510, 'usb c hub laptop stand'],
  ['office', 'peripherals', 'keyboard', 'trending', '75% Wireless Mechanical Keyboard', 'Keystone', 119, '#1 Viral', 4.7, 19850, '75 percent wireless mechanical keyboard'],
  ['office', 'peripherals', 'keyboard', 'value', 'Low-Profile Wireless Keyboard', 'Keystone', 39, 'Smart Buy', 4.6, 61230, 'low profile wireless keyboard'],
  ['office', 'peripherals', 'mouse', 'trending', 'Ergonomic Wireless Performance Mouse', 'Keystone', 99, 'Best Seller', 4.8, 98200, 'ergonomic wireless performance mouse'],
  ['office', 'peripherals', 'mouse', 'value', 'Silent Wireless Mouse', 'Keystone', 19, 'Smart Buy', 4.6, 120400, 'silent wireless mouse'],
  ['office', 'peripherals', 'mat', 'trending', 'Wool Felt Desk Mat', 'Atelier Nord', 39, 'Trending', 4.7, 8820, 'wool felt desk mat'],
  ['office', 'peripherals', 'mat', 'value', 'Vegan Leather Desk Mat', 'Atelier Nord', 15, 'Smart Buy', 4.7, 76020, 'leather desk mat'],
  ['office', 'chair', 'leather', 'trending', 'Mid-Century Leather Executive Chair', 'Posture Lab', 899, "Editor's Pick", 4.6, 2810, 'mid century leather executive office chair'],
  ['office', 'chair', 'leather', 'value', 'Faux-Leather Executive Chair', 'Posture Lab', 199, 'Smart Buy', 4.4, 24020, 'faux leather executive office chair'],
  ['office', 'chair', 'mesh', 'trending', 'Ergonomic Mesh Chair with Adaptive Lumbar', 'Posture Lab', 449, '#1 Viral', 4.7, 15210, 'ergonomic mesh office chair adaptive lumbar'],
  ['office', 'chair', 'mesh', 'value', 'Mesh Task Chair', 'Posture Lab', 149, 'Smart Buy', 4.5, 48800, 'mesh task chair'],
  ['office', 'credenza', 'base', 'trending', 'Fluted Oak Sideboard', 'Nordhaus', 790, 'Trending', 4.7, 3150, 'fluted oak sideboard'],
  ['office', 'credenza', 'base', 'value', 'Slatted Credenza', 'Hearth Home', 229, 'Smart Buy', 4.5, 8990, 'slatted credenza sideboard'],
  ['office', 'bookshelf', 'base', 'trending', 'Modular Oak Bookshelf with LED', 'Nordhaus', 690, 'Trending', 4.7, 2020, 'modular oak bookshelf led'],
  ['office', 'bookshelf', 'base', 'value', '5-Tier Bookshelf', 'Hearth Home', 149, 'Smart Buy', 4.5, 30200, '5 tier bookshelf'],
  ['office', 'desklamp', 'base', 'trending', 'Architect LED Desk Lamp', 'Lineal', 129, "Editor's Pick", 4.8, 10540, 'architect led desk lamp'],
  ['office', 'desklamp', 'base', 'value', 'Dimmable LED Desk Lamp', 'Lineal', 35, 'Smart Buy', 4.6, 51040, 'dimmable led desk lamp'],
  ['office', 'cove', 'base', 'trending', 'Smart Light Bars + LED Strip Kit', 'Aura Systems', 99, '#1 Viral', 4.7, 40220, 'smart light bars led strip kit'],
  ['office', 'slats', 'base', 'trending', 'Acoustic Wood Slat Panels (4-Pack)', 'Hush Panel Co.', 329, 'Trending', 4.8, 7630, 'acoustic wood slat wall panels'],
  ['office', 'slats', 'base', 'value', 'Peel-and-Stick Slat Panels (4)', 'Hush Panel Co.', 149, 'Smart Buy', 4.5, 9210, 'peel and stick slat wall panels'],
  ['office', 'coffee', 'mug', 'value', 'Stoneware Coffee Mug', 'Kiln & Co.', 18, 'Smart Buy', 4.8, 22100, 'stoneware coffee mug'],
  ['office', 'coffee', 'planter', 'value', 'Faux Succulent in Concrete Pot', 'Kiln & Co.', 19, 'Smart Buy', 4.7, 18030, 'faux succulent concrete pot'],
  ['office', 'rug', 'base', 'trending', 'Low-Pile Wool Rug 8×10', 'Hearth & Loom', 599, 'Trending', 4.7, 3320, 'low pile wool rug 8x10'],
  ['office', 'rug', 'base', 'value', 'Washable Rug 8×10', 'Maison Commons', 179, 'Smart Buy', 4.6, 40220, 'washable rug 8x10'],

  // ——— LIVING ———
  ['living', 'sofa', 'cloud', 'trending', 'Cloud Modular Deep-Seat Sofa (RH-inspired), 3 Seats', 'Atelier Commons', 3290, '#1 Viral', 4.8, 15320, 'cloud deep seat modular sofa'],
  ['living', 'sofa', 'cloud', 'value', 'Oversized Deep-Seat Cloud Couch', 'Hearth Home', 1190, 'Smart Buy', 4.5, 9870, 'oversized deep seat cloud couch'],
  ['living', 'coffeetable', 'nesting', 'trending', 'Round Nesting Coffee Tables, Oak & Stone', 'Nordhaus', 649, 'Trending', 4.7, 4210, 'round nesting coffee tables oak'],
  ['living', 'coffeetable', 'nesting', 'value', 'Round Nesting Coffee Table Set of 2', 'Hearth Home', 169, 'Smart Buy', 4.5, 21340, 'round nesting coffee table set of 2'],
  ['living', 'pouf', 'base', 'trending', 'Bouclé Round Pouf Ottoman', 'Atelier Commons', 249, '#1 Viral', 4.8, 11200, 'boucle round pouf ottoman'],
  ['living', 'pouf', 'base', 'value', 'Knitted Round Pouf', 'Maison Commons', 69, 'Smart Buy', 4.6, 30110, 'knitted round pouf ottoman'],
  ['bedroom', 'bed', 'wingback', 'trending', 'Curved Wingback Upholstered Bed (Wave Headboard), King', 'Atelier Commons', 1890, '#1 Viral', 4.8, 4320, 'curved wingback upholstered bed king'],
  ['bedroom', 'bed', 'wingback', 'value', 'Curved Headboard Upholstered Bed, King', 'Hearth Home', 599, 'Smart Buy', 4.5, 6880, 'curved headboard upholstered bed king'],
  ['bedroom', 'bench', 'base', 'trending', 'Bouclé & Oak End-of-Bed Bench', 'Nordhaus', 429, 'Trending', 4.7, 2980, 'boucle end of bed bench oak'],
  ['bedroom', 'bench', 'base', 'value', 'Upholstered End-of-Bed Bench', 'Hearth Home', 129, 'Smart Buy', 4.5, 14200, 'upholstered end of bed bench'],
  ['office', 'accentchair', 'base', 'trending', 'Lounge Chair & Ottoman (Eames-inspired)', 'Atelier Commons', 1290, '#1 Viral', 4.7, 6540, 'mid century lounge chair ottoman'],
  ['office', 'accentchair', 'base', 'value', 'Upholstered Reading Armchair', 'Hearth Home', 299, 'Smart Buy', 4.5, 12120, 'upholstered reading armchair'],
  ['office', 'plant', 'base', 'value', 'Artificial Fiddle-Leaf Fig 5 ft', 'Verdant & Co.', 89, 'Smart Buy', 4.5, 25400, 'artificial fiddle leaf fig tree'],
  ['living', 'sofa', 'modular', 'trending', 'Low Quilted Modular Sofa (Togo-inspired), 3 pc', 'Atelier Commons', 2490, '#1 Viral', 4.8, 8730, 'togo style low modular sofa'],
  ['living', 'sofa', 'modular', 'value', 'Low Floor Modular Sofa — Bouclé', 'Hearth Home', 899, 'Smart Buy', 4.4, 6120, 'low floor modular sofa boucle'],
  ['living', 'sofa', 'sectional', 'trending', 'Cloud-Style Deep Sectional with Chaise', 'Atelier Commons', 2890, '#1 Viral', 4.8, 12050, 'cloud style deep sectional sofa chaise'],
  ['living', 'sofa', 'sectional', 'value', 'L-Shaped Sectional with Chaise', 'Hearth Home', 999, 'Smart Buy', 4.5, 27400, 'l shaped sectional sofa chaise'],
  ['living', 'sofa', 'curved', 'trending', 'Curved Bouclé Sofa 96"', 'Atelier Commons', 1990, 'Trending', 4.7, 4120, 'curved boucle sofa'],
  ['living', 'sofa', 'curved', 'value', 'Curved Velvet Sofa', 'Hearth Home', 799, 'Smart Buy', 4.4, 3210, 'curved velvet sofa'],
  ['living', 'sofa', 'classic', 'trending', 'Track-Arm 3-Seater Sofa — Performance Linen', 'Atelier Commons', 890, 'Trending', 4.6, 6230, 'track arm 3 seater sofa linen'],
  ['living', 'sofa', 'classic', 'value', 'Fabric 3-Seater Sofa with Wooden Legs', 'Hearth Home', 390, 'Smart Buy', 4.3, 14020, '3 seater sofa fabric wooden legs'],
  ['living', 'coffeetable', 'travertine', 'trending', 'Travertine Block Coffee Table', 'Atelier Commons', 790, '#1 Viral', 4.8, 5640, 'travertine block coffee table'],
  ['living', 'coffeetable', 'travertine', 'value', 'Faux-Travertine Coffee Table', 'Hearth Home', 229, 'Smart Buy', 4.5, 8820, 'faux travertine coffee table'],
  ['living', 'coffeetable', 'sculptural', 'trending', 'Sculptural Glass Coffee Table (Noguchi-inspired)', 'Atelier Commons', 599, "Editor's Pick", 4.8, 9910, 'noguchi style glass coffee table'],
  ['living', 'coffeetable', 'sculptural', 'value', 'Sculptural Glass-Top Coffee Table', 'Hearth Home', 199, 'Smart Buy', 4.4, 4410, 'sculptural glass top coffee table'],
  ['living', 'coffeetable', 'pedestal', 'trending', 'Round Marble Pedestal Coffee Table', 'Atelier Commons', 690, 'Trending', 4.7, 3180, 'round marble pedestal coffee table'],
  ['living', 'coffeetable', 'pedestal', 'value', 'Round Faux-Marble Coffee Table', 'Hearth Home', 179, 'Smart Buy', 4.5, 14200, 'round faux marble coffee table'],
  ['living', 'accentchair', 'base', 'trending', 'Bouclé Teddy Lounge Chair', 'Atelier Commons', 649, '#1 Viral', 4.8, 10234, 'boucle teddy lounge chair'],
  ['living', 'accentchair', 'base', 'value', 'Upholstered Accent Armchair', 'Maison Commons', 229, 'Smart Buy', 4.5, 15320, 'upholstered accent armchair'],
  ['living', 'console', 'base', 'trending', 'Floating Fluted Media Console', 'Nordhaus', 690, 'Trending', 4.7, 2850, 'floating fluted media console'],
  ['living', 'console', 'base', 'value', 'Low Slatted TV Stand', 'Hearth Home', 249, 'Smart Buy', 4.5, 19040, 'low slatted tv stand'],
  ['living', 'tv', 'base', 'trending', '65" OLED 4K Smart TV', 'Lumen Pro', 1499, 'Best Seller', 4.8, 18420, '65 inch oled 4k tv'],
  ['living', 'tv', 'base', 'value', '65" QLED 4K Smart TV', 'Lumen Pro', 549, 'Smart Buy', 4.6, 40320, '65 inch qled 4k tv'],
  ['living', 'tvlight', 'base', 'value', 'Smart LED TV Backlight Strip', 'Aura Systems', 39, 'Smart Buy', 4.5, 61020, 'smart led tv backlight'],
  ['living', 'floorlamp', 'base', 'trending', 'Paper Lantern Floor Lamp (Akari-inspired)', 'Lumière Maison', 289, '#1 Viral', 4.8, 7710, 'akari style paper lantern floor lamp'],
  ['living', 'floorlamp', 'base', 'value', 'Rice-Paper Column Floor Lamp', 'Maison Commons', 89, 'Smart Buy', 4.5, 12030, 'rice paper floor lamp'],
  ['living', 'rug', 'base', 'trending', 'Hand-Tufted Abstract Wool Rug 9×12', 'Hearth & Loom', 899, '#1 Viral', 4.8, 4402, 'hand tufted abstract wool rug 9x12'],
  ['living', 'rug', 'base', 'value', 'Washable Plush Rug 9×12', 'Maison Commons', 279, 'Smart Buy', 4.6, 21010, 'washable plush rug 9x12'],
  ['living', 'art', 'base', 'trending', 'Abstract Arch Canvas 160 × 100', 'Galerie Commons', 299, 'Trending', 4.8, 2310, 'large abstract canvas wall art'],
  ['living', 'art', 'base', 'value', 'Framed Minimal Print Set', 'Galerie Commons', 79, 'Smart Buy', 4.7, 14520, 'framed minimal wall art print set'],
  ['living', 'cove', 'base', 'trending', 'RGBIC Smart LED Strip 10 m', 'Aura Systems', 69, 'Best Seller', 4.6, 88021, 'rgbic smart led strip lights'],
  ['living', 'sidetable', 'base', 'value', 'Pedestal Side Table', 'Maison Commons', 89, 'Smart Buy', 4.6, 9230, 'pedestal side table'],
  ['living', 'plant', 'base', 'value', 'Faux Fiddle Leaf Fig 5 ft', 'Verdant & Co.', 89, 'Smart Buy', 4.5, 30150, 'faux fiddle leaf fig tree'],
  // ——— KITCHEN ———
  ['kitchen', 'cabinets', 'flat', 'trending', 'Matte Slab Kitchen Cabinets 4.2 m + Quartz Top', 'Nordhaus', 4890, 'Trending', 4.6, 1340, 'flat panel kitchen cabinets quartz countertop'],
  ['kitchen', 'cabinets', 'flat', 'value', 'Ready-to-Assemble Slab Cabinets 4.2 m + Laminate Top', 'Hearth Home', 1990, 'Smart Buy', 4.4, 5210, 'rta flat panel kitchen cabinets'],
  ['kitchen', 'cabinets', 'shaker', 'trending', 'Sage Shaker Cabinets 4.2 m + Quartz Top', 'Nordhaus', 4590, '#1 Viral', 4.7, 2210, 'sage green shaker kitchen cabinets'],
  ['kitchen', 'cabinets', 'shaker', 'value', 'Ready-to-Assemble Shaker Cabinets 4.2 m', 'Hearth Home', 1790, 'Smart Buy', 4.5, 9120, 'rta shaker kitchen cabinets'],
  ['kitchen', 'cabinets', 'fluted', 'trending', 'Fluted Oak Kitchen Cabinets 4.2 m + Quartz', 'Atelier Commons', 5690, "Editor's Pick", 4.7, 640, 'fluted kitchen cabinets oak'],
  ['kitchen', 'cabinets', 'fluted', 'value', 'Reeded-Front Cabinet Doors Retrofit Kit', 'Hearth Home', 990, 'Smart Buy', 4.3, 870, 'reeded cabinet door fronts'],
  ['kitchen', 'upper', 'cabinets', 'trending', 'Upper Cabinets with LED Strip', 'Nordhaus', 1690, 'Trending', 4.6, 2010, 'upper kitchen wall cabinets'],
  ['kitchen', 'upper', 'cabinets', 'value', 'RTA Upper Wall Cabinets', 'Hearth Home', 690, 'Smart Buy', 4.4, 6120, 'rta upper wall cabinets'],
  ['kitchen', 'upper', 'shelves', 'trending', 'Solid Oak Floating Shelves (4)', 'Nordhaus', 289, '#1 Viral', 4.8, 15040, 'oak floating kitchen shelves'],
  ['kitchen', 'upper', 'shelves', 'value', 'Rustic Floating Shelves (4)', 'Hearth Home', 89, 'Smart Buy', 4.6, 41020, 'floating shelves set of 4'],
  ['kitchen', 'upper', 'glass', 'trending', 'Reeded-Glass Upper Cabinets', 'Atelier Commons', 1990, "Editor's Pick", 4.7, 710, 'reeded glass upper kitchen cabinets'],
  ['kitchen', 'upper', 'glass', 'value', 'Glass-Door Wall Cabinets', 'Hearth Home', 790, 'Smart Buy', 4.4, 2240, 'glass door kitchen wall cabinet'],
  ['kitchen', 'island', 'waterfall', 'trending', 'Waterfall Quartz Kitchen Island', 'Atelier Commons', 3290, 'Trending', 4.7, 530, 'waterfall quartz kitchen island'],
  ['kitchen', 'island', 'waterfall', 'value', 'Kitchen Island with Faux-Marble Top', 'Hearth Home', 899, 'Smart Buy', 4.4, 3820, 'kitchen island faux marble top'],
  ['kitchen', 'island', 'butcher', 'trending', 'Butcher-Block Island with Shelf', 'Nordhaus', 1190, 'Best Seller', 4.7, 6420, 'butcher block kitchen island'],
  ['kitchen', 'island', 'butcher', 'value', 'Rolling Kitchen Island Cart', 'Hearth Home', 299, 'Smart Buy', 4.5, 22010, 'rolling kitchen island cart wood top'],
  ['kitchen', 'island', 'table', 'trending', 'Tulip Dining Table + 4 Wishbone Chairs', 'Atelier Commons', 1890, '#1 Viral', 4.7, 2130, 'round tulip dining table wishbone chairs'],
  ['kitchen', 'island', 'table', 'value', 'Round Dining Table Set for 4', 'Hearth Home', 499, 'Smart Buy', 4.5, 11020, 'round dining table set for 4'],
  ['kitchen', 'stools', 'base', 'trending', 'Bouclé Swivel Counter Stools (3)', 'Atelier Commons', 690, 'Trending', 4.7, 3310, 'boucle swivel counter stool'],
  ['kitchen', 'stools', 'base', 'value', 'Counter-Height Bar Stools (3)', 'Hearth Home', 219, 'Smart Buy', 4.5, 28100, 'counter height bar stools set of 3'],
  ['kitchen', 'pendants', 'base', 'trending', 'Dome Pendant Lights (3)', 'Lumière Maison', 489, 'Best Seller', 4.7, 5320, 'dome pendant light kitchen island'],
  ['kitchen', 'pendants', 'base', 'value', 'Metal Dome Pendants (3)', 'Maison Commons', 139, 'Smart Buy', 4.5, 17840, 'metal dome pendant light set of 3'],
  ['kitchen', 'fridge', 'base', 'trending', '36" French-Door Smart Fridge with Dual Ice', 'Samsung', 2499, 'Best Seller', 4.5, 8920, 'french door refrigerator counter depth'],
  ['kitchen', 'fridge', 'base', 'value', '33" French-Door Refrigerator', 'Frigida', 1499, 'Smart Buy', 4.4, 6210, '33 inch french door refrigerator'],
  ['kitchen', 'range', 'base', 'trending', '30" Smart Induction Range', 'Café', 2199, 'Trending', 4.6, 2140, '30 inch induction range'],
  ['kitchen', 'range', 'base', 'value', '30" Electric Range + Under-Cabinet Hood', 'Frigida', 899, 'Smart Buy', 4.4, 14200, '30 inch electric range'],
  ['kitchen', 'sink', 'base', 'trending', 'Workstation Sink + Matte Black Faucet', 'Kohlmann', 590, '#1 Viral', 4.8, 9120, 'workstation kitchen sink with faucet'],
  ['kitchen', 'sink', 'base', 'value', 'Stainless Sink + Pull-Down Faucet Combo', 'Hearth Home', 239, 'Smart Buy', 4.5, 31020, 'stainless kitchen sink faucet combo'],
  ['kitchen', 'espresso', 'base', 'trending', 'Barista Espresso Machine with Grinder', 'Breville', 599, '#1 Viral', 4.6, 48210, 'espresso machine with grinder'],
  ['kitchen', 'espresso', 'base', 'value', 'Compact Espresso Machine + Frother', 'Casabrews', 139, 'Smart Buy', 4.4, 31840, 'compact espresso machine milk frother'],
  ['kitchen', 'mixer', 'base', 'trending', 'Artisan 5-qt Stand Mixer', 'KitchenAid', 449, 'Best Seller', 4.8, 61020, 'kitchenaid artisan stand mixer'],
  ['kitchen', 'mixer', 'base', 'value', '6-qt Stand Mixer', 'Hearth Home', 129, 'Smart Buy', 4.5, 22310, '6 quart stand mixer'],
  ['kitchen', 'runner', 'base', 'trending', 'Washable Vintage Kitchen Runner', 'Ruggable', 169, 'Trending', 4.7, 12050, 'washable kitchen runner rug'],
  ['kitchen', 'runner', 'base', 'value', 'Anti-Fatigue Kitchen Mat', 'Hearth Home', 39, 'Smart Buy', 4.5, 52100, 'anti fatigue kitchen mat'],
  ['kitchen', 'tv', 'kitchen', 'trending', '32" Smart TV for the Kitchen', 'Lumen Pro', 199, 'Best Seller', 4.5, 30120, '32 inch smart tv'],
  ['kitchen', 'tv', 'kitchen', 'value', '10" Smart Display with Recipes', 'Echo Show', 249, 'Trending', 4.6, 80120, 'smart display 10 inch kitchen'],
  // ——— KIDS ———
  ['kids', 'kidsbed', 'bunk', 'trending', 'Solid Wood Bunk Bed with Guardrails', 'Max & Lily', 699, 'Best Seller', 4.7, 6210, 'twin over twin bunk bed solid wood'],
  ['kids', 'kidsbed', 'bunk', 'value', 'Metal Twin-over-Twin Bunk Bed', 'Hearth Home', 199, 'Smart Buy', 4.5, 21040, 'metal twin over twin bunk bed'],
  ['kids', 'kidsbed', 'house', 'trending', 'Montessori House Floor Bed', 'Little Nomad', 389, '#1 Viral', 4.8, 4510, 'montessori house floor bed twin'],
  ['kids', 'kidsbed', 'house', 'value', 'House Bed Frame, Twin', 'Hearth Home', 189, 'Smart Buy', 4.5, 7810, 'twin house bed frame'],
  ['kids', 'kidsbed', 'captain', 'trending', 'Captain Bed with Storage Drawers', 'Max & Lily', 529, 'Trending', 4.6, 2340, 'twin captain bed with drawers'],
  ['kids', 'kidsbed', 'captain', 'value', 'Twin Platform Bed with 3 Drawers', 'Hearth Home', 229, 'Smart Buy', 4.4, 9820, 'twin platform bed with drawers'],
  ['kids', 'kidsbedding', 'set', 'trending', 'Kids Organic Quilt + Sheet Set', 'Hearth & Loom', 129, 'Trending', 4.8, 3120, 'kids organic cotton quilt set twin'],
  ['kids', 'kidsbedding', 'set', 'value', 'Kids Microfiber Bed-in-a-Bag', 'Maison Commons', 45, 'Smart Buy', 4.6, 18040, 'kids bed in a bag twin'],
  ['kids', 'kidsdesk', 'base', 'trending', 'Height-Adjustable Kids Desk', 'Max & Lily', 249, 'Best Seller', 4.7, 5010, 'height adjustable kids desk'],
  ['kids', 'kidsdesk', 'base', 'value', 'Kids Study Desk with Storage', 'Hearth Home', 89, 'Smart Buy', 4.5, 12010, 'kids study desk with storage'],
  ['kids', 'kidschair', 'base', 'trending', 'Ergonomic Kids Desk Chair', 'Max & Lily', 129, 'Trending', 4.6, 3920, 'ergonomic kids desk chair'],
  ['kids', 'kidschair', 'base', 'value', 'Kids Plastic Chair (2-pack)', 'Hearth Home', 39, 'Smart Buy', 4.6, 24010, 'kids chair 2 pack'],
  ['kids', 'toystorage', 'base', 'trending', 'Toy Organiser with 12 Bins', 'Little Nomad', 129, '#1 Viral', 4.7, 31020, 'toy organizer with bins'],
  ['kids', 'toystorage', 'base', 'value', '8-Cube Storage with Fabric Bins', 'Hearth Home', 69, 'Smart Buy', 4.6, 58120, '8 cube storage organizer fabric bins'],
  ['kids', 'tent', 'base', 'trending', 'Kids Teepee with Lights & Mat', 'Little Nomad', 99, 'Trending', 4.7, 15030, 'kids teepee tent with lights'],
  ['kids', 'tent', 'base', 'value', 'Foldable Play Tent', 'Hearth Home', 39, 'Smart Buy', 4.5, 21030, 'foldable kids play tent'],
  ['kids', 'bookledge', 'base', 'trending', 'Nursery Book Ledges (3)', 'Nordhaus', 89, 'Best Seller', 4.8, 18020, 'nursery book ledge shelves'],
  ['kids', 'bookledge', 'base', 'value', 'Picture Ledge Shelves (3)', 'Hearth Home', 32, 'Smart Buy', 4.7, 44020, 'picture ledge shelf set of 3'],
  ['kids', 'beanbag', 'base', 'trending', 'Plush Kids Bean Bag', 'Cloud Nine', 69, '#1 Viral', 4.7, 21040, 'kids bean bag chair'],
  ['kids', 'beanbag', 'base', 'value', 'Stuffed-Animal Storage Bean Bag', 'Hearth Home', 22, 'Smart Buy', 4.6, 61040, 'stuffed animal storage bean bag'],
  ['kids', 'nightlight', 'base', 'trending', 'Hatch-Style Sound Machine & Night Light', 'Little Nomad', 69, 'Best Seller', 4.7, 52010, 'kids sound machine night light'],
  ['kids', 'nightlight', 'base', 'value', 'Cloud Night Light, Plug-In', 'Hearth Home', 19, 'Smart Buy', 4.6, 18040, 'cloud night light'],
  ['kids', 'art', 'kids', 'trending', 'Kids Wall Art Prints (Set of 3)', 'Little Nomad', 49, 'Trending', 4.8, 9020, 'kids wall art prints set'],
  ['kids', 'art', 'kids', 'value', 'Felt Ball Garland', 'Hearth Home', 14, 'Smart Buy', 4.7, 7040, 'felt ball garland'],
  ['kids', 'rug', 'base', 'trending', 'Washable Round Kids Rug', 'Ruggable', 219, 'Trending', 4.7, 8020, 'washable round kids rug'],
  ['kids', 'rug', 'base', 'value', 'Foam Play Mat Tiles', 'Hearth Home', 35, 'Smart Buy', 4.6, 61020, 'foam play mat tiles'],
  // ——— PATIO & BALCONY ———
  ['patio', 'patioseating', 'sectional', 'trending', 'Rope-Weave Outdoor Sectional', 'Atelier Commons', 2490, 'Trending', 4.7, 1820, 'rope weave outdoor sectional teak'],
  ['patio', 'patioseating', 'sectional', 'value', 'Wicker Patio Sectional Set', 'Hearth Home', 799, 'Smart Buy', 4.5, 12840, 'wicker patio sectional set'],
  ['patio', 'patioseating', 'lounge', 'trending', 'Teak Chaise Lounges (Pair)', 'Nordhaus', 1190, 'Best Seller', 4.7, 2210, 'teak chaise lounge pair'],
  ['patio', 'patioseating', 'lounge', 'value', 'Adjustable Patio Loungers (Pair)', 'Hearth Home', 299, 'Smart Buy', 4.5, 18020, 'adjustable patio chaise lounge set of 2'],
  ['patio', 'patioseating', 'dining', 'trending', 'Teak Outdoor Dining Set for 6', 'Nordhaus', 2190, 'Trending', 4.6, 1430, 'teak outdoor dining set 6'],
  ['patio', 'patioseating', 'dining', 'value', 'Aluminium Patio Dining Set for 6', 'Hearth Home', 699, 'Smart Buy', 4.4, 6210, 'aluminum patio dining set 6'],
  ['patio', 'umbrella', 'base', 'trending', 'Cantilever Offset Umbrella with Base', 'Shade Co.', 449, 'Best Seller', 4.6, 9020, 'cantilever offset patio umbrella with base'],
  ['patio', 'umbrella', 'base', 'value', 'Market Patio Umbrella 2.7 m', 'Hearth Home', 89, 'Smart Buy', 4.5, 41020, 'market patio umbrella 9 ft'],
  ['patio', 'firepit', 'base', 'trending', 'Smokeless Fire Pit', 'Solo Stove', 399, '#1 Viral', 4.8, 31020, 'smokeless fire pit'],
  ['patio', 'firepit', 'base', 'value', 'Propane Fire Pit Table', 'Hearth Home', 249, 'Smart Buy', 4.4, 8230, 'propane fire pit table'],
  ['patio', 'pergola', 'base', 'trending', 'Aluminium Louvered Pergola', 'Shade Co.', 2890, 'Trending', 4.6, 820, 'louvered pergola aluminum'],
  ['patio', 'pergola', 'base', 'value', 'Wood Pergola Kit', 'Hearth Home', 1190, 'Smart Buy', 4.4, 1210, 'wood pergola kit'],
  ['patio', 'planters', 'base', 'trending', 'Tall Fibreglass Planters with Flowering Shrubs', 'Verdant & Co.', 390, 'Trending', 4.7, 2310, 'tall planters flowering shrubs hydrangea'],
  ['patio', 'planters', 'base', 'value', 'Self-Watering Planters + Seasonal Flowers', 'Hearth Home', 99, 'Smart Buy', 4.6, 12020, 'self watering planters flowers'],
  ['patio', 'stringlights', 'base', 'trending', 'Smart RGBW Outdoor String Lights', 'Aura Systems', 129, 'Trending', 4.6, 8020, 'smart outdoor string lights'],
  ['patio', 'stringlights', 'base', 'value', 'Outdoor Edison String Lights 15 m', 'Hearth Home', 35, 'Smart Buy', 4.7, 98020, 'outdoor edison string lights'],
  ['patio', 'outdoorrug', 'base', 'trending', 'Washable Outdoor Rug', 'Ruggable', 229, 'Trending', 4.6, 6020, 'washable outdoor rug'],
  ['patio', 'outdoorrug', 'base', 'value', 'Reversible Outdoor Plastic Rug', 'Hearth Home', 45, 'Smart Buy', 4.5, 28020, 'reversible outdoor rug'],
  ['balcony', 'balseating', 'bistro', 'trending', 'Folding Bistro Set — Metal', 'Fermob', 690, '#1 Viral', 4.8, 1210, 'folding metal bistro set'],
  ['balcony', 'balseating', 'bistro', 'value', '3-Piece Bistro Set', 'Hearth Home', 129, 'Smart Buy', 4.5, 22040, '3 piece bistro set'],
  ['balcony', 'balseating', 'loveseat', 'trending', 'Rope Outdoor Loveseat', 'Atelier Commons', 790, 'Trending', 4.6, 930, 'rope outdoor loveseat'],
  ['balcony', 'balseating', 'loveseat', 'value', 'Wicker Balcony Loveseat Set', 'Hearth Home', 249, 'Smart Buy', 4.5, 9020, 'wicker balcony loveseat set'],
  ['balcony', 'balseating', 'swing', 'trending', 'Rattan Egg Swing Chair with Stand', 'Verdant & Co.', 399, 'Best Seller', 4.6, 7020, 'egg swing chair with stand'],
  ['balcony', 'balseating', 'swing', 'value', 'Hammock Chair with Stand', 'Hearth Home', 129, 'Smart Buy', 4.4, 6010, 'hammock chair with stand'],
  ['balcony', 'railplanters', 'base', 'trending', 'Railing Planter Boxes with Petunias & Geraniums', 'Verdant & Co.', 120, 'Trending', 4.6, 4020, 'railing planter box flowers'],
  ['balcony', 'railplanters', 'base', 'value', 'Railing Planters (3) + Seeds', 'Hearth Home', 39, 'Smart Buy', 4.5, 15020, 'railing planters set of 3'],
  ['balcony', 'oxygenplants', 'base', 'trending', 'Air-Purifying Plant Set in Ceramic Pots', 'Verdant & Co.', 119, 'Best Seller', 4.7, 9020, 'air purifying plants set'],
  ['balcony', 'oxygenplants', 'base', 'value', 'Snake Plant + Pothos Starter Pair', 'Hearth Home', 35, 'Smart Buy', 4.6, 40210, 'snake plant pothos'],
  ['balcony', 'stringlights', 'base', 'trending', 'Solar Globe String Lights', 'Aura Systems', 49, 'Trending', 4.6, 22010, 'solar globe string lights'],
  ['balcony', 'stringlights', 'base', 'value', 'Fairy String Lights 10 m', 'Hearth Home', 15, 'Smart Buy', 4.6, 81020, 'fairy string lights outdoor'],
  ['balcony', 'outdoorrug', 'base', 'trending', 'Washable Outdoor Rug 2 × 1.4 m', 'Ruggable', 149, 'Trending', 4.6, 4020, 'washable outdoor rug small'],
  ['balcony', 'outdoorrug', 'base', 'value', 'Balcony Interlocking Deck Tiles (10)', 'Hearth Home', 59, 'Smart Buy', 4.5, 19020, 'interlocking deck tiles'],
  ['balcony', 'lantern', 'base', 'trending', 'Metal Floor Lanterns (2)', 'Lumière Maison', 89, 'Trending', 4.7, 5020, 'outdoor floor lantern set'],
  ['balcony', 'lantern', 'base', 'value', 'Solar Lanterns (2)', 'Hearth Home', 29, 'Smart Buy', 4.5, 14020, 'solar lantern outdoor'],
  // ——— ESSENTIAL (owner, Dec 16, 2026: the cheapest everyday version of each piece, so a small budget still gets a whole room) ———
  ...[
    ['living', 'sofa', 'classic', 'Fabric 3-Seater Sofa — Basic, No Recliner', 199, 4.0, 6120, '3 seater fabric sofa'],
    ['living', 'coffeetable', 'travertine', 'Engineered-Wood Block Coffee Table', 59, 4.0, 8120, 'engineered wood coffee table'],
    ['living', 'coffeetable', 'sculptural', 'Glass-Top Coffee Table, Metal Base', 55, 4.0, 5230, 'glass top coffee table metal'],
    ['living', 'coffeetable', 'pedestal', 'Round Coffee Table, Marble-Look Laminate', 49, 3.9, 3110, 'round coffee table marble finish'],
    ['living', 'coffeetable', 'nesting', 'Round Nesting Tables (2), Engineered Wood', 45, 4.0, 4410, 'nesting coffee table set'],
    ['living', 'accentchair', 'base', 'Fabric Accent Chair, Wooden Legs', 79, 4.0, 3920, 'fabric accent chair'],
    ['living', 'console', 'base', 'Engineered-Wood TV Unit', 59, 4.1, 21020, 'tv unit engineered wood'],
    ['living', 'tv', 'base', '43" 4K Smart LED TV', 229, 4.2, 98020, '43 inch 4k smart led tv'],
    ['living', 'tvlight', 'base', 'USB LED TV Backlight Strip', 12, 4.0, 40210, 'usb led strip tv backlight'],
    ['living', 'cove', 'base', 'Warm-White LED Strip 5 m', 15, 4.0, 52010, 'warm white led strip 5m'],
    ['living', 'floorlamp', 'base', 'Fabric-Shade Floor Lamp', 35, 4.0, 9020, 'floor lamp fabric shade'],
    ['living', 'rug', 'base', 'Printed Polyester Rug 5 × 7 ft', 35, 3.9, 12010, 'polyester carpet 5x7'],
    ['living', 'art', 'base', 'Canvas Wall Print (Unframed)', 15, 4.0, 7020, 'canvas wall painting'],
    ['living', 'sidetable', 'base', 'Round Metal Side Table', 22, 4.0, 6020, 'round metal side table'],
    ['living', 'plant', 'base', 'Artificial Areca Palm 4 ft', 25, 4.0, 5020, 'artificial areca palm plant'],
    ['living', 'pouf', 'base', 'Cotton Round Pouf', 22, 4.0, 3020, 'round pouf ottoman'],
    ['bedroom', 'bed', 'platform', 'Engineered-Wood Bed, Queen', 199, 4.0, 7020, 'engineered wood bed queen'],
    ['bedroom', 'bed', 'upholstered', 'Fabric Headboard Bed, Queen', 239, 4.0, 4120, 'upholstered bed queen fabric headboard'],
    ['bedroom', 'bed', 'canopy', 'Metal Canopy Bed, Queen', 219, 3.9, 2120, 'metal canopy bed queen'],
    ['bedroom', 'bed', 'wingback', 'Curved Headboard Fabric Bed, Queen', 259, 4.0, 1820, 'curved headboard bed queen'],
    ['bedroom', 'bedding', 'set', 'Cotton Bedsheet + Comforter Set', 29, 4.1, 30120, 'cotton bedsheet comforter set queen'],
    ['bedroom', 'nightstand', 'floating', 'Wall Shelf Bedside Tables (Pair)', 35, 4.0, 6120, 'wall mounted bedside shelf'],
    ['bedroom', 'nightstand', 'stone', 'Round Bedside Tables (Pair)', 49, 3.9, 2120, 'round bedside table'],
    ['bedroom', 'nightstand', 'sconce', 'Engineered-Wood Bedside Tables (Pair)', 45, 4.0, 8120, 'bedside table engineered wood'],
    ['bedroom', 'lighting', 'floating', 'Glass Globe Table Lamps (Pair)', 29, 4.0, 6120, 'glass globe table lamp'],
    ['bedroom', 'lighting', 'stone', 'Mushroom Table Lamps (Pair)', 32, 4.0, 4120, 'mushroom table lamp'],
    ['bedroom', 'lighting', 'sconce', 'Wall Lamps (Pair)', 25, 4.0, 5120, 'wall lamp bedroom'],
    ['bedroom', 'console', 'base', 'Engineered-Wood Chest of Drawers', 129, 3.9, 3120, 'chest of drawers engineered wood'],
    ['bedroom', 'mirror', 'round', 'Round Wall Mirror 60 cm', 25, 4.0, 9120, 'round wall mirror'],
    ['bedroom', 'floorlamp', 'base', 'Arc Floor Lamp — Basic', 49, 3.9, 2120, 'arc floor lamp'],
    ['bedroom', 'nookdesk', 'base', 'Engineered-Wood Study Table', 49, 4.0, 12020, 'study table engineered wood'],
    ['bedroom', 'nookchair', 'base', 'Fabric Side Chair', 39, 4.0, 3020, 'fabric side chair'],
    ['bedroom', 'nookmirror', 'base', 'Arched Wall Mirror — Basic', 29, 4.0, 4020, 'arch wall mirror'],
    ['bedroom', 'rug', 'base', 'Printed Polyester Rug 5 × 7 ft', 35, 3.9, 12010, 'polyester carpet 5x7'],
    ['bedroom', 'accentchair', 'base', 'Fabric Accent Chair, Wooden Legs', 79, 4.0, 3920, 'fabric accent chair'],
    ['bedroom', 'art', 'base', 'Canvas Wall Print (Unframed)', 15, 4.0, 7020, 'canvas wall painting'],
    ['bedroom', 'bench', 'base', 'Fabric Bench Ottoman', 45, 4.0, 2020, 'fabric bench ottoman'],
    ['office', 'desk', 'cantilever', 'Wall-Mounted Folding Desk', 39, 4.0, 6020, 'wall mounted folding desk'],
    ['office', 'desk', 'monolith', 'Engineered-Wood Office Desk', 89, 4.0, 7020, 'office desk engineered wood'],
    ['office', 'desk', 'standing', 'Manual Height-Adjustable Desk', 139, 3.9, 2020, 'height adjustable desk'],
    ['office', 'display', 'ultrawide', '29" Ultrawide IPS Monitor', 189, 4.2, 9020, '29 inch ultrawide monitor'],
    ['office', 'display', 'dual-h', '24" FHD IPS Monitor', 99, 4.3, 50120, '24 inch fhd ips monitor'],
    ['office', 'display', 'dual-v', '22" FHD Monitor', 79, 4.2, 30120, '22 inch fhd monitor'],
    ['office', 'display', 'arm', 'Single Monitor Desk Mount', 22, 4.0, 8020, 'monitor arm desk mount'],
    ['office', 'display', 'laptop', 'Everyday 15.6" Laptop', 399, 4.0, 20120, '15.6 inch laptop'],
    ['office', 'display', 'dock', 'Adjustable Laptop Stand', 15, 4.2, 60020, 'laptop stand adjustable'],
    ['office', 'peripherals', 'keyboard', 'Wireless Keyboard + Mouse Combo', 15, 4.1, 90020, 'wireless keyboard mouse combo'],
    ['office', 'chair', 'leather', 'Faux-Leather Office Chair — Basic', 79, 3.9, 9020, 'office chair leatherette'],
    ['office', 'chair', 'mesh', 'Basic Mesh Office Chair', 55, 4.0, 30120, 'mesh office chair'],
    ['office', 'credenza', 'base', 'Engineered-Wood Sideboard', 79, 3.9, 2020, 'sideboard engineered wood'],
    ['office', 'bookshelf', 'base', '4-Tier Bookshelf', 39, 4.0, 15020, '4 tier bookshelf'],
    ['office', 'desklamp', 'base', 'LED Desk Lamp', 12, 4.1, 30120, 'led desk lamp'],
    ['office', 'cove', 'base', 'Warm-White LED Strip 5 m', 15, 4.0, 52010, 'warm white led strip 5m'],
    ['office', 'slats', 'base', 'PVC Fluted Wall Panels (4)', 59, 3.9, 3020, 'pvc fluted wall panel'],
    ['office', 'rug', 'base', 'Printed Polyester Rug 5 × 7 ft', 35, 3.9, 12010, 'polyester carpet 5x7'],
    ['office', 'accentchair', 'base', 'Fabric Accent Chair, Wooden Legs', 79, 4.0, 3920, 'fabric accent chair'],
    ['office', 'plant', 'base', 'Artificial Areca Palm 4 ft', 25, 4.0, 5020, 'artificial areca palm plant'],
    ['kitchen', 'cabinets', 'flat', 'Basic Modular Kitchen Cabinets (PVC) + Laminate Top', 990, 3.9, 820, 'modular kitchen cabinet pvc'],
    ['kitchen', 'cabinets', 'shaker', 'Basic Shaker-Style Kitchen Cabinets (PVC)', 1090, 3.9, 620, 'kitchen cabinet shaker pvc'],
    ['kitchen', 'cabinets', 'fluted', 'Fluted Laminate Door Wrap Kit', 490, 3.8, 420, 'fluted laminate sheet'],
    ['kitchen', 'upper', 'cabinets', 'PVC Wall Cabinets', 349, 3.9, 920, 'kitchen wall cabinet pvc'],
    ['kitchen', 'upper', 'shelves', 'Metal Wall Shelves (4)', 35, 4.0, 9020, 'kitchen wall shelf'],
    ['kitchen', 'upper', 'glass', 'Glass-Door Wall Cabinets — Basic', 399, 3.9, 520, 'glass door wall cabinet'],
    ['kitchen', 'island', 'waterfall', 'Kitchen Island Trolley with Top', 299, 3.9, 1020, 'kitchen island trolley'],
    ['kitchen', 'island', 'butcher', 'Rolling Kitchen Trolley', 99, 4.0, 6020, 'kitchen trolley with wheels'],
    ['kitchen', 'island', 'table', '4-Seater Dining Table Set, Engineered Wood', 199, 4.0, 4020, '4 seater dining table set'],
    ['kitchen', 'stools', 'base', 'Metal Bar Stools (3)', 89, 3.9, 3020, 'metal bar stool'],
    ['kitchen', 'pendants', 'base', 'Metal Dome Pendants (3) — Basic', 49, 4.0, 4020, 'pendant light metal'],
    ['kitchen', 'fridge', 'base', 'Double-Door Refrigerator 250 L', 349, 4.2, 40210, 'double door refrigerator 250 litre'],
    ['kitchen', 'range', 'base', '4-Burner Gas Stove + Kitchen Chimney', 229, 4.1, 30120, 'gas stove 4 burner chimney'],
    ['kitchen', 'sink', 'base', 'Stainless Sink + Faucet', 69, 4.0, 9020, 'kitchen sink stainless with tap'],
    ['kitchen', 'espresso', 'base', 'Drip Coffee Maker', 39, 4.0, 12020, 'drip coffee maker'],
    ['kitchen', 'mixer', 'base', 'Hand Mixer with Bowl Stand', 35, 4.0, 15020, 'hand mixer with stand'],
    ['kitchen', 'tv', 'kitchen', '8" Smart Display', 69, 4.2, 60120, '8 inch smart display'],
    ['kitchen', 'runner', 'base', 'PVC Kitchen Mat', 12, 4.0, 20120, 'kitchen floor mat'],
    ['kids', 'kidsbed', 'bunk', 'Metal Bunk Bed — Basic', 149, 3.9, 2020, 'metal bunk bed'],
    ['kids', 'kidsbed', 'house', 'Engineered-Wood House Bed, Single', 129, 3.9, 1020, 'house bed single'],
    ['kids', 'kidsbed', 'captain', 'Single Bed with Storage', 149, 4.0, 3020, 'single bed with storage'],
    ['kids', 'kidsdesk', 'base', 'Kids Study Table + Chair Set', 45, 4.0, 9020, 'kids study table chair set'],
    ['kids', 'toystorage', 'base', 'Fabric Toy Organiser Rack', 35, 4.0, 8020, 'toy storage organiser'],
    ['patio', 'patioseating', 'sectional', 'Plastic-Rattan Outdoor Sofa Set', 349, 3.9, 1020, 'outdoor sofa set rattan'],
    ['patio', 'patioseating', 'lounge', 'Folding Outdoor Loungers (Pair)', 129, 3.9, 2020, 'folding lounger'],
    ['patio', 'patioseating', 'dining', 'Plastic Outdoor Dining Set for 6', 249, 3.9, 1020, 'outdoor dining set plastic'],
    ['patio', 'umbrella', 'base', 'Garden Umbrella 2 m', 45, 3.9, 3020, 'garden umbrella'],
    ['patio', 'firepit', 'base', 'Charcoal Fire Pit Bowl', 69, 3.9, 2020, 'fire pit bowl'],
    ['patio', 'pergola', 'base', '3 × 3 m Metal Gazebo', 399, 3.8, 1020, 'metal gazebo 3x3'],
    ['patio', 'planters', 'base', 'Plastic Planters + Flower Seeds', 35, 4.0, 9020, 'plastic planter pots set'],
    ['patio', 'outdoorrug', 'base', 'Artificial Grass Mat', 29, 4.0, 12020, 'artificial grass mat'],
    ['balcony', 'balseating', 'bistro', 'Plastic Bistro Set (Table + 2 Chairs)', 59, 3.9, 4020, 'plastic chair table set'],
    ['balcony', 'balseating', 'loveseat', 'Plastic-Rattan Balcony Sofa Set', 119, 3.9, 2020, 'balcony sofa set'],
    ['balcony', 'balseating', 'swing', 'Hanging Swing Chair with Stand — Basic', 89, 3.9, 3020, 'swing chair with stand'],
  ].map(([room, slot, variant, name, price, rating, reviews, q]) => [room, slot, variant, 'essential', name, 'Everyday Home', price, 'Budget Pick', rating, reviews, q]),
]

/** Where a dropped-in piece goes: on a furniture top, hung on a wall, on a seat, against a wall, or on the floor. */
const SURFACE_SHAPES = { flower: ['orchid', 'tulips', 'peony'], vase: ['bud', 'bubble', 'stems'], plant: ['cactus', 'trailing', 'bonsai'], tech: ['speaker', 'bookspeakers', 'turntable', 'smartdisplay', 'projector'] }
const FLOOR_GADGETS = ['tower', 'robotvac', 'fan', 'karaoke', 'piano']
function placeKind(cat, shape) {
  if (cat === 'appliance') return shape === 'minifridge' ? 'wall' : 'surface'
  if (cat === 'gadget') return FLOOR_GADGETS.includes(shape) ? 'floor' : 'surface'
  if (cat === 'tv' && (shape === 'wall' || shape === 'cinema')) return 'hang'
  if (['books', 'candle', 'tray', 'bowl', 'sculpture', 'tablelamp', 'globe', 'frame'].includes(cat) || SURFACE_SHAPES[cat]?.includes(shape)) return 'surface'
  if (['wallart', 'clock', 'wallmirror', 'wallshelf', 'curtain'].includes(cat)) return 'hang'
  if (['pillow', 'throw'].includes(cat)) return 'seat'
  if (['mirror', 'shelf', 'cabinet', 'bookcase', 'cube'].includes(cat)) return 'wall'
  return 'floor'
}
const PLACE_NOTE = {
  surface: 'Styled on a table or dresser top exactly as shown in the 3D room.',
  hang: 'Wall-hung at the height shown in the 3D room (crew brings anchors & level).',
  seat: 'Styled on the sofa or bed as shown in the 3D room.',
  wall: 'Free-standing against the wall as shown; anti-tip kit installed.',
  floor: 'Free-standing; placed where shown in the 3D room.',
}

/** Free-standing "Catalog Finds": dropped into the room as procedural models. dims = [w, h, d] metres. */
const CATALOG_FINDS = [
  ['find.ottoman', 'Bouclé Pouf Ottoman', 'Atelier Commons', 189, '#1 Viral', 4.8, 9320, 'ottoman', '#e9e1d3', [0.55, 0.42, 0.55], 'Ottomans & Benches'],
  ['find.lounge', 'Mid-Century Lounge Chair & Ottoman (Eames-inspired)', 'Atelier Commons', 1290, "Editor's Pick", 4.7, 3410, 'chair', '#3a2418', [0.84, 0.84, 0.84], 'Chairs'],
  ['find.tubular', 'Tubular Steel Leather Armchair', 'Nordhaus', 449, 'Trending', 4.6, 2040, 'chair', '#2a2522', [0.78, 0.73, 0.68], 'Chairs'],
  ['find.loveseat', 'Bouclé Modular Loveseat (2-seat)', 'Hearth Home', 1190, 'Trending', 4.6, 3920, 'sofa', '#e6ddcf', [1.7, 0.72, 0.95], 'Sofas'],
  ['find.bench', 'Upholstered Storage Bench — Bouclé', 'Hearth Home', 329, 'Best Seller', 4.6, 8810, 'bench', '#ddd3c4', [1.3, 0.46, 0.42], 'Ottomans & Benches'],
  ['find.stool', 'Sculptural Oak Accent Stool', 'Nordhaus', 159, 'Trending', 4.7, 2650, 'stool', '#b48a5e', [0.38, 0.45, 0.38], 'Tables & Desks'],
  ['find.tulip', 'Marble Tulip-Style Side Table', 'Atelier Commons', 349, 'Trending', 4.7, 5210, 'sidetable', '#ece7df', [0.5, 0.52, 0.5], 'Tables & Desks'],
  ['find.glassblock', 'Glass Block Side Table', 'Atelier Commons', 189, '#1 Viral', 4.7, 6120, 'sidetable', '#cfe3e6', [0.42, 0.45, 0.42], 'Tables & Desks'],
  ['find.walnutdesk', 'Walnut Writing Desk 48"', 'Nordhaus', 399, 'Trending', 4.7, 4210, 'desk', '#5a3a24', [1.22, 0.76, 0.6], 'Tables & Desks'],
  ['find.mushroomlamp', 'Mushroom Floor Lamp — Opal Glass', 'Lumière Maison', 249, '#1 Viral', 4.8, 7410, 'lamp', '#efe7da', [0.42, 1.55, 0.42], 'Lighting'],
  ['find.cornerlamp', 'RGB Corner Floor Lamp (smart)', 'Aura Systems', 99, '#1 Viral', 4.6, 54020, 'lamp', '#20242b', [0.25, 1.5, 0.25], 'Lighting'],
  ['find.floormirror', 'Arched Floor Mirror 180 cm', 'Lumière Maison', 299, '#1 Viral', 4.8, 18870, 'mirror', '#b8925a', [0.8, 1.8, 0.05], 'Wall Decor'],
  ['find.bird', 'Bird of Paradise 5 ft in Ceramic Pot', 'Verdant & Co.', 199, 'Trending', 4.6, 6620, 'plant', '#6f8f6a', [0.7, 1.5, 0.7], 'Plants'],
  ['find.vase', 'Ribbed Ceramic Floor Vase', 'Kiln & Co.', 129, "Editor's Pick", 4.7, 3080, 'vase', '#d9cfc1', [0.32, 0.7, 0.32], 'Decor'],
  ['find.ladder', 'Oak Ladder Bookshelf', 'Nordhaus', 199, 'Best Seller', 4.6, 12010, 'shelf', '#c09a6b', [0.65, 1.8, 0.38], 'Storage'],
  ['find.sideboard', 'Cane-Front Sideboard', 'Nordhaus', 690, 'Trending', 4.7, 2310, 'cabinet', '#a07a52', [1.4, 0.75, 0.42], 'Storage'],
]

const SLOT_META = {
  bed: ['Beds & Bedding', 'bed frame king platform canopy upholstered', 'bed'],
  bedding: ['Beds & Bedding', 'bedding duvet linen sheets pillows'],
  nightstand: ['Tables & Desks', 'nightstand bedside table side table', 'sidetable'],
  lighting: ['Lighting', 'table lamp lamp lighting sconce mushroom'],
  console: ['Storage', 'dresser console media tv stand drawers storage', 'cabinet'],
  mirror: ['Wall Decor', 'mirror wall mirror', 'mirror'],
  floorlamp: ['Lighting', 'floor lamp arc lamp lantern lighting', 'lamp'],
  cove: ['Lighting', 'led strip smart lighting cove light bar'],
  nookdesk: ['Tables & Desks', 'desk writing desk vanity', 'desk'],
  nookchair: ['Chairs', 'chair desk chair dining chair', 'chair'],
  nookmirror: ['Wall Decor', 'mirror arched mirror vanity', 'mirror'],
  nooklaptop: ['Electronics', 'laptop computer tech'],
  rug: ['Textiles & Rugs', 'rug carpet area rug wool', 'rug'],
  accentchair: ['Chairs', 'lounge chair accent chair armchair boucle', 'chair'],
  art: ['Wall Decor', 'wall art canvas print painting'],
  desk: ['Tables & Desks', 'desk standing desk office desk walnut', 'desk'],
  display: ['Electronics', 'monitor display screen oled ultrawide tech'],
  peripherals: ['Electronics', 'keyboard mouse desk mat tech'],
  chair: ['Chairs', 'office chair ergonomic task chair', 'chair'],
  credenza: ['Storage', 'credenza sideboard storage cabinet', 'cabinet'],
  bookshelf: ['Storage', 'bookshelf shelving shelves bookcase', 'shelf'],
  desklamp: ['Lighting', 'desk lamp task light lighting', 'lamp'],
  slats: ['Wall Decor', 'acoustic panels slat wall'],
  coffee: ['Decor', 'mug planter plant decor coffee'],
  sofa: ['Sofas', 'sofa couch sectional modular', 'sofa'],
  coffeetable: ['Tables & Desks', 'coffee table travertine marble glass', 'table'],
  tv: ['Electronics', 'tv television oled smart tv', 'tv'],
  tvlight: ['Lighting', 'tv backlight led sync'],
  sidetable: ['Tables & Desks', 'side table end table', 'sidetable'],
  plant: ['Plants', 'plant tree olive fiddle leaf fig faux greenery', 'plant'],
  pouf: ['Ottomans & Benches', 'pouf ottoman footstool boucle', 'ottoman'],
  bench: ['Ottomans & Benches', 'bench end of bed bench upholstered', 'bench'],
  cabinets: ['Kitchen', 'kitchen cabinets base cabinets countertop quartz', 'cabinet'],
  upper: ['Kitchen', 'upper cabinets wall cabinets open shelves kitchen', 'shelf'],
  fridge: ['Kitchen', 'refrigerator fridge french door appliance'],
  range: ['Kitchen', 'range stove oven induction cooktop hood appliance'],
  sink: ['Kitchen', 'kitchen sink faucet'],
  island: ['Kitchen', 'kitchen island dining table breakfast bar', 'table'],
  stools: ['Chairs', 'counter stools bar stools kitchen', 'chair'],
  pendants: ['Lighting', 'pendant lights kitchen island lighting'],
  espresso: ['Kitchen', 'espresso machine coffee maker appliance'],
  mixer: ['Kitchen', 'stand mixer appliance baking'],
  runner: ['Textiles & Rugs', 'kitchen runner rug mat', 'rug'],
  herbs: ['Plants', 'herb planter indoor garden'],
  kidsbed: ['Kids', 'kids bed bunk bed twin house bed montessori', 'bed'],
  kidsbedding: ['Kids', 'kids bedding quilt sheets twin'],
  kidsdesk: ['Kids', 'kids desk study desk homework', 'desk'],
  kidschair: ['Kids', 'kids chair desk chair', 'chair'],
  toystorage: ['Kids', 'toy storage organiser cube bins', 'cube'],
  tent: ['Kids', 'play tent teepee kids'],
  bookledge: ['Kids', 'book ledge nursery shelves kids books'],
  beanbag: ['Kids', 'bean bag kids chair', 'chair'],
  nightlight: ['Kids', 'night light kids sound machine lighting'],
  patioseating: ['Outdoor', 'outdoor sectional patio furniture lounger dining set teak', 'sofa'],
  balseating: ['Outdoor', 'balcony furniture bistro set loveseat egg chair', 'chair'],
  umbrella: ['Outdoor', 'patio umbrella cantilever shade'],
  firepit: ['Outdoor', 'fire pit outdoor heater'],
  pergola: ['Outdoor', 'pergola shade structure'],
  planters: ['Flowers', 'flowers planters hydrangea roses lavender luxury garden'],
  railplanters: ['Flowers', 'railing planter flower box petunia geranium'],
  oxygenplants: ['Plants', 'oxygen plants air purifying snake plant areca peace lily', 'plant'],
  stringlights: ['Lighting', 'string lights outdoor fairy lights'],
  outdoorrug: ['Textiles & Rugs', 'outdoor rug', 'rug'],
  lantern: ['Outdoor', 'lantern outdoor candle'],
}

const DIMS = {
  'bedroom.bed': 'King · 203 × 226 × 110 cm', 'bedroom.bedding': 'King · 6-piece', 'bedroom.nightstand': '50 × 55 × 40 cm (each)', 'bedroom.lighting': 'Ø 25 × 34 cm (each)',
  'bedroom.console': '160 × 82 × 48 cm', 'bedroom.mirror': 'Ø 90 cm', 'bedroom.floorlamp': 'H 195 cm · 110 cm reach', 'bedroom.cove': '10 m kit',
  'bedroom.nookdesk': '110 × 75 × 50 cm', 'bedroom.nookchair': '48 × 82 × 52 cm', 'bedroom.nookmirror': '70 × 110 cm', 'bedroom.nooklaptop': '14" · 1.4 kg',
  'bedroom.rug': '274 × 366 cm', 'bedroom.accentchair': '78 × 76 × 80 cm', 'bedroom.art': '150 × 95 cm',
  'office.desk': '190 × 76 × 80 cm', 'office.display.ultrawide': '34–45" · 1800R', 'office.display.dual-h': '27" · 61 × 36 cm', 'office.display.dual-v': '27" portrait',
  'office.display.arm': 'Up to 32" per arm', 'office.display.laptop': '14–16"', 'office.display.dock': 'TB4 · 11 ports', 'office.peripherals.keyboard': '75% · 33 × 13 cm',
  'office.peripherals.mouse': '12.6 × 8.4 cm', 'office.peripherals.mat': '90 × 40 cm', 'office.chair': '68 × 120 × 68 cm', 'office.credenza': '180 × 70 × 45 cm',
  'office.bookshelf': '140 × 222 × 36 cm', 'office.desklamp': 'Reach 80 cm', 'office.cove': '10 m kit', 'office.slats': '60 × 240 cm (each)', 'office.coffee.mug': '350 ml',
  'office.coffee.planter': 'Ø 12 cm', 'office.rug': '244 × 305 cm',
  'living.sofa.modular': '3 × 90 cm · H 70 cm', 'living.sofa.sectional': '290 × 210 cm · H 82 cm', 'living.sofa.curved': '280 × 105 cm · H 78 cm',
  'living.coffeetable.travertine': '125 × 72 × 34 cm', 'living.coffeetable.sculptural': '128 × 93 × 40 cm', 'living.coffeetable.pedestal': 'Ø 110 × 36 cm',
  'living.accentchair': '78 × 76 × 80 cm', 'living.console': '210 × 45 × 35 cm', 'living.tv': '77" · 172 × 99 cm', 'living.tvlight': 'For 55–85" TVs',
  'living.floorlamp': 'Ø 45 × 170 cm', 'living.rug': '274 × 366 cm', 'living.art': '160 × 100 cm', 'living.cove': '10 m kit', 'living.sidetable': 'Ø 40 × 50 cm', 'living.plant': 'H 180 cm',
  'living.sofa.cloud': '300 × 112 cm · H 74 cm', 'living.sofa.classic': '200 × 85 cm · H 84 cm', 'living.coffeetable.nesting': 'Ø 95 × 38 cm + Ø 60 × 30 cm', 'living.pouf': 'Ø 58 × 41 cm',
  'kitchen.cabinets': '420 × 90 × 62 cm run', 'kitchen.upper.cabinets': '2 runs · H 75 × D 34 cm', 'kitchen.upper.shelves': '4 shelves · D 28 cm', 'kitchen.upper.glass': '2 runs · H 75 × D 34 cm',
  'kitchen.island.waterfall': '220 × 95 × 92 cm', 'kitchen.island.butcher': '220 × 95 × 92 cm', 'kitchen.island.table': 'Ø 115 × 75 cm + 4 chairs', 'kitchen.stools': 'Seat H 65 cm (counter)',
  'kitchen.fridge': '91 × 178 × 72 cm · 22 cu ft', 'kitchen.range': '76 × 91 × 66 cm', 'kitchen.sink': '81 × 48 cm bowl', 'kitchen.espresso': '33 × 40 × 31 cm', 'kitchen.mixer': '5 qt · 36 × 22 × 35 cm',
  'kitchen.runner': '250 × 75 cm', 'kitchen.tv.kitchen': '43" · 97 × 57 cm', 'kitchen.pendants': 'Ø 34 cm (each)', 'kitchen.herbs': '42 × 14 × 11 cm', 'kitchen.cove': '10 m kit',
  'kids.kidsbed.bunk': 'Twin · 206 × 106 × 175 cm', 'kids.kidsbed.house': 'Twin · 206 × 106 × 185 cm', 'kids.kidsbed.captain': 'Twin · 206 × 106 × 95 cm', 'kids.kidsbedding': 'Twin · 4-piece',
  'kids.kidsdesk': '100 × 62 × 55 cm', 'kids.kidschair': 'Seat H 35 cm', 'kids.toystorage': '110 × 78 × 33 cm', 'kids.tent': '120 × 120 × 165 cm', 'kids.bookledge': '90 cm (each)',
  'patio.patioseating.sectional': '230 + 160 cm L · H 72 cm', 'patio.patioseating.lounge': '70 × 195 cm (each)', 'patio.patioseating.dining': '200 × 95 cm + 6 chairs', 'patio.umbrella': 'Canopy Ø 300 cm',
  'patio.firepit': 'Ø 95 × 38 cm', 'patio.pergola': '380 × 320 × 270 cm', 'patio.stringlights': '15 m · 24 bulbs', 'patio.outdoorrug': '300 × 220 cm',
  'balcony.balseating.bistro': 'Table Ø 64 cm + 2 chairs', 'balcony.balseating.loveseat': '160 × 82 cm', 'balcony.balseating.swing': '95 × 195 × 85 cm', 'balcony.railplanters': '100 × 30 cm (each)',
  'balcony.oxygenplants': 'H 90–170 cm', 'balcony.stringlights': '10 m', 'balcony.outdoorrug': '200 × 140 cm', 'balcony.lantern': 'H 45 + 65 cm',
  'kids.beanbag': 'Ø 85 cm', 'kids.nightlight': '45 × 25 cm', 'kids.art': '2.2 m garland', 'kids.rug': 'Ø 210 cm',
  'bedroom.bed.wingback': 'King · 215 × 240 × 125 cm', 'bedroom.bench': '140 × 42 × 46 cm', 'office.accentchair': '78 × 76 × 80 cm', 'office.plant': 'H 180 cm',
}

const hashNum = (s) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}
const googleShopping = (q) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`

function finishProduct(p) {
  const q = p.q || p.name.replace(/[—"]/g, ' ').replace(/\s+/g, ' ').trim()
  const meta = SLOT_META[p.slot] || []
  return {
    ...p,
    q,
    group: p.group || meta[0] || 'Decor',
    cat3d: p.cat3d || meta[2] || null,
    keywords: `${p.name} ${p.brand} ${p.category || ''} ${p.group || ''} ${meta[1] || ''} ${p.keywordsExtra || ''} ${p.badge || ''} ${p.room || ''}`.toLowerCase(),
    dims: p.dims || DIMS[`${p.room}.${p.slot}.${p.variant}`] || DIMS[`${p.room}.${p.slot}`] || '',
    amazonAffiliateUrl: AFFILIATE_LINKS[p.id] || (EXACT_ASINS[p.id] || EXACT_ASINS[p.name] ? amazonProduct(EXACT_ASINS[p.id] || EXACT_ASINS[p.name]) : null),
    // links pasted by hand for this very product are exact
    amazonExact: !!(AFFILIATE_LINKS[p.id] || EXACT_ASINS[p.id] || EXACT_ASINS[p.name]),
    exact: !!(AFFILIATE_LINKS[p.id] || EXACT_ASINS[p.id] || EXACT_ASINS[p.name]),
    googleUrl: googleShopping(q),
  }
}

/** Signature (atelier) pieces: one per style, or one shared `all` row. */
const SIGNATURE = CATALOG_SOURCE.flatMap((row) => {
  const base = { room: row.room, slot: row.slot, variant: row.variant, category: row.category, placement: row.placement, isSponsored: !!row.sponsored, tier: 'signature' }
  const make = (id, [name, brand, price], styleTag, styles) => {
    const h = hashNum(id)
    return finishProduct({ ...base, id, name, brand, price, styleTag, styles, rating: Math.round((4.6 + h * 0.35) * 10) / 10, reviews: 40 + Math.round(h * 600), badge: row.sponsored ? null : h > 0.82 ? "Editor's Pick" : null, q: name })
  }
  if (row.all) return [make(`${row.room}.${row.slot}.${row.variant}`, row.all, 'Signature', STYLE_IDS)]
  return STYLE_IDS.map((s) => make(`${row.room}.${row.slot}.${row.variant}.${s}`, row[s], STYLE_BY_ID[s].name, [s]))
})
const SIG_ROW = Object.fromEntries(CATALOG_SOURCE.map((r) => [`${r.room}.${r.slot}.${r.variant}`, r]))

const ALTERNATE_PRODUCTS = ALTERNATES.map(([room, slot, variant, tier, name, brand, price, badge, rating, reviews, q]) => {
  const sig = SIG_ROW[`${room}.${slot}.${variant}`]
  return finishProduct({
    id: `${room}.${slot}.${variant}.~${tier}`, room, slot, variant, tier, name, brand, price, badge, rating, reviews, q,
    category: sig.category, placement: sig.placement, styleTag: tier === 'trending' ? 'Global Trending' : tier === 'essential' ? 'Everyday Essential' : 'Smart Buy', styles: STYLE_IDS, isSponsored: false,
  })
})

const FIND_ROWS = [
  ...CATALOG_FINDS.map(([id, name, brand, price, badge, rating, reviews, cat3d, color, size, group]) => ({ id, name, brand, price, badge, rating, reviews, cat3d, color, size, group })),
  ...FAMILY_FINDS,
]
const FIND_PRODUCTS = FIND_ROWS.map(({ kw, ...r }) =>
  finishProduct({ ...r, tier: 'find', category: r.group, styleTag: 'Catalog Find', styles: STYLE_IDS, placement: PLACE_NOTE[placeKind(r.cat3d, r.shape)], dims: `${Math.round(r.size[0] * 100)} × ${Math.round(r.size[2] * 100)} × ${Math.round(r.size[1] * 100)} cm`, keywordsExtra: kw || '' })
)

/** Every product in the app: signature + trending + value + catalog finds. */
export const GLOBAL_PRODUCT_CATALOG = [...SIGNATURE, ...ALTERNATE_PRODUCTS, ...FIND_PRODUCTS]
// one of these per room: placing a new one replaces the one already there (owner, Dec 22 2026)
// what goes away with a removed or replaced built-in piece: a TV's backlight, a bed's bedding. Without it the old piece stayed drawn
// in the 3D room (they share one group), next to the new one (Dec 24 2026)
const COMPANIONS = { tv: ['tvlight'], bed: ['bedding'], kidsbed: ['kidsbedding'], nookdesk: ['nooklaptop'] }
export const withCompanions = (slots) => [...new Set(slots.flatMap((s) => [s, ...(COMPANIONS[s] || [])]))]
const REPLACE_KINDS = new Set(['tv', 'bed', 'sofa', 'desk', 'rug', 'table'])
export const PRODUCT_CATALOG = GLOBAL_PRODUCT_CATALOG
const PRODUCT_INDEX = Object.fromEntries(GLOBAL_PRODUCT_CATALOG.map((p) => [p.id, p]))

/** A room type's defining piece -> a real catalogue product of the same 3D kind (name words first), else a plain room piece. */
/** A model's shape name -> the 3D kind that draws it (a 'wing' is a chair, a 'firepit' is outdoor, a 'soundbar' a gadget). */
const SHAPE_CAT = FIND_PRODUCTS.reduce((o, p) => (p.shape && !o[p.shape] ? { ...o, [p.shape]: p.cat3d } : o), {})
const GENERIC_CATS = new Set('riser bathtub bathvanity toilet crib treadmill washer pool sofa chair recliner ottoman bench stool table sidetable desk lamp tablelamp candle bookcase cube shelf cabinet basket wallshelf books vase sculpture tray bowl globe frame wallart wallmirror clock curtain pillow throw rug plant tech mirror bed flower outdoor tv gadget appliance'.split(' '))
/** The catalogue pieces that can stand in for a room type's piece, best match first. */
const piecePool = (x, used) => {
  const words = x.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3)
  // a room piece may name a 3D kind ('recliner') or a model shape ('wing', 'soundbar'); a layout may ask for a shape too
  const want = x.shape || (SHAPE_CAT[x.cat3d] ? x.cat3d : null)
  const cat = SHAPE_CAT[x.cat3d] && !GENERIC_CATS.has(x.cat3d) ? SHAPE_CAT[x.cat3d] : x.cat3d
  const same = FIND_PRODUCTS.filter((p) => p.cat3d === cat && !used.has(p.id))
  const shaped = want ? same.filter((p) => p.shape === want) : same
  const pool = shaped.length ? shaped : x.shape ? same : []
  const named = pool.find((p) => words.some((w) => p.name.toLowerCase().includes(w)))
  // a shape the catalogue doesn't have ("120-inch cinema screen") is not stood in for by any other piece of its kind (an easel
  // TV stand): it stays the room's own piece, priced like its kind so the budget still counts it
  const best = named || (shaped.length ? pool[0] : null)
  const prices = same.map((p) => p.price || 0).filter(Boolean).sort((a, b) => a - b)
  return { pool: best ? pool : [], best, want, cat, price: prices.length ? prices[prices.length >> 2] : 0 }
}
const roomPiece = (x, want, cat, price = 0) =>
  finishProduct({ id: `room.${x.cat3d}.${x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: x.name, brand: 'Étude Edit', price, tier: 'find', category: 'Room piece', group: 'Decor', cat3d: cat, shape: want || undefined, color: x.color, size: x.size, styleTag: 'Room piece', styles: STYLE_IDS, placement: PLACE_NOTE[placeKind(cat, want)] })
const pieceFor = (x, used) => {
  const { best, want, cat, price } = piecePool(x, used)
  if (best) {
    used.add(best.id)
    return best
  }
  return roomPiece(x, want, cat, price)
}
const roomTitle = (cfg, key = 'name') => cfg[cfg.room]?.label || ROOM_BY_ID[cfg.room][key]

/** "Search any room in the world": suggestions as you type; Enter always gives a room. */
function RoomFinder({ accent, onType, compact }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const hits = useMemo(() => (q.trim() ? searchRooms(q) : WORLD_ROOMS.slice(0, 8)), [q])
  const go = (t) => {
    setOpen(false)
    setQ('')
    onType(t)
  }
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) go(hits[0] || guessRoom(q))
        }}
        className={`flex items-center gap-3 border border-white/15 bg-black/30 backdrop-blur-md transition focus-within:border-white/45 ${compact ? 'rounded-full px-3 py-1' : 'h-full rounded-[24px] px-5 py-3'}`}
      >
        <span className={`font-serif italic text-white/45 ${compact ? 'text-[12px]' : 'text-[14px]'}`}>Any room</span>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          aria-label="Search any type of room"
          placeholder={compact ? 'Search rooms…' : 'Search any room: wine cellar, pooja room, home cinema…'}
          className={`min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/30 ${compact ? 'w-36 text-[12px]' : 'text-[15px]'}`}
        />
        {!compact && (
          <button type="submit" className="rounded-full px-4 py-1.5 text-[12.5px] font-semibold text-black" style={{ background: accent }}>
            Design it
          </button>
        )}
      </form>
      {open && (
        <div className={`absolute z-30 mt-2 max-h-[46vh] w-full min-w-[280px] overflow-y-auto rounded-[20px] border border-white/12 bg-[#0d0d0f]/95 p-1.5 shadow-2xl backdrop-blur-xl ${compact ? 'bottom-full right-0 mb-2 w-[320px]' : ''}`}>
          {!q.trim() && <div className="px-3 pb-1 pt-2 text-[10.5px] uppercase tracking-[0.2em] text-white/35">Rooms of the world · {WORLD_ROOMS.length}+</div>}
          {hits.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t)} className="flex w-full items-baseline justify-between gap-3 rounded-2xl px-3 py-2 text-left hover:bg-white/[0.07]">
              <span className="font-serif text-[15px] text-white">{t.name}</span>
              <span className="text-[11px] text-white/40">{t.extras.length} signature pieces · {ROOM_BY_ID[t.base].short}</span>
            </button>
          ))}
          {q.trim() && !hits.some((t) => t.name.toLowerCase() === q.trim().toLowerCase()) && (
            <button type="button" onClick={() => go(guessRoom(q))} className="flex w-full items-baseline justify-between gap-3 rounded-2xl px-3 py-2 text-left hover:bg-white/[0.07]">
              <span className="font-serif text-[15px] italic text-white/80">Design “{q.trim()}”</span>
              <span className="text-[11px] text-white/40">from our {ROOM_BY_ID[guessRoom(q).base].short}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// Owner, Dec 16, 2026: "even if you have a bad budget you should get the not-as-big couch, only a normal 3-seater, no recliner,
// lower quality, with a TV and as much decoration as fits your budget" — the 'essential' tier is the cheapest everyday version of
// a piece (every room), so a small budget keeps the TV and the decor instead of spending it all on one sofa.
const TIERS = ['signature', 'trending', 'value', 'essential']
const TIER_LABEL = { signature: 'Atelier', trending: 'Trending', value: 'Smart Buy', essential: 'Essential' }
const LADDER = { signature: ['signature'], trending: ['trending', 'signature'], value: ['value', 'trending', 'signature'], essential: ['essential', 'value', 'trending', 'signature'] }
function candidatesFor(room, style, slot, variant) {
  const sty = style === 'custom' ? 'organic' : style
  const list = [
    PRODUCT_INDEX[`${room}.${slot}.${variant}.${sty}`] || PRODUCT_INDEX[`${room}.${slot}.${variant}`],
    PRODUCT_INDEX[`${room}.${slot}.${variant}.~trending`],
    PRODUCT_INDEX[`${room}.${slot}.${variant}.~value`],
    PRODUCT_INDEX[`${room}.${slot}.${variant}.~essential`],
  ].filter(Boolean)
  return style === 'custom' ? list.map(paletteProduct) : list
}
function resolvePick(room, style, rc, slot, variant) {
  const c = candidatesFor(room, style, slot, variant)
  for (const t of LADDER[rc?.picks?.[slot] || 'signature']) {
    const p = c.find((x) => x.tier === t)
    if (p) return p
  }
  return c[0]
}

/** Floating-dock controls per room. `swaps` = pick one, `toggles` = on/off. */
export const DOCKS = {
  bedroom: [
    { tab: 'Bed & Bedding', swaps: [{ key: 'bed', options: [
      { id: 'platform', label: 'Low Platform', sub: 'Floating plinth base' },
      { id: 'upholstered', label: 'Upholstered', sub: 'Channel-tufted headboard' },
      { id: 'canopy', label: 'Canopy Frame', sub: 'Slim posts + sheers' },
      { id: 'wingback', label: 'Curved Wingback', sub: 'Cocoon wave headboard' },
    ] }], toggles: [{ key: 'bench', label: 'End-of-Bed Bench', sub: 'Upholstered, oak legs' }] },
    { tab: 'Nightstands & Lamps', swaps: [{ key: 'nightstand', options: [
      { id: 'floating', label: 'Floating Wood', sub: 'Opal orb lamps' },
      { id: 'stone', label: 'Sculptural Stone', sub: 'Mushroom lamps' },
      { id: 'sconce', label: 'Sconce Glow', sub: 'Wall-mounted light' },
    ] }] },
    { tab: 'Desk Nook & Light', toggles: [
      { key: 'nook', label: 'Writing Desk Nook', sub: 'Desk, arched mirror, laptop' },
      { key: 'cove', label: 'Ceiling Cove LED', sub: 'Accent wash on back wall' },
    ] },
    { tab: 'Rug, Chair & Art', toggles: [
      { key: 'rug', label: 'Area Rug', sub: 'Textured wool' },
      { key: 'chair', label: 'Lounge Chair', sub: 'With arc floor lamp' },
      { key: 'art', label: 'Wall Art', sub: 'Large minimalist canvas' },
    ] },
  ],
  office: [
    { tab: 'Desk Architecture', swaps: [{ key: 'desk', options: [
      { id: 'cantilever', label: 'Floating Cantilever', sub: 'Waterfall + underglow' },
      { id: 'monolith', label: 'Monolithic Slab', sub: 'Solid stone pedestals' },
      { id: 'standing', label: 'Standing Desk', sub: 'Wood top, lift frame' },
    ] }] },
    { tab: 'Tech & Displays', swaps: [{ key: 'display', options: [
      { id: 'ultrawide', label: '34" Curved OLED', sub: 'Ultrawide 1800R' },
      { id: 'dual', label: 'Dual Studio', sub: 'Landscape + portrait' },
      { id: 'laptop', label: 'Laptop + Dock', sub: 'On aluminium riser' },
    ] }] },
    { tab: 'Seating & Storage', swaps: [{ key: 'chair', options: [
      { id: 'leather', label: 'Leather Executive', sub: 'Channel-stitched' },
      { id: 'mesh', label: 'Mesh Task Chair', sub: 'Ergonomic' },
    ] }], toggles: [
      { key: 'credenza', label: 'Low Credenza', sub: 'Sideboard storage' },
      { key: 'bookshelf', label: 'Illuminated Shelving', sub: 'LED-lit library' },
      { key: 'lounge', label: 'Reading Chair', sub: 'Lounge corner' },
    ] },
    { tab: 'Lighting & Atmosphere', toggles: [
      { key: 'lamp', label: 'Cantilever Lamp', sub: 'Architectural task light' },
      { key: 'cove', label: 'Hidden Cove LEDs', sub: 'Ceiling + desk glow' },
      { key: 'slats', label: 'Acoustic Slats', sub: 'Wood slat wall' },
      { key: 'coffee', label: 'Coffee & Planter', sub: 'Ceramic · concrete' },
      { key: 'plant', label: 'Fiddle-Leaf Fig', sub: '6 ft statement plant' },
    ] },
  ],
}

DOCKS.living = [
  { tab: 'Sofa & Seating', swaps: [{ key: 'sofa', options: [
    { id: 'modular', label: 'Low Modular', sub: 'Quilted floor-level modules' },
    { id: 'sectional', label: 'L-Sectional', sub: 'Deep seat + chaise' },
    { id: 'curved', label: 'Curved Crescent', sub: 'Sculptural arc' },
    { id: 'cloud', label: 'Cloud Deep-Seat', sub: 'Oversized plush cushions' },
    { id: 'classic', label: 'Classic 3-Seater', sub: 'Compact, no chaise, no recliner' },
  ] }], toggles: [{ key: 'chair', label: 'Lounge Chair', sub: 'Angled to the table' }, { key: 'pouf', label: 'Round Pouf', sub: 'Bouclé ottoman' }] },
  { tab: 'Coffee Table', swaps: [{ key: 'table', options: [
    { id: 'travertine', label: 'Travertine Block', sub: 'Monolithic stone' },
    { id: 'sculptural', label: 'Sculptural Glass', sub: 'Glass on wood base' },
    { id: 'pedestal', label: 'Marble Pedestal', sub: 'Round, solid stone' },
    { id: 'nesting', label: 'Nesting Rounds', sub: 'Wood + stone pair' },
  ] }] },
  { tab: 'Media Wall', toggles: [
    { key: 'media', label: 'OLED TV + Console', sub: '77" with synced backlight' },
    { key: 'cove', label: 'Ceiling Cove LED', sub: 'Accent wash on back wall' },
  ] },
  { tab: 'Lamp, Rug & Decor', toggles: [
    { key: 'lamp', label: 'Lantern Floor Lamp', sub: 'Sculptural glow' },
    { key: 'rug', label: 'Area Rug', sub: 'Hand-knotted wool' },
    { key: 'decor', label: 'Side Table & Olive Tree', sub: 'Travertine · greenery' },
    { key: 'art', label: 'Wall Art', sub: 'Large canvas above sofa' },
  ] },
]

DOCKS.kitchen = [
  { tab: 'Cabinets & Counters', swaps: [
    { key: 'cabinets', options: [
      { id: 'flat', label: 'Handleless Slab', sub: 'Flat, push-to-open' },
      { id: 'shaker', label: 'Shaker', sub: 'Framed doors + pulls' },
      { id: 'fluted', label: 'Fluted', sub: 'Reeded wood fronts' },
    ] },
    { key: 'upper', options: [
      { id: 'cabinets', label: 'Upper Cabinets', sub: 'With under-cabinet LEDs' },
      { id: 'shelves', label: 'Open Shelves', sub: 'Dishes on display' },
      { id: 'glass', label: 'Glass Fronts', sub: 'Lit display cabinets' },
    ] },
  ] },
  { tab: 'Island & Dining', swaps: [{ key: 'island', options: [
    { id: 'waterfall', label: 'Waterfall Island', sub: 'Stone, wraps to floor' },
    { id: 'butcher', label: 'Butcher Block', sub: 'Wood top, open legs' },
    { id: 'table', label: 'Dining Table', sub: 'Round, seats 4' },
  ] }], toggles: [{ key: 'stools', label: 'Counter Stools', sub: 'Three at the island' }, { key: 'pendants', label: 'Pendant Lights', sub: 'Three domes' }] },
  { tab: 'Appliances & Tech', toggles: [
    { key: 'appliances', label: 'Espresso & Mixer', sub: 'Counter appliances' },
    { key: 'tv', label: 'Kitchen TV', sub: '43" on the side wall' },
  ] },
  { tab: 'Rug, Herbs & Light', toggles: [
    { key: 'runner', label: 'Washable Runner', sub: 'Along the counter' },
    { key: 'herbs', label: 'Herb Planter', sub: 'Basil, mint, thyme' },
    { key: 'cove', label: 'Ceiling Cove LED', sub: 'Warm wash on back wall' },
  ] },
]
DOCKS.kids = [
  { tab: 'Bed', swaps: [{ key: 'bed', options: [
    { id: 'bunk', label: 'Bunk Bed', sub: 'Twin over twin + ladder' },
    { id: 'house', label: 'House Bed', sub: 'Montessori, with lights' },
    { id: 'captain', label: "Captain's Bed", sub: 'Storage drawers' },
  ] }], toggles: [{ key: 'light', label: 'Cloud Night Light', sub: 'Soft glow above the bed' }, { key: 'art', label: 'Bunting Garland', sub: 'Felt flags' }] },
  { tab: 'Study & Storage', toggles: [
    { key: 'desk', label: 'Kid Desk & Chair', sub: 'Homework corner' },
    { key: 'storage', label: 'Toy Cubes', sub: '8 bins, anti-tip' },
    { key: 'shelves', label: 'Book Ledges', sub: 'Covers face out' },
  ] },
  { tab: 'Play Corner', toggles: [
    { key: 'tent', label: 'Play Teepee', sub: 'Reading den' },
    { key: 'beanbag', label: 'Bean Bag', sub: 'Washable cover' },
    { key: 'rug', label: 'Round Play Rug', sub: 'Machine washable' },
  ] },
]

DOCKS.patio = [
  { tab: 'Outdoor Seating', swaps: [{ key: 'seating', options: [
    { id: 'sectional', label: 'Outdoor Sectional', sub: 'Teak + coffee table' },
    { id: 'lounge', label: 'Sun Loungers', sub: 'Pair of chaises' },
    { id: 'dining', label: 'Dining for 6', sub: 'Al fresco table' },
  ] }], toggles: [{ key: 'rug', label: 'Outdoor Rug', sub: 'Weatherproof' }] },
  { tab: 'Shade & Fire', toggles: [
    { key: 'umbrella', label: 'Cantilever Umbrella', sub: '3 m canopy' },
    { key: 'pergola', label: 'Pergola', sub: 'Slatted wood roof' },
    { key: 'firepit', label: 'Fire Pit', sub: 'Gas, concrete' },
  ] },
  { tab: 'Flowers & Light', toggles: [
    { key: 'planters', label: 'Luxury Flower Planters', sub: 'Hydrangea, roses, lavender' },
    { key: 'lights', label: 'String Lights', sub: 'Warm Edison bulbs' },
  ] },
]
DOCKS.balcony = [
  { tab: 'Seating', swaps: [{ key: 'seating', options: [
    { id: 'bistro', label: 'Bistro Set', sub: 'Table + 2 chairs' },
    { id: 'loveseat', label: 'Loveseat', sub: 'With side table' },
    { id: 'swing', label: 'Egg Swing', sub: 'On its own stand' },
  ] }], toggles: [{ key: 'rug', label: 'Outdoor Rug', sub: 'Soft underfoot' }] },
  { tab: 'Flowers & Plants', toggles: [
    { key: 'flowers', label: 'Railing Flower Boxes', sub: 'Seasonal blooms' },
    { key: 'oxygen', label: 'Oxygen Plants', sub: 'Areca, snake plant, lily' },
  ] },
  { tab: 'Lighting', toggles: [
    { key: 'lights', label: 'String Lights', sub: 'Along the railing' },
    { key: 'lantern', label: 'Floor Lanterns', sub: 'LED candles' },
  ] },
]

export const DEFAULT_ROOM_CONFIG = {
  bedroom: { bed: 'upholstered', nightstand: 'floating', nook: true, cove: true, rug: true, chair: true, art: true, bench: true },
  office: { desk: 'cantilever', display: 'ultrawide', chair: 'leather', credenza: true, bookshelf: true, lamp: true, cove: true, slats: true, coffee: true, lounge: false, plant: true },
  living: { sofa: 'sectional', table: 'travertine', chair: true, media: true, cove: true, lamp: true, rug: true, decor: true, art: true, pouf: false },
  kitchen: { cabinets: 'shaker', upper: 'shelves', island: 'waterfall', stools: true, pendants: true, appliances: true, tv: false, runner: true, herbs: true, cove: false },
  kids: { bed: 'bunk', light: true, art: true, desk: true, storage: true, shelves: true, tent: true, beanbag: true, rug: true },
  patio: { seating: 'sectional', rug: true, umbrella: true, pergola: false, firepit: true, planters: true, lights: true },
  balcony: { seating: 'bistro', rug: true, flowers: true, oxygen: true, lights: true, lantern: true },
}
const freshRoom = (room) => ({ ...DEFAULT_ROOM_CONFIG[room], picks: {}, extras: [] })

export const CAMERAS = {
  patio: {
    full: { pos: [4.6, 2.7, 3.0], tgt: [0.2, 0.7, -1.3] },
    hero: { pos: [2.6, 1.4, 1.4], tgt: [0.4, 0.5, -1.6] },
    overhead: { pos: [0.4, 8.6, 0.5], tgt: [0.4, 0, -0.9] },
    center: [0.4, 0.7, -1.3],
  },
  balcony: {
    full: { pos: [3.9, 2.4, 2.6], tgt: [-0.2, 0.8, -1.4] },
    hero: { pos: [2.2, 1.4, 1.2], tgt: [-0.2, 0.7, -1.8] },
    overhead: { pos: [0.3, 7.6, 0.4], tgt: [0.3, 0, -1.0] },
    center: [0.2, 0.8, -1.4],
  },
  kitchen: {
    full: { pos: [4.4, 2.55, 2.6], tgt: [-0.3, 0.9, -1.6] },
    hero: { pos: [1.9, 1.5, 0.9], tgt: [-0.3, 0.95, -2.2] },
    overhead: { pos: [0.2, 8.4, 0.45], tgt: [0.2, 0, -0.9] },
    center: [0, 0.9, -1.5],
  },
  kids: {
    full: { pos: [4.4, 2.5, 2.6], tgt: [0.1, 0.85, -1.5] },
    hero: { pos: [1.9, 1.4, 0.9], tgt: [-0.6, 0.85, -2.0] },
    overhead: { pos: [0.4, 8.4, 0.45], tgt: [0.4, 0, -0.85] },
    center: [0.2, 0.9, -1.5],
  },
  bedroom: {
    full: { pos: [4.4, 2.55, 2.5], tgt: [0.4, 0.85, -1.35] },
    hero: { pos: [2.3, 1.35, 0.7], tgt: [0.25, 0.75, -2.0] },
    overhead: { pos: [0.6, 8.4, 0.45], tgt: [0.6, 0, -0.85] },
    center: [0.5, 0.9, -1.4],
  },
  office: {
    full: { pos: [3.7, 2.35, 2.1], tgt: [0.15, 0.95, -1.8] },
    hero: { pos: [0.62, 1.33, -0.82], tgt: [0.0, 0.98, -2.45] },
    overhead: { pos: [0.35, 7.8, 0.35], tgt: [0.35, 0, -1.0] },
    center: [0.25, 0.95, -1.8],
  },
  living: {
    full: { pos: [4.5, 2.5, 2.7], tgt: [0.0, 0.8, -1.45] },
    hero: { pos: [-2.1, 1.35, 0.85], tgt: [1.25, 0.55, -1.45] },
    overhead: { pos: [0.3, 8.6, 0.5], tgt: [0.3, 0, -1.0] },
    center: [0.2, 0.8, -1.5],
  },
}

const CAMERA_LABELS = [
  { id: 'full', label: 'Full Room' },
  { id: 'hero', label: 'Hero Focus' },
  { id: 'overhead', label: 'Top-Down Blueprint' },
]

/** Bulk white-glove package: scales with the number of pieces, $349 – $699 internal (shown in rupees). */
export const WHITE_GLOVE = { min: 349, max: 699, perPieceOver: 6, perPiece: 26 }
const whiteGloveFee = (n) => Math.min(WHITE_GLOVE.max, Math.max(WHITE_GLOVE.min, WHITE_GLOVE.min + Math.max(0, n - WHITE_GLOVE.perPieceOver) * WHITE_GLOVE.perPiece))

// Budgets are chosen in RUPEES (owner, Dec 12, 2026); ids are the studio's internal unit (src/currency.js).
export const BUDGET_TIERS = [
  { id: toUsd(150000), label: '₹1,50,000', name: 'Essentials', note: 'Smart Buy picks, the must-have pieces' },
  { id: toUsd(300000), label: '₹3,00,000', name: 'Comfortable', note: 'Best sellers, a few trending upgrades' },
  { id: toUsd(750000), label: '₹7,50,000', name: 'Elevated', note: 'Global trending pieces + decor & lighting' },
  { id: toUsd(1500000), label: '₹15,00,000+', name: 'Signature', note: 'Atelier pieces, every room option on' },
  { id: Infinity, label: 'Unlimited', name: 'No limit', note: 'The best of everything' },
]
const BUDGET_MIN_INR = 100000
const BUDGET_MAX_INR = 4000000
const BUDGET_MIN = toUsd(BUDGET_MIN_INR)
const BUDGET_MAX = toUsd(BUDGET_MAX_INR)

/** Native ad slot. Swap for AdSense / Carbon (see <FeaturedPartnerAd/>). */
export const FEATURED_PARTNER = {
  brand: 'Hearth & Loom',
  eyebrow: 'Featured Design Partner',
  headline: 'The Linen Edit',
  body: 'Stonewashed Belgian flax, woven in Flanders and softened for a lived-in drape.',
  cta: 'Discover the collection',
  get url() {
    return amazonSearch('stonewashed linen bedding set')
  },
}

/* =============================================================================
 * 2. COMMERCE HELPERS + BUDGET PLANNER
 * ========================================================================== */

const fmt = fmtInr // every amount the member sees is in rupees (₹1,50,000)
/**
 * Fixed prices are hidden on purpose: what a customer pays is Amazon's LIVE price for each exact product
 * plus their setup crew's quote (delivery, packing, shipping & setup). Internal estimates only steer the
 * budget planner. Flip to true to show estimated dollar figures again.
 */
export const SHOW_PRICES = false
const priceBand = (n) => (n < 100 ? '₹' : n < 400 ? '₹₹' : n < 1200 ? '₹₹₹' : '₹₹₹₹')
/** Amazon Associates: no product prices or price tiers are shown until they come live from Amazon's own API. */
const money = (n) => (SHOW_PRICES ? fmt(n) : 'Price on Amazon')
const pctOf = (t, b) => (b === Infinity ? 0 : Math.round((t / b) * 100))
export const FINAL_PRICE_NOTE = "Final price = Amazon's live price for each exact product + your setup crew's quote for delivery, packing, shipping & setup. You confirm it before anything is charged."
function PriceTag({ p, className = '' }) {
  // clickable: opens the same real amazon.in listing as the card's button, where the live price is (owner, Dec 25 2026)
  const pk = p ? pickFor(p) : null
  const url = pk && exactUrl(pk.url)
  const cls = `inline-flex items-center rounded-full border border-white/12 px-2 py-px text-[9.5px] uppercase tracking-[0.14em] ${className}`
  if (!url) return <span className={`${cls} text-white/35`}>{p ? 'Not on Amazon.in yet' : 'Price on Amazon'}</span>
  return (
    <a href={url} target="_blank" rel="noopener noreferrer sponsored" title={pk.exact ? 'See the live price on Amazon.in' : `Live price of the closest listing: ${pk.title}`} className={`${cls} text-white/60 transition hover:border-white/40 hover:text-white`}>
      {pk.exact ? 'Price on Amazon' : 'Closest price on Amazon'}
    </a>
  )
}

/** Slots in the room, minus the ones a designed room type switches off (a home cinema has no coffee table). */
function activeSlots(room, rc) {
  const all = activeSlotsAll(room, rc)
  return rc?.off?.length ? all.filter(([s]) => !rc.off.includes(s)) : all
}
function activeSlotsAll(room, rc) {
  if (room === 'bedroom') {
    return [
      ['bed', rc.bed], ['bedding', 'set'], ['nightstand', rc.nightstand], ['lighting', rc.nightstand],
      ['console', 'base'], ['mirror', 'round'],
      rc.cove && ['cove', 'base'],
      rc.nook && ['nookdesk', 'base'], rc.nook && ['nookchair', 'base'], rc.nook && ['nookmirror', 'base'], rc.nook && ['nooklaptop', 'base'],
      rc.rug && ['rug', 'base'], rc.chair && ['accentchair', 'base'], rc.chair && ['floorlamp', 'base'], rc.art && ['art', 'base'],
      rc.bench && ['bench', 'base'],
    ].filter(Boolean)
  }
  if (room === 'living') {
    return [
      ['sofa', rc.sofa], ['coffeetable', rc.table],
      rc.chair && ['accentchair', 'base'],
      rc.media && ['console', 'base'], rc.media && ['tv', 'base'], rc.media && ['tvlight', 'base'],
      rc.cove && ['cove', 'base'], rc.lamp && ['floorlamp', 'base'], rc.rug && ['rug', 'base'],
      rc.decor && ['sidetable', 'base'], rc.decor && ['plant', 'base'], rc.art && ['art', 'base'],
      rc.pouf && ['pouf', 'base'],
    ].filter(Boolean)
  }
  if (room === 'kitchen') {
    return [
      ['cabinets', rc.cabinets], ['upper', rc.upper], ['fridge', 'base'], ['range', 'base'], ['sink', 'base'], ['island', rc.island],
      rc.stools && rc.island !== 'table' && ['stools', 'base'], rc.pendants && ['pendants', 'base'],
      rc.appliances && ['espresso', 'base'], rc.appliances && ['mixer', 'base'], rc.tv && ['tv', 'kitchen'],
      rc.runner && ['runner', 'base'], rc.herbs && ['herbs', 'base'], rc.cove && ['cove', 'base'],
    ].filter(Boolean)
  }
  if (room === 'patio')
    return [['patioseating', rc.seating], rc.umbrella && ['umbrella', 'base'], rc.pergola && ['pergola', 'base'], rc.firepit && ['firepit', 'base'], rc.planters && ['planters', 'base'], rc.lights && ['stringlights', 'base'], rc.rug && ['outdoorrug', 'base']].filter(Boolean)
  if (room === 'balcony')
    return [['balseating', rc.seating], rc.flowers && ['railplanters', 'base'], rc.oxygen && ['oxygenplants', 'base'], rc.lights && ['stringlights', 'base'], rc.lantern && ['lantern', 'base'], rc.rug && ['outdoorrug', 'base']].filter(Boolean)
  if (room === 'kids') {
    return [
      ['kidsbed', rc.bed], ['kidsbedding', 'set'],
      rc.desk && ['kidsdesk', 'base'], rc.desk && ['kidschair', 'base'], rc.storage && ['toystorage', 'base'], rc.shelves && ['bookledge', 'base'],
      rc.tent && ['tent', 'base'], rc.beanbag && ['beanbag', 'base'], rc.rug && ['rug', 'base'],
      rc.light && ['nightlight', 'base'], rc.art && ['art', 'kids'],
    ].filter(Boolean)
  }
  const disp = { ultrawide: [['display', 'ultrawide']], dual: [['display', 'dual-h'], ['display', 'dual-v'], ['display', 'arm']], laptop: [['display', 'laptop'], ['display', 'dock']] }[rc.display]
  return [
    ['desk', rc.desk], ...disp, ['peripherals', 'keyboard'], ['peripherals', 'mouse'], ['peripherals', 'mat'], ['chair', rc.chair], ['rug', 'base'],
    rc.credenza && ['credenza', 'base'], rc.bookshelf && ['bookshelf', 'base'],
    rc.lamp && ['desklamp', 'base'], rc.cove && ['cove', 'base'], rc.slats && ['slats', 'base'],
    rc.coffee && ['coffee', 'mug'], rc.coffee && ['coffee', 'planter'],
    rc.lounge && ['accentchair', 'base'], rc.plant && ['plant', 'base'],
  ].filter(Boolean)
}

/** Products currently in the room (slot pieces at their chosen tier + dropped-in extras). */
function activeProducts(cfg) {
  const rc = cfg[cfg.room]
  const slotItems = activeSlots(cfg.room, rc).filter(([s]) => !rc.hidden?.includes(s)).map(([slot, v]) => resolvePick(cfg.room, cfg.style, rc, slot, v)).filter(Boolean)
  return [...slotItems, ...(rc.extras || [])]
}
const sumPrice = (items) => items.reduce((s, p) => s + (p.price || 0), 0)

/**
 * Budget planner: searches every swap/toggle combination of the room and, for each,
 * mixes atelier / trending / smart-buy tiers (greedy by rating lost per dollar saved)
 * to find the highest-scoring room that fits. Score favours more pieces, higher
 * ratings and the signature look.
 */
/** Per-slot tier options, cached across planner runs (independent of budget). */
const SLOT_OPTS = new Map()
/**
 * Owner, Dec 16, 2026 (every room): a small budget gets a smaller, everyday main piece (a normal 3-seater, not a sectional or a
 * recliner), keeps the room's TV, and fills the rest with as much decor as fits. So the main piece may take at most 40% of the
 * budget when a cheaper version of the room exists, and the TV counts for more than any one decor piece.
 */
const SHOWPIECE = { living: 'sofa', bedroom: 'bed', kids: 'kidsbed', patio: 'patioseating', balcony: 'balseating', office: 'desk' }
const SHOWPIECE_SHARE = 0.4
const SLOT_WEIGHT = { 'living.tv': 16 }
const EVERYDAY_SHAPE = new Set(['living.classic'])
export function planRoom(room, style, budget, off = [], on = {}) {
  const swaps = DOCKS[room].flatMap((t) => t.swaps || [])
  // a designed room type fixes some switches (a gazebo always has its pergola) and turns some pieces off
  const toggles = DOCKS[room].flatMap((t) => t.toggles || []).map((t) => t.key).filter((k) => !(k in on))
  const def = { ...DEFAULT_ROOM_CONFIG[room], ...on, ...(off.length ? { off } : {}) }
  const PRESENCE = 6
  let best = null
  let cheapest = null
  let roomy = null
  const evaluate = (rc) => {
    let oversize = false
    const groups = {}
    activeSlots(room, rc).forEach(([s, v]) => (groups[s] ||= []).push(v))
    const slots = Object.entries(groups).map(([slot, vs]) => {
      const ck = `${room}|${style}|${style === 'custom' ? paletteKey : ''}|${slot}|${vs.join()}`
      let opts = SLOT_OPTS.get(ck)
      if (!opts) {
        opts = []
        TIERS.forEach((t) => {
          const items = vs.map((v) => resolvePick(room, style, { picks: { [slot]: t } }, slot, v))
          const price = sumPrice(items)
          if (opts.some((o) => o.price === price)) return
          const score = items.reduce((s, p) => s + (SLOT_WEIGHT[`${room}.${slot}`] ?? PRESENCE) + p.rating + (p.tier === 'signature' ? 0.2 : 0), 0)
          opts.push({ tier: t, price, score })
        })
        opts.sort((a, b) => b.score - a.score)
        SLOT_OPTS.set(ck, opts)
      }
      // the main piece above its share of the budget: only its cheaper versions count (none: this layout is a last resort)
      if (slot === SHOWPIECE[room] && Number.isFinite(budget)) {
        const ok = opts.filter((o) => o.price <= budget * SHOWPIECE_SHARE)
        if (ok.length) opts = ok
        else oversize = true
      }
      return { slot, opts, i: 0 }
    })
    let total = slots.reduce((s, x) => s + x.opts[0].price, 0)
    while (total > budget) {
      let pick = null
      for (const s of slots) {
        const cur = s.opts[s.i]
        s.opts.forEach((o, j) => {
          if (o.price >= cur.price) return
          const ratio = (cur.score - o.score) / (cur.price - o.price)
          if (!pick || ratio < pick.ratio) pick = { s, j, ratio }
        })
      }
      if (!pick) break
      total += pick.s.opts[pick.j].price - pick.s.opts[pick.s.i].price
      pick.s.i = pick.j
    }
    const picks = Object.fromEntries(slots.map((s) => [s.slot, s.opts[s.i].tier]))
    let score = slots.reduce((s, x) => s + x.opts[x.i].score, 0)
    swaps.forEach((sw) => rc[sw.key] === def[sw.key] && (score += 0.4))
    // the everyday shapes are for budgets that need them: with room in the budget, the designed shape wins
    swaps.forEach((sw) => EVERYDAY_SHAPE.has(`${room}.${rc[sw.key]}`) && (score -= 1.2))
    const result = { rc: { ...rc, picks }, total, score }
    if (!cheapest || total < cheapest.total) cheapest = result
    if (oversize) {
      const fitsNow = total <= budget
      if (!roomy || (fitsNow ? roomy.total > budget || score > roomy.score : roomy.total > budget && total < roomy.total)) roomy = result
      return
    }
    if (total <= budget && (!best || score > best.score || (score === best.score && total > best.total))) best = result
  }
  const rec = (i, rc) => {
    if (i < swaps.length) return swaps[i].options.forEach((o) => rec(i + 1, { ...rc, [swaps[i].key]: o.id }))
    const j = i - swaps.length
    if (j < toggles.length) {
      rec(i + 1, { ...rc, [toggles[j]]: true })
      rec(i + 1, { ...rc, [toggles[j]]: false })
      return
    }
    evaluate(rc)
  }
  rec(0, { ...def })
  const r = best || (roomy && roomy.total <= budget ? roomy : null) || cheapest
  if (!off.length) delete r.rc.off
  return { ...r, fits: !!best }
}

/**
 * Owner, Dec 12, 2026: "the first time you click a room, everything in that room has to fit the budget" (a Home Cinema opened
 * above budget because of its two rows of recliners). For every room type: the signature pieces start at their best match; while
 * the room (base pieces at their cheapest + signature pieces) is over budget, pieces move to cheaper catalogue twins (biggest
 * saving first), then optional pieces are left out: decor first, then repeats (the back row before the front row), never the
 * room's first, defining piece. A riser with no raised seat left goes too. The base room is then planned with what is left.
 */
const CORE_SLOTS = { bedroom: ['bed'], living: ['sofa'], kitchen: ['cabinets', 'sink', 'range'], office: ['desk', 'chair'], kids: ['kidsbed'] }
/** Every kind of seat (sofas, recliners, armchairs, dining and bar chairs, benches, stools, bean bags). */
const isSeatKind = (c) => UPHOLSTERED.has(c) || SHAPE_CAT[c] === 'chair' || ['chair', 'banquette', 'bench', 'stool', 'barstool', 'sofa', 'recliner'].includes(c)
const ACCESSORY_CATS = new Set(['speaker', 'soundbar', 'wallart', 'art', 'frame', 'neon', 'sign', 'clock', 'vr', 'gadget'])
const DECOR_CATS = new Set(['rug', 'wallart', 'plant', 'lantern', 'tablelamp', 'minifridge', 'basket', 'topiary', 'peony', 'vase', 'sculpture', 'orchid', 'lavender', 'candle', 'globe', 'tulips', 'flower', 'wallshelf', 'wallmirror', 'mirror', 'curtain', 'bowl', 'books', 'shell', 'nightlight', 'camera', 'planterbox', 'headphones', 'gadget', 'vr', 'turntable', 'cart', 'lamp', 'pedestal', 'cabinet'])
// Owner, Dec 12, 2026: "give them decent quality couches and a less quality TV so everything still fits, or less costly decorating
// items" — a piece may also become a cheaper piece of a related kind (a sofa or a single recliner instead of theatre recliners, a
// 55" TV instead of a 120" cinema screen). Kinds that can stand in for each other, and listings that are not a decent stand-in.
const SUB_KINDS = { recliner: ['recliner', 'sofa'], sofa: ['sofa', 'recliner'], tv: ['tv'], rug: ['rug'], curtain: ['curtain'], bed: ['bed'], desk: ['desk'], bookcase: ['bookcase'], tablelamp: ['tablelamp'], lamp: ['lamp'], wallart: ['wallart'], plant: ['plant'] }
const NOT_A_STAND_IN = /\b(easel|floor stand|mount|futon|daybed|outdoor|wicker|teak|rope|nursery|lift|kids?|toddler|value)\b/i
// Owner, Dec 12 (2nd): "add some more chairs but less costly chairs — at least 3 chairs in a home theatre, even if they are less
// costly, rather than cutting things; downgrade the quality or include less accessories (decoration, speakers, artwork) — for
// everything". Seats may become cheaper LOUNGE seats (bean bags, slipper, barrel, club chairs…), never plastic shell, dining,
// office or bar seats.
const LOUNGE_SEATS = new Set(['beanbag', 'slipper', 'barrel', 'club', 'swivel', 'lounge', 'wing', 'papasan', 'pedegg', 'cane', 'sling'])
const LOUNGE_PIECES = new Set(['recliner', 'sofa', 'club', 'wing', 'lounge', 'barrel', 'slipper', 'swivel', 'beanbag', 'chaise', 'egg', 'rocker'])
const isLoungeSeat = (p) => (p.cat3d === 'chair' && LOUNGE_SEATS.has(p.shape) && !/\b(dining|desk|office|bar)\b/i.test(p.name)) || (p.cat3d === 'recliner' && p.shape !== 'glider')
/** How many people a seat holds (a theatre pair 2, a loveseat 2, a 3-seat sofa 3, a set of 4 chairs 4). */
const seatsOf = (p, size) => {
  if (!p) return 0
  const n = p.name || ''
  if (/set of 4/i.test(n)) return 4
  if (/\(pair\)|row of 2|set of 2|loveseat|2-seat/i.test(n) || p.shape === 'theater') return 2
  if (p.cat3d === 'sofa') {
    const w = (size || p.size || [2])[0]
    return w < 1.7 ? 2 : w < 2.5 ? 3 : 4
  }
  if (p.cat3d === 'bench' || p.cat3d === 'banquette') return 2
  return 1
}
const substitutesFor = (x, cat) => {
  if (LOUNGE_PIECES.has(x.cat3d)) {
    const sofaOk = x.cat3d === 'recliner' || x.cat3d === 'sofa'
    return FIND_PRODUCTS.filter((p) => p.price > 0 && !NOT_A_STAND_IN.test(p.name) && (isLoungeSeat(p) || (sofaOk && p.cat3d === 'sofa')))
  }
  const kinds = SUB_KINDS[cat] || SUB_KINDS[x.cat3d]
  if (!kinds) return []
  // a floor covering stands in only at a similar size (a small sheepskin is not a cinema carpet)
  const area = (z) => (z ? z[0] * z[2] : 0)
  const big = cat === 'rug' && area(x.size) > 0 ? area(x.size) * 0.4 : 0
  return FIND_PRODUCTS.filter((p) => kinds.includes(p.cat3d) && p.price > 0 && !NOT_A_STAND_IN.test(p.name) && (!big || area(p.size) >= big))
}
function fitRoomType(t, style, budget) {
  const off = t.off || []
  const on = t.on || {}
  const used = new Set()
  const byName = new Map()
  // repeats of one piece (four recliner pairs) are the same product, so the rows match
  const pieces = t.extras.map((x, i) => {
    let o = byName.get(x.name)
    if (!o) {
      const { pool, best, want, cat, price } = piecePool(x, used)
      if (best) used.add(best.id)
      const top = best || roomPiece(x, want, cat, price)
      // every option, cheapest first: the same kind of piece (sub false: drawn at the layout's size and form), then cheaper
      // pieces of a related kind (sub true: drawn at their own size, only ever chosen to save money)
      const same = [top, ...pool.filter((p) => p !== top && (p.price >= (top.price || 0) || !NOT_A_STAND_IN.test(p.name)))]
      const ids = new Set(same.map((p) => p.id))
      const subs = substitutesFor(x, cat).filter((p) => !ids.has(p.id) && p.price < (top.price || Infinity))
      const opts = [...same.map((p) => ({ p, sub: false })), ...subs.map((p) => ({ p, sub: true }))].sort((a, b) => (a.p.price || 0) - (b.p.price || 0))
      o = { opts, at: opts.findIndex((q) => q.p === top) }
      o.best = o.at
      byName.set(x.name, o)
    }
    return { x, i, o, repeat: t.extras.findIndex((y) => y.name === x.name) !== i }
  })
  const priceOf = (o, j = o.at) => o.opts[j].p.price || 0
  const kept = () => pieces.filter((p) => !p.dropped)
  const cost = () => kept().reduce((s, p) => s + priceOf(p.o), 0)
  const unlimited = !Number.isFinite(budget)
  let baseOff = [...off]
  let baseMin = unlimited ? 0 : planRoom(t.base, style, 0, baseOff, on).total
  const over = () => !unlimited && baseMin + cost() > budget
  const dropped = []
  // what each piece is: decor and accessories (speakers, artwork) give way first, then the screen and storage, the seats last
  const isSeat = (p) => isSeatKind(p.x.cat3d)
  const isAccessory = (p) => DECOR_CATS.has(p.x.cat3d) || ACCESSORY_CATS.has(p.x.cat3d)
  const phase = (p) => (DECOR_CATS.has(p.x.cat3d) ? 0 : isSeat(p) ? 2 : 1)
  const groups = (f) => [...new Set(kept().filter(f).map((p) => p.o))]
  const copies = (o) => kept().filter((p) => p.o === o).length
  // seats: a same-kind option holds as many as the layout drew, a stand-in as many as it really holds
  const seatsAt = (p, j = p.o.at) => (p.o.opts[j].sub ? seatsOf(p.o.opts[j].p) : seatsOf({ ...p.o.opts[j].p, name: p.x.name, shape: p.x.shape || p.o.opts[j].p.shape }, p.x.size))
  const seatsKept = (o, j) => kept().filter(isSeat).reduce((s, p) => s + (p.o === o ? seatsAt(p, j) : seatsAt(p)), 0)
  // every room keeps its seats: never fewer than it was designed with, up to 3 (a home cinema always seats at least 3)
  const minSeats = Math.min(3, pieces.filter(isSeat).reduce((s, p) => s + seatsAt(p, p.o.best), 0))
  const allSeats = pieces.filter(isSeat).reduce((s, p) => s + seatsAt(p, p.o.best), 0)
  let floor = minSeats
  const okSeats = (o, j) => seatsKept(o, j) >= floor
  // one cheaper step for a group: the next cheaper option that still seats enough people
  const stepDown = (ph) => {
    let pick = null
    for (const o of groups((p) => phase(p) === ph)) {
      let j = o.at - 1
      while (j >= 0 && (priceOf(o, j) >= priceOf(o) || (ph === 2 && !okSeats(o, j)))) j--
      if (j < 0) continue
      const save = (priceOf(o) - priceOf(o, j)) * copies(o)
      if (!pick || save > pick.save) pick = { o, j, save }
    }
    if (pick) pick.o.at = pick.j
    return !!pick
  }
  const dropOne = (p) => {
    p.dropped = true
    dropped.push(p.x.name)
    // a riser with no raised seat on it goes too
    const riser = pieces.find((q) => q.x.cat3d === 'riser' && !q.dropped)
    if (riser && !kept().some((q) => q !== riser && (q.x.at?.[3] || 0) > 0 && (q.x.at?.[3] || 0) <= (riser.x.size?.[1] || 0.2) + 0.01)) {
      riser.dropped = true
      dropped.push(riser.x.name)
    }
  }
  const dropWhile = (list) => {
    for (const p of list) {
      if (!over()) return
      if (p.dropped || p.i === 0 || priceOf(p.o) <= 0) continue
      if (isSeat(p) && kept().filter(isSeat).reduce((s, q) => s + (q === p ? 0 : seatsAt(q)), 0) < minSeats) continue
      dropOne(p)
    }
  }
  const lastFirst = (f) => pieces.filter(f).sort((a, b) => b.i - a.i)
  // the room's own optional pieces (its base slots): accessories first, its seats only at the very end
  const BASE_SEAT_SLOTS = new Set(['sofa', 'chair', 'accentchair', 'balseating', 'beanbag', 'bench', 'kidschair', 'nookchair', 'patioseating', 'pouf', 'stools', 'bed', 'kidsbed'])
  const leftBase = []
  const dropBase = (seats) => {
    while (over()) {
      const rc0 = planRoom(t.base, style, 0, baseOff, on).rc
      const core = CORE_SLOTS[t.base] || [activeSlots(t.base, rc0)[0]?.[0]]
      let pick = null
      for (const [slot] of activeSlots(t.base, rc0)) {
        if (core.includes(slot) || baseOff.includes(slot) || BASE_SEAT_SLOTS.has(slot) !== seats) continue
        const m = planRoom(t.base, style, 0, [...baseOff, slot], on).total
        if (m < baseMin && (!pick || m < pick.m)) pick = { slot, m }
      }
      if (!pick) return
      baseOff = [...baseOff, pick.slot]
      baseMin = pick.m
      leftBase.push(pick.slot)
    }
  }
  // 1. cheaper decor, then a cheaper screen, speakers and storage
  while (over() && stepDown(0));
  while (over() && stepDown(1));
  // 2. cheaper seats that still seat everyone the room was designed for (more, less costly seats rather than fewer)
  floor = allSeats
  while (over() && stepDown(2));
  // 3. fewer accessories: decor first, then speakers and artwork; then the room's own optional accessories
  dropWhile(lastFirst((p) => DECOR_CATS.has(p.x.cat3d)))
  dropWhile(lastFirst((p) => isAccessory(p)))
  dropBase(false)
  // 3b. still over: cheaper seats that hold fewer people each, never below the room's seat count (at least 3 where it has 3)
  floor = minSeats
  while (over() && stepDown(2));
  // 4. other optional pieces; seats are the very last thing left out, and never below the room's seat count
  dropWhile(lastFirst((p) => !isSeat(p)))
  dropWhile(lastFirst((p) => isSeat(p) && p.repeat))
  dropWhile(lastFirst((p) => isSeat(p)))
  dropBase(true)
  const rank = (p) => (p.i === 0 ? -1 : isSeat(p) || p.x.cat3d === 'riser' ? 1 : DECOR_CATS.has(p.x.cat3d) ? 4 : isAccessory(p) ? 3 : 2)
  // 5. room left over: the pieces left out come back (at their cheapest) — seats first — while they still fit
  if (!unlimited)
    for (const p of [...pieces].filter((q) => q.dropped).sort((a, b) => rank(a) - rank(b) || a.i - b.i)) {
      if (p.x.cat3d === 'riser') continue
      p.dropped = false
      const riser = pieces.find((q) => q.x.cat3d === 'riser' && q.dropped)
      const needsRiser = riser && (p.x.at?.[3] || 0) > 0
      if (needsRiser) riser.dropped = false
      const at = p.o.at
      if (copies(p.o) === 1) p.o.at = 0 // a piece coming back alone may come back at its cheapest
      if (over()) {
        p.dropped = true
        p.o.at = at
        if (needsRiser) riser.dropped = true
      } else {
        dropped.splice(dropped.indexOf(p.x.name), 1)
        if (needsRiser) dropped.splice(dropped.indexOf(riser.x.name), 1)
      }
    }
  // 6. money left: better versions, one step at a time — seats first (decent couches), then the screen and storage, then decor.
  // Back up to the designed piece first; past it only to pricier pieces of the same kind, with at most half of what is left (the
  // rest is for the room's own pieces)
  if (!unlimited) {
    const spare = () => budget - baseMin - cost()
    const cap = Math.max(0, spare() / 2)
    let spentUp = 0
    for (const ph of [2, 1, 0])
      for (let moved = true; moved; ) {
        moved = false
        for (const o of groups((p) => phase(p) === ph)) {
          let j = o.at + 1
          const seatsNow = ph === 2 ? seatsKept(o) : 0
          while (j < o.opts.length && ((o.opts[j].sub && j > o.best) || priceOf(o, j) <= priceOf(o) || (ph === 2 && seatsKept(o, j) < seatsNow))) j++
          if (j >= o.opts.length) continue
          const extra = (priceOf(o, j) - priceOf(o)) * copies(o)
          const pastBest = j > o.best
          if (extra > spare() || (pastBest && spentUp + extra > cap)) continue
          if (pastBest) spentUp += extra
          o.at = j
          moved = true
        }
      }
  }
  const plan = planRoom(t.base, style, unlimited ? budget : budget - cost(), baseOff, on)
  const chosen = kept().map((p) => ({ x: p.x, p: p.o.opts[p.o.at].p, sub: p.o.opts[p.o.at].sub }))
  const seen = new Set()
  const delta = (f) => kept().filter((p) => f(p.o) && !seen.has(p.o) && seen.add(p.o)).map((p) => p.x.name)
  const cheaper = delta((o) => priceOf(o) < priceOf(o, o.best))
  seen.clear()
  const better = delta((o) => priceOf(o) > priceOf(o, o.best))
  return {
    rc: plan.rc,
    pieces: chosen,
    dropped,
    swapped: cheaper,
    cheaper,
    better,
    seats: seatsKept(),
    minSeats,
    total: plan.total + cost(),
    fits: unlimited || plan.total + cost() <= budget,
  }
}

if (import.meta.env.DEV) window.__planRoom = planRoom
if (import.meta.env.DEV) window.__fitRoomType = (id, style, budget) => fitRoomType(WORLD_ROOMS.find((t) => t.id === id), style, budget)
if (import.meta.env.DEV) window.__fitBase = (base, style, budget) => fitRoomType({ base, extras: [] }, style, budget)
if (import.meta.env.DEV) window.__catalog = () => GLOBAL_PRODUCT_CATALOG
if (import.meta.env.DEV) window.__exact = (p) => exactFor(p)
if (import.meta.env.DEV) window.__pick = (p) => amazonPick(p)
if (import.meta.env.DEV) window.__amzSearch = (q, c) => amazonSearch(q, c)
if (import.meta.env.DEV) window.__loadShelf = () => loadShelf()

/** Where a world-space point sits in the room, for the installer blueprint. */
function zoneOf(x, z) {
  const fromW = x - LEFT_X
  const fromN = z - WALL_Z
  const side = x < -1.1 ? 'Left' : x > 1.8 ? 'Right' : 'Center'
  let zone
  if (fromN < 0.95 && fromW < 1.1) zone = 'North-West Corner'
  else if (fromN < 0.95 && x > 2.6) zone = 'North-East Corner'
  else if (fromN < 0.95) zone = `North Wall ${side}`
  else if (fromW < 0.9) zone = fromN > 3.2 ? 'West Wall · Window Nook' : 'West Wall Center'
  else if (fromW < 1.9 && fromN < 2.4) zone = 'Left Corner Nook'
  else if (x > 2.4) zone = fromN > 2.6 ? 'South-East Lounge Corner' : 'East Side'
  else zone = fromN > 3.0 ? 'Room Front Center' : 'Room Center'
  return { zone, coords: `${fromW.toFixed(2)} m from W wall · ${fromN.toFixed(2)} m from N wall` }
}

function buildBlueprint(cfg, items, placements, form, fee) {
  const style = STYLE_BY_ID[cfg.style]
  const room = ROOM_BY_ID[cfg.room]
  const rc = cfg[cfg.room]
  const subtotal = sumPrice(items)
  return [
    'ÉTUDE — WHITE-GLOVE 3D LAYOUT BLUEPRINT',
    '='.repeat(48),
    `Room          : ${room.name}`,
    `Aesthetic     : ${style.name}`,
    `Lighting mood : accent ${style.scene.accent.toUpperCase()} / ${style.scene.accent2.toUpperCase()} · cove LEDs ${rc.cove ? 'ON' : 'off'} · lamp ${style.scene.lampColor}`,
    `Delivery      : ZIP ${form.zip || '—'} · ${form.date || 'flexible'} · ${form.window}`,
    `Client        : ${form.name || '—'} · ${form.contact || '—'}`,
    `Order         : ${items.length} pieces · pricing = Amazon's live prices + crew quote`,
    '',
    'PIECES · ZONE · COORDINATES (origin = north-west floor corner)',
    ...items.map((p, i) => {
      const pl = placements[p.id]
      return `${String(i + 1).padStart(2, '0')}. ${p.name} — ${p.brand} (${p.amazonAffiliateUrl})\n    zone  : ${pl?.zone || 'With its parent piece'}\n    where : ${pl?.coords || '—'}\n    notes : ${p.placement || 'Place as shown in the 3D layout.'}`
    }),
    '',
    'WIRING & FINISH',
    '• Conceal every power/data run; one drop per zone. Program LED scene to the accent colours above.',
    '• Remove all packaging. Final walk-through against the 3D render with the client.',
    '',
    'CLIENT NOTES',
    form.notes?.trim() || '—',
  ].join('\n')
}

/** Replace with your API: await fetch('/api/installs', { method: 'POST', body: JSON.stringify(payload) }) */
async function submitInstallRequest(payload) {
  await new Promise((r) => setTimeout(r, 950))
  const ref = 'ETD-' + Math.random().toString(36).slice(2, 7).toUpperCase()
  try {
    const all = JSON.parse(localStorage.getItem('etude.installs') || '[]')
    all.push({ ref, ...payload, items: payload.items })
    localStorage.setItem('etude.installs', JSON.stringify(all).slice(0, 4_000_000))
  } catch { /* storage unavailable */ }
  return { ref }
}

/* =============================================================================
 * 3. PROCEDURAL TEXTURES (canvas-generated, cached by key)
 * ========================================================================== */

const texCache = new Map()
const cached = (key, make) => {
  if (!texCache.has(key)) texCache.set(key, make())
  return texCache.get(key)
}
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}
function canvasTexture(w, h, draw, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(makeCanvas(w, h, draw))
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.anisotropy = 8
  return t
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
const shade = (hex, dl, ds = 0) => {
  const c = new THREE.Color(hex)
  const hsl = {}
  c.getHSL(hsl, THREE.SRGBColorSpace)
  c.setHSL(hsl.h, Math.min(1, Math.max(0, hsl.s + ds)), Math.min(1, Math.max(0, hsl.l + dl)), THREE.SRGBColorSpace)
  return '#' + c.getHexString()
}
STYLE_BY_ID.custom = buildCustomStyle(DEFAULT_PALETTE)

function drawGrain(ctx, w, h, base, seed) {
  const r = rng(seed)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, shade(base, 0.02))
  g.addColorStop(0.5, shade(base, -0.02))
  g.addColorStop(1, shade(base, 0.015))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const tones = [shade(base, -0.14), shade(base, -0.08), shade(base, 0.07), shade(base, 0.11), shade(base, -0.18)]
  for (let i = 0; i < (h / 512) * 240; i++) {
    const y0 = r() * h
    const amp = 3 + r() * 14
    const f = 0.002 + r() * 0.004
    const ph = r() * 10
    ctx.strokeStyle = tones[(r() * tones.length) | 0]
    ctx.globalAlpha = 0.08 + r() * 0.22
    ctx.lineWidth = 0.6 + r() * 3
    ctx.beginPath()
    for (let x = -10; x <= w + 10; x += 10) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.7 + ph) * amp * 0.25
      x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 0.2
  ctx.fillStyle = shade(base, -0.22)
  for (let i = 0; i < (w * h) / 120; i++) ctx.fillRect(r() * w, r() * h, 2 + r() * 5, 1)
  ctx.globalAlpha = 1
}
const grainCanvas = (base, seed = 7) => cached(`grain-canvas-${base}-${seed}`, () => makeCanvas(1024, 512, (ctx, w, h) => drawGrain(ctx, w, h, base, seed)))
const woodTexture = (base) =>
  cached(`wood-${base}`, () => canvasTexture(1024, 512, (ctx) => ctx.drawImage(grainCanvas(base, 7), 0, 0)))

const plankTexture = (base) =>
  cached(`planks-${base}`, () => {
    const grain = grainCanvas(base, 3)
    return canvasTexture(
      1024,
      1024,
      (ctx, w, h) => {
        const r = rng(9)
        const rows = 8
        const ph = h / rows
        for (let i = 0; i < rows; i++) {
          let x = -r() * w * 0.5
          while (x < w) {
            const len = w * (0.4 + r() * 0.45)
            ctx.drawImage(grain, r() * (grain.width - len), r() * (grain.height - ph), len, ph, x, i * ph, len, ph)
            ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.1})`
            ctx.fillRect(x, i * ph, len, ph)
            ctx.fillStyle = 'rgba(0,0,0,.32)'
            ctx.fillRect(x, i * ph, 2, ph)
            x += len
          }
          ctx.fillStyle = 'rgba(0,0,0,.35)'
          ctx.fillRect(0, i * ph, w, 2)
        }
      },
      { repeat: [6, 6] }
    )
  })

const chevronTexture = (base) =>
  cached(`chevron-${base}`, () => {
    const grain = grainCanvas(base, 5)
    return canvasTexture(
      1024,
      1024,
      (ctx, w, h) => {
        const r = rng(4)
        const cols = 8
        const cw = w / cols
        const ph = cw * 0.42
        for (let c = 0; c < cols; c++) {
          const dir = c % 2 ? 1 : -1
          for (let y = -cw; y < h + cw; y += ph) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(c * cw, 0, cw, h)
            ctx.clip()
            ctx.translate(c * cw, y)
            ctx.transform(1, dir * 0.55, 0, 1, 0, 0)
            ctx.drawImage(grain, r() * 600, r() * 400, cw * 2, ph, 0, 0, cw, ph)
            ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.08})` : `rgba(0,0,0,${r() * 0.12})`
            ctx.fillRect(0, 0, cw, ph)
            ctx.fillStyle = 'rgba(0,0,0,.35)'
            ctx.fillRect(0, 0, cw, 1.6)
            ctx.restore()
          }
          ctx.fillStyle = 'rgba(0,0,0,.4)'
          ctx.fillRect(c * cw, 0, 1.6, h)
        }
      },
      { repeat: [5, 5] }
    )
  })

const noiseTexture = (key, base, spread, repeat, seed = 1, blotch = true) =>
  cached(key, () =>
    canvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const r = rng(seed)
        ctx.fillStyle = base
        ctx.fillRect(0, 0, w, h)
        if (blotch)
          for (let i = 0; i < 70; i++) {
            const x = r() * w
            const y = r() * h
            const rad = 30 + r() * 120
            const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
            const v = r() > 0.5 ? 255 : 0
            g.addColorStop(0, `rgba(${v},${v},${v},${spread * 0.35})`)
            g.addColorStop(1, `rgba(${v},${v},${v},0)`)
            ctx.fillStyle = g
            ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
          }
        const img = ctx.getImageData(0, 0, w, h)
        for (let i = 0; i < img.data.length; i += 4) {
          const n = (r() - 0.5) * 255 * spread
          img.data[i] += n
          img.data[i + 1] += n
          img.data[i + 2] += n
        }
        ctx.putImageData(img, 0, 0)
      },
      { repeat }
    )
  )

function floorTexture(f) {
  if (f.kind === 'planks') return plankTexture(f.base)
  if (f.kind === 'chevron') return chevronTexture(f.base)
  return noiseTexture(`concrete-${f.base}`, f.base, 0.1, [5, 5], 12)
}

const stoneTexture = (s) =>
  cached(`stone-${s.kind}-${s.base}`, () =>
    canvasTexture(1024, 1024, (ctx, w, h) => {
      const r = rng(21)
      ctx.fillStyle = s.base
      ctx.fillRect(0, 0, w, h)
      if (s.kind === 'marble') {
        for (let i = 0; i < 40; i++) {
          const x = r() * w
          const y = r() * h
          const rad = 60 + r() * 200
          const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
          g.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},.05)`)
          g.addColorStop(1, 'rgba(0,0,0,0)')
          ctx.fillStyle = g
          ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
        }
        for (let k = 0; k < 16; k++) {
          let x = r() * w
          let y = r() * h
          let a = r() * Math.PI * 2
          ctx.strokeStyle = s.vein
          ctx.globalAlpha = k < 5 ? 0.55 : 0.22
          ctx.lineWidth = k < 5 ? 1.6 + r() * 2 : 0.7
          ctx.shadowColor = s.vein
          ctx.shadowBlur = 6
          ctx.beginPath()
          ctx.moveTo(x, y)
          for (let i = 0; i < 120; i++) {
            a += (r() - 0.5) * 0.5
            x += Math.cos(a) * 9
            y += Math.sin(a) * 9
            ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
        ctx.shadowBlur = 0
      } else if (s.kind === 'travertine') {
        for (let i = 0; i < 110; i++) {
          const y = r() * h
          ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(90,60,30,.06)'
          ctx.fillRect(0, y, w, 2 + r() * 14)
        }
        for (let i = 0; i < 2600; i++) {
          ctx.fillStyle = `rgba(110,85,55,${0.15 + r() * 0.3})`
          ctx.beginPath()
          ctx.ellipse(r() * w, r() * h, 1 + r() * 7, 0.6 + r() * 1.5, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        for (let i = 0; i < 400; i++) {
          ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'
          ctx.fillRect(0, r() * h, w, 1 + r() * 6)
        }
        const img = ctx.getImageData(0, 0, w, h)
        for (let i = 0; i < img.data.length; i += 4) {
          const n = (r() - 0.5) * 22
          img.data[i] += n
          img.data[i + 1] += n
          img.data[i + 2] += n
        }
        ctx.putImageData(img, 0, 0)
      }
      ctx.globalAlpha = 1
    })
  )

/** White-based fabric weave maps (multiplied by material colour). */
const fabricTexture = (kind) =>
  cached(`fabric-${kind}`, () =>
    canvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const r = rng(kind.length * 13)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        if (kind === 'boucle') {
          for (let i = 0; i < 9000; i++) {
            ctx.strokeStyle = `rgba(${r() > 0.5 ? '120,110,95' : '255,255,255'},${0.18 + r() * 0.25})`
            ctx.lineWidth = 1 + r()
            ctx.beginPath()
            ctx.arc(r() * w, r() * h, 1.2 + r() * 2.6, 0, Math.PI * 2)
            ctx.stroke()
          }
        } else {
          const step = kind === 'weave' ? 4 : 3
          for (let y = 0; y < h; y += step) {
            ctx.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.07})`
            ctx.fillRect(0, y, w, 1)
          }
          for (let x = 0; x < w; x += step) {
            ctx.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`
            ctx.fillRect(x, 0, 1, h)
          }
          for (let i = 0; i < 1200; i++) {
            ctx.fillStyle = `rgba(0,0,0,${r() * 0.08})`
            ctx.fillRect(r() * w, r() * h, 8 + r() * 30, 1)
          }
        }
      },
      { repeat: [3, 3] }
    )
  )

const rugTexture = (base, accent) =>
  cached(`rug-${base}-${accent}`, () =>
    canvasTexture(1024, 768, (ctx, w, h) => {
      const r = rng(31)
      ctx.fillStyle = base
      ctx.fillRect(0, 0, w, h)
      const img = ctx.getImageData(0, 0, w, h)
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (r() - 0.5) * 34
        img.data[i] += n
        img.data[i + 1] += n
        img.data[i + 2] += n
      }
      ctx.putImageData(img, 0, 0)
      ctx.strokeStyle = accent
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 6
      ctx.strokeRect(48, 48, w - 96, h - 96)
      ctx.lineWidth = 2
      ctx.strokeRect(70, 70, w - 140, h - 140)
      ctx.globalAlpha = 1
    })
  )

const plasterTexture = () => noiseTexture('plaster', '#ffffff', 0.055, [4, 1.4], 2)

const ART = {
  obsidian: (ctx, w, h) => {
    ctx.fillStyle = '#15120f'
    ctx.fillRect(0, 0, w, h)
    const g = ctx.createRadialGradient(w * 0.5, h * 1.02, 10, w * 0.5, h * 1.02, h * 0.75)
    g.addColorStop(0, '#ffcf8a')
    g.addColorStop(0.35, '#ff8a3d')
    g.addColorStop(0.7, 'rgba(120,40,10,.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255,210,160,.5)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(w * 0.12, h * 0.72)
    ctx.lineTo(w * 0.88, h * 0.72)
    ctx.stroke()
  },
  organic: (ctx, w, h) => {
    ctx.fillStyle = '#e7d8c0'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c8714a'
    ctx.beginPath()
    ctx.arc(w * 0.62, h * 0.42, h * 0.22, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#b89a74'
    ctx.fillRect(0, h * 0.64, w, h * 0.36)
    ctx.fillStyle = '#9c7c58'
    ctx.fillRect(0, h * 0.82, w, h * 0.18)
  },
  tokyo: (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#0b0d1c')
    g.addColorStop(1, '#1d1240')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    const r = rng(77)
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(56,189,248,.55)' : 'rgba(167,139,250,.5)'
      ctx.lineWidth = 1 + r() * 1.5
      const x = r() * w
      const y = r() * h
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - 6, y + 30 + r() * 60)
      ctx.stroke()
    }
    ctx.strokeStyle = '#e2f4ff'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(w * 0.68, h * 0.38, h * 0.18, 0, Math.PI * 2)
    ctx.stroke()
  },
  milanese: (ctx, w, h) => {
    ctx.fillStyle = '#efe6d8'
    ctx.fillRect(0, 0, w, h)
    const circ = (x, y, rad) => {
      ctx.shadowColor = 'rgba(90,70,40,.35)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetX = 6
      ctx.shadowOffsetY = 8
      ctx.fillStyle = '#f3ebdf'
      ctx.beginPath()
      ctx.arc(x, y, rad, 0, Math.PI * 2)
      ctx.fill()
    }
    circ(w * 0.36, h * 0.5, h * 0.26)
    circ(w * 0.6, h * 0.46, h * 0.2)
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = ctx.shadowOffsetY = 0
    ctx.strokeStyle = 'rgba(201,166,107,.8)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(w * 0.15, h * 0.84)
    ctx.lineTo(w * 0.85, h * 0.84)
    ctx.stroke()
  },
}
const artTexture = (id) =>
  cached(`art-${id}`, () =>
    canvasTexture(900, 570, id.startsWith('custom:') ? (ctx, w, h) => drawGradientArt(ctx, w, h, id.slice(7).split(',')) : ART[id])
  )
/** Abstract gradient painting for the custom palette: soft field, arcs and a sun in the user's colours. */
function drawGradientArt(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, w, h)
  stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), mixHex(c, '#f6f1ea', 0.35)))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  stops.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    const cx = w * (0.18 + (i / Math.max(1, stops.length - 1)) * 0.64)
    ctx.arc(cx, h * 0.92, h * (0.62 - i * 0.07), Math.PI, 0)
    ctx.fill()
  })
  ctx.globalAlpha = 1
  ctx.fillStyle = mixHex(stops[0], '#ffffff', 0.15)
  ctx.beginPath()
  ctx.arc(w * 0.72, h * 0.3, h * 0.12, 0, Math.PI * 2)
  ctx.fill()
  const r = rng(9)
  const img = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 14
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

/** White glow on black, used additively as wall-wash "halo". */
const haloTexture = (key, rect, blur, w = 512, h = 256, circle = false) =>
  cached('halo-' + key, () =>
    canvasTexture(
      w,
      h,
      (ctx) => {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.shadowColor = '#fff'
        ctx.shadowBlur = blur
        ctx.fillStyle = '#fff'
        for (let i = 0; i < 3; i++) {
          if (circle) {
            ctx.beginPath()
            ctx.arc(w / 2, h / 2, rect[2] * w * 0.5, 0, Math.PI * 2)
          } else rrect(ctx, rect[0] * w, rect[1] * h, rect[2] * w, rect[3] * h, 4)
          ctx.fill()
        }
      },
      { srgb: false }
    )
  )

const coneGradient = () =>
  cached('cone', () =>
    canvasTexture(
      8,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.35, '#555')
        g.addColorStop(1, '#000')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      },
      { srgb: false }
    )
  )

function screenTexture(kind, hex) {
  return cached(`screen-${kind}-${hex}`, () => {
    const dims = { wide: [2048, 870], h: [1600, 900], v: [900, 1600], laptop: [1600, 1000] }[kind]
    return canvasTexture(dims[0], dims[1], (ctx, w, h) => {
      const c = new THREE.Color(hex)
      const hsl = {}
      c.getHSL(hsl)
      const acc = `hsl(${hsl.h * 360},${Math.max(hsl.s * 100, 10)}%,${Math.min(58, Math.max(hsl.l * 100, 45))}%)`
      const acc2 = `hsl(${(hsl.h * 360 + 40) % 360},${Math.max(hsl.s * 80, 8)}%,40%)`
      ctx.fillStyle = '#07080a'
      ctx.fillRect(0, 0, w, h)
      const blob = (x, y, rad, col, a) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
        g.addColorStop(0, col)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.globalAlpha = a
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
      blob(w * 0.75, h * 0.25, Math.max(w, h) * 0.55, acc, 0.85)
      blob(w * 0.15, h * 0.85, Math.max(w, h) * 0.5, acc2, 0.6)
      blob(w * 0.5, h * 0.6, Math.max(w, h) * 0.25, '#ffffff', 0.08)
      ctx.globalAlpha = 1
      const glass = (x, y, ww, hh, a = 0.1) => {
        ctx.fillStyle = `rgba(255,255,255,${a})`
        rrect(ctx, x, y, ww, hh, Math.min(ww, hh) * 0.06)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'
        ctx.lineWidth = 2
        ctx.stroke()
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.fillRect(0, 0, w, h * 0.028 + 10)
      if (kind === 'v') {
        glass(w * 0.05, h * 0.05, w * 0.9, h * 0.9, 0.06)
        const r = rng(11)
        const cols = [acc, '#e5e7eb', '#9ca3af', acc2, '#f5d0a9']
        let y = h * 0.09
        while (y < h * 0.92) {
          let x = w * 0.1 + ((r() * 4) | 0) * 34
          const n = 1 + ((r() * 5) | 0)
          for (let i = 0; i < n && x < w * 0.88; i++) {
            const ww = 30 + r() * 150
            ctx.fillStyle = cols[(r() * cols.length) | 0]
            ctx.globalAlpha = 0.75
            rrect(ctx, x, y, ww, 14, 6)
            ctx.fill()
            x += ww + 14
          }
          ctx.globalAlpha = 1
          y += r() > 0.85 ? 56 : 32
        }
      } else if (kind === 'laptop') {
        glass(w * 0.3, h * 0.86, w * 0.4, h * 0.09, 0.16)
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i % 3 === 0 ? acc : 'rgba(255,255,255,0.55)'
          rrect(ctx, w * 0.315 + i * w * 0.0415, h * 0.875, w * 0.034, w * 0.034, 12)
          ctx.fill()
        }
        glass(w * 0.08, h * 0.12, w * 0.42, h * 0.56, 0.08)
        glass(w * 0.56, h * 0.18, w * 0.34, h * 0.3, 0.1)
      } else {
        const wide = kind === 'wide'
        glass(w * 0.03, h * 0.08, w * (wide ? 0.14 : 0.18), h * 0.6, 0.07)
        glass(w * (wide ? 0.2 : 0.24), h * 0.08, w * (wide ? 0.56 : 0.72), h * 0.6, 0.04)
        if (wide) glass(w * 0.79, h * 0.08, w * 0.18, h * 0.6, 0.07)
        glass(w * 0.03, h * 0.72, w * 0.94, h * 0.22, 0.06)
        const r = rng(5)
        for (let t = 0; t < 3; t++) {
          let x = w * 0.05
          while (x < w * 0.92) {
            const ww = 60 + r() * 260
            ctx.fillStyle = t === 0 ? acc : t === 1 ? 'rgba(255,255,255,0.35)' : acc2
            ctx.globalAlpha = 0.7
            rrect(ctx, x, h * (0.75 + t * 0.06), ww, h * 0.04, 8)
            ctx.fill()
            x += ww + 10 + r() * 40
          }
        }
        ctx.globalAlpha = 1
        ctx.fillStyle = '#fff'
        ctx.fillRect(w * 0.46, h * 0.72, 3, h * 0.22)
      }
    })
  })
}

/* =============================================================================
 * 4. 3D ENGINE
 * ========================================================================== */

const WALL_Z = -3
const LEFT_X = -3.2
const FAR = 12
const WALL_H = 3.05

const SceneCtx = createContext(null)
const useScene = () => useContext(SceneCtx)

/** Every material for a style, rebuilt (and the old set disposed) on style change. */
function useStyleMaterials(style) {
  const mats = useMemo(() => {
    const sc = style.scene
    const std = (o) => new THREE.MeshStandardMaterial(o)
    const phys = (o) => new THREE.MeshPhysicalMaterial(o)
    const fab = fabricTexture(sc.fabricKind)
    const m = {
      wall: std({ color: sc.wall, roughness: 0.95, map: plasterTexture() }),
      floor: phys({ map: floorTexture(sc.floor), roughness: sc.floor.rough, clearcoat: sc.floor.clear, clearcoatRoughness: 0.35 }),
      baseboard: std({ color: sc.baseboard, roughness: 0.7 }),
      wood: phys({ map: woodTexture(sc.wood), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
      metal: std(sc.metal),
      fabric: std({ color: sc.fabric, roughness: 0.96, map: fab, bumpMap: fab, bumpScale: 1.2 }),
      upholstery: std({ color: sc.upholstery, roughness: 0.94, map: fab, bumpMap: fab, bumpScale: 1.2 }),
      leather: phys({ color: sc.leather, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.25, sheenColor: '#ffffff' }),
      stone: phys({ map: stoneTexture(sc.stone), roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
      bedding: std({ color: sc.bedding, roughness: 1, map: fabricTexture('linen') }),
      sheet: std({ color: sc.sheet, roughness: 1, map: fabricTexture('linen') }),
      throw: std({ color: sc.throw, roughness: 1, map: fabricTexture('weave') }),
      rug: std({ map: rugTexture(sc.rug, sc.rugAccent), roughness: 1 }),
      ceramic: phys({ color: sc.ceramic, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
      curtain: std({ color: sc.curtain, roughness: 1, transparent: true, opacity: 0.86, side: THREE.DoubleSide, map: fabricTexture('linen') }),
      window: new THREE.MeshBasicMaterial({ color: new THREE.Color(sc.window).multiplyScalar(sc.windowI), toneMapped: false }),
      lampGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(sc.lampColor).multiplyScalar(2.6), toneMapped: false }),
      art: std({ map: artTexture(sc.art), roughness: 0.9 }),
      felt: std({ color: shade(sc.wall, -0.35), roughness: 1, map: fabricTexture('linen') }),
      mesh: std({ color: '#1b1c1f', roughness: 0.8, transparent: true, opacity: 0.82, side: THREE.DoubleSide, map: fabricTexture('weave') }),
      chairMat: null,
    }
    m.chairMat = sc.chairKind === 'leather' ? m.leather : m.fabric
    m.topMat = sc.consoleTop === 'stone' ? m.stone : m.wood
    m.sofa = style.id === 'milanese' ? m.leather : m.upholstery
    return m
  }, [style])
  useEffect(() => () => Object.values(mats).forEach((m) => m && m.dispose && m.dispose()), [mats])
  return mats
}

/** Style-independent materials. */
function useFixedMaterials() {
  return useMemo(
    () => ({
      alu: new THREE.MeshStandardMaterial({ color: '#c9cbcf', metalness: 1, roughness: 0.32 }),
      spaceBlack: new THREE.MeshStandardMaterial({ color: '#1a1b1e', metalness: 0.85, roughness: 0.42 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#e8e8ea', metalness: 1, roughness: 0.12 }),
      matteBlack: new THREE.MeshStandardMaterial({ color: '#0e0e10', metalness: 0.1, roughness: 0.75 }),
      shadow: new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }),
      mirror: new THREE.MeshPhysicalMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.14, envMapIntensity: 0.6 }),
      tubWhite: new THREE.MeshPhysicalMaterial({ color: '#f7f5f0', roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
      tubWater: new THREE.MeshPhysicalMaterial({ color: '#bcd6dd', roughness: 0.05, metalness: 0.1, clearcoat: 1 }),
      deskMat: new THREE.MeshStandardMaterial({ color: '#4a4744', roughness: 1, map: fabricTexture('weave') }),
      concrete: new THREE.MeshStandardMaterial({ color: '#9b9791', roughness: 0.95, map: noiseTexture('concrete-planter', '#b5b1ab', 0.22, [1, 1], 21) }),
      soil: new THREE.MeshStandardMaterial({ color: '#2a211b', roughness: 1 }),
      leaf: new THREE.MeshStandardMaterial({ color: '#7f9e86', roughness: 0.55 }),
      coffee: new THREE.MeshStandardMaterial({ color: '#2a170c', roughness: 0.15 }),
      cork: new THREE.MeshStandardMaterial({ color: '#b58a5e', roughness: 1 }),
      stem: new THREE.MeshStandardMaterial({ color: '#3d2a1c', roughness: 0.9 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#dfe9ea', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 1.4, side: THREE.DoubleSide }),
    }),
    []
  )
}

/* ---------- tiny geometry helpers ---------- */

const B = ({ s, p, r, m, c = true, rc = true }) => (
  <mesh position={p} rotation={r} material={m} castShadow={c} receiveShadow={rc}>
    <boxGeometry args={s} />
  </mesh>
)
const RB = ({ s, p, r, m, rad = 0.012, c = true }) => (
  <RoundedBox args={s} radius={Math.min(rad, Math.min(...s) / 2 - 0.0005)} smoothness={4} position={p} rotation={r} material={m} castShadow={c} receiveShadow />
)
const Cy = ({ a, p, r, m, c = true }) => (
  <mesh position={p} rotation={r} material={m} castShadow={c} receiveShadow>
    <cylinderGeometry args={a} />
  </mesh>
)

/* ---------- product picking + labels ---------- */

function Product({ slots, anchor = [0, 0.4, 0], children, ...props }) {
  const { setHovered, onPick, registry, interactive, pick, rc } = useScene()
  const gone = (!!rc?.hidden?.length && slots.every(([s]) => rc.hidden.includes(s))) || (!!rc?.off?.length && slots.every(([s]) => rc.off.includes(s)))
  const ids = slots.map(([s, v]) => pick(s, v)?.id).filter(Boolean)
  const key = ids[0]
  const idsKey = ids.join('|')
  const ref = useRef()
  useEffect(() => {
    if (!key) return
    const list = idsKey.split('|')
    list.forEach((id) => registry.anchors.set(id, { obj: ref.current, anchor: new THREE.Vector3(...anchor), primary: id === key }))
    return () => list.forEach((id) => registry.anchors.delete(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, registry])
  if (gone) return null
  return (
    <group
      ref={ref}
      {...props}
      onPointerOver={(e) => {
        if (!interactive || !key) return
        e.stopPropagation()
        setHovered({ key, ids })
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered((h) => (h?.key === key ? null : h))
        document.body.style.cursor = ''
      }}
      onClick={(e) => {
        if (!interactive || !key) return
        e.stopPropagation()
        onPick(key)
      }}
    >
      {children}
    </group>
  )
}

function LabelProjector({ registry }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    registry.els.forEach((el, k) => {
      const a = registry.anchors.get(k === '__tooltip' ? registry.hovered : k)
      if (!a || !a.obj) {
        el.style.opacity = '0'
        return
      }
      v.copy(a.anchor)
      a.obj.localToWorld(v)
      v.project(camera)
      const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -100%)`
      el.style.opacity = visible ? '1' : '0'
    })
  })
  return null
}

/* ---------- light fixtures ---------- */

function Halo({ textureKey, rect, blur, size, position, rotation, intensity = 1, circle = false, color, alt = false }) {
  const { live } = useScene()
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({
      map: circle ? haloTexture(textureKey, rect, blur, 512, 512, true) : haloTexture(textureKey, rect, blur),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: intensity,
    })
    if (color) m.color = new THREE.Color(color)
    else m.color = alt ? live.halo2 : live.halo // shared, lerped colour instance
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textureKey, live, color, alt])
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh position={position} rotation={rotation} material={mat} renderOrder={2}>
      <planeGeometry args={size} />
    </mesh>
  )
}

function LedStrip({ args, position, alt = false }) {
  const { live } = useScene()
  return (
    <mesh position={position} material={alt ? live.ledMat2 : live.ledMat}>
      <boxGeometry args={args} />
    </mesh>
  )
}

/** Warm practical light whose intensity follows the active style. */
function LampLight({ position, factor = 1, distance = 3.2 }) {
  const { live, style } = useScene()
  const ref = useRef()
  useFrame(() => {
    if (!ref.current) return
    ref.current.intensity = live.lampI * factor
    ref.current.color.set(style.scene.lampColor)
  })
  return <pointLight ref={ref} position={position} distance={distance} decay={2} />
}

/* ---------- room shell ---------- */

function Curtain({ width = 0.6, height = 2.75, position, rotation }) {
  const { mats } = useScene()
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 48, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      p.setZ(i, Math.sin((x / width) * Math.PI * 9) * 0.035)
    }
    g.computeVertexNormals()
    return g
  }, [width, height])
  return <mesh geometry={geo} position={position} rotation={rotation} material={mats.curtain} castShadow receiveShadow />
}

function Window() {
  const { mats, fixed } = useScene()
  const W = 1.4
  const H = 2.1
  const y = 1.47
  return (
    <group position={[LEFT_X + 0.006, 0, 0.95]} rotation-y={Math.PI / 2}>
      <mesh position={[0, y, 0]} material={mats.window}>
        <planeGeometry args={[W, H]} />
      </mesh>
      <B s={[W + 0.1, 0.05, 0.07]} p={[0, y + H / 2 + 0.025, 0.02]} m={mats.metal} />
      <B s={[W + 0.1, 0.05, 0.07]} p={[0, y - H / 2 - 0.025, 0.02]} m={mats.metal} />
      <B s={[0.05, H, 0.07]} p={[-W / 2 - 0.025, y, 0.02]} m={mats.metal} />
      <B s={[0.05, H, 0.07]} p={[W / 2 + 0.025, y, 0.02]} m={mats.metal} />
      <B s={[0.025, H, 0.04]} p={[0, y, 0.02]} m={mats.metal} />
      <B s={[W, 0.025, 0.04]} p={[0, y + 0.5, 0.02]} m={mats.metal} />
      <B s={[W + 0.2, 0.035, 0.16]} p={[0, y - H / 2 - 0.06, 0.07]} m={mats.topMat} />
      <Cy a={[0.012, 0.012, 2.7, 12]} p={[0, 2.84, 0.14]} r={[0, 0, Math.PI / 2]} m={fixed.chrome} />
      <Curtain position={[-0.98, 1.43, 0.14]} />
      <Curtain position={[0.98, 1.43, 0.14]} />
    </group>
  )
}

function Cove() {
  const span = FAR - LEFT_X
  const cx = (LEFT_X + FAR) / 2
  const { mats } = useScene()
  return (
    <group>
      <B s={[span, 0.1, 0.3]} p={[cx, WALL_H - 0.08, WALL_Z + 0.15]} m={mats.baseboard} c={false} />
      <LedStrip args={[span, 0.008, 0.008]} position={[cx, WALL_H - 0.135, WALL_Z + 0.28]} />
      <Halo textureKey="cove" rect={[0.0, 0.0, 1, 0.035]} blur={36} size={[span, 1.7]} position={[cx, WALL_H - 0.95, WALL_Z + 0.004]} intensity={0.9} />
    </group>
  )
}

function FloorVase({ position }) {
  const { mats, fixed } = useScene()
  const profile = useMemo(
    () => [[0, 0], [0.13, 0], [0.17, 0.12], [0.15, 0.42], [0.07, 0.6], [0.075, 0.64], [0.06, 0.64]].map(([x, y]) => new THREE.Vector2(x, y)),
    []
  )
  const branches = useMemo(() => {
    const r = rng(42)
    return Array.from({ length: 9 }, () => ({ rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.6, h: 0.7 + r() * 0.6 }))
  }, [])
  return (
    <group position={position}>
      <mesh material={mats.ceramic} castShadow receiveShadow>
        <latheGeometry args={[profile, 48]} />
      </mesh>
      {branches.map((b, i) => (
        <mesh key={i} position={[0, 0.62, 0]} rotation={[b.rx, 0, b.rz]} material={fixed.stem} castShadow>
          <cylinderGeometry args={[0.003, 0.006, b.h, 5]} />
        </mesh>
      ))}
    </group>
  )
}

/** Film only (owner, Dec 16, 2026: "filmed in a high-end luxury skyscraper"): floor-to-ceiling glass on the far part of both walls. */
const GLASS_X = 3.4
const GLASS_Z = 0.2
function GlassRun({ from, to, along }) {
  const { mats } = useScene()
  const glass = useMemo(() => new THREE.MeshBasicMaterial({ color: '#9fb4d0', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }), [])
  const len = to - from
  const n = Math.max(1, Math.round(len / 1.45))
  const at = (u) => (along === 'x' ? [from + u, 0, WALL_Z] : [LEFT_X, 0, from + u])
  const rot = along === 'x' ? 0 : Math.PI / 2
  return (
    <group>
      <mesh position={along === 'x' ? [(from + to) / 2, WALL_H / 2, WALL_Z] : [LEFT_X, WALL_H / 2, (from + to) / 2]} rotation-y={rot} material={glass}>
        <planeGeometry args={[len, WALL_H]} />
      </mesh>
      {Array.from({ length: n + 1 }, (_, i) => {
        const p = at((len * i) / n)
        return <B key={i} s={along === 'x' ? [0.05, WALL_H, 0.08] : [0.08, WALL_H, 0.05]} p={[p[0], WALL_H / 2, p[2]]} m={mats.metal} />
      })}
      <B s={along === 'x' ? [len, 0.08, 0.1] : [0.1, 0.08, len]} p={along === 'x' ? [(from + to) / 2, 0.04, WALL_Z] : [LEFT_X, 0.04, (from + to) / 2]} m={mats.metal} />
    </group>
  )
}

function RoomShell({ cove, glass = false }) {
  const { mats } = useScene()
  const W = FAR - LEFT_X
  const D = FAR - WALL_Z
  if (glass) {
    const bw = GLASS_X - LEFT_X
    const lw = GLASS_Z - WALL_Z
    return (
      <group>
        <mesh rotation-x={-Math.PI / 2} position={[(LEFT_X + FAR) / 2, 0, (WALL_Z + FAR) / 2]} receiveShadow material={mats.floor}>
          <planeGeometry args={[W, D]} />
        </mesh>
        <mesh position={[LEFT_X + bw / 2, WALL_H / 2, WALL_Z]} receiveShadow material={mats.wall}>
          <planeGeometry args={[bw, WALL_H]} />
        </mesh>
        <mesh position={[LEFT_X, WALL_H / 2, WALL_Z + lw / 2]} rotation-y={Math.PI / 2} receiveShadow material={mats.wall}>
          <planeGeometry args={[lw, WALL_H]} />
        </mesh>
        <B s={[bw, 0.11, 0.018]} p={[LEFT_X + bw / 2, 0.055, WALL_Z + 0.009]} m={mats.baseboard} />
        <B s={[0.018, 0.11, lw]} p={[LEFT_X + 0.009, 0.055, WALL_Z + lw / 2]} m={mats.baseboard} />
        <GlassRun from={GLASS_X} to={FAR} along="x" />
        <GlassRun from={GLASS_Z} to={FAR} along="z" />
        {cove && <Cove />}
      </group>
    )
  }
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(LEFT_X + FAR) / 2, 0, (WALL_Z + FAR) / 2]} receiveShadow material={mats.floor}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* single-sided walls: invisible from behind, so the camera never clips */}
      <mesh position={[(LEFT_X + FAR) / 2, WALL_H / 2, WALL_Z]} receiveShadow material={mats.wall}>
        <planeGeometry args={[W, WALL_H]} />
      </mesh>
      <mesh position={[LEFT_X, WALL_H / 2, (WALL_Z + FAR) / 2]} rotation-y={Math.PI / 2} receiveShadow material={mats.wall}>
        <planeGeometry args={[D, WALL_H]} />
      </mesh>
      <B s={[W, 0.11, 0.018]} p={[(LEFT_X + FAR) / 2, 0.055, WALL_Z + 0.009]} m={mats.baseboard} />
      <B s={[0.018, 0.11, D]} p={[LEFT_X + 0.009, 0.055, (WALL_Z + FAR) / 2]} m={mats.baseboard} />
      <Window />
      {cove && <Cove />}
      <FloorVase position={[4.75, 0, -2.6]} />
    </group>
  )
}

function Rug({ slot = 'rug', size, position, anchor }) {
  const { mats } = useScene()
  return (
    <Product slots={[[slot, 'base']]} anchor={anchor}>
      <mesh position={position} material={mats.rug} receiveShadow>
        <boxGeometry args={[size[0], 0.012, size[1]]} />
      </mesh>
    </Product>
  )
}

/** Dresser / credenza with optional fluted fronts (Milanese). */
function Cabinet({ x, z, w, h, d }) {
  const { mats, fixed, style } = useScene()
  const legH = 0.1
  const bodyH = h - legH - 0.03
  const flutes = Math.floor(w / 0.046)
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.014, 0.011, legH, 12]} p={[sx * (w / 2 - 0.08), legH / 2, sz * (d / 2 - 0.07)]} m={mats.metal} />))}
      <B s={[w, bodyH, d]} p={[0, legH + bodyH / 2, 0]} m={mats.wood} />
      <B s={[w + 0.02, 0.03, d + 0.02]} p={[0, h - 0.015, 0]} m={mats.topMat} />
      {style.scene.fluted ? (
        Array.from({ length: flutes }, (_, i) => (
          <mesh key={i} position={[-w / 2 + (w / flutes) * (i + 0.5), legH + bodyH / 2, d / 2]} material={mats.wood} castShadow>
            <cylinderGeometry args={[w / flutes / 2, w / flutes / 2, bodyH - 0.04, 10, 1, false, -Math.PI / 2, Math.PI]} />
          </mesh>
        ))
      ) : (
        <>
          <B s={[0.004, bodyH - 0.02, 0.004]} p={[0, legH + bodyH / 2, d / 2 + 0.001]} m={fixed.shadow} c={false} />
          <B s={[w - 0.02, 0.004, 0.004]} p={[0, legH + bodyH / 2, d / 2 + 0.001]} m={fixed.shadow} c={false} />
          {[-1, 1].flatMap((sx) => [0.25, 0.75].map((fy) => <B key={`${sx}${fy}`} s={[0.14, 0.012, 0.016]} p={[sx * w * 0.25, legH + bodyH * fy, d / 2 + 0.01]} m={mats.metal} />))}
        </>
      )}
    </group>
  )
}

function ShelfDecor({ position }) {
  const { mats, style } = useScene()
  const books = style.scene.books
  return (
    <group position={position}>
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.03, 0.17]} />
        <meshStandardMaterial color={books[3]} roughness={0.9} />
      </mesh>
      <mesh position={[0.01, 0.042, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.21, 0.024, 0.15]} />
        <meshStandardMaterial color={books[0]} roughness={0.9} />
      </mesh>
      <mesh position={[0.01, 0.1, 0]} material={mats.metal} castShadow>
        <sphereGeometry args={[0.045, 40, 24]} />
      </mesh>
    </group>
  )
}

function Vase({ position, h = 0.28 }) {
  const { mats, fixed } = useScene()
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} material={mats.ceramic} castShadow receiveShadow>
        <cylinderGeometry args={[0.045, 0.07, h, 40]} />
      </mesh>
      {[-0.25, 0.1, 0.35].map((rz, i) => (
        <mesh key={i} position={[0, h + 0.18, 0]} rotation={[i * 0.2 - 0.2, 0, rz]} material={fixed.stem} castShadow>
          <cylinderGeometry args={[0.002, 0.004, 0.42, 5]} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- BEDROOM ---------- */

const BED = { x: 0.4, zHead: -2.94, w: 1.95, l: 2.25 }

function Bed({ variant }) {
  const { mats } = useScene()
  const { w, l, zHead } = BED
  const cz = zHead + l / 2
  const mY = variant === 'canopy' ? 0.32 : variant === 'upholstered' || variant === 'wingback' ? 0.28 : 0.24
  const W = w + 0.36
  const chan = 9
  return (
    <Product slots={[['bed', variant], ['bedding', 'set']]} anchor={[0, variant === 'canopy' ? 2.45 : 1.65, cz - 0.4]} position={[BED.x, 0, 0]}>
      {/* frame */}
      {variant === 'platform' && (
        <>
          <B s={[w + 0.16, 0.2, l + 0.08]} p={[0, 0.14, cz]} m={mats.wood} />
          <B s={[w + 0.16, 0.62, 0.06]} p={[0, 0.55, zHead]} m={mats.wood} />
        </>
      )}
      {variant === 'upholstered' && (
        <>
          <RB s={[w + 0.16, 0.24, l + 0.08]} p={[0, 0.16, cz]} m={mats.upholstery} rad={0.04} />
          <B s={[W, 1.3, 0.05]} p={[0, 0.75, zHead - 0.04]} m={mats.upholstery} />
          {Array.from({ length: chan }, (_, i) => (
            <RB key={i} s={[W / chan - 0.012, 1.28, 0.13]} p={[-W / 2 + (W / chan) * (i + 0.5), 0.76, zHead + 0.03]} m={mats.upholstery} rad={0.05} />
          ))}
        </>
      )}
      {variant === 'canopy' && (
        <>
          <B s={[w + 0.12, 0.12, l + 0.05]} p={[0, 0.26, cz]} m={mats.wood} />
          {[-1, 1].flatMap((sx) =>
            [zHead + 0.03, zHead + l + 0.04].map((z) => <B key={`${sx}${z}`} s={[0.045, 2.3, 0.045]} p={[sx * (w / 2 + 0.08), 1.15, z]} m={mats.metal} />)
          )}
          {[-1, 1].map((sx) => (
            <B key={sx} s={[0.04, 0.04, l + 0.05]} p={[sx * (w / 2 + 0.08), 2.285, cz + 0.005]} m={mats.metal} />
          ))}
          {[zHead + 0.03, zHead + l + 0.04].map((z) => (
            <B key={z} s={[w + 0.2, 0.04, 0.04]} p={[0, 2.285, z]} m={mats.metal} />
          ))}
          <RB s={[w, 0.85, 0.06]} p={[0, 0.85, zHead + 0.03]} m={mats.upholstery} rad={0.025} />
          <Curtain width={0.38} height={2.22} position={[-(w / 2 + 0.2), 1.16, zHead + 0.12]} rotation={[0, Math.PI / 2, 0]} />
          <Curtain width={0.38} height={2.22} position={[w / 2 + 0.2, 1.16, zHead + 0.12]} rotation={[0, Math.PI / 2, 0]} />
        </>
      )}
      {variant === 'wingback' && (
        <>
          <Cushion s={[w + 0.2, 0.26, l + 0.1]} p={[0, 0.16, cz + 0.02]} m={mats.upholstery} rad={0.08} crown={0} />
          <group position={[0, 0, zHead + 0.06 + 1.35]}>
            <mesh geometry={arcBandGeometry(1.35, 0.2, 1.72, 1.28, 0.08, 0)} material={mats.upholstery} castShadow receiveShadow />
            <mesh geometry={arcBandGeometry(1.25, 0.08, 1.5, 1.12, 0.035, 0)} position-y={0.08} material={mats.upholstery} castShadow receiveShadow />
          </group>
        </>
      )}
      {/* dressed mattress */}
      <RB s={[1.86, 0.24, 2.06]} p={[0, mY + 0.12, cz + 0.04]} m={mats.sheet} rad={0.06} />
      <RB s={[1.94, 0.07, 1.5]} p={[0, mY + 0.255, cz + 0.33]} m={mats.bedding} rad={0.03} />
      <RB s={[1.94, 0.26, 0.05]} p={[0, mY + 0.13, cz + 1.1]} m={mats.bedding} rad={0.02} />
      {[-1, 1].map((s) => (
        <RB key={s} s={[0.05, 0.26, 1.5]} p={[s * 0.97, mY + 0.13, cz + 0.33]} m={mats.bedding} rad={0.02} />
      ))}
      <RB s={[1.94, 0.08, 0.28]} p={[0, mY + 0.27, cz - 0.36]} m={mats.sheet} rad={0.035} />
      {[-1, 1].map((s) => (
        <RB key={s} s={[0.74, 0.18, 0.42]} p={[s * 0.46, mY + 0.37, zHead + 0.33]} r={[-0.45, 0, 0]} m={mats.sheet} rad={0.08} />
      ))}
      {[-1, 1].map((s) => (
        <RB key={s} s={[0.62, 0.15, 0.36]} p={[s * 0.44, mY + 0.33, zHead + 0.56]} r={[-0.3, 0, 0]} m={mats.bedding} rad={0.07} />
      ))}
      <RB s={[0.46, 0.14, 0.3]} p={[0, mY + 0.33, zHead + 0.74]} r={[-0.35, 0, 0]} m={mats.throw} rad={0.06} />
      <RB s={[1.98, 0.035, 0.55]} p={[0, mY + 0.305, cz + 0.72]} m={mats.throw} rad={0.015} />
      {[-1, 1].map((s) => (
        <RB key={s} s={[0.035, 0.24, 0.55]} p={[s * 0.995, mY + 0.19, cz + 0.72]} m={mats.throw} rad={0.015} />
      ))}
    </Product>
  )
}

function Nightstands({ variant }) {
  const { mats, fixed } = useScene()
  const xs = [BED.x - (BED.w / 2 + 0.47), BED.x + (BED.w / 2 + 0.47)]
  return (
    <Product slots={[['nightstand', variant], ['lighting', variant]]} anchor={[xs[1], variant === 'sconce' ? 1.55 : 1.05, -2.7]}>
      {xs.map((x, i) => (
        <group key={i}>
          {variant === 'floating' && (
            <>
              <B s={[0.54, 0.2, 0.4]} p={[x, 0.52, -2.8]} m={mats.wood} />
              <LedStrip args={[0.48, 0.006, 0.006]} position={[x, 0.416, -2.63]} />
              <Halo textureKey="ns" rect={[0.22, 0.06, 0.56, 0.05]} blur={34} size={[1.0, 0.7]} position={[x, 0.08, WALL_Z + 0.004]} />
              <Cy a={[0.05, 0.06, 0.03, 32]} p={[x, 0.635, -2.74]} m={mats.metal} />
              <mesh position={[x, 0.76, -2.74]} material={mats.lampGlow}>
                <sphereGeometry args={[0.11, 40, 24]} />
              </mesh>
              <LampLight position={[x, 0.78, -2.55]} />
            </>
          )}
          {variant === 'stone' && (
            <>
              <Cy a={[0.22, 0.24, 0.52, 48]} p={[x, 0.26, -2.68]} m={mats.stone} />
              <Cy a={[0.04, 0.08, 0.22, 32]} p={[x, 0.63, -2.72]} m={mats.stone} />
              <mesh position={[x, 0.735, -2.72]} material={mats.ceramic} castShadow>
                <sphereGeometry args={[0.17, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              <mesh position={[x, 0.737, -2.72]} rotation-x={Math.PI / 2} material={mats.lampGlow}>
                <circleGeometry args={[0.165, 40]} />
              </mesh>
              <LampLight position={[x, 0.62, -2.5]} />
            </>
          )}
          {variant === 'sconce' && (
            <>
              <B s={[0.5, 0.03, 0.38]} p={[x, 0.56, -2.74]} m={mats.wood} />
              <B s={[0.46, 0.02, 0.34]} p={[x, 0.2, -2.74]} m={mats.wood} />
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.008, 0.008, 0.56, 8]} p={[x + sx * 0.22, 0.28, -2.74 + sz * 0.16]} m={mats.metal} />))}
              <Cy a={[0.055, 0.055, 0.012, 32]} p={[x, 1.32, -2.993]} r={[Math.PI / 2, 0, 0]} m={mats.metal} />
              <B s={[0.016, 0.016, 0.12]} p={[x, 1.32, -2.93]} m={mats.metal} />
              <mesh position={[x, 1.32, -2.86]} material={mats.lampGlow}>
                <cylinderGeometry args={[0.042, 0.042, 0.22, 32]} />
              </mesh>
              <Halo textureKey="sconce" rect={[0.42, 0.16, 0.16, 0.68]} blur={46} size={[0.9, 1.5]} position={[x, 1.32, WALL_Z + 0.004]} color={shade('#ffd9a6', 0)} intensity={0.6} />
              <LampLight position={[x, 1.3, -2.7]} />
              <mesh position={[x + 0.1, 0.6, -2.72]} material={mats.ceramic} castShadow>
                <cylinderGeometry args={[0.035, 0.045, 0.09, 32]} />
              </mesh>
            </>
          )}
          <mesh position={[x - 0.12, variant === 'stone' ? 0.535 : variant === 'sconce' ? 0.59 : 0.635, -2.62]} castShadow receiveShadow material={fixed.matteBlack}>
            <boxGeometry args={[0.14, 0.02, 0.1]} />
          </mesh>
        </group>
      ))}
    </Product>
  )
}

function Dresser() {
  const { mats, fixed } = useScene()
  const x = 3.3
  const z = -2.76
  return (
    <group>
      <Product slots={[['console', 'base']]} anchor={[x, 1.0, z]}>
        <Cabinet x={x} z={z} w={1.5} h={0.8} d={0.46} />
        <Vase position={[x - 0.5, 0.8, z]} />
        <ShelfDecor position={[x + 0.3, 0.8, z]} />
      </Product>
      <Product slots={[['mirror', 'round']]} anchor={[x, 2.18, z]}>
        <mesh position={[x, 1.66, WALL_Z + 0.03]} material={mats.metal} castShadow>
          <torusGeometry args={[0.45, 0.014, 16, 96]} />
        </mesh>
        <mesh position={[x, 1.66, WALL_Z + 0.025]} material={fixed.mirror}>
          <circleGeometry args={[0.45, 96]} />
        </mesh>
      </Product>
    </group>
  )
}

function ArcLamp() {
  const { mats } = useScene()
  const pts = useMemo(
    () => [[0, 0.06, 0], [0, 1.3, 0], [-0.12, 1.86, 0.12], [-0.5, 2.0, 0.4], [-0.85, 1.83, 0.62]].map((p) => new THREE.Vector3(...p)),
    []
  )
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts), [pts])
  return (
    <group position={[3.95, 0, -1.3]}>
      <Cy a={[0.17, 0.17, 0.06, 40]} p={[0, 0.03, 0]} m={mats.stone} />
      <mesh material={mats.metal} castShadow>
        <tubeGeometry args={[curve, 64, 0.012, 8, false]} />
      </mesh>
      <mesh position={[-0.85, 1.83, 0.62]} material={mats.metal} castShadow>
        <sphereGeometry args={[0.17, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[-0.85, 1.832, 0.62]} rotation-x={Math.PI / 2} material={mats.lampGlow}>
        <circleGeometry args={[0.16, 40]} />
      </mesh>
      <LampLight position={[-0.85, 1.65, 0.62]} factor={1.2} />
    </group>
  )
}

function LoungeChair({ position = [2.85, 0, -0.85], rotation = -0.8 }) {
  const { mats } = useScene()
  const m = mats.chairMat
  return (
    <group position={position} rotation-y={rotation}>
      <Cushion s={[0.74, 0.12, 0.72]} p={[0, 0.27, 0.02]} m={m} rad={0.04} crown={0} />
      <Cushion s={[0.6, 0.1, 0.62]} p={[0, 0.37, 0.05]} m={m} rad={0.05} crown={0.035} />
      <Cushion s={[0.74, 0.62, 0.18]} p={[0, 0.66, -0.3]} r={[-0.15, 0, 0]} m={m} rad={0.08} crown={0.04} axis="z" />
      {[-1, 1].map((s) => (
        <Cushion key={s} s={[0.13, 0.42, 0.74]} p={[s * 0.37, 0.43, 0]} m={m} rad={0.06} crown={0.012} />
      ))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.018, 0.013, 0.24, 12]} p={[sx * 0.32, 0.12, sz * 0.28]} m={mats.wood} />))}
      <Pillow w={0.4} h={0.3} t={0.13} p={[0.04, 0.55, -0.15]} r={[-0.35, 0.12, 0.04]} m={mats.throw} />
    </group>
  )
}

function WallArt({ position, size = [1.5, 0.95] }) {
  const { mats } = useScene()
  return (
    <group position={position}>
      <B s={[size[0] + 0.04, size[1] + 0.04, 0.035]} p={[0, 0, 0]} m={mats.metal} />
      <mesh position={[0, 0, 0.0185]} material={mats.art}>
        <planeGeometry args={size} />
      </mesh>
    </group>
  )
}

/** Open laptop in local space (base at y=0, screen facing +z). */
function LaptopBody({ size = 0.31 }) {
  const { fixed } = useScene()
  const d = size * 0.7
  return (
    <group>
      <RoundedBox args={[size, 0.012, d]} radius={0.004} smoothness={3} position={[0, 0.006, 0]} material={fixed.spaceBlack} castShadow receiveShadow />
      <mesh position={[0, 0.0125, 0.015]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[size * 0.86, d * 0.45]} />
        <meshStandardMaterial color="#0a0a0b" roughness={0.6} />
      </mesh>
      <group position={[0, 0.012, -d / 2]} rotation-x={-0.32}>
        <RoundedBox args={[size, d * 0.95, 0.007]} radius={0.003} smoothness={3} position={[0, (d * 0.95) / 2, -0.0035]} material={fixed.spaceBlack} castShadow />
        <mesh position={[0, (d * 0.95) / 2, 0.0002]}>
          <planeGeometry args={[size * 0.94, d * 0.86]} />
          <ScreenMaterial kind="laptop" />
        </mesh>
      </group>
    </group>
  )
}

function SideChair({ position, rotation }) {
  const { mats } = useScene()
  return (
    <group position={position} rotation={rotation}>
      <RB s={[0.46, 0.07, 0.44]} p={[0, 0.46, 0]} m={mats.upholstery} rad={0.03} />
      <RB s={[0.44, 0.4, 0.05]} p={[0, 0.74, 0.21]} r={[0.1, 0, 0]} m={mats.upholstery} rad={0.022} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.014, 0.011, 0.43, 10]} p={[sx * 0.19, 0.215, sz * 0.18]} m={mats.wood} />))}
    </group>
  )
}

function DeskNook() {
  const { mats, fixed } = useScene()
  const z = -1.35
  const top = 0.76
  const archShape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.35, -0.55)
    s.lineTo(0.35, -0.55)
    s.lineTo(0.35, 0.2)
    s.absarc(0, 0.2, 0.35, 0, Math.PI, false)
    s.lineTo(-0.35, -0.55)
    return s
  }, [])
  return (
    <group>
      <Product slots={[['nookdesk', 'base'], ['nooklaptop', 'base']]} anchor={[LEFT_X + 0.3, 1.1, z]}>
        <group position={[LEFT_X + 0.3, 0, z]}>
          <B s={[0.56, 0.035, 1.15]} p={[0, top - 0.0175, 0]} m={mats.wood} />
          <B s={[0.45, 0.08, 0.42]} p={[-0.02, top - 0.075, 0.28]} m={mats.wood} />
          {[-0.53, 0.53].map((sz) => (
            <group key={sz}>
              <B s={[0.025, top - 0.035, 0.025]} p={[0.22, (top - 0.035) / 2, sz]} m={mats.metal} />
              <B s={[0.025, top - 0.035, 0.025]} p={[-0.22, (top - 0.035) / 2, sz]} m={mats.metal} />
              <B s={[0.47, 0.025, 0.025]} p={[0, 0.0125, sz]} m={mats.metal} />
            </group>
          ))}
          <group position={[0.03, top, -0.05]} rotation-y={Math.PI / 2}>
            <LaptopBody />
          </group>
          <Vase position={[-0.08, top, -0.45]} h={0.2} />
        </group>
      </Product>
      <Product slots={[['nookmirror', 'base']]} anchor={[LEFT_X + 0.05, 2.35, z]}>
        <group position={[LEFT_X + 0.012, 1.58, z]} rotation-y={Math.PI / 2}>
          <mesh scale={1.06} position={[0, -0.012, 0]} material={mats.metal}>
            <shapeGeometry args={[archShape, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={fixed.mirror}>
            <shapeGeometry args={[archShape, 48]} />
          </mesh>
        </group>
      </Product>
      <Product slots={[['nookchair', 'base']]} anchor={[LEFT_X + 0.95, 1.05, z]}>
        <SideChair position={[LEFT_X + 0.92, 0, z + 0.05]} rotation={[0, Math.PI / 2 + 0.25, 0]} />
      </Product>
    </group>
  )
}

function Bedroom({ b }) {
  return (
    <>
      <Bed variant={b.bed} />
      <Nightstands variant={b.nightstand} />
      <Dresser />
      {b.chair && (
        <Product slots={[['accentchair', 'base'], ['floorlamp', 'base']]} anchor={[2.85, 1.15, -0.85]}>
          <LoungeChair />
          <ArcLamp />
        </Product>
      )}
      {b.nook && <DeskNook />}
      {b.bench && <EndBench />}
      {b.rug && <Rug size={[3.5, 2.9]} position={[BED.x, 0.006, -1.35]} anchor={[BED.x - 1.3, 0.2, -0.2]} />}
      {b.art && (
        <Product slots={[['art', 'base']]} anchor={[BED.x, 2.55, WALL_Z]}>
          <WallArt position={[BED.x, 1.98, WALL_Z + 0.02]} />
        </Product>
      )}
    </>
  )
}

/* ---------- OFFICE ---------- */

const DESK = { x: 0, z: -2.38, w: 1.9, d: 0.8, top: 0.76 }

function ScreenMaterial({ kind, flipX = false }) {
  const { style } = useScene()
  const tex = useMemo(() => {
    const t = screenTexture(kind, style.scene.accent).clone()
    t.needsUpdate = true
    if (flipX) {
      t.repeat.x = -1
      t.offset.x = 1
    }
    return t
  }, [kind, style, flipX])
  useEffect(() => () => tex.dispose(), [tex])
  return <meshBasicMaterial map={tex} toneMapped={false} side={flipX ? THREE.BackSide : THREE.FrontSide} color={[1.2, 1.2, 1.2]} />
}

function ExecDesk({ variant, cove }) {
  const { mats, fixed } = useScene()
  const { w, d, top } = DESK
  return (
    <Product slots={[['desk', variant]]} anchor={[w / 2 - 0.1, top + 0.05, 0.3]} position={[DESK.x, 0, DESK.z]}>
      {variant === 'cantilever' && (
        <>
          <B s={[w, 0.06, d]} p={[0, top - 0.03, 0]} m={mats.wood} />
          <B s={[0.06, top - 0.06, d]} p={[w / 2 - 0.03, (top - 0.06) / 2, 0]} m={mats.wood} />
          <B s={[w - 0.3, 0.05, 0.22]} p={[-0.1, top - 0.085, -d / 2 - 0.11]} m={mats.metal} />
          {cove && (
            <>
              <LedStrip args={[w - 0.25, 0.006, 0.006]} position={[-0.05, top - 0.064, d / 2 - 0.06]} alt />
              <Halo textureKey="deskfloor" rect={[0.14, 0.22, 0.72, 0.56]} blur={70} size={[2.8, 1.7]} position={[-0.05, 0.004, 0.05]} rotation={[-Math.PI / 2, 0, 0]} intensity={0.55} alt />
            </>
          )}
        </>
      )}
      {variant === 'monolith' && (
        <>
          <B s={[w, 0.08, d]} p={[0, top - 0.04, 0]} m={mats.stone} />
          {[-1, 1].map((s) => (
            <B key={s} s={[0.16, top - 0.08, d - 0.06]} p={[s * (w / 2 - 0.24), (top - 0.08) / 2, 0]} m={mats.stone} />
          ))}
        </>
      )}
      {variant === 'standing' && (
        <>
          <B s={[w, 0.035, d]} p={[0, top - 0.0175, 0]} m={mats.wood} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * (w / 2 - 0.2), 0, 0]}>
              <B s={[0.085, 0.4, 0.07]} p={[0, 0.22, 0]} m={mats.metal} />
              <B s={[0.07, 0.36, 0.055]} p={[0, 0.56, 0]} m={mats.metal} />
              <B s={[0.085, 0.035, d - 0.06]} p={[0, 0.0175, 0]} m={mats.metal} />
              <B s={[0.06, 0.035, d - 0.15]} p={[0, top - 0.055, 0]} m={mats.metal} />
            </group>
          ))}
          <B s={[w - 0.4, 0.05, 0.06]} p={[0, top - 0.06, -0.1]} m={mats.metal} />
          <B s={[0.12, 0.018, 0.05]} p={[w / 2 - 0.3, top - 0.045, d / 2 - 0.03]} m={fixed.spaceBlack} />
        </>
      )}
      <B s={[1.2, 0.06, 0.13]} p={[0, top - 0.12, -d / 2 + 0.12]} m={fixed.matteBlack} />
      {cove && (
        <>
          <LedStrip args={[1.55, 0.008, 0.008]} position={[0, top - 0.1, -d / 2 + 0.01]} />
          <Halo textureKey="underdesk" rect={[0.15, 0.07, 0.7, 0.02]} blur={70} size={[2.1, 0.9]} position={[0, top - 0.5, WALL_Z - DESK.z + 0.004]} />
        </>
      )}
    </Product>
  )
}

function UltrawideMonitor() {
  const { fixed } = useScene()
  const R = 1.8
  const W = 0.8
  const H = 0.34
  const a = W / R
  const screenZ = -2.56
  const cy = DESK.top + 0.13 + H / 2
  return (
    <Product slots={[['display', 'ultrawide']]} anchor={[0, cy + 0.27, screenZ]}>
      <group position={[0, cy, screenZ + R]}>
        <mesh>
          <cylinderGeometry args={[R, R, H, 64, 1, true, Math.PI - a / 2, a]} />
          <ScreenMaterial kind="wide" flipX />
        </mesh>
        <mesh material={fixed.spaceBlack} castShadow>
          <cylinderGeometry args={[R + 0.012, R + 0.012, H + 0.018, 64, 1, true, Math.PI - (a + 0.012) / 2, a + 0.012]} />
        </mesh>
        <mesh material={fixed.spaceBlack} castShadow>
          <cylinderGeometry args={[R + 0.028, R + 0.028, H - 0.05, 48, 1, true, Math.PI - (a - 0.06) / 2, a - 0.06]} />
        </mesh>
      </group>
      <mesh position={[0, DESK.top + 0.17, screenZ - 0.07]} rotation-x={-0.12} material={fixed.alu} castShadow>
        <boxGeometry args={[0.07, 0.34, 0.018]} />
      </mesh>
      <RoundedBox args={[0.3, 0.012, 0.2]} radius={0.005} position={[0, DESK.top + 0.006, screenZ - 0.03]} material={fixed.alu} castShadow receiveShadow />
    </Product>
  )
}

function FlatMonitor({ w, h, kind, position, rotation }) {
  const { fixed } = useScene()
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[w + 0.014, h + 0.014, 0.018]} radius={0.006} smoothness={3} material={fixed.spaceBlack} castShadow />
      <mesh position={[0, 0, 0.0095]}>
        <planeGeometry args={[w, h]} />
        <ScreenMaterial kind={kind} />
      </mesh>
      <mesh position={[0, 0, -0.022]} material={fixed.spaceBlack} castShadow>
        <boxGeometry args={[0.12, 0.12, 0.03]} />
      </mesh>
    </group>
  )
}

function DualMonitors() {
  const { fixed } = useScene()
  const z = -2.6
  const pole = { x: 0.08, z: -2.73 }
  const armY = DESK.top + 0.36
  return (
    <group>
      <Product slots={[['display', 'dual-h']]} anchor={[-0.22, 1.42, z]}>
        <FlatMonitor w={0.6} h={0.34} kind="h" position={[-0.22, DESK.top + 0.36, z + 0.04]} rotation={[0, 0.1, 0]} />
      </Product>
      <Product slots={[['display', 'dual-v']]} anchor={[0.45, 1.58, z]}>
        <FlatMonitor w={0.34} h={0.6} kind="v" position={[0.45, DESK.top + 0.43, z + 0.05]} rotation={[0, -0.32, 0]} />
      </Product>
      <Product slots={[['display', 'arm']]} anchor={[pole.x, armY + 0.2, pole.z]}>
        <Cy a={[0.016, 0.016, 0.44, 24]} p={[pole.x, DESK.top + 0.22, pole.z]} m={fixed.alu} />
        <B s={[0.07, 0.02, 0.07]} p={[pole.x, DESK.top + 0.01, pole.z]} m={fixed.alu} />
        <B s={[0.3, 0.025, 0.035]} p={[pole.x - 0.15, armY, pole.z + 0.06]} r={[0, 0.35, 0]} m={fixed.alu} />
        <B s={[0.36, 0.025, 0.035]} p={[pole.x + 0.18, armY + 0.07, pole.z + 0.06]} r={[0, -0.35, 0]} m={fixed.alu} />
      </Product>
    </group>
  )
}

function LaptopDock() {
  const { fixed } = useScene()
  const tilt = 0.26
  return (
    <group position={[0, DESK.top, -2.42]}>
      <Product slots={[['display', 'dock']]} anchor={[-0.24, 0.12, 0]}>
        <B s={[0.26, 0.008, 0.24]} p={[0, 0.004, 0]} m={fixed.alu} />
        <B s={[0.24, 0.15, 0.01]} p={[0, 0.075, -0.1]} r={[-0.25, 0, 0]} m={fixed.alu} />
        <B s={[0.25, 0.008, 0.25]} p={[0, 0.072, 0.01]} r={[tilt, 0, 0]} m={fixed.alu} />
        <RoundedBox args={[0.12, 0.022, 0.07]} radius={0.006} position={[0.3, 0.011, -0.08]} material={fixed.spaceBlack} castShadow />
      </Product>
      <Product slots={[['display', 'laptop']]} anchor={[0, 0.4, -0.1]}>
        <group position={[0, 0.084, 0.01]} rotation-x={tilt}>
          <group rotation-x={0}>
            <LaptopBody size={0.355} />
          </group>
        </group>
      </Product>
    </group>
  )
}

function KeyboardMouse() {
  const { style, fixed } = useScene()
  const keysRef = useRef()
  const u = 0.0188
  const layout = useMemo(
    () => [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1],
      [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, 1],
      [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1, 1],
      [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
    ],
    []
  )
  const count = layout.flat().length
  useLayoutEffect(() => {
    if (!keysRef.current) return // switched off by a designed room type
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    const accent = new THREE.Color(style.ui.accent)
    let i = 0
    layout.forEach((row, ri) => {
      let x = -7.5 * u
      row.forEach((w, ki) => {
        m.compose(new THREE.Vector3(x + (w * u) / 2, 0, (ri - 2) * u), new THREE.Quaternion(), new THREE.Vector3(w * u - 0.0022, 1, u - 0.0022))
        keysRef.current.setMatrixAt(i, m)
        const isAccent = (ri === 0 && ki === 0) || (ri === 2 && ki === 12)
        const isMod = w > 1.2 || ki === row.length - 1
        keysRef.current.setColorAt(i, isAccent ? accent : isMod ? c.set('#3a3a3d') : c.set('#d9d6cf'))
        x += w * u
        i++
      })
    })
    keysRef.current.instanceMatrix.needsUpdate = true
    keysRef.current.instanceColor.needsUpdate = true
  }, [layout, style])
  return (
    <group position={[0, DESK.top, -2.12]}>
      <Product slots={[['peripherals', 'mat']]} anchor={[-0.38, 0.03, 0.12]}>
        <RoundedBox args={[0.9, 0.004, 0.36]} radius={0.0019} smoothness={2} position={[0, 0.002, 0]} material={fixed.deskMat} receiveShadow />
      </Product>
      <Product slots={[['peripherals', 'keyboard']]} anchor={[-0.06, 0.08, 0]}>
        <group position={[-0.06, 0.004, 0]} rotation-x={0.05}>
          <RoundedBox args={[0.305, 0.026, 0.112]} radius={0.006} smoothness={3} position={[0, 0.013, 0]} material={fixed.alu} castShadow receiveShadow />
          <instancedMesh ref={keysRef} args={[null, null, count]} position={[0, 0.03, 0]} castShadow>
            <boxGeometry args={[1, 0.009, 1]} />
            <meshStandardMaterial roughness={0.55} />
          </instancedMesh>
        </group>
      </Product>
      <Product slots={[['peripherals', 'mouse']]} anchor={[0.28, 0.07, 0]}>
        <mesh position={[0.28, 0.012, 0.01]} scale={[0.031, 0.018, 0.056]} material={fixed.spaceBlack} castShadow>
          <sphereGeometry args={[1, 32, 24]} />
        </mesh>
      </Product>
    </group>
  )
}

function StarBase({ m, caster }) {
  return Array.from({ length: 5 }, (_, i) => (
    <group key={i} rotation-y={(i / 5) * Math.PI * 2}>
      <mesh position={[0, 0.07, 0.17]} rotation-x={0.08} material={m} castShadow>
        <boxGeometry args={[0.04, 0.025, 0.34]} />
      </mesh>
      <mesh position={[0, 0.03, 0.33]} material={caster} castShadow>
        <sphereGeometry args={[0.028, 16, 12]} />
      </mesh>
    </group>
  ))
}

const CHAIR_POS = { position: [-0.48, 0, -1.45], rotation: [0, 0.55, 0] }

function ExecChair() {
  const { mats, fixed } = useScene()
  return (
    <Product slots={[['chair', 'leather']]} anchor={[0, 1.45, 0.2]} {...CHAIR_POS}>
      <StarBase m={mats.metal} caster={fixed.matteBlack} />
      <Cy a={[0.024, 0.03, 0.36, 24]} p={[0, 0.27, 0]} m={fixed.chrome} />
      <RB s={[0.56, 0.11, 0.54]} p={[0, 0.5, 0]} m={mats.leather} rad={0.04} />
      <group position={[0, 0.56, 0.27]} rotation-x={0.1}>
        {/* moulded wood shell with inset channel-stitched leather */}
        <RB s={[0.56, 0.8, 0.03]} p={[0, 0.45, 0.035]} m={mats.wood} rad={0.014} />
        {Array.from({ length: 5 }, (_, i) => (
          <RB key={i} s={[0.5, 0.138, 0.045]} p={[0, 0.13 + i * 0.142, -0.002]} m={mats.leather} rad={0.02} />
        ))}
      </group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.3, 0.6, 0.02]}>
          <B s={[0.022, 0.2, 0.022]} p={[0, 0, 0]} m={mats.metal} />
          <RB s={[0.07, 0.03, 0.3]} p={[0, 0.11, 0]} m={mats.leather} rad={0.012} />
        </group>
      ))}
    </Product>
  )
}

function MeshChair() {
  const { mats, fixed } = useScene()
  return (
    <Product slots={[['chair', 'mesh']]} anchor={[0, 1.3, 0.2]} {...CHAIR_POS}>
      <StarBase m={fixed.alu} caster={fixed.matteBlack} />
      <Cy a={[0.022, 0.03, 0.36, 24]} p={[0, 0.27, 0]} m={fixed.chrome} />
      <RB s={[0.5, 0.075, 0.48]} p={[0, 0.48, 0]} m={mats.fabric} rad={0.03} />
      <B s={[0.05, 0.26, 0.02]} p={[0, 0.6, 0.255]} m={fixed.spaceBlack} />
      <RB s={[0.48, 0.6, 0.03]} p={[0, 0.9, 0.27]} r={[0.12, 0, 0]} m={fixed.spaceBlack} rad={0.012} />
      <mesh position={[0, 0.9, 0.255]} rotation-x={0.12} material={mats.mesh}>
        <planeGeometry args={[0.44, 0.56]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.27, 0.63, 0.02]}>
          <B s={[0.025, 0.17, 0.03]} p={[0, 0, 0]} m={fixed.spaceBlack} />
          <RB s={[0.07, 0.025, 0.26]} p={[0, 0.095, 0]} m={fixed.matteBlack} rad={0.01} />
        </group>
      ))}
    </Product>
  )
}

function Credenza() {
  const x = 2.75
  const z = -2.76
  return (
    <Product slots={[['credenza', 'base']]} anchor={[x, 0.95, z]}>
      <Cabinet x={x} z={z} w={1.8} h={0.62} d={0.45} />
      <Vase position={[x - 0.62, 0.62, z]} />
      <ShelfDecor position={[x + 0.5, 0.62, z]} />
      <group position={[x + 0.05, 0.62 + 0.45, WALL_Z + 0.1]} rotation-x={-0.08}>
        <WallArt position={[0, 0, 0]} size={[0.62, 0.8]} />
      </group>
    </Product>
  )
}

function Bookshelf() {
  const { mats, fixed, style } = useScene()
  const books = useMemo(() => {
    const r = rng(17)
    const out = []
    ;[0.5, 0.94, 1.38, 1.82].forEach((y, si) => {
      let x = -0.64
      while (x < 0.62) {
        if (r() < 0.12) {
          out.push({ kind: 'obj', x: x + 0.07, y, si })
          x += 0.2
          continue
        }
        const run = 3 + ((r() * 7) | 0)
        for (let i = 0; i < run && x < 0.62; i++) {
          const w = 0.022 + r() * 0.03
          const h = 0.2 + r() * 0.15
          out.push({ kind: 'book', x: x + w / 2, y: y + 0.015 + h / 2, w, h, d: 0.2 + r() * 0.05, c: (r() * 6) | 0 })
          x += w + 0.002
        }
        x += 0.06 + r() * 0.1
      }
    })
    return out
  }, [])
  const bookList = books.filter((b) => b.kind === 'book')
  const ref = useRef()
  useLayoutEffect(() => {
    if (!ref.current) return // switched off by a designed room type
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    bookList.forEach((b, i) => {
      m.compose(new THREE.Vector3(b.x, b.y, 0.15), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d))
      ref.current.setMatrixAt(i, m)
      ref.current.setColorAt(i, c.set(style.scene.books[b.c]))
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
  }, [bookList, style])
  const shelfYs = [0.06, 0.5, 0.94, 1.38, 1.82, 2.2]
  return (
    <Product slots={[['bookshelf', 'base']]} anchor={[0, 2.45, 0.2]} position={[LEFT_X, 0, -1.75]} rotation-y={Math.PI / 2}>
      <B s={[1.4, 2.22, 0.02]} p={[0, 1.11, 0.01]} m={mats.felt} />
      {[-1, 1].map((s) => (
        <B key={s} s={[0.035, 2.22, 0.34]} p={[s * 0.6825, 1.11, 0.17]} m={mats.wood} />
      ))}
      {shelfYs.map((y) => (
        <B key={y} s={[1.33, 0.03, 0.33]} p={[0, y, 0.175]} m={mats.wood} />
      ))}
      {shelfYs.slice(1).map((y) => (
        <group key={y}>
          <LedStrip args={[1.28, 0.006, 0.006]} position={[0, y - 0.019, 0.31]} />
          <Halo textureKey="shelfback" rect={[0.04, 0.03, 0.92, 0.05]} blur={30} size={[1.32, 0.42]} position={[0, y - 0.22, 0.022]} intensity={0.8} />
        </group>
      ))}
      <instancedMesh ref={ref} args={[null, null, bookList.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      {books
        .filter((b) => b.kind === 'obj')
        .map((b, i) => (
          <mesh key={i} position={[b.x, b.y + 0.07, 0.17]} material={i % 2 ? mats.ceramic : mats.metal} castShadow>
            {i % 2 ? <cylinderGeometry args={[0.035, 0.05, 0.14, 28]} /> : <sphereGeometry args={[0.055, 32, 20]} />}
          </mesh>
        ))}
      <B s={[0.06, 0.06, 0.06]} p={[0.5, 2.25, 0.15]} m={fixed.matteBlack} />
    </Product>
  )
}

function SlatWall() {
  const { mats } = useScene()
  const n = 26
  const W = 2.5
  const H = WALL_H - 0.3
  return (
    <Product slots={[['slats', 'base']]} anchor={[-1.0, 2.5, WALL_Z]}>
      <B s={[W, H, 0.015]} p={[DESK.x, 0.12 + H / 2, WALL_Z + 0.008]} m={mats.felt} c={false} />
      {Array.from({ length: n }, (_, i) => (
        <B key={i} s={[0.034, H, 0.028]} p={[DESK.x - W / 2 + 0.03 + i * ((W - 0.06) / (n - 1)), 0.12 + H / 2, WALL_Z + 0.03]} m={mats.wood} />
      ))}
    </Product>
  )
}

function DeskLamp() {
  const { mats, fixed, live } = useScene()
  const [target] = useState(() => new THREE.Object3D())
  const armLen = 0.4
  const postH = 0.5
  const spot = useRef()
  const coneMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffd9a8', alphaMap: coneGradient(), transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    []
  )
  const coneRef = useRef()
  useLayoutEffect(() => coneRef.current?.layers.set(1), [])
  useFrame(() => {
    coneMat.opacity = live.lampCone
    if (spot.current) spot.current.intensity = 2.4 + live.lampI
  })
  return (
    <Product slots={[['desklamp', 'base']]} anchor={[0, postH + 0.12, 0]} position={[-0.82, DESK.top, -2.2]} rotation-y={0.3}>
      <Cy a={[0.07, 0.072, 0.018, 48]} p={[0, 0.009, 0]} m={mats.metal} />
      <Cy a={[0.007, 0.007, postH, 16]} p={[0, postH / 2, 0]} m={mats.metal} />
      <mesh position={[0, postH, 0]} material={fixed.chrome}>
        <sphereGeometry args={[0.014, 20, 16]} />
      </mesh>
      <Cy a={[0.006, 0.006, armLen + 0.12, 16]} p={[armLen / 2 - 0.06, postH, 0]} r={[0, 0, Math.PI / 2]} m={mats.metal} />
      <Cy a={[0.018, 0.018, 0.05, 24]} p={[-0.11, postH, 0]} r={[0, 0, Math.PI / 2]} m={fixed.chrome} />
      <group position={[armLen, postH - 0.02, 0]}>
        <RoundedBox args={[0.16, 0.018, 0.045]} radius={0.006} smoothness={3} material={mats.metal} castShadow />
        <mesh position={[0, -0.0095, 0]} rotation-x={Math.PI / 2} material={mats.lampGlow}>
          <planeGeometry args={[0.14, 0.03]} />
        </mesh>
        <spotLight ref={spot} position={[0, -0.02, 0]} target={target} color="#ffd9a8" intensity={3} angle={0.62} penumbra={0.75} distance={2.2} decay={2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.02} />
        <mesh ref={coneRef} position={[0, -0.25, 0]} material={coneMat}>
          <cylinderGeometry args={[0.06, 0.26, 0.48, 48, 1, true]} />
        </mesh>
      </group>
      <primitive object={target} position={[armLen, 0, 0]} />
    </Product>
  )
}

function MugAndPlanter() {
  const { mats, fixed } = useScene()
  const mugProfile = useMemo(
    () => [[0, 0], [0.036, 0], [0.04, 0.004], [0.041, 0.085], [0.037, 0.085], [0.036, 0.008], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y)),
    []
  )
  const leaves = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ a: i * 2.39996, tilt: 0.25 + (i / 30) * 1.15, len: 0.018 + (i / 30) * 0.022 })), [])
  return (
    <group>
      <Product slots={[['coffee', 'mug']]} anchor={[0, 0.16, 0]} position={[0.62, DESK.top, -2.05]}>
        <Cy a={[0.055, 0.055, 0.004, 48]} p={[0, 0.002, 0]} m={fixed.cork} />
        <mesh position={[0, 0.004, 0]} material={mats.ceramic} castShadow receiveShadow>
          <latheGeometry args={[mugProfile, 48]} />
        </mesh>
        <mesh position={[0, 0.074, 0]} rotation-x={-Math.PI / 2} material={fixed.coffee}>
          <circleGeometry args={[0.036, 40]} />
        </mesh>
        <mesh position={[0.04, 0.05, 0]} rotation-z={-Math.PI / 2} material={mats.ceramic} castShadow>
          <torusGeometry args={[0.022, 0.0055, 16, 32, Math.PI]} />
        </mesh>
      </Product>
      <Product slots={[['coffee', 'planter']]} anchor={[0, 0.2, 0]} position={[0.68, DESK.top, -2.4]}>
        <Cy a={[0.058, 0.05, 0.08, 6]} p={[0, 0.04, 0]} m={fixed.concrete} />
        <Cy a={[0.05, 0.05, 0.004, 24]} p={[0, 0.078, 0]} m={fixed.soil} />
        <group position={[0, 0.085, 0]}>
          {leaves.map((l, i) => (
            <group key={i} rotation-y={l.a}>
              <group rotation-x={l.tilt}>
                <mesh position={[0, l.len * 0.9, 0]} scale={[l.len * 0.45, l.len, l.len * 0.22]} material={fixed.leaf} castShadow>
                  <sphereGeometry args={[1, 12, 10]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </Product>
    </group>
  )
}

function Office({ o }) {
  return (
    <>
      <ExecDesk variant={o.desk} cove={o.cove} />
      {o.display === 'ultrawide' && <UltrawideMonitor />}
      {o.display === 'dual' && <DualMonitors />}
      {o.display === 'laptop' && <LaptopDock />}
      <KeyboardMouse />
      {o.chair === 'leather' ? <ExecChair /> : <MeshChair />}
      {o.credenza && <Credenza />}
      {o.bookshelf && <Bookshelf />}
      {o.lamp && <DeskLamp />}
      {o.slats && <SlatWall />}
      {o.coffee && <MugAndPlanter />}
      {o.lounge && (
        <Product slots={[['accentchair', 'base']]} anchor={[2.35, 1.1, -1.2]}>
          <LoungeChair position={[2.35, 0, -1.2]} rotation={-1.75} />
          <Pouf position={[1.75, 0, -0.75]} r={0.2} h={0.34} />
        </Product>
      )}
      {o.plant && (
        <Product slots={[['plant', 'base']]} anchor={[-2.55, 2.05, -0.75]}>
          <FigTree position={[-2.55, 0, -0.75]} />
        </Product>
      )}
      <Rug size={[3.2, 2.4]} position={[0.1, 0.006, -1.55]} anchor={[-1.2, 0.2, -0.5]} />
    </>
  )
}

/* ---------- LIVING ROOM ---------- */

function tvTexture(hex) {
  return cached(`tv-${hex}`, () =>
    canvasTexture(1600, 920, (ctx, w, h) => {
      const c = new THREE.Color(hex)
      const hsl = {}
      c.getHSL(hsl)
      const H = hsl.h * 360
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, `hsl(${(H + 220) % 360},45%,10%)`)
      sky.addColorStop(0.55, `hsl(${H},70%,42%)`)
      sky.addColorStop(0.75, `hsl(${(H + 18) % 360},85%,70%)`)
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)
      const sun = ctx.createRadialGradient(w * 0.62, h * 0.62, 0, w * 0.62, h * 0.62, h * 0.32)
      sun.addColorStop(0, 'rgba(255,248,230,1)')
      sun.addColorStop(0.18, 'rgba(255,230,190,0.95)')
      sun.addColorStop(1, 'rgba(255,200,150,0)')
      ctx.fillStyle = sun
      ctx.fillRect(0, 0, w, h)
      const r = rng(9)
      ;[0.66, 0.74, 0.84].forEach((base, k) => {
        ctx.fillStyle = `hsla(${(H + 200) % 360},${30 - k * 8}%,${18 - k * 5}%,${0.75 + k * 0.1})`
        ctx.beginPath()
        ctx.moveTo(0, h)
        for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * base - Math.sin(x * 0.004 + k * 2) * h * 0.05 - r() * h * 0.015)
        ctx.lineTo(w, h)
        ctx.fill()
      })
      ctx.fillStyle = 'rgba(0,0,0,0.85)'
      ctx.fillRect(0, 0, w, h * 0.07)
      ctx.fillRect(0, h * 0.93, w, h * 0.07)
    })
  )
}

const LIV = { x: 0.45, tz: -1.3 }
/**
 * Owner, Dec 11, 2026: "make sure the TV is placed where everyone sitting can see it" (applies to every room).
 * The sofa faces the TV wall (left wall) instead of sitting against the back wall with the TV off to its side;
 * the coffee table sits between them, the armchair is angled towards the screen.
 */
const LIV_SOFA = { x: 1.45, z: -1.25, rot: -Math.PI / 2 }
const LIV_TABLE = { x: -0.45, z: -1.25 }
const LIV_CHAIR = { x: -0.6, z: -2.55, rot: -0.8 }

/* ---------- soft-goods geometry: crowned cushions + pinched pillows ---------- */

const geoCache = new Map()
const cachedGeo = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make())
  return geoCache.get(key)
}
/** Rounded box whose top (axis 'y') or front (axis 'z') face is crowned like a filled cushion. */
function cushionGeometry(w, h, d, rad, crown, axis = 'y') {
  return cachedGeo(`cush-${w}-${h}-${d}-${rad}-${crown}-${axis}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 5, Math.min(rad, Math.min(w, h, d) / 2 - 0.001))
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const nx = x / (w / 2)
      if (axis === 'y' && y > 0) {
        const nz = z / (d / 2)
        const f = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz)
        pos.setY(i, y + crown * f * (y / (h / 2)))
      } else if (axis === 'z' && z > 0) {
        const ny = y / (h / 2)
        const f = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny)
        pos.setZ(i, z + crown * f * (z / (d / 2)))
      }
    }
    g.computeVertexNormals()
    return g
  })
}
/** Throw pillow: full in the middle, pinched thin at the seams and corners. */
function pillowGeometry(w, h, t) {
  return cachedGeo(`pillow-${w}-${h}-${t}`, () => {
    const g = new THREE.BoxGeometry(w, h, t, 20, 20, 6)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / (w / 2), v = pos.getY(i) / (h / 2)
      const f = Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v * v))
      pos.setZ(i, pos.getZ(i) * (0.12 + 0.88 * f))
      pos.setX(i, pos.getX(i) * (1 - 0.1 * (1 - v * v)))
      pos.setY(i, pos.getY(i) * (1 - 0.1 * (1 - u * u)))
    }
    g.computeVertexNormals()
    return g
  })
}
const Cushion = ({ s, p, r, m, rad = 0.06, crown = 0.03, axis = 'y' }) => (
  <mesh geometry={cushionGeometry(s[0], s[1], s[2], rad, crown, axis)} position={p} rotation={r} material={m} castShadow receiveShadow />
)
const Pillow = ({ w = 0.5, h = 0.48, t = 0.17, p, r, m }) => <mesh geometry={pillowGeometry(w, h, t)} position={p} rotation={r} material={m} castShadow receiveShadow />
const SofaLeg = ({ p, h = 0.09, m }) => <Cy a={[0.022, 0.015, h, 14]} p={[p[0], h / 2, p[2]]} m={m} />

/** Low modular (Togo-like) sofa: deep crowned bases, bolstered backs, pleat lines. */
function ModularSofa() {
  const { mats } = useScene()
  const m = mats.sofa
  return (
    <group>
      {[-0.5, 0.45, 1.4].map((x, i) => (
        <group key={i} position={[x, 0, -2.42]} rotation-y={(i - 1) * 0.012}>
          <Cushion s={[0.93, 0.24, 0.98]} p={[0, 0.125, 0]} m={m} rad={0.1} crown={0.02} />
          <Cushion s={[0.9, 0.15, 0.76]} p={[0, 0.3, 0.09]} m={m} rad={0.07} crown={0.045} />
          {[0.27, -0.05].map((z) => (
            <Cushion key={z} s={[0.86, 0.035, 0.05]} p={[0, 0.345 + (z > 0 ? 0.01 : 0.02), z]} m={m} rad={0.017} crown={0} />
          ))}
          <Cushion s={[0.9, 0.48, 0.3]} p={[0, 0.52, -0.33]} r={[-0.2, 0, 0]} m={m} rad={0.12} crown={0.05} axis="z" />
          <Cushion s={[0.88, 0.2, 0.22]} p={[0, 0.79, -0.42]} r={[-0.35, 0, 0]} m={m} rad={0.09} crown={0.03} axis="z" />
        </group>
      ))}
      <Pillow p={[-0.62, 0.55, -2.12]} r={[-0.3, 0.25, 0.08]} m={mats.throw} />
      <Pillow w={0.44} h={0.42} p={[1.55, 0.54, -2.14]} r={[-0.3, -0.3, -0.06]} m={mats.throw} />
      <Pillow w={0.42} h={0.4} t={0.15} p={[1.22, 0.52, -2.08]} r={[-0.25, -0.1, 0.04]} m={mats.fabric} />
    </group>
  )
}

/** L-sectional: plinth on recessed legs, crowned seat + back cushions, rounded arm, pillows, draped throw. */
function SectionalSofa() {
  const { mats, fixed } = useScene()
  const m = mats.sofa
  const z0 = -2.45
  return (
    <group>
      {[[-0.78, z0 - 0.36], [-0.78, z0 + 0.36], [1.82, z0 - 0.36], [1.82, -0.98], [1.06, -0.98], [0.9, z0 + 0.36]].map(([x, z], i) => (
        <SofaLeg key={i} p={[x, 0, z]} m={fixed.matteBlack} />
      ))}
      <Cushion s={[2.86, 0.2, 1.0]} p={[0.48, 0.18, z0]} m={m} rad={0.05} crown={0} />
      <Cushion s={[0.94, 0.2, 1.08]} p={[1.44, 0.181, -1.46]} m={m} rad={0.05} crown={0} />
      {[-0.32, 0.54].map((x) => (
        <Cushion key={x} s={[0.85, 0.15, 0.8]} p={[x, 0.355, -2.33]} m={m} rad={0.06} crown={0.04} />
      ))}
      <Cushion s={[0.9, 0.15, 1.84]} p={[1.44, 0.356, -1.87]} m={m} rad={0.06} crown={0.04} />
      {[-0.32, 0.54, 1.44].map((x) => (
        <Cushion key={x} s={[0.86, 0.5, 0.24]} p={[x, 0.65, -2.8]} r={[-0.13, 0, 0]} m={m} rad={0.1} crown={0.06} axis="z" />
      ))}
      <Cushion s={[0.2, 0.58, 1.0]} p={[-0.85, 0.37, z0]} m={m} rad={0.09} crown={0.02} />
      <Pillow p={[-0.42, 0.64, -2.58]} r={[-0.28, 0.3, 0.05]} m={mats.throw} />
      <Pillow w={0.46} h={0.44} t={0.16} p={[-0.05, 0.62, -2.62]} r={[-0.3, 0.12, -0.04]} m={mats.fabric} />
      <Pillow p={[1.5, 0.64, -2.6]} r={[-0.28, -0.25, -0.05]} m={mats.throw} />
      <Cushion s={[0.86, 0.035, 0.55]} p={[1.44, 0.455, -1.2]} r={[0, 0.06, 0]} m={mats.throw} rad={0.015} crown={0.01} />
      <Cushion s={[0.035, 0.3, 0.55]} p={[1.9, 0.32, -1.18]} r={[0, 0.06, 0.06]} m={mats.throw} rad={0.015} crown={0} />
    </group>
  )
}

/** Continuous arc band (shape in XZ, extruded up), optional crowned top. Center of arc at origin, arc toward -z. */
function arcBandGeometry(R, depth, span, h, bevel, crown) {
  return cachedGeo(`arc-${R}-${depth}-${span}-${h}-${bevel}-${crown}`, () => {
    const Ro = R + depth / 2 - bevel
    const Ri = R - depth / 2 + bevel
    const a0 = Math.PI / 2 - span / 2
    const a1 = Math.PI / 2 + span / 2
    const sh = new THREE.Shape()
    sh.absarc(0, 0, Ro, a0, a1, false)
    sh.absarc(0, 0, Ri, a1, a0, true)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 64, steps: 1 })
    g.rotateX(-Math.PI / 2)
    g.translate(0, bevel, 0)
    if (crown) {
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i)
        if (y < h * 0.6) continue
        const x = pos.getX(i), z = pos.getZ(i)
        const r = Math.hypot(x, z)
        const nr = (r - R) / (depth / 2)
        const ang = Math.atan2(x, -z) / (span / 2)
        const f = Math.max(0, 1 - nr * nr) * Math.max(0, 1 - Math.pow(Math.abs(ang), 6))
        pos.setY(i, y + crown * f * ((y - h * 0.6) / (h * 0.4)))
      }
    }
    g.computeVertexNormals()
    return g
  })
}

/** Curved crescent sofa: continuous arc base + seat, channel-tufted back, recessed plinth. */
function CurvedSofa() {
  const { mats, fixed } = useScene()
  const m = mats.sofa
  const R = 1.6
  const cx = LIV.x
  const cz = -0.82
  const n = 9
  const span = 1.15
  const step = (span * 0.9) / (n - 1)
  return (
    <group>
      <group position={[cx, 0, cz]}>
        <mesh geometry={arcBandGeometry(R, 0.72, span + 0.06, 0.07, 0.015, 0)} material={fixed.matteBlack} receiveShadow />
        <mesh geometry={arcBandGeometry(R, 0.88, span + 0.1, 0.2, 0.05, 0)} position-y={0.06} material={m} castShadow receiveShadow />
        <mesh geometry={arcBandGeometry(R - 0.05, 0.74, span + 0.04, 0.15, 0.06, 0.04)} position-y={0.25} material={m} castShadow receiveShadow />
      </group>
      {Array.from({ length: n }, (_, i) => {
        const a = -span * 0.45 + step * i
        return (
          <group key={i} position={[cx + (R + 0.36) * Math.sin(a), 0, cz - (R + 0.36) * Math.cos(a)]} rotation-y={-a}>
            <Cushion s={[(R + 0.36) * step + 0.06, 0.52, 0.24]} p={[0, 0.6, 0]} r={[-0.12, 0, 0]} m={m} rad={0.1} crown={0.05} axis="z" />
          </group>
        )
      })}
      {[-0.42, 0.4].map((a, i) => (
        <Pillow key={i} p={[cx + (R + 0.18) * Math.sin(a), 0.56, cz - (R + 0.18) * Math.cos(a)]} r={[-0.3, -a + (i ? -0.2 : 0.2), i ? -0.06 : 0.06]} m={i ? mats.fabric : mats.throw} />
      ))}
    </group>
  )
}

/** Cloud deep-seat sofa: floor-hugging base, oversized crowned seat + back cushions, fat low arms. */
function CloudSofa() {
  const { mats } = useScene()
  const m = mats.sofa
  const cx = LIV.x
  const z = -2.39
  const seatW = 0.8
  return (
    <group position={[cx, 0, z]}>
      <Cushion s={[3.0, 0.24, 1.12]} p={[0, 0.125, 0]} m={m} rad={0.09} crown={0} />
      {[-1, 0, 1].map((i) => (
        <group key={i}>
          <Cushion s={[seatW - 0.01, 0.2, 0.86]} p={[i * seatW, 0.34, 0.1]} m={m} rad={0.08} crown={0.06} />
          <Cushion s={[seatW - 0.01, 0.58, 0.32]} p={[i * seatW, 0.66, -0.36]} r={[-0.16, 0, 0]} m={m} rad={0.13} crown={0.08} axis="z" />
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <Cushion key={sx} s={[0.3, 0.56, 1.12]} p={[sx * 1.35, 0.36, 0]} m={m} rad={0.14} crown={0.03} />
      ))}
      <Pillow w={0.55} h={0.52} t={0.19} p={[-0.95, 0.66, -0.05]} r={[-0.28, 0.28, 0.06]} m={mats.throw} />
      <Pillow w={0.5} h={0.48} t={0.17} p={[-0.5, 0.63, -0.1]} r={[-0.3, 0.1, -0.05]} m={mats.fabric} />
      <Pillow w={0.55} h={0.52} t={0.19} p={[0.95, 0.66, -0.05]} r={[-0.28, -0.28, -0.06]} m={mats.throw} />
    </group>
  )
}

/** Classic 3-seater (owner, Dec 16, 2026: the smaller everyday couch for a small budget): 2 m wide, track arms, tapered legs. */
function ClassicSofa() {
  const { mats, fixed } = useScene()
  const m = mats.sofa
  const cx = LIV.x
  const z = -2.5
  const seatW = 0.56
  return (
    <group position={[cx, 0, z]}>
      {[[-0.92, -0.32], [0.92, -0.32], [-0.92, 0.32], [0.92, 0.32]].map(([x, dz], i) => (
        <SofaLeg key={i} p={[x, 0, dz]} h={0.14} m={mats.wood} />
      ))}
      <Cushion s={[2.0, 0.2, 0.84]} p={[0, 0.24, 0]} m={m} rad={0.04} crown={0} />
      {[-1, 0, 1].map((i) => (
        <group key={i}>
          <Cushion s={[seatW - 0.01, 0.13, 0.62]} p={[i * seatW, 0.4, 0.08]} m={m} rad={0.05} crown={0.03} />
          <Cushion s={[seatW - 0.01, 0.42, 0.18]} p={[i * seatW, 0.62, -0.28]} r={[-0.12, 0, 0]} m={m} rad={0.07} crown={0.04} axis="z" />
        </group>
      ))}
      <Cushion s={[1.86, 0.5, 0.14]} p={[0, 0.58, -0.36]} m={m} rad={0.04} crown={0} />
      {[-1, 1].map((sx) => (
        <Cushion key={sx} s={[0.15, 0.42, 0.84]} p={[sx * 0.925, 0.47, 0]} m={m} rad={0.05} crown={0.01} />
      ))}
      <Pillow w={0.42} h={0.4} t={0.14} p={[-0.62, 0.62, -0.12]} r={[-0.3, 0.25, 0.06]} m={mats.throw} />
      <Pillow w={0.42} h={0.4} t={0.14} p={[0.62, 0.62, -0.12]} r={[-0.3, -0.25, -0.06]} m={mats.fabric} />
    </group>
  )
}

/** Lathe-turned pouf with a soft crowned top. */
function Pouf({ position, r = 0.29, h = 0.41 }) {
  const { mats } = useScene()
  const geo = useMemo(() => {
    const pts = []
    const n = 24
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const y = t * h
      const bulge = Math.sin(t * Math.PI) * 0.06
      const edge = t > 0.85 ? Math.cos(((t - 0.85) / 0.15) * (Math.PI / 2)) : 1
      pts.push(new THREE.Vector2(Math.max(0.001, (r - 0.04 + bulge) * edge + (t > 0.85 ? 0 : 0)), y + (t > 0.85 ? (1 - edge) * 0.03 : 0)))
    }
    pts.push(new THREE.Vector2(0.001, h + 0.035))
    const g = new THREE.LatheGeometry(pts, 48)
    g.computeVertexNormals()
    return g
  }, [r, h])
  return (
    <group position={position}>
      <mesh geometry={geo} material={mats.fabric} castShadow receiveShadow />
      <Cy a={[0.012, 0.012, 0.02, 12]} p={[0, h + 0.03, 0]} m={mats.fabric} c={false} />
    </group>
  )
}

/** Upholstered end-of-bed bench on tapered wood legs. */
function EndBench() {
  const { mats } = useScene()
  const z = BED.zHead + BED.l + 0.36
  return (
    <Product slots={[['bench', 'base']]} anchor={[BED.x, 0.85, z]}>
      <group position={[BED.x, 0, z]}>
        <Cushion s={[1.4, 0.1, 0.42]} p={[0, 0.39, 0]} m={mats.wood} rad={0.02} crown={0} />
        <Cushion s={[1.36, 0.11, 0.4]} p={[0, 0.48, 0]} m={mats.upholstery} rad={0.045} crown={0.025} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.024, 0.016, 0.34, 12]} p={[sx * 0.6, 0.17, sz * 0.15]} m={mats.wood} />))}
      </group>
    </Product>
  )
}

function CoffeeTable({ variant }) {
  const { mats, fixed } = useScene()
  const topShape = useMemo(() => {
    const sh = new THREE.Shape()
    sh.moveTo(-0.62, -0.28)
    sh.quadraticCurveTo(-0.66, 0.36, -0.1, 0.42)
    sh.quadraticCurveTo(0.55, 0.46, 0.64, 0.05)
    sh.quadraticCurveTo(0.7, -0.4, 0.05, -0.44)
    sh.quadraticCurveTo(-0.55, -0.48, -0.62, -0.28)
    return sh
  }, [])
  if (variant === 'nesting')
    return (
      <group>
        <Cy a={[0.48, 0.48, 0.035, 64]} p={[-0.12, 0.37, -0.04]} m={mats.wood} />
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2 + 0.4
          return <Cy key={i} a={[0.018, 0.014, 0.36, 10]} p={[-0.12 + Math.cos(a) * 0.38, 0.18, -0.04 + Math.sin(a) * 0.38]} r={[Math.sin(a) * 0.06, 0, -Math.cos(a) * 0.06]} m={mats.metal} />
        })}
        <Cy a={[0.3, 0.3, 0.04, 56]} p={[0.42, 0.29, 0.24]} m={mats.stone} />
        <Cy a={[0.1, 0.13, 0.27, 32]} p={[0.42, 0.135, 0.24]} m={mats.stone} />
        <Vase position={[-0.3, 0.39, 0.02]} h={0.22} />
        <B s={[0.26, 0.04, 0.2]} p={[0.02, 0.41, -0.12]} r={[0, 0.3, 0]} m={mats.ceramic} />
      </group>
    )
  if (variant === 'sculptural')
    return (
      <group>
        <mesh position={[0, 0.4, 0]} rotation-x={-Math.PI / 2} material={fixed.glass} castShadow>
          <extrudeGeometry args={[topShape, { depth: 0.019, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 48 }]} />
        </mesh>
        <RB s={[0.95, 0.36, 0.07]} p={[-0.05, 0.19, 0.06]} r={[0, 0.55, 0]} m={mats.wood} rad={0.03} />
        <RB s={[0.95, 0.36, 0.07]} p={[0.1, 0.19, -0.06]} r={[0, -0.55, 0]} m={mats.wood} rad={0.03} />
        <Vase position={[0.3, 0.42, 0.12]} h={0.2} />
      </group>
    )
  if (variant === 'pedestal')
    return (
      <group>
        <Cy a={[0.55, 0.55, 0.055, 64]} p={[0, 0.3425, 0]} m={mats.stone} />
        <Cy a={[0.24, 0.32, 0.315, 48]} p={[0, 0.1575, 0]} m={mats.stone} />
        <ShelfDecor position={[-0.15, 0.37, 0.08]} />
        <Vase position={[0.22, 0.37, -0.12]} h={0.18} />
      </group>
    )
  return (
    <group>
      <RB s={[1.0, 0.27, 0.58]} p={[-0.04, 0.135, 0]} m={mats.stone} rad={0.01} />
      <RB s={[1.25, 0.075, 0.72]} p={[0.04, 0.3075, 0]} m={mats.stone} rad={0.012} />
      <ShelfDecor position={[-0.25, 0.345, 0.1]} />
      <Vase position={[0.32, 0.345, -0.1]} h={0.2} />
    </group>
  )
}

/** `small`: the Essential 43" TV (95 × 55 cm) instead of the 77" screen. */
function MediaWall({ small = false }) {
  const { mats, fixed, style, live } = useScene()
  const [tw, th] = small ? [0.96, 0.55] : [1.72, 0.99]
  const tex = useMemo(() => tvTexture(style.scene.accent), [style])
  return (
    <group position={[LEFT_X, 0, -1.25]} rotation-y={Math.PI / 2}>
      <Product slots={[['console', 'base']]} anchor={[0, 0.85, 0.25]}>
        <B s={[2.1, 0.34, 0.42]} p={[0, 0.47, 0.215]} m={mats.wood} />
        <B s={[2.12, 0.025, 0.44]} p={[0, 0.65, 0.22]} m={mats.topMat} />
        {[-0.35, 0.35].map((x) => (
          <B key={x} s={[0.004, 0.3, 0.004]} p={[x, 0.47, 0.437]} m={fixed.shadow} c={false} />
        ))}
        <Halo textureKey="console-under" rect={[0.1, 0, 0.8, 0.02]} blur={26} size={[2.4, 0.7]} position={[0, 0.06, 0.005]} intensity={0.5} />
        <ShelfDecor position={[-0.72, 0.663, 0.22]} />
        <Vase position={[0.78, 0.663, 0.2]} h={0.26} />
      </Product>
      <Product slots={[['tv', 'base'], ['tvlight', 'base']]} anchor={[0, 2.15, 0.1]}>
        <Halo textureKey="tv-glow" rect={[0.2, 0.2, 0.6, 0.6]} blur={60} size={[tw * 1.69, th * 2.02]} position={[0, 1.5, 0.004]} intensity={0.85} />
        <B s={[tw, th, 0.028]} p={[0, 1.5, 0.05]} m={fixed.spaceBlack} />
        <mesh position={[0, 1.5, 0.0645]}>
          <planeGeometry args={[tw - 0.03, th - 0.03]} />
          <meshBasicMaterial map={tex} toneMapped={false} color={[0.85, 0.85, 0.85]} />
        </mesh>
        {!small && <B s={[0.95, 0.055, 0.08]} p={[0, 0.9, 0.06]} m={fixed.matteBlack} />}
      </Product>
      {live && null}
    </group>
  )
}

function LanternLamp() {
  const { mats, style } = useScene()
  const paper = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f5ecdc',
        emissive: new THREE.Color(style.scene.lampColor),
        emissiveIntensity: 1.35,
        roughness: 0.9,
        side: THREE.DoubleSide,
        map: fabricTexture('linen'),
      }),
    [style]
  )
  useEffect(() => () => paper.dispose(), [paper])
  return (
    <group position={[2.55, 0, -2.6]}>
      <Cy a={[0.16, 0.18, 0.03, 40]} p={[0, 0.015, 0]} m={mats.metal} />
      <Cy a={[0.012, 0.012, 0.66, 10]} p={[0, 0.35, 0]} m={mats.metal} />
      <mesh position={[0, 1.15, 0]} material={paper} castShadow={false}>
        <cylinderGeometry args={[0.23, 0.23, 0.95, 40, 1, true]} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0, 0.69 + i * 0.152, 0]} rotation-x={Math.PI / 2} material={mats.metal}>
          <torusGeometry args={[0.232, 0.0035, 6, 48]} />
        </mesh>
      ))}
      <LampLight position={[0, 1.15, 0]} factor={0.9} distance={3.6} />
    </group>
  )
}

/** Fiddle-leaf fig: ceramic planter, slim trunk, broad glossy leaves. */
function FigTree({ position }) {
  const { mats, fixed } = useScene()
  const leaves = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 26 }, (_, i) => {
      const t = i / 26
      const y = 0.95 + t * 0.95 + (r() - 0.5) * 0.1
      const a = i * 2.39
      const rad = 0.12 + Math.sin(t * Math.PI) * 0.22 + r() * 0.06
      return { p: [Math.cos(a) * rad, y, Math.sin(a) * rad], r: [-0.5 - r() * 0.5, -a + Math.PI / 2, (r() - 0.5) * 0.6], s: 0.85 + r() * 0.4 }
    })
  }, [])
  const leafMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#35592f', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide }), [])
  return (
    <group position={position}>
      <Cy a={[0.2, 0.16, 0.42, 40]} p={[0, 0.21, 0]} m={mats.ceramic} />
      <Cy a={[0.185, 0.185, 0.02, 32]} p={[0, 0.41, 0]} m={fixed.soil} c={false} />
      <Cy a={[0.022, 0.03, 1.6, 10]} p={[0, 1.2, 0]} m={fixed.stem} />
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={l.r} scale={[0.11 * l.s, 0.18 * l.s, 0.008]} material={leafMat} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
      ))}
    </group>
  )
}

function OliveTree({ position }) {
  const { mats, fixed } = useScene()
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7d8c6c', roughness: 0.7 }), [])
  const leaves = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 46 }, () => {
      const a = r() * Math.PI * 2
      const rad = 0.08 + r() * 0.42
      return { p: [Math.cos(a) * rad, 1.15 + r() * 0.75 - rad * 0.4, Math.sin(a) * rad], s: 0.07 + r() * 0.07, rot: [r() * 3, r() * 3, r() * 3] }
    })
  }, [])
  return (
    <group position={position}>
      <Cy a={[0.26, 0.21, 0.5, 40]} p={[0, 0.25, 0]} m={mats.stone} />
      <Cy a={[0.24, 0.24, 0.02, 32]} p={[0, 0.49, 0]} m={fixed.soil} c={false} />
      {[[0.1, 0.1], [-0.12, 0.05], [0.04, -0.15]].map(([rx, rz], i) => (
        <mesh key={i} position={[rz * 0.6, 0.95, rx * 0.6]} rotation={[rx, 0, rz]} material={fixed.stem} castShadow>
          <cylinderGeometry args={[0.012, 0.025, 1.0, 6]} />
        </mesh>
      ))}
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={l.rot} scale={[l.s, l.s * 0.55, l.s]} material={leafMat} castShadow>
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  )
}

function Living({ l }) {
  const Sofa = { modular: ModularSofa, sectional: SectionalSofa, curved: CurvedSofa, cloud: CloudSofa, classic: ClassicSofa }[l.sofa] || SectionalSofa
  return (
    <>
      <Product slots={[['sofa', l.sofa]]} anchor={[0, 1.15, 0]} position={[LIV_SOFA.x, 0, LIV_SOFA.z]} rotation-y={LIV_SOFA.rot}>
        {/* the sofa models are drawn against the back wall; move them to face the TV */}
        <group position={[-LIV.x, 0, 2.4]}>
          <Sofa />
        </group>
      </Product>
      <Product slots={[['coffeetable', l.table]]} anchor={[0, 0.75, 0]} position={[LIV_TABLE.x, 0, LIV_TABLE.z]} rotation-y={Math.PI / 2}>
        <CoffeeTable variant={l.table} />
      </Product>
      {l.chair && (
        <Product slots={[['accentchair', 'base']]} anchor={[LIV_CHAIR.x, 1.1, LIV_CHAIR.z]}>
          <LoungeChair position={[LIV_CHAIR.x, 0, LIV_CHAIR.z]} rotation={LIV_CHAIR.rot} />
        </Product>
      )}
      {l.media && <MediaWall small={l.picks?.tv === 'essential'} />}
      {l.pouf && (
        <Product slots={[['pouf', 'base']]} anchor={[-0.55, 0.75, -0.2]}>
          <Pouf position={[-0.55, 0, -0.2]} />
        </Product>
      )}
      {l.lamp && (
        <Product slots={[['floorlamp', 'base']]} anchor={[2.55, 1.9, -2.6]}>
          <LanternLamp />
        </Product>
      )}
      {l.rug && <Rug size={[3.7, 2.9]} position={[-0.3, 0.006, -1.25]} anchor={[-1.9, 0.2, -0.1]} />}
      {l.decor && (
        <>
          <Product slots={[['sidetable', 'base']]} anchor={[1.4, 0.85, 0.5]}>
            <SideDrum position={[1.4, 0, 0.5]} />
          </Product>
          <Product slots={[['plant', 'base']]} anchor={[3.55, 2.1, -2.45]}>
            <OliveTree position={[3.55, 0, -2.45]} />
          </Product>
        </>
      )}
      {l.art && (
        <Product slots={[['art', 'base']]} anchor={[LIV.x, 2.55, WALL_Z]}>
          <WallArt position={[LIV.x, 1.92, WALL_Z + 0.02]} size={[1.6, 1.0]} />
        </Product>
      )}
    </>
  )
}

function SideDrum({ position }) {
  const { mats } = useScene()
  return (
    <group position={position}>
      <Cy a={[0.21, 0.21, 0.5, 40]} p={[0, 0.25, 0]} m={mats.stone} />
      <Vase position={[0.03, 0.5, 0]} h={0.18} />
    </group>
  )
}

/* ---------- KITCHEN ---------- */

const KIT = { l: -2.3, r: 1.9, d: 0.62, h: 0.9, isl: { x: 0.0, z: -1.05, w: 2.2, d: 0.95 } }

function KitchenRun({ variant }) {
  const { mats, fixed } = useScene()
  const w = KIT.r - KIT.l
  const cx = (KIT.l + KIT.r) / 2
  const z = WALL_Z + KIT.d / 2
  const doors = 7
  const dw = w / doors
  const front = z + KIT.d / 2
  return (
    <group>
      <B s={[w, 0.1, KIT.d - 0.06]} p={[cx, 0.05, z - 0.03]} m={fixed.matteBlack} />
      <B s={[w, KIT.h - 0.14, KIT.d]} p={[cx, 0.1 + (KIT.h - 0.14) / 2, z]} m={mats.wood} />
      <B s={[w + 0.02, 0.04, KIT.d + 0.03]} p={[cx, KIT.h - 0.02, z + 0.015]} m={mats.stone} />
      <B s={[w, 0.55, 0.015]} p={[cx, KIT.h + 0.275, WALL_Z + 0.008]} m={mats.ceramic} />
      {Array.from({ length: doors }, (_, i) => {
        const x = KIT.l + dw * (i + 0.5)
        if (Math.abs(x - -0.2) < dw / 2) return null
        const drawers = i === 1 || i === 5
        return (
          <group key={i}>
            <B s={[0.004, KIT.h - 0.2, 0.004]} p={[KIT.l + dw * i, 0.12 + (KIT.h - 0.2) / 2, front + 0.002]} m={fixed.shadow} c={false} />
            {drawers && [0.33, 0.58].map((y) => <B key={y} s={[dw - 0.02, 0.004, 0.004]} p={[x, y, front + 0.002]} m={fixed.shadow} c={false} />)}
            {variant === 'shaker' && (
              <group position={[x, 0.1 + (KIT.h - 0.14) / 2, front + 0.008]}>
                {[-1, 1].map((s) => <B key={`v${s}`} s={[0.05, KIT.h - 0.2, 0.016]} p={[s * (dw / 2 - 0.035), 0, 0]} m={mats.wood} />)}
                {[-1, 1].map((s) => <B key={`h${s}`} s={[dw - 0.06, 0.05, 0.016]} p={[0, s * ((KIT.h - 0.2) / 2 - 0.025), 0]} m={mats.wood} />)}
              </group>
            )}
            {variant === 'fluted' &&
              Array.from({ length: 9 }, (_, k) => (
                <mesh key={k} position={[KIT.l + dw * i + (dw / 9) * (k + 0.5), 0.1 + (KIT.h - 0.14) / 2, front]} material={mats.wood} castShadow>
                  <cylinderGeometry args={[dw / 18, dw / 18, KIT.h - 0.22, 8, 1, false, -Math.PI / 2, Math.PI]} />
                </mesh>
              ))}
            {variant !== 'flat' && <Cy a={[0.008, 0.008, drawers ? 0.16 : 0.22, 8]} p={[drawers ? x : KIT.l + dw * (i + (i < 3 ? 0.85 : 0.15)), drawers ? 0.8 : 0.66, front + 0.035]} r={drawers ? [0, 0, Math.PI / 2] : [0, 0, 0]} m={mats.metal} />}
            {variant === 'flat' && <B s={[dw - 0.04, 0.012, 0.02]} p={[x, KIT.h - 0.075, front - 0.005]} m={fixed.shadow} c={false} />}
          </group>
        )
      })}
    </group>
  )
}

function Range() {
  const { mats, fixed } = useScene()
  const x = -0.2
  const z = WALL_Z + KIT.d / 2
  return (
    <group>
      <B s={[0.76, 0.72, KIT.d]} p={[x, 0.12 + 0.36, z + 0.005]} m={fixed.alu} />
      <B s={[0.66, 0.42, 0.01]} p={[x, 0.42, z + KIT.d / 2 + 0.006]} m={fixed.spaceBlack} />
      <Cy a={[0.01, 0.01, 0.56, 8]} p={[x, 0.7, z + KIT.d / 2 + 0.04]} r={[0, 0, Math.PI / 2]} m={fixed.chrome} />
      {[-0.25, -0.12, 0.12, 0.25].map((dx) => <Cy key={dx} a={[0.016, 0.016, 0.025, 12]} p={[x + dx, 0.8, z + KIT.d / 2 + 0.015]} r={[Math.PI / 2, 0, 0]} m={fixed.chrome} />)}
      <B s={[0.74, 0.012, 0.52]} p={[x, KIT.h + 0.006, z]} m={fixed.spaceBlack} />
      {[[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.13], [0.18, 0.13]].map(([dx, dz], i) => (
        <Tor key={i} a={[i % 3 ? 0.07 : 0.09, 0.004, 6, 32]} p={[x + dx, KIT.h + 0.013, z + dz]} r={[Math.PI / 2, 0, 0]} m={fixed.shadow} c={false} />
      ))}
      <Cy a={[0.11, 0.1, 0.12, 32]} p={[x - 0.18, KIT.h + 0.075, z + 0.13]} m={mats.ceramic} />
      {/* chimney hood */}
      <mesh position={[x, 1.72, WALL_Z + 0.26]} material={mats.wall} castShadow>
        <cylinderGeometry args={[0.3, 0.5, 0.36, 4, 1]} />
      </mesh>
      <B s={[0.36, WALL_H - 1.9, 0.28]} p={[x, 1.9 + (WALL_H - 1.9) / 2, WALL_Z + 0.14]} m={mats.wall} />
      <B s={[0.9, 0.04, 0.5]} p={[x, 1.52, WALL_Z + 0.25]} m={mats.metal} />
    </group>
  )
}

function Fridge() {
  const { fixed } = useScene()
  const x = -2.77
  const w = 0.84
  const h = 2.02
  const d = 0.72
  const z = WALL_Z + d / 2 + 0.02
  return (
    <group>
      <B s={[w, h, d]} p={[x, h / 2, z]} m={fixed.alu} />
      <B s={[0.004, h * 0.62, 0.004]} p={[x, h * 0.66, z + d / 2 + 0.002]} m={fixed.shadow} c={false} />
      <B s={[w - 0.02, 0.004, 0.004]} p={[x, h * 0.34, z + d / 2 + 0.002]} m={fixed.shadow} c={false} />
      {[-1, 1].map((s) => <Cy key={s} a={[0.011, 0.011, 0.5, 10]} p={[x + s * 0.05, h * 0.66, z + d / 2 + 0.04]} m={fixed.chrome} />)}
      <Cy a={[0.011, 0.011, 0.5, 10]} p={[x, h * 0.3, z + d / 2 + 0.04]} r={[0, 0, Math.PI / 2]} m={fixed.chrome} />
      <B s={[0.2, 0.3, 0.01]} p={[x - 0.22, h * 0.72, z + d / 2 + 0.006]} m={fixed.spaceBlack} />
    </group>
  )
}

function Sink() {
  const { fixed } = useScene()
  const x = 1.1
  const z = WALL_Z + KIT.d / 2
  return (
    <group>
      <B s={[0.62, 0.006, 0.42]} p={[x, KIT.h + 0.002, z + 0.04]} m={fixed.chrome} />
      <B s={[0.56, 0.004, 0.36]} p={[x, KIT.h + 0.006, z + 0.04]} m={fixed.spaceBlack} c={false} />
      <Cy a={[0.016, 0.02, 0.32, 12]} p={[x, KIT.h + 0.16, z - 0.2]} m={fixed.chrome} />
      <Tor a={[0.1, 0.014, 8, 24, Math.PI]} p={[x, KIT.h + 0.32, z - 0.1]} r={[0, Math.PI / 2, 0]} m={fixed.chrome} />
      <Cy a={[0.012, 0.012, 0.06, 10]} p={[x + 0.12, KIT.h + 0.03, z - 0.2]} m={fixed.chrome} />
    </group>
  )
}

function UpperStorage({ variant }) {
  const { mats, fixed, style } = useScene()
  const segs = [[KIT.l, -0.75], [0.35, KIT.r]]
  const y0 = 1.45
  const h = 0.75
  const d = 0.34
  const dish = useMemo(() => style.scene.books.slice(0, 4).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })), [style])
  useEffect(() => () => dish.forEach((m) => m.dispose()), [dish])
  return (
    <group>
      {segs.map(([a, b], si) => {
        const w = b - a
        const cx = (a + b) / 2
        if (variant === 'shelves')
          return (
            <group key={si}>
              {[y0 + 0.08, y0 + 0.5].map((y, k) => (
                <group key={y}>
                  <B s={[w, 0.04, 0.28]} p={[cx, y, WALL_Z + 0.14]} m={mats.wood} />
                  {Array.from({ length: Math.floor(w / 0.22) }, (_, i) => {
                    const x = a + 0.15 + i * 0.22
                    return (i + k + si) % 3 === 0 ? (
                      <Cy key={i} a={[0.05, 0.05, 0.16, 16]} p={[x, y + 0.1, WALL_Z + 0.14]} m={fixed.glass} c={false} />
                    ) : (i + k) % 3 === 1 ? (
                      <group key={i}>{[0, 1, 2, 3].map((n) => <Cy key={n} a={[0.1, 0.09, 0.012, 24]} p={[x, y + 0.026 + n * 0.014, WALL_Z + 0.14]} m={mats.ceramic} />)}</group>
                    ) : (
                      <Cy key={i} a={[0.07, 0.05, 0.08, 20]} p={[x, y + 0.06, WALL_Z + 0.14]} m={dish[(i + si) % dish.length]} />
                    )
                  })}
                </group>
              ))}
            </group>
          )
        const n = Math.round(w / 0.5)
        return (
          <group key={si}>
            <B s={[w, h, d]} p={[cx, y0 + h / 2, WALL_Z + d / 2]} m={mats.wood} />
            {Array.from({ length: n }, (_, i) => {
              const x = a + (w / n) * (i + 0.5)
              return (
                <group key={i}>
                  <B s={[0.004, h - 0.02, 0.004]} p={[a + (w / n) * i, y0 + h / 2, WALL_Z + d + 0.002]} m={fixed.shadow} c={false} />
                  {variant === 'glass' && <B s={[w / n - 0.1, h - 0.12, 0.006]} p={[x, y0 + h / 2, WALL_Z + d + 0.004]} m={fixed.glass} c={false} />}
                  {variant === 'glass' && [0.22, 0.48].map((yy) => <Cy key={yy} a={[0.05, 0.04, 0.1, 16]} p={[x, y0 + yy + 0.05, WALL_Z + d - 0.08]} m={mats.ceramic} />)}
                </group>
              )
            })}
            <LedStrip args={[w - 0.04, 0.006, 0.006]} position={[cx, y0 - 0.004, WALL_Z + d - 0.03]} />
          </group>
        )
      })}
    </group>
  )
}

function Island({ variant }) {
  const { mats, style } = useScene()
  const { x, z, w, d } = KIT.isl
  if (variant === 'table')
    return (
      <group position={[x + 0.3, 0, z + 0.15]}>
        <GenericModel cat="table" shape="pedestal" color={style.scene.wood} size={[1.15, 0.75, 1.15]} />
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4
          return (
            <group key={i} position={[Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78]} rotation-y={a + Math.PI}>
              <GenericModel cat="chair" shape="dining" color={style.scene.fabric} size={[0.5, 0.88, 0.55]} />
            </group>
          )
        })}
        <Vase position={[0.1, 0.75, 0]} h={0.24} />
      </group>
    )
  const waterfall = variant === 'waterfall'
  return (
    <group position={[x, 0, z]}>
      <B s={[w - 0.12, 0.08, d - 0.12]} p={[0, 0.04, 0]} m={mats.wood} />
      <B s={[w - 0.16, KIT.h - 0.1, d - 0.2]} p={[0, 0.08 + (KIT.h - 0.1) / 2, -0.05]} m={mats.wood} />
      {waterfall ? (
        <>
          <B s={[w, 0.05, d]} p={[0, KIT.h + 0.005, 0]} m={mats.stone} />
          {[-1, 1].map((s) => <B key={s} s={[0.05, KIT.h, d]} p={[s * (w / 2 - 0.025), KIT.h / 2, 0]} m={mats.stone} />)}
        </>
      ) : (
        <>
          <RB s={[w, 0.08, d]} p={[0, KIT.h - 0.01, 0]} m={mats.wood} rad={0.01} />
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.07, KIT.h - 0.05, 0.07]} p={[sx * (w / 2 - 0.06), (KIT.h - 0.05) / 2, sz * (d / 2 - 0.06)]} m={mats.wood} />))}
          <B s={[w - 0.2, 0.03, d - 0.15]} p={[0, 0.2, 0]} m={mats.wood} />
        </>
      )}
      <group position={[-0.55, KIT.h + 0.03, -0.05]}>
        <Cy a={[0.18, 0.12, 0.08, 32]} p={[0, 0.04, 0]} m={mats.ceramic} />
        {[[-0.05, 0.02], [0.06, -0.03], [0.0, 0.06]].map(([a, b], i) => <Sph key={i} r={0.045} p={[a, 0.1, b]} m={i === 1 ? mats.throw : mats.metal} />)}
      </group>
      <RB s={[0.42, 0.025, 0.28]} p={[0.55, KIT.h + 0.04, 0]} m={mats.wood} rad={0.01} />
    </group>
  )
}

function IslandStools() {
  const { style } = useScene()
  const { x, z, d } = KIT.isl
  return (
    <group>
      {[-0.65, 0, 0.65].map((dx) => (
        <group key={dx} position={[x + dx, 0, z + d / 2 + 0.3]} rotation-y={Math.PI}>
          <GenericModel cat="chair" shape="barstool" color={style.scene.chairKind === 'leather' ? style.scene.leather : style.scene.fabric} size={[0.42, 0.8, 0.42]} />
        </group>
      ))}
    </group>
  )
}

function Pendants() {
  const { mats } = useScene()
  const { x, z } = KIT.isl
  return (
    <group>
      {[-0.7, 0, 0.7].map((dx) => (
        <group key={dx} position={[x + dx, 0, z]}>
          <Cy a={[0.004, 0.004, WALL_H - 1.95, 6]} p={[0, 1.95 + (WALL_H - 1.95) / 2, 0]} m={mats.metal} />
          <mesh position={[0, 1.95, 0]} material={mats.metal} castShadow>
            <sphereGeometry args={[0.17, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 1.93, 0]} material={mats.lampGlow}>
            <sphereGeometry args={[0.05, 16, 12]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[x, 1.75, z]} intensity={1.2} distance={3} decay={2} color="#ffd9a8" />
    </group>
  )
}

function CounterAppliances({ coffee, mixer }) {
  const { mats, fixed, style } = useScene()
  const y = KIT.h + 0.02
  const z = WALL_Z + 0.32
  const accent = useMemo(() => new THREE.MeshPhysicalMaterial({ color: style.scene.throw, roughness: 0.3, clearcoat: 0.8 }), [style])
  useEffect(() => () => accent.dispose(), [accent])
  return (
    <group>
      {coffee && (
        <group position={[1.68, y, z]}>
          <RB s={[0.3, 0.34, 0.3]} p={[0, 0.17, 0]} m={fixed.chrome} rad={0.03} />
          <B s={[0.22, 0.05, 0.12]} p={[0, 0.22, 0.17]} m={fixed.spaceBlack} />
          <Cy a={[0.03, 0.03, 0.05, 16]} p={[0, 0.17, 0.2]} m={fixed.chrome} />
          <Cy a={[0.035, 0.03, 0.06, 16]} p={[0, 0.03, 0.18]} m={mats.ceramic} />
          <Cy a={[0.06, 0.06, 0.14, 24]} p={[-0.26, 0.07, 0.02]} m={mats.ceramic} />
        </group>
      )}
      {mixer && (
        <group position={[-1.7, y, z + 0.02]}>
          <RB s={[0.18, 0.04, 0.3]} p={[0, 0.02, 0]} m={accent} rad={0.015} />
          <RB s={[0.12, 0.28, 0.12]} p={[0, 0.16, -0.1]} m={accent} rad={0.05} />
          <RB s={[0.14, 0.12, 0.34]} p={[0, 0.34, 0.02]} m={accent} rad={0.06} />
          <Cy a={[0.1, 0.07, 0.16, 24]} p={[0, 0.12, 0.06]} m={fixed.chrome} />
        </group>
      )}
    </group>
  )
}

function HerbPlanter() {
  const { mats, fixed } = useScene()
  return (
    <group position={[0.55, KIT.h + 0.02, WALL_Z + 0.2]}>
      <RB s={[0.42, 0.11, 0.14]} p={[0, 0.055, 0]} m={mats.ceramic} rad={0.02} />
      {[-0.13, 0, 0.13].map((x, i) => (
        <group key={x}>
          {Array.from({ length: 6 }, (_, k) => <Sph key={k} r={0.035 + (k % 2) * 0.01} p={[x + Math.sin(k * 2 + i) * 0.03, 0.14 + (k % 3) * 0.03, Math.cos(k * 1.7) * 0.03]} m={fixed.leaf} />)}
        </group>
      ))}
    </group>
  )
}

function KitchenTV() {
  const { fixed } = useScene()
  return (
    <group position={[LEFT_X + 0.04, 1.5, -1.25]} rotation-y={Math.PI / 2}>
      <B s={[0.98, 0.58, 0.03]} p={[0, 0, 0]} m={fixed.spaceBlack} />
      <mesh position={[0, 0, 0.016]}>
        <planeGeometry args={[0.94, 0.54]} />
        <ScreenMaterial kind="h" />
      </mesh>
    </group>
  )
}

function Kitchen({ k }) {
  return (
    <>
      <Product slots={[['cabinets', k.cabinets]]} anchor={[-1.2, 1.25, -2.7]}>
        <KitchenRun variant={k.cabinets} />
      </Product>
      <Product slots={[['range', 'base']]} anchor={[-0.2, 2.2, -2.6]}>
        <Range />
      </Product>
      <Product slots={[['fridge', 'base']]} anchor={[-2.77, 2.3, -2.6]}>
        <Fridge />
      </Product>
      <Product slots={[['sink', 'base']]} anchor={[1.1, 1.35, -2.7]}>
        <Sink />
      </Product>
      <Product slots={[['upper', k.upper]]} anchor={[1.1, 2.4, -2.8]}>
        <UpperStorage variant={k.upper} />
      </Product>
      <Product slots={[['island', k.island]]} anchor={[KIT.isl.x, 1.35, KIT.isl.z]}>
        <Island variant={k.island} />
      </Product>
      {k.stools && k.island !== 'table' && (
        <Product slots={[['stools', 'base']]} anchor={[KIT.isl.x, 1.1, KIT.isl.z + 0.8]}>
          <IslandStools />
        </Product>
      )}
      {k.pendants && (
        <Product slots={[['pendants', 'base']]} anchor={[KIT.isl.x, 2.3, KIT.isl.z]}>
          <Pendants />
        </Product>
      )}
      {k.appliances && (
        <Product slots={[['espresso', 'base'], ['mixer', 'base']]} anchor={[1.68, 1.5, -2.7]}>
          <CounterAppliances coffee mixer />
        </Product>
      )}
      {k.herbs && (
        <Product slots={[['herbs', 'base']]} anchor={[0.55, 1.3, -2.8]}>
          <HerbPlanter />
        </Product>
      )}
      {k.runner && <Rug slot="runner" size={[3.0, 0.75]} position={[-0.3, 0.006, -1.95]} anchor={[-1.4, 0.2, -1.95]} />}
      {k.tv && (
        <Product slots={[['tv', 'kitchen']]} anchor={[LEFT_X, 2.0, -1.2]}>
          <KitchenTV />
        </Product>
      )}
    </>
  )
}

/* ---------- KIDS ROOM ---------- */

const KID = { x: -1.55, z: WALL_Z + 0.55, l: 2.0, w: 1.0 }

function KidsBed({ variant }) {
  const { mats, fixed } = useScene()
  const { x, z, l, w } = KID
  const mattress = (y, key) => (
    <group key={key}>
      <RB s={[l - 0.06, 0.16, w - 0.06]} p={[x, y + 0.08, z]} m={mats.sheet} rad={0.04} />
      <RB s={[l * 0.68, 0.05, w - 0.02]} p={[x + l * 0.15, y + 0.18, z + 0.005]} m={mats.bedding} rad={0.02} />
      <Pillow w={0.5} h={0.34} t={0.12} p={[x - l / 2 + 0.3, y + 0.24, z]} r={[0, Math.PI / 2, -1.35]} m={mats.sheet} />
      <Pillow w={0.34} h={0.3} t={0.1} p={[x - l / 2 + 0.36, y + 0.3, z + 0.12]} r={[0, Math.PI / 2 + 0.3, -1.2]} m={mats.throw} />
    </group>
  )
  if (variant === 'bunk') {
    const posts = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [x + sx * (l / 2), z + sz * (w / 2)]))
    return (
      <group>
        {posts.map(([px, pz], i) => <B key={i} s={[0.07, 1.75, 0.07]} p={[px, 0.875, pz]} m={mats.wood} />)}
        {[0.22, 1.2].map((y) => <B key={y} s={[l, 0.1, w]} p={[x, y + 0.05, z]} m={mats.wood} />)}
        {mattress(0.32, 'a')}
        {mattress(1.3, 'b')}
        <B s={[l * 0.7, 0.05, 0.04]} p={[x - l * 0.12, 1.62, z + w / 2]} m={mats.wood} />
        {[-1, 1].map((sx) => <B key={sx} s={[0.04, 0.3, w]} p={[x + sx * (l / 2), 1.5, z]} m={mats.wood} />)}
        <group position={[x + l / 2 - 0.25, 0, z + w / 2 + 0.12]} rotation-x={-0.18}>
          {[-0.17, 0.17].map((dx) => <B key={dx} s={[0.04, 1.65, 0.04]} p={[dx, 0.82, 0]} m={mats.wood} />)}
          {[0.35, 0.65, 0.95, 1.25].map((y) => <Cy key={y} a={[0.016, 0.016, 0.34, 8]} p={[0, y, 0]} r={[0, 0, Math.PI / 2]} m={mats.wood} />)}
        </group>
      </group>
    )
  }
  if (variant === 'house') {
    const ridge = 1.85
    return (
      <group>
        <B s={[l + 0.06, 0.12, w + 0.06]} p={[x, 0.06, z]} m={mats.wood} />
        {mattress(0.12, 'a')}
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.05, 1.25, 0.05]} p={[x + sx * (l / 2), 0.62, z + sz * (w / 2)]} m={mats.wood} />))}
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <B key={`r${sx}${sz}`} s={[0.05, 0.78, 0.05]} p={[x + sx * (l / 2), 1.25 + 0.3, z + (sz * w) / 4]} r={[sz * -0.9, 0, 0]} m={mats.wood} />
          ))
        )}
        <B s={[l + 0.05, 0.05, 0.05]} p={[x, ridge, z]} m={mats.wood} />
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[x - l / 2 + 0.1 + i * ((l - 0.2) / 11), ridge - 0.1 - Math.sin((i / 11) * Math.PI) * 0.12, z + 0.02]} material={mats.lampGlow}>
            <sphereGeometry args={[0.018, 10, 8]} />
          </mesh>
        ))}
      </group>
    )
  }
  return (
    <group>
      <B s={[l, 0.36, w]} p={[x, 0.18, z]} m={mats.wood} />
      {[-0.5, 0, 0.5].map((dx) => (
        <group key={dx}>
          <B s={[0.56, 0.004, 0.004]} p={[x + dx, 0.18, z + w / 2 + 0.002]} m={fixed.shadow} c={false} />
          <Cy a={[0.014, 0.014, 0.02, 12]} p={[x + dx, 0.2, z + w / 2 + 0.012]} r={[Math.PI / 2, 0, 0]} m={mats.metal} />
        </group>
      ))}
      {mattress(0.36, 'a')}
      <RB s={[0.06, 0.95, w]} p={[x - l / 2 - 0.02, 0.48, z]} m={mats.wood} rad={0.02} />
      <RB s={[0.06, 0.6, w]} p={[x + l / 2 + 0.02, 0.3, z]} m={mats.wood} rad={0.02} />
    </group>
  )
}

function KidsDesk() {
  const { mats, style } = useScene()
  const x = 1.55
  const z = -2.7
  return (
    <group>
      <RB s={[1.0, 0.03, 0.55]} p={[x, 0.62, z]} m={mats.wood} rad={0.01} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.018, 0.015, 0.6, 10]} p={[x + sx * 0.45, 0.3, z + sz * 0.22]} m={mats.wood} />))}
      <B s={[0.34, 0.12, 0.44]} p={[x + 0.28, 0.54, z]} m={mats.wood} />
      <group position={[x - 0.05, 0, z + 0.55]} rotation-y={Math.PI}>
        <GenericModel cat="chair" shape="shell" color={style.scene.throw} size={[0.38, 0.66, 0.4]} />
      </group>
      <group position={[x - 0.32, 0.635, z - 0.08]}>
        <GenericModel cat="tablelamp" shape="mushroom" color={style.scene.ceramic} size={[0.2, 0.26, 0.2]} />
      </group>
    </group>
  )
}

function BookLedges() {
  const { mats, style } = useScene()
  const x = 0.25
  const books = useMemo(() => style.scene.books.concat(['#d9634c', '#6fa3c7', '#e9a23b']).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })), [style])
  useEffect(() => () => books.forEach((m) => m.dispose()), [books])
  return (
    <group>
      {[0.95, 1.38, 1.81].map((y, r) => (
        <group key={y}>
          <B s={[0.9, 0.02, 0.1]} p={[x, y, WALL_Z + 0.05]} m={mats.wood} />
          <B s={[0.9, 0.05, 0.015]} p={[x, y + 0.025, WALL_Z + 0.1]} m={mats.wood} />
          {Array.from({ length: 4 }, (_, i) => (
            <B key={i} s={[0.17, 0.22 + ((i + r) % 2) * 0.04, 0.012]} p={[x - 0.32 + i * 0.21, y + 0.12 + ((i + r) % 2) * 0.02, WALL_Z + 0.07]} r={[-0.12, 0, 0]} m={books[(i * 3 + r * 2) % books.length]} />
          ))}
        </group>
      ))}
    </group>
  )
}

function PlayTent() {
  const { mats, style } = useScene()
  const x = 3.1
  const z = -2.2
  const H = 1.65
  const fabric = useMemo(() => new THREE.MeshStandardMaterial({ color: style.scene.curtain, roughness: 0.95, side: THREE.DoubleSide, map: fabricTexture('linen') }), [style])
  useEffect(() => () => fabric.dispose(), [fabric])
  return (
    <group position={[x, 0, z]} rotation-y={-0.6}>
      <mesh position={[0, H * 0.45, 0]} material={fabric} castShadow>
        <cylinderGeometry args={[0.08, 0.62, H * 0.9, 4, 1, true, Math.PI * 0.35, Math.PI * 1.55]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return <Cy key={i} a={[0.012, 0.014, H + 0.15, 6]} p={[Math.cos(a) * 0.32, H / 2, Math.sin(a) * 0.32]} r={[Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38]} m={mats.wood} />
      })}
      <Cy a={[0.5, 0.5, 0.06, 32]} p={[0, 0.03, 0]} m={mats.throw} />
      <Pillow w={0.36} h={0.32} t={0.12} p={[-0.12, 0.2, -0.1]} r={[-0.3, 0.3, 0]} m={mats.sheet} />
    </group>
  )
}

function CloudLight() {
  const { mats } = useScene()
  return (
    <group position={[KID.x + 0.1, 2.25, WALL_Z + 0.08]}>
      {[[-0.22, 0, 0.11], [0, 0.06, 0.15], [0.2, 0, 0.12], [0.1, -0.05, 0.1], [-0.1, -0.05, 0.1]].map(([dx, dy, r], i) => (
        <mesh key={i} position={[dx, dy, 0]} scale={[1, 0.85, 0.55]} material={mats.lampGlow}>
          <sphereGeometry args={[r, 20, 14]} />
        </mesh>
      ))}
      <pointLight position={[0, 0, 0.3]} intensity={0.5} distance={2.4} decay={2} color="#ffe2b8" />
    </group>
  )
}

function Bunting() {
  const { style } = useScene()
  const flags = useMemo(() => [style.scene.throw, style.scene.ceramic, '#d9a05b', style.scene.rugAccent, '#9aaa8e'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })), [style])
  useEffect(() => () => flags.forEach((m) => m.dispose()), [flags])
  const n = 11
  const x0 = KID.x - 1.05
  const x1 = KID.x + 1.15
  return (
    <group position={[0, 0, WALL_Z + 0.04]}>
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1)
        const x = x0 + (x1 - x0) * t
        const y = 2.0 - Math.sin(t * Math.PI) * 0.18
        return (
          <mesh key={i} position={[x, y - 0.08, 0]} rotation-z={Math.PI} material={flags[i % flags.length]}>
            <circleGeometry args={[0.1, 3]} />
          </mesh>
        )
      })}
    </group>
  )
}

function KidsRoom({ c }) {
  const { style } = useScene()
  return (
    <>
      <Product slots={[['kidsbed', c.bed], ['kidsbedding', 'set']]} anchor={[KID.x, 2.0, KID.z]}>
        <KidsBed variant={c.bed} />
      </Product>
      {c.desk && (
        <Product slots={[['kidsdesk', 'base'], ['kidschair', 'base']]} anchor={[1.55, 1.2, -2.6]}>
          <KidsDesk />
        </Product>
      )}
      {c.storage && (
        <Product slots={[['toystorage', 'base']]} anchor={[LEFT_X + 0.2, 1.2, -0.9]}>
          <group position={[LEFT_X + 0.19, 0, -0.9]} rotation-y={Math.PI / 2}>
            <GenericModel cat="cube" shape="base" color={style.scene.wood} size={[1.1, 0.78, 0.33]} />
          </group>
        </Product>
      )}
      {c.tent && (
        <Product slots={[['tent', 'base']]} anchor={[3.1, 1.9, -2.2]}>
          <PlayTent />
        </Product>
      )}
      {c.shelves && (
        <Product slots={[['bookledge', 'base']]} anchor={[0.25, 2.1, WALL_Z]}>
          <BookLedges />
        </Product>
      )}
      {c.beanbag && (
        <Product slots={[['beanbag', 'base']]} anchor={[2.1, 1.0, -0.2]}>
          <group position={[2.1, 0, -0.2]} rotation-y={-2.4}>
            <GenericModel cat="chair" shape="beanbag" color={style.scene.throw} size={[0.85, 0.72, 0.85]} />
          </group>
        </Product>
      )}
      {c.light && (
        <Product slots={[['nightlight', 'base']]} anchor={[KID.x, 2.55, WALL_Z]}>
          <CloudLight />
        </Product>
      )}
      {c.art && (
        <Product slots={[['art', 'kids']]} anchor={[KID.x, 2.35, WALL_Z]}>
          <Bunting />
        </Product>
      )}
      {c.rug && (
        <Product slots={[['rug', 'base']]} anchor={[0.6, 0.2, -1.0]}>
          <group position={[0.6, 0, -1.0]}>
            <GenericModel cat="rug" shape="round" color={style.scene.rug} size={[2.1, 0.01, 2.1]} />
          </group>
        </Product>
      )}
    </>
  )
}

/* ---------- OUTDOOR: PATIO + BALCONY ---------- */

function outdoorFloorTexture(kind) {
  return cached(`plank-${kind}`, () => {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 512
    const c = cv.getContext('2d')
    if (kind === 'pavers') {
      c.fillStyle = '#d9d2c5'
      c.fillRect(0, 0, 512, 512)
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const v = 200 + ((x * 7 + y * 13) % 5) * 9
          c.fillStyle = `rgb(${v},${v - 6},${v - 16})`
          c.fillRect(x * 128 + 3, y * 128 + 3, 122, 122)
          for (let k = 0; k < 120; k++) {
            c.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`
            c.fillRect(x * 128 + Math.random() * 124, y * 128 + Math.random() * 124, 2, 2)
          }
        }
    } else {
      for (let i = 0; i < 8; i++) {
        const v = 150 + ((i * 37) % 5) * 12
        c.fillStyle = `rgb(${v},${v * 0.72},${v * 0.5})`
        c.fillRect(0, i * 64, 512, 60)
        c.fillStyle = 'rgba(40,25,15,.55)'
        c.fillRect(0, i * 64 + 60, 512, 4)
        for (let k = 0; k < 40; k++) {
          c.strokeStyle = `rgba(60,35,20,${0.05 + Math.random() * 0.08})`
          c.beginPath()
          const y = i * 64 + Math.random() * 60
          c.moveTo(0, y)
          c.bezierCurveTo(170, y + Math.random() * 4 - 2, 340, y + Math.random() * 4 - 2, 512, y)
          c.stroke()
        }
      }
    }
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    return t
  })
}
function skyTexture(top, bottom) {
  return cached(`sky-${top}-${bottom}`, () => {
    const cv = document.createElement('canvas')
    cv.width = 8
    cv.height = 256
    const c = cv.getContext('2d')
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, top)
    g.addColorStop(0.55, bottom)
    g.addColorStop(1, bottom)
    c.fillStyle = g
    c.fillRect(0, 0, 8, 256)
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  })
}

function OutdoorShell({ kind }) {
  const { mats, fixed, style } = useScene()
  const deck = kind === 'balcony'
  const floorMat = useMemo(() => {
    const t = outdoorFloorTexture(deck ? 'deck' : 'pavers').clone()
    t.needsUpdate = true
    t.repeat.set(deck ? 5 : 4, deck ? 5 : 4)
    if (!deck) t.repeat.set(5, 5)
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, color: deck ? new THREE.Color(style.scene.wood).lerp(new THREE.Color('#ffffff'), 0.35) : '#ffffff' })
  }, [deck, style])
  const sky = useMemo(() => new THREE.MeshBasicMaterial({ map: skyTexture(style.ui.light ? '#9ec3e6' : '#22314d', style.ui.light ? '#f4e9d8' : '#c98b5e'), side: THREE.BackSide, fog: false, toneMapped: false }), [style])
  const hedge = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4f6b3e', roughness: 1, map: fabricTexture('boucle'), bumpMap: fabricTexture('boucle'), bumpScale: 4 }), [])
  const lawn = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6f8a4a', roughness: 1, map: fabricTexture('weave') }), [])
  const city = useMemo(() => new THREE.MeshStandardMaterial({ color: style.ui.light ? '#b9c4cf' : '#2c3442', roughness: 0.9 }), [style])
  useEffect(() => () => [floorMat, sky, hedge, lawn, city].forEach((m) => m.dispose()), [floorMat, sky, hedge, lawn, city])
  const W = 7.6
  const D = deck ? 4.2 : 6.6
  const x0 = LEFT_X
  return (
    <group>
      <mesh material={sky} position={[0, 0, 0]}>
        <sphereGeometry args={[40, 32, 16]} />
      </mesh>
      {!deck && (
        <mesh rotation-x={-Math.PI / 2} position={[4, -0.02, 6]} material={lawn} receiveShadow>
          <planeGeometry args={[40, 40]} />
        </mesh>
      )}
      <mesh rotation-x={-Math.PI / 2} position={[x0 + W / 2, 0, WALL_Z + D / 2]} receiveShadow material={floorMat}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {deck && <B s={[W, 0.22, D]} p={[x0 + W / 2, -0.11, WALL_Z + D / 2]} m={mats.stone} />}
      {/* house wall with floor-to-ceiling sliding doors */}
      <mesh position={[x0 + W / 2, WALL_H / 2, WALL_Z]} receiveShadow material={mats.wall}>
        <planeGeometry args={[W, WALL_H]} />
      </mesh>
      <group position={[-0.6, 0, WALL_Z + 0.03]}>
        <B s={[2.6, 2.4, 0.05]} p={[0, 1.2, 0]} m={fixed.spaceBlack} />
        {[-0.64, 0.64].map((x) => (
          <B key={x} s={[1.22, 2.3, 0.02]} p={[x, 1.2, 0.03]} m={fixed.glass} c={false} />
        ))}
        <B s={[0.04, 2.3, 0.04]} p={[0, 1.2, 0.05]} m={fixed.spaceBlack} />
        <mesh position={[0, 1.2, 0.01]}>
          <planeGeometry args={[2.5, 2.3]} />
          <meshStandardMaterial color="#141210" emissive="#ffcf96" emissiveIntensity={0.35} />
        </mesh>
      </group>
      {[3.2, -2.75].map((x) => (
        <group key={x} position={[x, 1.75, WALL_Z + 0.06]}>
          <Cy a={[0.06, 0.05, 0.22, 16]} p={[0, 0, 0.05]} m={fixed.spaceBlack} />
          <mesh position={[0, -0.05, 0.08]} material={mats.lampGlow}>
            <sphereGeometry args={[0.04, 12, 8]} />
          </mesh>
        </group>
      ))}
      {deck ? (
        <>
          {/* glass railing on the open sides */}
          {[
            { p: [x0 + 0.03, 0, WALL_Z + D / 2], r: Math.PI / 2, len: D },
            { p: [x0 + W / 2, 0, WALL_Z + D], r: 0, len: W },
          ].map((g, i) => (
            <group key={i} position={g.p} rotation-y={g.r}>
              <B s={[g.len, 0.05, 0.06]} p={[0, 1.05, 0]} m={mats.metal} />
              <B s={[g.len, 0.95, 0.015]} p={[0, 0.55, 0]} m={fixed.glass} c={false} />
              {Array.from({ length: Math.round(g.len / 1.2) + 1 }, (_, k) => (
                <B key={k} s={[0.05, 1.05, 0.05]} p={[-g.len / 2 + k * (g.len / Math.round(g.len / 1.2)), 0.52, 0]} m={mats.metal} />
              ))}
            </group>
          ))}
          {Array.from({ length: 14 }, (_, i) => {
            const hgt = 4 + ((i * 7) % 9) * 1.6
            return <B key={i} s={[2.2, hgt, 2.2]} p={[-14 + (i % 7) * 3.4, hgt / 2 - 8, -10 - Math.floor(i / 7) * 4 + (i % 3)]} m={city} c={false} />
          })}
        </>
      ) : (
        <>
          <mesh position={[x0 + 0.25, 0.85, WALL_Z + D / 2]} material={hedge} castShadow receiveShadow>
            <boxGeometry args={[0.5, 1.7, D]} />
          </mesh>
          {[0.4, 1.6, 2.8].map((x) => (
            <Sph key={x} r={0.42} p={[x0 + W - 0.3 + x * 0.1, 0.42, WALL_Z + 0.5 + x]} m={hedge} />
          ))}
        </>
      )}
      <hemisphereLight args={[style.ui.light ? '#dfeaf5' : '#4a5a78', '#6a5a40', 0.55]} />
      <directionalLight position={[-4, 7, 5]} intensity={1.1} color={style.ui.light ? '#fff1dc' : '#ffb27a'} />
    </group>
  )
}

function StringLights({ points, sag = 0.35, count = 18 }) {
  const { mats, fixed } = useScene()
  const segs = []
  for (let s = 0; s < points.length - 1; s++) {
    const a = new THREE.Vector3(...points[s])
    const b = new THREE.Vector3(...points[s + 1])
    for (let i = 0; i <= count; i++) {
      const t = i / count
      const p = a.clone().lerp(b, t)
      p.y -= Math.sin(t * Math.PI) * sag
      segs.push(p)
    }
  }
  const curve = useMemo(() => new THREE.CatmullRomCurve3(segs), [JSON.stringify(points)]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <mesh material={fixed.spaceBlack}>
        <tubeGeometry args={[curve, 120, 0.004, 4, false]} />
      </mesh>
      {segs.filter((_, i) => i % 2 === 0).map((p, i) => (
        <mesh key={i} position={[p.x, p.y - 0.05, p.z]} material={mats.lampGlow}>
          <sphereGeometry args={[0.03, 10, 8]} />
        </mesh>
      ))}
    </group>
  )
}

function Pergola() {
  const { mats } = useScene()
  const x0 = -1.2
  const x1 = 2.6
  const z0 = WALL_Z + 0.1
  const z1 = 0.2
  return (
    <group>
      {[x0, x1].map((x) => <B key={x} s={[0.12, 2.6, 0.12]} p={[x, 1.3, z1]} m={mats.wood} />)}
      <B s={[x1 - x0 + 0.3, 0.16, 0.1]} p={[(x0 + x1) / 2, 2.6, z1]} m={mats.wood} />
      <B s={[x1 - x0 + 0.3, 0.16, 0.1]} p={[(x0 + x1) / 2, 2.6, z0 + 0.05]} m={mats.wood} />
      {Array.from({ length: 12 }, (_, i) => (
        <B key={i} s={[0.06, 0.12, z1 - z0 + 0.3]} p={[x0 + (i * (x1 - x0)) / 11, 2.74, (z0 + z1) / 2]} m={mats.wood} />
      ))}
    </group>
  )
}

function Patio({ p }) {
  const { style } = useScene()
  const sc = style.scene
  const cx = 0.6
  const cz = -1.4
  return (
    <>
      <OutdoorShell kind="patio" />
      <Product slots={[['patioseating', p.seating]]} anchor={[cx, 1.3, cz]}>
        {p.seating === 'sectional' && (
          <group>
            <group position={[cx - 0.2, 0, cz - 0.95]}>
              <GenericModel cat="sofa" shape="lawson" color={sc.fabric} size={[2.3, 0.72, 0.9]} />
            </group>
            <group position={[cx + 1.35, 0, cz + 0.05]} rotation-y={-Math.PI / 2}>
              <GenericModel cat="sofa" shape="lawson" color={sc.fabric} size={[1.6, 0.72, 0.9]} />
            </group>
            <group position={[cx - 0.2, 0, cz + 0.2]}>
              <GenericModel cat="table" shape="waterfall" color={sc.wood} size={[1.2, 0.36, 0.7]} />
            </group>
          </group>
        )}
        {p.seating === 'lounge' &&
          [-0.55, 0.55].map((dx) => (
            <group key={dx} position={[cx + dx, 0, cz]} rotation-y={0}>
              <GenericModel cat="outdoor" shape="chaise" color={sc.fabric} size={[0.7, 0.85, 1.95]} />
            </group>
          ))}
        {p.seating === 'dining' && (
          <group position={[cx, 0, cz]}>
            <GenericModel cat="table" shape="dining" color={sc.wood} size={[2.0, 0.75, 0.95]} />
            {[-0.65, 0, 0.65].flatMap((dx) =>
              [-1, 1].map((sz) => (
                <group key={`${dx}${sz}`} position={[dx, 0, sz * 0.72]} rotation-y={sz > 0 ? Math.PI : 0}>
                  <GenericModel cat="chair" shape="dining" color={sc.fabric} size={[0.5, 0.86, 0.52]} />
                </group>
              ))
            )}
          </group>
        )}
      </Product>
      {p.umbrella && (
        <Product slots={[['umbrella', 'base']]} anchor={[2.9, 2.7, -2.2]}>
          <group position={[2.95, 0, -2.25]} rotation-y={-0.5}>
            <GenericModel cat="outdoor" shape="umbrella" color={sc.curtain} size={[3, 2.6, 3]} />
          </group>
        </Product>
      )}
      {p.firepit && (
        <Product slots={[['firepit', 'base']]} anchor={[1.8, 0.9, 0.4]}>
          <group position={[1.9, 0, 0.45]}>
            <GenericModel cat="outdoor" shape="firepit" color={sc.stone?.base || '#8a8278'} size={[0.95, 0.38, 0.95]} />
          </group>
        </Product>
      )}
      {p.planters && (
        <Product slots={[['planters', 'base']]} anchor={[-2.4, 1.4, -2.4]}>
          <group position={[-2.45, 0, -2.45]}>
            <GenericModel cat="flower" shape="hydrangea" color="#c9d4f0" size={[0.8, 1.0, 0.8]} />
          </group>
          <group position={[-2.45, 0, -0.5]}>
            <GenericModel cat="flower" shape="roses" color="#e8a0a8" size={[0.7, 1.05, 0.7]} />
          </group>
          <group position={[1.0, 0, WALL_Z + 0.35]}>
            <GenericModel cat="flower" shape="lavender" color="#9b87c9" size={[1.1, 0.7, 0.35]} />
          </group>
        </Product>
      )}
      {p.lights && (
        <Product slots={[['stringlights', 'base']]} anchor={[0.6, 2.7, -1.2]}>
          <StringLights points={[[-2.9, 2.6, WALL_Z + 0.05], [0.6, 2.75, 0.6], [3.6, 2.6, WALL_Z + 0.05]]} />
          <pointLight position={[0.6, 2.2, -1.2]} intensity={1.2} distance={6} decay={2} color="#ffcf8a" />
        </Product>
      )}
      {p.rug && (
        <Product slots={[['outdoorrug', 'base']]} anchor={[cx, 0.2, cz]}>
          <group position={[cx, 0, cz + 0.05]}>
            <GenericModel cat="rug" shape="pattern" color={sc.rugAccent || sc.rug} size={[3.0, 0.01, 2.2]} />
          </group>
        </Product>
      )}
      {p.pergola && (
        <Product slots={[['pergola', 'base']]} anchor={[0.7, 3.0, -1.4]}>
          <Pergola />
        </Product>
      )}
    </>
  )
}

function Balcony({ b }) {
  const { style } = useScene()
  const sc = style.scene
  const cx = 0.2
  const cz = -1.6
  return (
    <>
      <OutdoorShell kind="balcony" />
      <Product slots={[['balseating', b.seating]]} anchor={[cx, 1.3, cz]}>
        {b.seating === 'bistro' && (
          <group position={[cx, 0, cz]}>
            <GenericModel cat="outdoor" shape="bistro" color={sc.metal?.color || '#3a3a3a'} size={[1.4, 0.74, 0.9]} />
          </group>
        )}
        {b.seating === 'loveseat' && (
          <group>
            <group position={[cx, 0, cz - 0.6]}>
              <GenericModel cat="sofa" shape="lawson" color={sc.fabric} size={[1.6, 0.74, 0.82]} />
            </group>
            <group position={[cx, 0, cz + 0.4]}>
              <GenericModel cat="table" shape="round" color={sc.wood} size={[0.7, 0.4, 0.7]} />
            </group>
          </group>
        )}
        {b.seating === 'swing' && (
          <group position={[cx, 0, cz - 0.3]} rotation-y={0.25}>
            <GenericModel cat="chair" shape="egg" color="#b8946a" size={[0.95, 1.95, 0.85]} />
          </group>
        )}
      </Product>
      {b.flowers && (
        <Product slots={[['railplanters', 'base']]} anchor={[LEFT_X + 0.3, 1.4, -1.3]}>
          {[-2.4, -1.2, 0.0].map((z, i) => (
            <group key={z} position={[LEFT_X + 0.25, 0, z]} rotation-y={Math.PI / 2}>
              <GenericModel cat="flower" shape="planterbox" color={['#e05a6b', '#f2c14e', '#f4f1ea'][i]} size={[1.0, 0.55, 0.3]} />
            </group>
          ))}
        </Product>
      )}
      {b.oxygen && (
        <Product slots={[['oxygenplants', 'base']]} anchor={[2.6, 1.6, -2.5]}>
          <group position={[2.6, 0, -2.55]}>
            <GenericModel cat="plant" shape="areca" color="#5f8a4f" size={[0.9, 1.7, 0.9]} />
          </group>
          <group position={[1.75, 0, -2.6]}>
            <GenericModel cat="plant" shape="snake" color="#4f7a4a" size={[0.4, 0.9, 0.4]} />
          </group>
          <group position={[-2.6, 0, -2.6]}>
            <GenericModel cat="plant" shape="peacelily" color="#3f6a3a" size={[0.6, 0.75, 0.6]} />
          </group>
        </Product>
      )}
      {b.lights && (
        <Product slots={[['stringlights', 'base']]} anchor={[0.4, 2.6, -1.2]}>
          <StringLights points={[[LEFT_X + 0.05, 2.5, WALL_Z + 0.1], [LEFT_X + 0.05, 1.2, 1.15], [4.3, 1.2, 1.15]]} sag={0.25} />
          <pointLight position={[0, 1.8, -0.6]} intensity={0.9} distance={5} decay={2} color="#ffcf8a" />
        </Product>
      )}
      {b.rug && (
        <Product slots={[['outdoorrug', 'base']]} anchor={[cx, 0.2, cz]}>
          <group position={[cx, 0, cz]}>
            <GenericModel cat="rug" shape="pattern" color={sc.rugAccent || sc.rug} size={[2.0, 0.01, 1.4]} />
          </group>
        </Product>
      )}
      {b.lantern && (
        <Product slots={[['lantern', 'base']]} anchor={[1.6, 0.9, -0.9]}>
          {[[1.55, -0.95], [1.85, -0.7]].map(([x, z], i) => (
            <group key={i} position={[x, 0, z]}>
              <GenericModel cat="outdoor" shape="lantern" color={sc.metal?.color || '#2a2a2a'} size={[0.28, i ? 0.45 : 0.65, 0.28]} />
            </group>
          ))}
        </Product>
      )}
    </>
  )
}

/* ---------- catalog finds + AI photo uploads (procedural, colour-matched) ---------- */

const EXTRA_SPOTS = {
  bedroom: [[-1.6, 0.25], [1.95, 0.45], [-0.45, 0.85], [3.25, 0.85], [-2.4, 0.55], [0.9, 1.3]],
  office: [[-1.95, 0.2], [0.85, 0.55], [3.25, -0.25], [3.3, 0.6], [-0.65, 0.95], [2.2, 1.2]],
  living: [[-2.3, -2.45], [-2.25, 0.55], [3.4, -0.6], [-1.4, 0.65], [2.6, -2.2], [2.6, 0.9]],
  kitchen: [[2.7, -2.4], [3.4, -0.6], [-2.4, -0.2], [2.4, 0.7], [-1.3, 0.9], [1.2, 1.1]],
  kids: [[0.6, -1.0], [-2.3, 0.6], [3.4, 0.2], [-0.6, 0.6], [1.6, 0.9], [3.5, -0.9]],
  patio: [[-2.3, -1.4], [3.4, -0.4], [-1.6, 0.8], [2.6, 1.0], [0.4, 1.2], [3.6, -2.4]],
  balcony: [[2.4, -0.3], [-2.4, 0.4], [3.4, -1.5], [-1.0, 0.6], [1.0, 0.7], [3.6, 0.5]],
}
// Tall, flat pieces (mirrors, shelving, cabinets) go against a wall instead of mid-floor.
const WALL_CATS = new Set(['mirror', 'shelf', 'cabinet', 'bookcase', 'cube'])
const WALL_SPOTS = {
  living: [{ wall: 'back', x: -2.3 }, { wall: 'back', x: 2.75 }],
  bedroom: [{ wall: 'left', z: 0.35 }, { wall: 'back', x: -2.3 }],
  office: [{ wall: 'left', z: 0.45 }, { wall: 'back', x: -2.3 }],
  kitchen: [{ wall: 'back', x: 2.75 }, { wall: 'left', z: 0.45 }],
  kids: [{ wall: 'left', z: 0.55 }, { wall: 'back', x: 0.25 }],
  patio: [{ wall: 'back', x: 2.2 }, { wall: 'back', x: -2.5 }],
  balcony: [{ wall: 'back', x: 1.6 }, { wall: 'back', x: -2.6 }],
}
/** Wall-hung spots: centre height y. */
const HANG_SPOTS = {
  living: [{ wall: 'back', x: 2.7, y: 1.6 }, { wall: 'back', x: -1.2, y: 1.75 }, { wall: 'left', z: -2.62, y: 1.55 }, { wall: 'left', z: 0.3, y: 1.55 }],
  bedroom: [{ wall: 'back', x: -2.2, y: 1.6 }, { wall: 'left', z: 0.25, y: 1.55 }, { wall: 'back', x: 2.42, y: 1.75 }, { wall: 'left', z: -2.55, y: 1.6 }],
  office: [{ wall: 'left', z: -0.4, y: 1.55 }, { wall: 'back', x: -2.25, y: 1.6 }, { wall: 'back', x: 1.72, y: 1.85 }, { wall: 'left', z: 0.7, y: 1.55 }],
  kitchen: [{ wall: 'back', x: 2.75, y: 1.6 }, { wall: 'left', z: 0.4, y: 1.55 }, { wall: 'back', x: 3.65, y: 1.6 }, { wall: 'left', z: -2.3, y: 1.7 }],
  kids: [{ wall: 'back', x: 1.55, y: 1.55 }, { wall: 'left', z: 0.5, y: 1.5 }, { wall: 'back', x: 2.75, y: 1.6 }, { wall: 'left', z: -1.9, y: 1.7 }],
  patio: [{ wall: 'back', x: 1.6, y: 1.6 }, { wall: 'back', x: -2.6, y: 1.6 }],
  balcony: [{ wall: 'back', x: 1.6, y: 1.6 }, { wall: 'back', x: -2.6, y: 1.6 }],
}
const hangPlacement = (room, i, size) => {
  const s = HANG_SPOTS[room]?.[i]
  if (!s) return null
  return { ...(s.wall === 'left' ? { pos: [LEFT_X + 0.02, s.z], rot: Math.PI / 2 } : { pos: [s.x, WALL_Z + 0.02], rot: 0 }), y: Math.max(0, s.y - size[1] / 2) }
}
/** Furniture tops that small pieces (books, candles, lamps…) can be styled on, given the room's current set-up. */
/** Tops a small piece can stand on, minus pieces a designed room type switched off (no lamp floating where a nightstand was). */
function surfaceSpots(room, rc) {
  const off = rc?.off || []
  if (!off.length) return surfaceSpotsAll(room, rc)
  const drop = {
    living: (p) => (off.includes('coffeetable') && Math.abs(p.x - LIV_TABLE.x) < 0.7 && Math.abs(p.z - LIV_TABLE.z) < 0.7) || (off.includes('console') && p.x < -2.5),
    bedroom: (p) => (off.includes('nightstand') && p.x < 3) || (off.includes('console') && p.x >= 3),
    kitchen: (p) => (off.includes('cabinets') && p.z < -2.5) || (off.includes('island') && p.z > -2),
    office: (p) => (off.includes('desk') && p.z < -2.5 && p.x < 1.5) || (off.includes('credenza') && p.x > 2.5),
    kids: (p) => (off.includes('kidsdesk') && p.x > 1) || (off.includes('toystorage') && p.x < -2.5),
    patio: (p) => off.includes('patioseating') && !(rc.firepit && !off.includes('firepit') && p.x > 1.5),
    balcony: () => off.includes('balseating'),
  }[room]
  return surfaceSpotsAll(room, rc).filter((p) => !drop?.(p))
}
function surfaceSpotsAll(room, rc) {
  if (room === 'living') {
    const t = { travertine: [0.345, [[-0.3, 0.12], [0.35, -0.1]]], pedestal: [0.37, [[-0.25, 0.1], [0.2, -0.15]]], nesting: [0.39, [[-0.38, 0.05], [-0.1, 0.25]]], sculptural: [0.425, [[-0.3, -0.05], [0.0, 0.2]]] }[rc.table] || [0.36, [[-0.25, 0.1], [0.2, -0.12]]]
    // the table is turned to run along the sofa: its local x runs along world z
    const out = t[1].map(([dx, dz]) => ({ x: LIV_TABLE.x + dz, y: t[0], z: LIV_TABLE.z - dx }))
    if (rc.media) out.push({ x: -2.98, y: 0.663, z: -0.95, rot: Math.PI / 2 }, { x: -2.98, y: 0.663, z: -1.62, rot: Math.PI / 2 })
    return out
  }
  if (room === 'bedroom') {
    const ny = { floating: 0.62, stone: 0.52, sconce: 0.575 }[rc.nightstand] || 0.58
    return [
      { x: BED.x + BED.w / 2 + 0.6, y: ny, z: -2.7, rot: -0.2 },
      { x: BED.x - BED.w / 2 - 0.6, y: ny, z: -2.74, rot: 0.2 },
      { x: 3.15, y: 0.8, z: -2.72, rot: 0 },
      { x: 3.93, y: 0.8, z: -2.72, rot: 0 },
    ]
  }
  if (room === 'kitchen') {
    const out = [{ x: -1.35, y: KIT.h + 0.02, z: -2.72, rot: 0 }, { x: 0.45, y: KIT.h + 0.02, z: -2.72, rot: 0 }]
    if (rc.island !== 'table') out.push({ x: KIT.isl.x - 0.15, y: KIT.h + 0.03, z: KIT.isl.z + 0.12, rot: 0 }, { x: KIT.isl.x + 0.3, y: KIT.h + 0.03, z: KIT.isl.z - 0.2, rot: 0.4 }, { x: KIT.isl.x + 0.9, y: KIT.h + 0.03, z: KIT.isl.z + 0.1, rot: -0.3 }, { x: KIT.isl.x - 0.9, y: KIT.h + 0.03, z: KIT.isl.z + 0.12, rot: 0.3 })
    else out.push({ x: KIT.isl.x + 0.1, y: 0.76, z: KIT.isl.z + 0.35, rot: 0 })
    out.push({ x: -2.08, y: KIT.h + 0.02, z: -2.72, rot: 0 })
    if (!rc.appliances) out.push({ x: 1.62, y: KIT.h + 0.02, z: -2.74, rot: 0 })
    return out
  }
  if (room === 'patio') {
    if (rc.seating === 'sectional') return [{ x: 0.15, y: 0.38, z: -1.2, rot: 0 }, { x: 0.75, y: 0.38, z: -1.15, rot: 0.3 }]
    if (rc.seating === 'dining') return [{ x: 0.3, y: 0.76, z: -1.4, rot: 0 }, { x: 0.95, y: 0.76, z: -1.35, rot: 0 }]
    return rc.firepit ? [{ x: 1.75, y: 0.39, z: 0.3, rot: 0 }] : []
  }
  if (room === 'balcony') {
    if (rc.seating === 'bistro') return [{ x: 0.2, y: 0.76, z: -1.6, rot: 0 }]
    if (rc.seating === 'loveseat') return [{ x: 0.2, y: 0.41, z: -1.2, rot: 0 }]
    return []
  }
  if (room === 'kids') {
    const out = []
    if (rc.desk) out.push({ x: 1.3, y: 0.64, z: -2.65, rot: 0.2 }, { x: 1.85, y: 0.64, z: -2.7, rot: -0.2 })
    if (rc.storage) out.push({ x: LEFT_X + 0.2, y: 0.8, z: -0.65, rot: Math.PI / 2 }, { x: LEFT_X + 0.2, y: 0.8, z: -1.15, rot: Math.PI / 2 })
    return out
  }
  const out = [{ x: 0.82, y: DESK.top, z: -2.6, rot: -0.3 }, { x: -0.62, y: DESK.top, z: -2.62, rot: 0.3 }]
  if (rc.credenza) out.push({ x: 2.68, y: 0.62, z: -2.72, rot: 0 }, { x: 3.55, y: 0.62, z: -2.72, rot: 0 })
  return out
}
/* ------------------------------------------------------------------------------------------------
 * LOUIS · ARRANGE MY ROOM (owner, Dec 11, 2026: "after they order they can use Louis to rearrange their products and make it
 * really good"). Free, instant and on the device: no AI call, no cost. Every piece the member added is re-placed by the rules a
 * designer uses: seats face the TV (or the room's focus) at a comfortable distance, nothing stands between a seat and the screen,
 * tall storage and mirrors go flat against a wall, plants and lamps take corners, side tables sit beside a seat, and nothing
 * overlaps the room's own furniture or another piece. Pieces a designed room type placed on purpose stay where they are.
 * ---------------------------------------------------------------------------------------------- */
/** Floor footprints of the base rooms' own furniture: [slot, x, z, width (x), depth (z)]. */
const BASE_FOOTPRINTS = {
  living: [['sofa', LIV_SOFA.x, LIV_SOFA.z, 1.4, 3.0], ['coffeetable', LIV_TABLE.x, LIV_TABLE.z, 0.75, 1.25], ['accentchair', LIV_CHAIR.x, LIV_CHAIR.z, 0.95, 0.95], ['console', LEFT_X + 0.22, -1.25, 0.45, 2.15], ['floorlamp', 2.55, -2.6, 0.5, 0.5], ['plant', 3.55, -2.45, 0.8, 0.8], ['sidetable', 1.4, 0.5, 0.5, 0.5], ['pouf', -0.55, -0.2, 0.55, 0.55]],
  bedroom: [['bed', BED.x, BED.zHead + BED.l / 2, BED.w + 0.15, BED.l + 0.1], ['nightstand', BED.x + BED.w / 2 + 0.6, -2.72, 0.6, 0.5], ['nightstand', BED.x - BED.w / 2 - 0.6, -2.72, 0.6, 0.5], ['console', 3.55, -2.75, 1.3, 0.5], ['nookdesk', LEFT_X + 0.3, -1.35, 0.6, 1.2], ['nookchair', LEFT_X + 0.95, -1.35, 0.6, 0.6], ['accentchair', 2.85, -0.85, 0.95, 0.95], ['bench', BED.x, BED.zHead + BED.l + 0.36, 1.3, 0.45]],
  office: [['desk', DESK.x, DESK.z, DESK.w, DESK.d], ['chair', 0, -1.6, 0.75, 0.75], ['credenza', 3.1, -2.75, 1.7, 0.5], ['bookshelf', LEFT_X + 0.2, -1.75, 0.45, 1.6], ['accentchair', 2.35, -1.2, 0.95, 0.95], ['plant', -2.55, -0.75, 0.7, 0.7]],
  kitchen: [['cabinets', -0.2, WALL_Z + 0.31, 4.3, 0.65], ['fridge', -2.77, -2.65, 0.85, 0.75], ['island', KIT.isl.x, KIT.isl.z, 2.3, 1.05], ['stools', KIT.isl.x, KIT.isl.z + 0.8, 2.1, 0.55]],
  kids: [['kidsbed', KID.x, KID.z + 0.5, 1.15, 2.1], ['kidsdesk', 1.55, -2.6, 1.15, 0.65], ['toystorage', LEFT_X + 0.2, -0.9, 0.45, 1.05], ['tent', 3.1, -2.2, 1.35, 1.35], ['beanbag', 2.1, -0.2, 0.95, 0.95]],
  patio: [['patioseating', 0.6, -1.5, 2.9, 2.2], ['umbrella', 2.95, -2.25, 0.5, 0.5], ['firepit', 1.9, 0.45, 1.05, 1.05], ['planters', -2.45, -1.4, 0.7, 2.6]],
  balcony: [['balseating', 0.2, -1.6, 1.7, 1.3], ['railplanters', LEFT_X + 0.3, -1.3, 0.45, 2.1], ['oxygenplants', 2.6, -2.5, 0.75, 0.75], ['lantern', 1.6, -0.9, 0.35, 0.35]],
}
const SEAT_CATS = new Set(['chair', 'recliner', 'sofa', 'outdoor'])
const TALL_CATS = new Set(['bookcase', 'cabinet', 'shelf', 'cube', 'mirror'])
const ACCENT_CATS = new Set(['plant', 'lamp', 'flower', 'sculpture', 'vase'])
const TABLE_CATS = new Set(['sidetable', 'table', 'stool', 'ottoman'])
function arrangeRoom(room, rc) {
  const kindOf = (e) => (e.tier === 'upload' ? 'floor' : placeKind(e.cat3d, e.shape))
  const roleOf = (e) => {
    if (e.cat3d === 'outdoor' && !['chaise'].includes(e.shape)) return ['firepit', 'umbrella', 'lantern'].includes(e.shape) ? 'accent' : 'other'
    if (SEAT_CATS.has(e.cat3d) || ['chaise', 'beanbag'].includes(e.shape)) return 'seat'
    if (TALL_CATS.has(e.cat3d)) return 'tall'
    if (ACCENT_CATS.has(e.cat3d)) return 'accent'
    if (TABLE_CATS.has(e.cat3d)) return 'table'
    return 'other'
  }
  const active = new Set(activeSlots(room, rc).map(([s2]) => s2).filter((s2) => !rc.hidden?.includes(s2)))
  const boxes = (BASE_FOOTPRINTS[room] || []).filter(([s2]) => active.has(s2)).map(([, x, z, w, d]) => ({ x, z, w, d }))
  const extras = rc.extras || []
  const foot = (e, rot = e.rot || 0) => {
    const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot))
    return { w: e.size[0] * c + e.size[2] * sn, d: e.size[0] * sn + e.size[2] * c }
  }
  const fixed = extras.filter((e) => e.designed || kindOf(e) !== 'floor')
  fixed.filter((e) => kindOf(e) === 'floor').forEach((e) => boxes.push({ x: e.pos[0], z: e.pos[1], ...foot(e) }))
  // the room's focus: a screen if there is one, else what the room is for
  const tvExtra = extras.find((e) => e.cat3d === 'tv')
  const focal = tvExtra ? tvExtra.pos : room === 'living' && active.has('tv') ? [LEFT_X, -1.25] : room === 'kitchen' && active.has('tv') ? [LEFT_X, -1.2] : [CAMERAS[room].center[0], CAMERAS[room].center[2]]
  const hasScreen = !!tvExtra || ((room === 'living' || room === 'kitchen') && active.has('tv'))
  const seats = room === 'living' && active.has('sofa') ? [[LIV_SOFA.x, LIV_SOFA.z]] : []
  extras.filter((e) => e.designed && roleOf(e) === 'seat').forEach((e) => seats.push(e.pos))
  const back = room !== 'patio' && room !== 'balcony' ? ['back', 'left'] : ['back']
  const X0 = LEFT_X + 0.08, X1 = 4.3, Z0 = WALL_Z + 0.08, Z1 = 1.25
  const fits = (x, z, w, d) => x - w / 2 >= X0 && x + w / 2 <= X1 && z - d / 2 >= Z0 && z + d / 2 <= Z1 && !boxes.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 0.12 && Math.abs(b.z - z) < (b.d + d) / 2 + 0.12)
  const segDist = (px, pz, [ax, az], [bx, bz]) => {
    const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)))
    return Math.hypot(px - (ax + t * vx), pz - (az + t * vz))
  }
  const blocksView = (x, z) => hasScreen && seats.some((sp) => segDist(x, z, sp, focal) < 0.55 && Math.hypot(sp[0] - focal[0], sp[1] - focal[1]) > Math.hypot(x - focal[0], z - focal[1]))
  const order = { tall: 0, seat: 1, table: 2, other: 3, accent: 4 }
  const movable = extras.filter((e) => !fixed.includes(e)).sort((a, b) => order[roleOf(a)] - order[roleOf(b)] || b.size[0] * b.size[2] - a.size[0] * a.size[2])
  const placed = {}
  for (const e of movable) {
    const role = roleOf(e)
    let best = null
    const consider = (x, z, rot, score) => {
      const f = foot(e, rot)
      if (!fits(x, z, f.w, f.d)) return
      if (role !== 'tall' && blocksView(x, z)) score += 4
      if (z > 0.9) score += 0.6 // keep the front of the room open
      if (!best || score < best.score) best = { x, z, rot, score, f }
    }
    if (role === 'tall') {
      for (let x = X0 + 0.4; x <= X1 - 0.3; x += 0.1) consider(x, WALL_Z + e.size[2] / 2 + 0.05, 0, Math.min(Math.abs(x - X0), Math.abs(x - 3.9)) * 0.5)
      if (back.includes('left')) for (let z = Z0 + 0.4; z <= 0.6; z += 0.1) consider(LEFT_X + e.size[2] / 2 + 0.05, z, Math.PI / 2, 0.3 + Math.abs(z - Z0) * 0.5 + (hasScreen && Math.abs(z - focal[1]) < 1.3 && focal[0] < -3 ? 3 : 0))
    } else {
      for (let x = X0 + 0.3; x <= X1 - 0.3; x += 0.15)
        for (let z = Z0 + 0.3; z <= Z1 - 0.3; z += 0.15) {
          const df = Math.hypot(x - focal[0], z - focal[1])
          const wall = Math.min(x - X0, z - Z0)
          if (role === 'seat') {
            const rot = Math.atan2(focal[0] - x, focal[1] - z)
            consider(x, z, rot, Math.abs(df - (hasScreen ? 2.7 : 1.8)) + (hasScreen ? 0 : wall * 0.15))
          } else if (role === 'table') {
            const near = seats.length ? Math.min(...seats.map((sp) => Math.abs(Math.hypot(x - sp[0], z - sp[1]) - 0.85))) : Math.abs(df - 1.2)
            consider(x, z, 0, near)
          } else if (role === 'accent') {
            const corner = Math.min(Math.hypot(x - X0, z - Z0), Math.hypot(x - 3.9, z - Z0), Math.hypot(x - X0, z - 0.6))
            consider(x, z, 0, corner * 0.6 + wall * 0.4)
          } else consider(x, z, Math.atan2(CAMERAS[room].center[0] - x, CAMERAS[room].center[2] - z), wall * 0.3 + Math.abs(df - 1.6) * 0.4)
        }
    }
    if (!best) continue // nowhere free: leave it where the member put it
    boxes.push({ x: best.x, z: best.z, w: best.f.w, d: best.f.d })
    if (role === 'seat') seats.push([best.x, best.z])
    placed[e.id] = { pos: [Math.round(best.x * 100) / 100, Math.round(best.z * 100) / 100], rot: best.rot, y: 0 }
  }
  return { extras: extras.map((e) => (placed[e.id] ? { ...e, ...placed[e.id] } : e)), moved: Object.keys(placed).length, total: movable.length }
}

/** Seats/beds that pillows and throws can be styled on. */
function seatSpots(room, rc) {
  const off = rc?.off || []
  if ((room === 'living' && off.includes('sofa')) || (room === 'bedroom' && off.includes('bed')) || (room === 'kids' && off.includes('kidsbed'))) return []
  if (room === 'patio' && off.includes('patioseating')) return []
  if (room === 'balcony' && off.includes('balseating')) return []
  if (room === 'office' && off.includes('accentchair')) return []
  if (room === 'living') return [{ x: LIV_SOFA.x - 0.15, y: 0.46, z: LIV_SOFA.z - 0.45, rot: LIV_SOFA.rot }, { x: LIV_SOFA.x - 0.15, y: 0.46, z: LIV_SOFA.z + 0.35, rot: LIV_SOFA.rot }]
  if (room === 'bedroom') {
    const out = [{ x: BED.x - 0.38, y: 0.6, z: BED.zHead + 0.62, rot: 0 }, { x: BED.x + 0.38, y: 0.6, z: BED.zHead + 0.62, rot: 0 }]
    if (rc.bench) out.push({ x: BED.x + 0.3, y: 0.46, z: BED.zHead + BED.l + 0.36, rot: 0 })
    return out
  }
  if (room === 'kids') {
    const y = { bunk: 0.52, house: 0.32, captain: 0.56 }[rc.bed] || 0.5
    return [{ x: KID.x - 0.3, y, z: KID.z + 0.05, rot: 0 }, { x: KID.x + 0.5, y, z: KID.z + 0.05, rot: 0 }]
  }
  if (room === 'kitchen' || room === 'balcony') return room === 'balcony' && rc.seating === 'loveseat' ? [{ x: 0.0, y: 0.46, z: -2.1, rot: 0 }] : []
  if (room === 'patio') return rc.seating === 'sectional' ? [{ x: 0.1, y: 0.44, z: -2.3, rot: 0 }, { x: 0.8, y: 0.44, z: -2.3, rot: 0 }] : []
  return rc.lounge ? [{ x: 2.3, y: 0.42, z: -1.18, rot: -1.75 }] : []
}
const wallPlacement = (room, i, depth) => {
  const s = WALL_SPOTS[room]?.[i]
  if (!s) return null
  return s.wall === 'left' ? { pos: [LEFT_X + depth / 2 + 0.05, s.z], rot: Math.PI / 2 } : { pos: [s.x, WALL_Z + depth / 2 + 0.05], rot: 0 }
}
const spotPosition = (room, i) => {
  const list = EXTRA_SPOTS[room]
  const [x, z] = list[i % list.length]
  const ring = Math.floor(i / list.length)
  return [x + ring * 0.4, z + ring * 0.35]
}

const Sph = ({ r, p, s, m, rot, seg = [24, 16], c = true }) => (
  <mesh position={p} scale={s} rotation={rot} material={m} castShadow={c} receiveShadow>
    <sphereGeometry args={[r, seg[0], seg[1]]} />
  </mesh>
)
const Tor = ({ a, p, r, m, c = true }) => (
  <mesh position={p} rotation={r} material={m} castShadow={c} receiveShadow>
    <torusGeometry args={a} />
  </mesh>
)

/** Tiny deterministic palette of variations around a base colour (book spines, bins, frames…). */
function colorFamily(hex, n, spread = 0.06) {
  const c = new THREE.Color(hex)
  const hsl = {}
  c.getHSL(hsl)
  const r = rng(Math.round(hsl.h * 1000) + n)
  return Array.from({ length: n }, (_, i) => {
    const k = new THREE.Color()
    const l = i % 3 === 2 ? 0.86 : i % 4 === 1 ? Math.max(0.12, hsl.l * 0.55) : THREE.MathUtils.clamp(hsl.l + (r() - 0.5) * 0.3, 0.12, 0.85)
    k.setHSL((hsl.h + (r() - 0.5) * spread * 2 + 1) % 1, THREE.MathUtils.clamp(hsl.s * (0.7 + r() * 0.5), 0, 0.85), l)
    return k
  })
}

const findArtTexture = (hex, shape) =>
  cached(`art-${shape}-${hex}`, () =>
    canvasTexture(256, 340, (ctx, w, h) => {
      const base = new THREE.Color(hex)
      const pale = base.clone().lerp(new THREE.Color('#f4efe6'), 0.82)
      ctx.fillStyle = `#${pale.getHexString()}`
      ctx.fillRect(0, 0, w, h)
      const r = rng(hex.length * 97 + hex.charCodeAt(2))
      const tones = [base, base.clone().lerp(new THREE.Color('#ffffff'), 0.4), base.clone().multiplyScalar(0.55), new THREE.Color('#d8c7a8')]
      if (shape === 'arch') {
        tones.forEach((t, i) => {
          ctx.fillStyle = `#${t.getHexString()}`
          ctx.beginPath()
          ctx.arc(w / 2, h * 0.78, w * (0.42 - i * 0.09), Math.PI, 0)
          ctx.fill()
        })
        ctx.fillStyle = `#${base.clone().multiplyScalar(0.8).getHexString()}`
        ctx.beginPath()
        ctx.arc(w * 0.72, h * 0.28, w * 0.08, 0, Math.PI * 2)
        ctx.fill()
        return
      }
      if (base.getHSL({}).l < 0.18) {
        ctx.strokeStyle = '#1b1b1b'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(w * 0.2, h * 0.7)
        for (let i = 0; i < 6; i++) ctx.bezierCurveTo(w * r(), h * r(), w * r(), h * r(), w * (0.2 + r() * 0.6), h * (0.2 + r() * 0.6))
        ctx.stroke()
        return
      }
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = `#${tones[i % tones.length].getHexString()}`
        ctx.globalAlpha = 0.85
        ctx.beginPath()
        ctx.ellipse(w * r(), h * r(), w * (0.12 + r() * 0.25), h * (0.08 + r() * 0.2), r() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    })
  )

const findRugTexture = (hex, kind) =>
  cached(`rug-${kind}-${hex}`, () =>
    canvasTexture(512, 512, (ctx, w, h) => {
      const base = new THREE.Color(hex)
      const light = base.clone().lerp(new THREE.Color('#f3ece0'), 0.75)
      const dark = base.clone().multiplyScalar(0.55)
      const css = (c) => `#${c.getHexString()}`
      if (kind === 'pattern' && base.getHSL({}).l > 0.6) {
        ctx.fillStyle = css(base)
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = '#6b6158'
        ctx.lineWidth = 5
        for (let y = -1; y < 9; y++)
          for (let x = -1; x < 9; x++) {
            ctx.beginPath()
            ctx.ellipse(x * 64 + (y % 2) * 32, y * 64, 30, 30, 0, 0, Math.PI * 2)
            ctx.stroke()
          }
        return
      }
      ctx.fillStyle = css(base)
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = css(light)
      ctx.lineWidth = 14
      ctx.strokeRect(22, 22, w - 44, h - 44)
      ctx.strokeStyle = css(dark)
      ctx.lineWidth = 8
      ctx.strokeRect(46, 46, w - 92, h - 92)
      ctx.fillStyle = css(dark)
      ctx.beginPath()
      ctx.moveTo(w / 2, h * 0.28)
      ctx.lineTo(w * 0.7, h / 2)
      ctx.lineTo(w / 2, h * 0.72)
      ctx.lineTo(w * 0.3, h / 2)
      ctx.fill()
      ctx.fillStyle = css(light)
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 34, 0, Math.PI * 2)
      ctx.fill()
      const r = rng(7)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(0,0,0,${r() * 0.12})`
        ctx.fillRect(r() * w, r() * h, 3, 3)
      }
    })
  )

let hideShape = null
const hideGeometry = () => {
  if (hideShape) return hideShape
  const sh = new THREE.Shape()
  const pts = [[0, -1], [0.35, -0.95], [0.42, -0.7], [0.62, -0.62], [0.55, -0.3], [0.48, 0.1], [0.6, 0.45], [0.5, 0.62], [0.32, 0.6], [0.22, 0.85], [0, 0.95], [-0.22, 0.85], [-0.32, 0.6], [-0.5, 0.62], [-0.6, 0.45], [-0.48, 0.1], [-0.55, -0.3], [-0.62, -0.62], [-0.42, -0.7], [-0.35, -0.95]]
  sh.moveTo(...pts[0])
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i % pts.length]
    sh.quadraticCurveTo(a[0] * 1.04, a[1] * 1.04, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  }
  hideShape = new THREE.ShapeGeometry(sh, 24)
  hideShape.rotateX(-Math.PI / 2)
  return hideShape
}

/** A wall-mounted cinema screen: thin black frame, the film still glowing, a soft spill of its light on the wall. */
function CinemaScreen({ w, h }) {
  const { fixed, style } = useScene()
  const tex = useMemo(() => tvTexture(style.scene.accent), [style])
  return (
    <group position={[0, h / 2, 0]}>
      <Halo textureKey="tv-glow" rect={[0.2, 0.2, 0.6, 0.6]} blur={60} size={[w * 1.5, h * 1.7]} position={[0, 0, 0.002]} intensity={0.9} />
      <B s={[w + 0.08, h + 0.08, 0.05]} p={[0, 0, 0.025]} m={fixed.spaceBlack} />
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} color={[0.95, 0.95, 0.95]} />
      </mesh>
    </group>
  )
}

function GenericModel({ cat, color, size, shape, finish }) {
  const { fixed } = useScene()
  const [w, h, d] = size
  const m = useMemo(() => {
    const c = new THREE.Color(color)
    const hsl = {}
    c.getHSL(hsl)
    const dark = hsl.l < 0.22
    return {
      soft:
        finish === 'leather'
          ? new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.3) })
          : new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, map: fabricTexture(hsl.l > 0.55 ? 'boucle' : 'weave'), bumpMap: fabricTexture('weave'), bumpScale: 0.6 }),
      hard: new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
      glow: new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.6), emissive: c.clone().lerp(new THREE.Color('#ffd9a8'), 0.55), emissiveIntensity: 1.6, roughness: 0.6 }),
      shade: new THREE.MeshStandardMaterial({ color: '#f6efe2', emissive: '#ffd3a0', emissiveIntensity: 0.9, roughness: 0.8, side: THREE.DoubleSide }),
      flame: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc16a').multiplyScalar(3), toneMapped: false }),
      neon: new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(3.2), toneMapped: false }),
      leaf: new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, side: THREE.DoubleSide }),
      green: new THREE.MeshStandardMaterial({ color: '#4f6f3e', roughness: 0.7, side: THREE.DoubleSide }),
      pot: new THREE.MeshPhysicalMaterial({ color: '#d9cfc1', roughness: 0.4, clearcoat: 0.5 }),
      terracotta: new THREE.MeshStandardMaterial({ color: '#b86a47', roughness: 0.85 }),
      white: new THREE.MeshStandardMaterial({ color: '#f1ede6', roughness: 0.95, map: fabricTexture('linen') }),
      paper: new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.9 }),
      wood: new THREE.MeshStandardMaterial({ color: dark ? '#3a2a1e' : '#7a5636', roughness: 0.6 }),
      brass: new THREE.MeshStandardMaterial({ color: '#b8925a', metalness: 0.9, roughness: 0.32 }),
      cane: new THREE.MeshStandardMaterial({ color: '#d4b98c', roughness: 0.85, map: fabricTexture('weave'), side: THREE.DoubleSide }),
      weave: new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, map: fabricTexture('weave'), bumpMap: fabricTexture('weave'), bumpScale: 2, side: THREE.DoubleSide }),
      accent: new THREE.MeshStandardMaterial({ color: dark ? '#c43b3b' : '#e7a0b0', roughness: 0.7 }),
      canvas: cat === 'wallart' ? new THREE.MeshStandardMaterial({ map: findArtTexture(color, shape), roughness: 0.9 }) : null,
      rug: cat === 'rug' && (shape === 'pattern' || shape === 'runner') ? new THREE.MeshStandardMaterial({ color: '#ffffff', map: findRugTexture(color, shape), roughness: 1 }) : null,
      globe: new THREE.MeshStandardMaterial({ color: '#c9b27a', roughness: 0.6 }),
      cobalt: new THREE.MeshStandardMaterial({ color: '#2f4a8a', roughness: 0.5 }),
      family: colorFamily(color, 12).map((k) => new THREE.MeshStandardMaterial({ color: k, roughness: 0.75 })),
      rainbow: cat !== 'books' ? [] : Array.from({ length: 10 }, (_, i) => new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(i / 10, 0.55, 0.45), roughness: 0.75 })),
    }
  }, [color, finish, shape, cat])
  useEffect(() => () => Object.values(m).flat().forEach((x) => x?.dispose()), [m])
  const legs = (y, inset = 0.06, r = 0.016, mat = fixed.matteBlack) =>
    [-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[r, r * 0.8, y, 10]} p={[sx * (w / 2 - inset), y / 2, sz * (d / 2 - inset)]} m={mat} />))
  const woodLegs = (y, inset = 0.07, splay = 0.08) =>
    [-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`w${sx}${sz}`} a={[0.022, 0.014, y, 10]} p={[sx * (w / 2 - inset), y / 2, sz * (d / 2 - inset)]} r={[sz * splay, 0, -sx * splay]} m={m.wood} />))
  const bookMats = color === '#7a5ea8' ? m.rainbow : m.family

  switch (cat) {
    /* ------------------- ROOM-DEFINING PIECES (designed room types) ------------------- */
    case 'riser': {
      // a carpeted cinema step for the back row, with a soft LED strip along its front edge
      return (
        <group>
          <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.soft} />
          <B s={[w - 0.02, 0.012, 0.012]} p={[0, h - 0.03, d / 2 + 0.004]} m={m.neon} c={false} />
        </group>
      )
    }
    case 'bathtub': {
      // freestanding soaking tub: rounded white shell, water inside, brass floor filler
      return (
        <group>
          <RB s={[w, h, d]} p={[0, h / 2, 0]} m={fixed.tubWhite} rad={Math.min(0.28, d / 2 - 0.01)} />
          <RB s={[w - 0.14, 0.04, d - 0.14]} p={[0, h - 0.06, 0]} m={fixed.tubWater} rad={Math.min(0.22, d / 2 - 0.08)} />
          <Cy a={[0.018, 0.018, h + 0.25, 12]} p={[w / 2 + 0.12, (h + 0.25) / 2, 0]} m={m.brass} />
          <B s={[0.16, 0.025, 0.03]} p={[w / 2 + 0.05, h + 0.24, 0]} m={m.brass} />
        </group>
      )
    }
    case 'bathvanity': {
      // wall-hung vanity: wood drawers, stone top, vessel basin, brass tap, mirror above
      const top = 0.86
      return (
        <group>
          <B s={[w, 0.42, d]} p={[0, top - 0.25, 0]} m={m.wood} />
          <B s={[w + 0.02, 0.035, d + 0.02]} p={[0, top - 0.02, 0.005]} m={m.hard} />
          <B s={[w - 0.04, 0.004, 0.004]} p={[0, top - 0.25, d / 2 + 0.002]} m={fixed.shadow} c={false} />
          <Cy a={[0.2, 0.15, 0.13, 32]} p={[0, top + 0.065, 0.02]} m={m.white} />
          <Cy a={[0.012, 0.012, 0.22, 10]} p={[0, top + 0.11, -d / 2 + 0.07]} m={m.brass} />
          <B s={[0.02, 0.02, 0.14]} p={[0, top + 0.21, -d / 2 + 0.13]} m={m.brass} />
          <B s={[Math.min(w * 0.7, 0.9), 0.85, 0.025]} p={[0, top + 0.82, -d / 2 + 0.013]} m={fixed.mirror} />
        </group>
      )
    }
    case 'toilet': {
      return (
        <group>
          <B s={[w * 0.9, 0.36, 0.17]} p={[0, 0.58, -d / 2 + 0.085]} m={m.white} />
          <Cy a={[w * 0.3, w * 0.24, 0.38, 28]} p={[0, 0.19, 0.04]} m={m.white} />
          <mesh position={[0, 0.4, 0.06]} scale={[w * 0.46, 0.03, d * 0.38]}>
            <cylinderGeometry args={[1, 1, 1, 28]} />
            <meshPhysicalMaterial color="#f7f5f0" roughness={0.2} clearcoat={0.7} />
          </mesh>
        </group>
      )
    }
    case 'crib': {
      // slatted wooden crib with a fitted mattress
      const slats = Math.max(8, Math.round(w / 0.07))
      return (
        <group>
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.05, h, 0.05]} p={[sx * (w / 2 - 0.025), h / 2, sz * (d / 2 - 0.025)]} m={m.hard} />))}
          {[-1, 1].map((sz) => (
            <group key={sz}>
              <B s={[w, 0.04, 0.035]} p={[0, h - 0.02, sz * (d / 2 - 0.025)]} m={m.hard} />
              <B s={[w, 0.04, 0.035]} p={[0, 0.28, sz * (d / 2 - 0.025)]} m={m.hard} />
              {Array.from({ length: slats }, (_, i) => <B key={i} s={[0.022, h - 0.32, 0.022]} p={[-w / 2 + (w / slats) * (i + 0.5), 0.28 + (h - 0.32) / 2, sz * (d / 2 - 0.025)]} m={m.hard} />)}
            </group>
          ))}
          {[-1, 1].map((sx) => <B key={sx} s={[0.035, h - 0.3, d]} p={[sx * (w / 2 - 0.025), 0.28 + (h - 0.3) / 2, 0]} m={m.hard} />)}
          <RB s={[w - 0.1, 0.12, d - 0.1]} p={[0, 0.36, 0]} m={m.white} rad={0.03} />
        </group>
      )
    }
    case 'treadmill': {
      // the runner faces +z: console at the front (+z), belt behind it
      return (
        <group>
          <RB s={[w, 0.18, d]} p={[0, 0.09, 0]} m={fixed.matteBlack} rad={0.04} />
          <B s={[w - 0.2, 0.012, d - 0.25]} p={[0, 0.186, -0.05]} m={fixed.spaceBlack} />
          {[-1, 1].map((sx) => <B key={sx} s={[0.05, 1.1, 0.05]} p={[sx * (w / 2 - 0.06), 0.72, d / 2 - 0.12]} r={[-0.18, 0, 0]} m={fixed.alu} />)}
          <B s={[w - 0.08, 0.05, 0.05]} p={[0, 1.15, d / 2 - 0.02]} m={fixed.alu} />
          <B s={[0.5, 0.3, 0.04]} p={[0, 1.3, d / 2 - 0.01]} r={[-0.5, 0, 0]} m={fixed.spaceBlack} />
          <mesh position={[0, 1.31, d / 2 + 0.012]} rotation-x={-0.5}>
            <planeGeometry args={[0.44, 0.24]} />
            <ScreenMaterial kind="h" />
          </mesh>
        </group>
      )
    }
    case 'washer': {
      // front-load washer and dryer, stacked side by side
      const unit = (x) => (
        <group key={x} position={[x, 0, 0]}>
          <RB s={[w / 2 - 0.02, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
          <Cy a={[0.2, 0.2, 0.02, 40]} p={[0, h * 0.45, d / 2 + 0.01]} r={[Math.PI / 2, 0, 0]} m={fixed.chrome} />
          <Cy a={[0.165, 0.165, 0.024, 40]} p={[0, h * 0.45, d / 2 + 0.014]} r={[Math.PI / 2, 0, 0]} m={fixed.glass} />
          <B s={[w / 2 - 0.08, 0.06, 0.01]} p={[0, h - 0.07, d / 2 + 0.005]} m={fixed.spaceBlack} />
        </group>
      )
      return <group>{[-w / 4, w / 4].map(unit)}</group>
    }
    case 'pool': {
      // a plunge pool set into the deck: stone coping and lit water
      return (
        <group>
          {[-1, 1].map((sz) => <B key={`z${sz}`} s={[w, 0.06, 0.3]} p={[0, 0.03, sz * (d / 2 - 0.15)]} m={fixed.concrete} />)}
          {[-1, 1].map((sx) => <B key={`x${sx}`} s={[0.3, 0.06, d - 0.6]} p={[sx * (w / 2 - 0.15), 0.03, 0]} m={fixed.concrete} />)}
          <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[w - 0.6, d - 0.6]} />
            <meshPhysicalMaterial color="#3fa7c4" emissive="#1d6f88" emissiveIntensity={0.35} roughness={0.05} clearcoat={1} />
          </mesh>
        </group>
      )
    }
    /* ------------------------------ SOFAS ------------------------------ */
    case 'sofa': {
      if (shape === 'chesterfield') {
        const H = Math.min(h, 0.76)
        return (
          <group>
            {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Sph key={`${sx}${sz}`} r={0.035} p={[sx * (w / 2 - 0.1), 0.035, sz * (d / 2 - 0.1)]} m={m.wood} />))}
            <RB s={[w, 0.3, d]} p={[0, 0.22, 0]} m={m.soft} rad={0.04} />
            {[0, 1, 2].map((i) => <Cushion key={i} s={[(w - 0.5) / 3 - 0.01, 0.13, d * 0.7]} p={[-w / 2 + 0.25 + ((w - 0.5) / 3) * (i + 0.5), 0.43, d * 0.1]} m={m.soft} rad={0.05} crown={0.02} />)}
            <RB s={[w - 0.04, H - 0.36, 0.2]} p={[0, 0.37 + (H - 0.36) / 2, -d / 2 + 0.1]} m={m.soft} rad={0.05} />
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <RB s={[0.24, H - 0.3, d]} p={[sx * (w / 2 - 0.12), 0.3 + (H - 0.3) / 2, 0]} m={m.soft} rad={0.05} />
                <Cy a={[0.13, 0.13, d, 24]} p={[sx * (w / 2 - 0.12), H - 0.02, 0]} r={[Math.PI / 2, 0, 0]} m={m.soft} />
              </group>
            ))}
            <Cy a={[0.1, 0.1, w - 0.2, 24]} p={[0, H - 0.02, -d / 2 + 0.1]} r={[0, 0, Math.PI / 2]} m={m.soft} />
            {Array.from({ length: 18 }, (_, i) => {
              const col = i % 9
              const row = Math.floor(i / 9)
              return <Sph key={i} r={0.012} p={[-w / 2 + 0.36 + col * ((w - 0.72) / 8) + (row ? 0.06 : 0), 0.5 + row * 0.13, -d / 2 + 0.205]} m={fixed.shadow} c={false} />
            })}
          </group>
        )
      }
      if (shape === 'futon') {
        return (
          <group>
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <B s={[0.05, 0.55, 0.05]} p={[sx * (w / 2 - 0.03), 0.275, d / 2 - 0.08]} m={m.wood} />
                <B s={[0.05, 0.75, 0.05]} p={[sx * (w / 2 - 0.03), 0.375, -d / 2 + 0.06]} m={m.wood} />
                <B s={[0.04, 0.04, d - 0.1]} p={[sx * (w / 2 - 0.03), 0.55, 0]} m={m.wood} />
              </group>
            ))}
            <B s={[w - 0.1, 0.05, d * 0.62]} p={[0, 0.25, 0.08]} m={m.wood} />
            <RB s={[w - 0.12, 0.15, d * 0.62]} p={[0, 0.35, 0.08]} m={m.soft} rad={0.06} />
            <RB s={[w - 0.12, 0.15, 0.6]} p={[0, 0.62, -d / 2 + 0.18]} r={[-1.25, 0, 0]} m={m.soft} rad={0.06} />
          </group>
        )
      }
      if (shape === 'daybed') {
        return (
          <group>
            {legs(0.12, 0.05, 0.02, m.wood)}
            <RB s={[w, 0.24, d]} p={[0, 0.24, 0]} m={m.soft} rad={0.04} />
            <RB s={[w - 0.2, 0.14, d - 0.08]} p={[0, 0.42, 0.02]} m={m.white} rad={0.06} />
            <RB s={[w, 0.42, 0.1]} p={[0, 0.57, -d / 2 + 0.05]} m={m.soft} rad={0.04} />
            {[-1, 1].map((sx) => <RB key={sx} s={[0.1, 0.42, d]} p={[sx * (w / 2 - 0.05), 0.57, 0]} m={m.soft} rad={0.04} />)}
            {[-0.55, 0, 0.55].map((x, i) => <Pillow key={i} w={0.48} h={0.42} p={[x * (w / 2.2), 0.66, -d / 2 + 0.22]} r={[-0.25, 0, (i - 1) * 0.06]} m={i === 1 ? m.white : m.soft} />)}
          </group>
        )
      }
      const n = Math.max(1, Math.round((w - 0.3) / 0.75))
      const cw = (w - 0.34) / n
      if (shape === 'reclining') {
        return (
          <group>
            <RB s={[w, 0.32, d * 0.9]} p={[0, 0.2, -0.02]} m={m.soft} rad={0.05} />
            {[-1, 1].map((sx) => <RB key={sx} s={[0.2, 0.5, d * 0.92]} p={[sx * (w / 2 - 0.1), 0.36, -0.02]} m={m.soft} rad={0.09} />)}
            {Array.from({ length: n }, (_, i) => {
              const x = -w / 2 + 0.2 + ((w - 0.4) / n) * (i + 0.5)
              const sw = (w - 0.4) / n - 0.02
              return (
                <group key={i}>
                  <Cushion s={[sw, 0.16, d * 0.7]} p={[x, 0.44, 0.06]} m={m.soft} rad={0.07} crown={0.03} />
                  {[0, 1, 2].map((k) => <Cushion key={k} s={[sw - 0.02, 0.22, 0.2]} p={[x, 0.6 + k * 0.17, -d / 2 + 0.14 - k * 0.02]} r={[-0.15, 0, 0]} m={m.soft} rad={0.08} crown={0.03} axis="z" />)}
                </group>
              )
            })}
          </group>
        )
      }
      return (
        <group>
          {legs(0.07)}
          <RB s={[w, h * 0.3, d]} p={[0, 0.07 + h * 0.15, 0]} m={m.soft} rad={0.05} />
          {Array.from({ length: n }, (_, i) => (
            <Cushion key={i} s={[cw - 0.01, h * 0.17, d * 0.72]} p={[-w / 2 + 0.17 + cw * (i + 0.5), 0.07 + h * 0.38, d * 0.1]} m={m.soft} rad={0.05} crown={0.025} />
          ))}
          {shape === 'camel' ? (
            <>
              <RB s={[w - 0.1, h * 0.5, d * 0.22]} p={[0, 0.07 + h * 0.6, -d * 0.37]} r={[-0.1, 0, 0]} m={m.soft} rad={0.08} />
              <Sph r={1} s={[w * 0.32, h * 0.22, d * 0.11]} p={[0, 0.07 + h * 0.84, -d * 0.39]} m={m.soft} seg={[32, 16]} />
            </>
          ) : (
            Array.from({ length: n }, (_, i) => (
              <Cushion key={i} s={[cw - 0.02, h * 0.48, d * 0.22]} p={[-w / 2 + 0.17 + cw * (i + 0.5), 0.07 + h * 0.62, -d * 0.36]} r={[-0.12, 0, 0]} m={m.soft} rad={0.08} crown={0.03} axis="z" />
            ))
          )}
          <RB s={[w - 0.1, h * 0.36, d * 0.16]} p={[0, 0.07 + h * 0.48, -d * 0.42]} m={m.soft} rad={0.05} />
          {[-1, 1].map((sx) => (
            <RB key={sx} s={[0.17, h * 0.55, d]} p={[sx * (w / 2 - 0.085), 0.07 + h * 0.3, 0]} m={m.soft} rad={0.06} />
          ))}
          <Pillow w={0.42} h={0.4} t={0.15} p={[-w / 2 + 0.38, 0.07 + h * 0.62, -d * 0.18]} r={[-0.3, 0.3, 0.06]} m={m.white} />
        </group>
      )
    }

    /* ------------------------------ CHAIRS ------------------------------ */
    case 'chair': {
      switch (shape) {
        case 'wing':
          return (
            <group>
              {woodLegs(0.14, 0.08, 0.04)}
              <RB s={[w * 0.9, 0.18, d * 0.9]} p={[0, 0.23, 0]} m={m.soft} rad={0.04} />
              <Cushion s={[w * 0.62, 0.12, d * 0.72]} p={[0, 0.37, 0.06]} m={m.soft} rad={0.05} crown={0.03} />
              <RB s={[w * 0.72, h - 0.36, 0.16]} p={[0, (h + 0.32) / 2, -d / 2 + 0.1]} r={[-0.08, 0, 0]} m={m.soft} rad={0.06} />
              {[-1, 1].map((sx) => (
                <group key={sx}>
                  <RB s={[0.13, 0.26, d * 0.84]} p={[sx * (w / 2 - 0.07), 0.44, 0.02]} m={m.soft} rad={0.05} />
                  <RB s={[0.1, h * 0.42, d * 0.5]} p={[sx * (w / 2 - 0.08), h * 0.7, -d * 0.18]} r={[0, sx * 0.25, 0]} m={m.soft} rad={0.05} />
                </group>
              ))}
            </group>
          )
        case 'barrel':
        case 'swivel': {
          const R = w / 2
          const sw = shape === 'swivel'
          const n = sw ? 7 : 9
          return (
            <group>
              {sw ? <Cy a={[0.26, 0.28, 0.06, 40]} p={[0, 0.03, 0]} m={fixed.matteBlack} /> : <Cy a={[R * 0.9, R * 0.9, 0.12, 48]} p={[0, 0.06, 0]} m={m.soft} />}
              <Cy a={[R * 0.95, R * 0.92, 0.26, 48]} p={[0, sw ? 0.2 : 0.24, 0]} m={m.soft} />
              <Cushion s={[R * 1.45, 0.12, R * 1.4]} p={[0, sw ? 0.38 : 0.42, 0.04]} m={m.soft} rad={0.1} crown={0.03} />
              {Array.from({ length: n }, (_, i) => {
                const a = Math.PI * (0.5 + (sw ? 1.4 : 1.25) * ((i / (n - 1)) - 0.5))
                return (
                  <RB key={i} s={[0.2, h - (sw ? 0.3 : 0.34), 0.14]} p={[Math.cos(a) * (R - 0.08), (h + (sw ? 0.3 : 0.34)) / 2, -Math.sin(a) * (R - 0.08)]} r={[0, a - Math.PI / 2, 0]} m={m.soft} rad={0.06} />
                )
              })}
            </group>
          )
        }
        case 'slipper':
          return (
            <group>
              {woodLegs(0.16, 0.07, 0.05)}
              <RB s={[w, 0.18, d * 0.92]} p={[0, 0.25, 0.02]} m={m.soft} rad={0.05} />
              <Cushion s={[w - 0.04, 0.1, d * 0.8]} p={[0, 0.38, 0.06]} m={m.soft} rad={0.05} crown={0.03} />
              <RB s={[w * 0.96, h - 0.34, 0.14]} p={[0, (h + 0.34) / 2, -d / 2 + 0.09]} r={[-0.16, 0, 0]} m={m.soft} rad={0.06} />
            </group>
          )
        case 'club':
          return (
            <group>
              {woodLegs(0.06, 0.08, 0)}
              <RB s={[w, 0.36, d]} p={[0, 0.24, 0]} m={m.soft} rad={0.09} />
              <Cushion s={[w - 0.32, 0.12, d * 0.72]} p={[0, 0.46, 0.08]} m={m.soft} rad={0.05} crown={0.03} />
              <RB s={[w - 0.08, h - 0.36, 0.2]} p={[0, (h + 0.36) / 2, -d / 2 + 0.12]} r={[-0.14, 0, 0]} m={m.soft} rad={0.08} />
              {[-1, 1].map((sx) => <RB key={sx} s={[0.17, h * 0.72, d * 0.94]} p={[sx * (w / 2 - 0.085), h * 0.36 + 0.03, 0]} m={m.soft} rad={0.08} />)}
            </group>
          )
        case 'rocker': {
          const Rr = 1.1
          const arc = 0.78
          return (
            <group>
              {[-1, 1].map((sx) => (
                <group key={sx} position={[sx * (w / 2 - 0.05), 0, 0.02]} rotation-y={Math.PI / 2}>
                  <Tor a={[Rr, 0.016, 8, 40, arc]} p={[0, Rr + 0.02, 0]} r={[0, 0, -Math.PI / 2 - arc / 2]} m={m.wood} />
                </group>
              ))}
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.016, 0.016, 0.36, 8]} p={[sx * (w / 2 - 0.05), 0.22, sz * 0.24]} m={m.wood} />))}
              <RB s={[w - 0.04, 0.06, d * 0.6]} p={[0, 0.42, 0.04]} m={m.wood} rad={0.015} />
              <Cushion s={[w - 0.12, 0.08, d * 0.56]} p={[0, 0.48, 0.05]} m={m.soft} rad={0.035} crown={0.02} />
              {[-1, 1].map((sx) => (
                <group key={`b${sx}`}>
                  <Cy a={[0.017, 0.017, h - 0.4, 8]} p={[sx * (w / 2 - 0.06), 0.4 + (h - 0.4) / 2, -0.28]} r={[-0.22, 0, 0]} m={m.wood} />
                  <B s={[0.04, 0.03, d * 0.55]} p={[sx * (w / 2 - 0.03), 0.66, -0.02]} m={m.wood} />
                </group>
              ))}
              <RB s={[w - 0.18, h - 0.55, 0.08]} p={[0, 0.48 + (h - 0.55) / 2, -0.32]} r={[-0.22, 0, 0]} m={m.soft} rad={0.035} />
            </group>
          )
        }
        case 'dining':
        case 'wishbone':
        case 'shell':
        case 'windsor':
        case 'cane': {
          const wood = shape === 'dining' ? m.wood : m.hard
          const seatH = shape === 'cane' ? 0.42 : 0.45
          return (
            <group>
              {[-1, 1].flatMap((sx) =>
                [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.018, 0.013, seatH, 10]} p={[sx * (w / 2 - 0.05), seatH / 2, sz * (d / 2 - 0.06)]} r={[sz * 0.05, 0, -sx * 0.04]} m={shape === 'shell' ? m.wood : wood} />)
              )}
              {shape === 'shell' ? (
                <>
                  <Sph r={1} s={[w / 2, 0.06, d / 2]} p={[0, seatH + 0.02, 0.02]} m={m.hard} seg={[32, 12]} />
                  <RB s={[w * 0.95, h - seatH - 0.02, 0.05]} p={[0, seatH + (h - seatH) / 2, -d / 2 + 0.06]} r={[-0.15, 0, 0]} m={m.hard} rad={0.02} />
                </>
              ) : shape === 'wishbone' ? (
                <>
                  <B s={[w - 0.04, 0.04, d - 0.06]} p={[0, seatH, 0]} m={m.cane} />
                  <Tor a={[w / 2 - 0.03, 0.016, 8, 24, Math.PI]} p={[0, seatH + 0.2, -0.04]} r={[-Math.PI / 2 + 0.25, 0, 0]} m={m.hard} />
                  <B s={[0.04, 0.22, 0.03]} p={[0, seatH + 0.11, -d / 2 + 0.06]} m={m.hard} />
                </>
              ) : (
                <>
                  <RB s={[w, 0.07, d]} p={[0, seatH + 0.02, 0]} m={shape === 'dining' ? m.soft : m.hard} rad={0.025} />
                  {[-1, 1].map((sx) => <Cy key={sx} a={[0.016, 0.016, h - seatH, 8]} p={[sx * (w / 2 - 0.05), seatH + (h - seatH) / 2, -d / 2 + 0.05]} r={[-0.1, 0, 0]} m={shape === 'dining' ? m.wood : m.hard} />)}
                  {shape === 'dining' && <RB s={[w * 0.94, h - seatH - 0.08, 0.07]} p={[0, seatH + (h - seatH) / 2 + 0.03, -d / 2 + 0.06]} r={[-0.1, 0, 0]} m={m.soft} rad={0.03} />}
                  {shape === 'cane' && <RB s={[w - 0.12, (h - seatH) * 0.6, 0.02]} p={[0, seatH + (h - seatH) * 0.55, -d / 2 + 0.06]} r={[-0.1, 0, 0]} m={m.cane} rad={0.008} />}
                  {shape === 'windsor' && Array.from({ length: 7 }, (_, i) => <Cy key={i} a={[0.008, 0.008, h - seatH, 6]} p={[-w / 2 + 0.08 + i * ((w - 0.16) / 6), seatH + (h - seatH) / 2, -d / 2 + 0.06]} r={[-0.1, 0, 0]} m={m.hard} />)}
                  {(shape === 'cane' || shape === 'windsor') && <RB s={[w, 0.05, 0.05]} p={[0, h - 0.02, -d / 2 + 0.02]} m={m.hard} rad={0.02} />}
                </>
              )}
            </group>
          )
        }
        case 'egg': {
          const R = 0.48
          return (
            <group>
              <Cy a={[0.34, 0.38, 0.05, 40]} p={[0, 0.025, -0.25]} m={fixed.matteBlack} />
              <Cy a={[0.022, 0.026, 1.3, 10]} p={[0, 0.65, -0.6]} m={fixed.matteBlack} />
              <group position={[0, 1.3, 0]} rotation-y={Math.PI / 2}>
                <Tor a={[0.6, 0.022, 8, 32, Math.PI / 2]} p={[0, 0, 0]} m={fixed.matteBlack} />
              </group>
              <Cy a={[0.006, 0.006, 0.24, 6]} p={[0, 1.78, 0]} m={fixed.chrome} />
              <mesh position={[0, 1.08, 0]} rotation-x={0.1} scale={[1, 1.25, 0.95]} material={m.weave} castShadow>
                <sphereGeometry args={[R, 32, 24, Math.PI * 0.72, Math.PI * 1.56]} />
              </mesh>
              <Cushion s={[R * 1.4, 0.12, R * 1.2]} p={[0, 0.74, 0.02]} m={m.white} rad={0.06} crown={0.04} />
              <Pillow w={0.42} h={0.38} p={[0, 0.98, -0.22]} r={[-0.2, 0, 0]} m={m.white} />
            </group>
          )
        }
        case 'pedegg':
          return (
            <group>
              <Cy a={[0.3, 0.32, 0.03, 40]} p={[0, 0.015, 0]} m={fixed.chrome} />
              <Cy a={[0.03, 0.03, 0.3, 12]} p={[0, 0.17, 0]} m={fixed.chrome} />
              <mesh position={[0, 0.66, -0.04]} rotation-x={-0.25} scale={[1, 1.1, 0.95]} material={m.soft} castShadow>
                <sphereGeometry args={[0.42, 40, 24, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.82]} />
              </mesh>
              <Cushion s={[0.58, 0.1, 0.5]} p={[0, 0.4, 0.04]} m={m.soft} rad={0.05} crown={0.03} />
            </group>
          )
        case 'papasan':
          return (
            <group>
              <Cy a={[0.32, 0.36, 0.34, 32, 1, true]} p={[0, 0.17, 0]} m={m.cane} />
              <Tor a={[0.34, 0.025, 8, 32]} p={[0, 0.34, 0]} r={[Math.PI / 2, 0, 0]} m={m.cane} />
              <group position={[0, 0.46, 0]} rotation-x={-0.4}>
                <mesh rotation-x={Math.PI} material={m.cane} castShadow>
                  <sphereGeometry args={[w / 2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
                </mesh>
                <Sph r={1} s={[w / 2 - 0.04, 0.12, w / 2 - 0.04]} p={[0, -0.04, 0]} m={m.soft} seg={[40, 16]} />
              </group>
            </group>
          )
        case 'beanbag':
          return (
            <group>
              <Sph r={1} s={[w / 2, h * 0.34, d / 2]} p={[0, h * 0.3, 0.04]} m={m.soft} seg={[40, 24]} />
              <Sph r={1} s={[w * 0.42, h * 0.4, d * 0.24]} p={[0, h * 0.56, -d * 0.24]} rot={[-0.35, 0, 0]} m={m.soft} seg={[40, 24]} />
            </group>
          )
        case 'sling':
          return (
            <group>
              {[-1, 1].map((sx) => (
                <group key={sx}>
                  <Cy a={[0.012, 0.012, 1.0, 8]} p={[sx * (w / 2 - 0.04), 0.42, 0.05]} r={[0.9, 0, 0]} m={fixed.matteBlack} />
                  <Cy a={[0.012, 0.012, 1.0, 8]} p={[sx * (w / 2 - 0.04), 0.42, -0.05]} r={[-0.9, 0, 0]} m={fixed.matteBlack} />
                </group>
              ))}
              <RB s={[w - 0.1, 0.03, 0.5]} p={[0, 0.34, 0.12]} r={[0.25, 0, 0]} m={m.soft} rad={0.012} />
              <RB s={[w - 0.1, 0.03, 0.6]} p={[0, 0.6, -0.22]} r={[1.15, 0, 0]} m={m.soft} rad={0.012} />
            </group>
          )
        case 'office':
        case 'gaming': {
          const g = shape === 'gaming'
          return (
            <group>
              {Array.from({ length: 5 }, (_, i) => {
                const a = (i / 5) * Math.PI * 2
                return (
                  <group key={i}>
                    <B s={[0.32, 0.03, 0.04]} p={[Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16]} r={[0, -a, 0]} m={fixed.matteBlack} />
                    <Sph r={0.03} p={[Math.cos(a) * 0.31, 0.03, Math.sin(a) * 0.31]} m={fixed.matteBlack} />
                  </group>
                )
              })}
              <Cy a={[0.025, 0.03, 0.34, 12]} p={[0, 0.26, 0]} m={fixed.chrome} />
              <RB s={[0.52, 0.09, 0.5]} p={[0, 0.47, 0.02]} m={m.soft} rad={0.04} />
              <RB s={[g ? 0.54 : 0.48, h - 0.55, g ? 0.12 : 0.06]} p={[0, (h + 0.55) / 2, -0.24]} r={[-0.12, 0, 0]} m={m.soft} rad={0.04} />
              {g && (
                <>
                  {[-1, 1].map((sx) => <RB key={sx} s={[0.08, h - 0.65, 0.14]} p={[sx * 0.27, (h + 0.6) / 2, -0.22]} r={[-0.12, 0, 0]} m={m.accent} rad={0.035} />)}
                  <RB s={[0.24, 0.1, 0.08]} p={[0, h - 0.14, -0.27]} r={[-0.12, 0, 0]} m={m.accent} rad={0.04} />
                  <RB s={[0.22, 0.07, 0.07]} p={[0, 0.72, -0.16]} m={m.accent} rad={0.03} />
                </>
              )}
              {[-1, 1].map((sx) => (
                <group key={`a${sx}`}>
                  <B s={[0.03, 0.18, 0.03]} p={[sx * 0.27, 0.6, 0]} m={fixed.matteBlack} />
                  <RB s={[0.07, 0.03, 0.24]} p={[sx * 0.27, 0.7, 0.02]} m={fixed.matteBlack} rad={0.012} />
                </group>
              ))}
            </group>
          )
        }
        case 'barstool':
          return (
            <group>
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.014, 0.014, h - 0.04, 8]} p={[sx * 0.15, (h - 0.04) / 2, sz * 0.15]} r={[sz * 0.06, 0, -sx * 0.06]} m={finish ? m.hard : fixed.matteBlack} />))}
              <Tor a={[0.17, 0.01, 6, 32]} p={[0, 0.3, 0]} r={[Math.PI / 2, 0, 0]} m={fixed.matteBlack} />
              <RB s={[w, 0.07, d * 0.9]} p={[0, h - 0.12, 0]} m={m.soft} rad={0.03} />
              <RB s={[w, 0.14, 0.05]} p={[0, h - 0.02, -d / 2 + 0.05]} r={[-0.15, 0, 0]} m={m.soft} rad={0.02} />
            </group>
          )
        default:
          return (
            <group>
              {legs(h * 0.3, 0.08, 0.018, shape === 'lounge' ? m.wood : fixed.matteBlack)}
              <RB s={[w * 0.92, h * 0.17, d * 0.85]} p={[0, h * 0.38, 0.02]} m={m.soft} rad={0.05} />
              <RB s={[w * 0.92, h * 0.55, d * 0.17]} p={[0, h * 0.7, -d * 0.36]} r={[-0.18, 0, 0]} m={m.soft} rad={0.07} />
              {[-1, 1].map((sx) => (
                <RB key={sx} s={[0.11, h * 0.28, d * 0.8]} p={[sx * (w / 2 - 0.06), h * 0.52, 0]} m={m.soft} rad={0.04} />
              ))}
            </group>
          )
      }
    }

    /* ------------------------------ RECLINERS ------------------------------ */
    case 'recliner': {
      if (shape === 'theater') {
        const uw = (w - 0.3) / 2
        return (
          <group>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * (uw / 2 + 0.15), 0, 0]}>
                <GenericModel cat="recliner" shape="classic" color={color} finish={finish} size={[uw, h, d]} />
              </group>
            ))}
            <RB s={[0.3, 0.62, d * 0.85]} p={[0, 0.31, -0.03]} m={m.soft} rad={0.05} />
            <Cy a={[0.04, 0.04, 0.01, 20]} p={[-0.06, 0.625, 0.15]} m={fixed.matteBlack} />
            <Cy a={[0.04, 0.04, 0.01, 20]} p={[0.06, 0.625, 0.15]} m={fixed.matteBlack} />
          </group>
        )
      }
      const open = shape === 'power'
      const slim = shape === 'wallhugger' || shape === 'modern'
      const aw = slim ? 0.12 : 0.2
      const lift = shape === 'lift' ? 0.04 : 0
      const tilt = open ? -0.42 : -0.16
      return (
        <group>
          {shape === 'glider' || shape === 'rocker' ? <Cy a={[0.32, 0.34, 0.06, 40]} p={[0, 0.03, 0]} m={fixed.matteBlack} /> : null}
          {slim && legs(0.1, 0.08, 0.018, m.wood)}
          <RB s={[w, 0.3, d * 0.86]} p={[0, (slim ? 0.1 : 0.04) + 0.15 + lift, -0.03]} m={m.soft} rad={0.05} />
          {[-1, 1].map((sx) => <RB key={sx} s={[aw, slim ? 0.32 : 0.5, d * 0.9]} p={[sx * (w / 2 - aw / 2), (slim ? 0.42 : 0.3) + lift, -0.03]} m={m.soft} rad={slim ? 0.035 : 0.09} />)}
          <Cushion s={[w - aw * 2 - 0.02, 0.16, d * 0.7]} p={[0, 0.46 + lift, 0.04]} m={m.soft} rad={0.07} crown={0.04} />
          <group position={[0, 0.5 + lift, -d / 2 + 0.12]} rotation-x={tilt}>
            {(slim ? [0, 1] : [0, 1, 2]).map((k) => (
              <Cushion key={k} s={[w - aw * 2 - 0.04, slim ? 0.3 : 0.22, 0.2]} p={[0, 0.13 + k * (slim ? 0.28 : 0.18), 0]} m={m.soft} rad={0.08} crown={0.035} axis="z" />
            ))}
          </group>
          {open ? (
            <>
              <RB s={[w - aw * 2 - 0.06, 0.1, 0.45]} p={[0, 0.4, d / 2 + 0.2]} r={[0.12, 0, 0]} m={m.soft} rad={0.045} />
              <B s={[0.3, 0.04, 0.35]} p={[0, 0.3, d / 2 + 0.05]} r={[0.5, 0, 0]} m={fixed.matteBlack} />
            </>
          ) : (
            <RB s={[w - aw * 2 - 0.04, 0.26, 0.08]} p={[0, 0.27 + lift, d / 2 - 0.07]} m={m.soft} rad={0.035} />
          )}
        </group>
      )
    }

    case 'ottoman':
      if (shape === 'round')
        return (
          <group>
            <Cy a={[w / 2, w / 2 - 0.02, h - 0.04, 40]} p={[0, (h - 0.04) / 2, 0]} m={m.soft} />
            <Cushion s={[w - 0.04, 0.08, w - 0.04]} p={[0, h - 0.04, 0]} m={m.soft} rad={0.04} crown={0.02} />
          </group>
        )
      if (shape === 'square')
        return (
          <group>
            {woodLegs(0.1, 0.06, 0)}
            <RB s={[w, h - 0.1, d]} p={[0, 0.1 + (h - 0.1) / 2, 0]} m={m.soft} rad={0.05} />
            {Array.from({ length: 9 }, (_, i) => <Sph key={i} r={0.01} p={[((i % 3) - 1) * w * 0.28, h + 0.002, (Math.floor(i / 3) - 1) * d * 0.28]} m={fixed.shadow} c={false} />)}
          </group>
        )
      return <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.soft} rad={Math.min(w, h) * 0.35} />
    case 'bench':
      if (shape === 'storage')
        return (
          <group>
            <B s={[w, 0.04, d]} p={[0, 0.06, 0]} m={m.hard} />
            {[-1, 0, 1].map((sx) => <B key={sx} s={[0.03, 0.34, d]} p={[sx * (w / 2 - 0.015), 0.23, 0]} m={m.hard} />)}
            <B s={[w, 0.03, d]} p={[0, 0.2, 0]} m={m.hard} />
            <RB s={[w, 0.1, d]} p={[0, h - 0.05, 0]} m={m.soft} rad={0.04} />
            {[-1, 1].map((sx) => <B key={`b${sx}`} s={[0.16, 0.09, 0.26]} p={[sx * w * 0.22, 0.13, 0.04]} m={fixed.matteBlack} />)}
          </group>
        )
      return (
        <group>
          {legs(h * 0.25)}
          <RB s={[w, h * 0.75, d]} p={[0, h * 0.25 + h * 0.375, 0]} m={m.soft} rad={0.05} />
        </group>
      )
    case 'stool':
      return (
        <group>
          <Cy a={[w * 0.5, w * 0.5, 0.05, 40]} p={[0, h - 0.025, 0]} m={m.hard} />
          <Cy a={[w * 0.16, w * 0.3, h - 0.05, 32]} p={[0, (h - 0.05) / 2, 0]} m={m.hard} />
        </group>
      )

    /* ------------------------------ TABLES ------------------------------ */
    case 'table':
      switch (shape) {
        case 'round':
          return (
            <group>
              <Cy a={[w / 2, w / 2, 0.05, 56]} p={[0, h - 0.025, 0]} m={m.hard} />
              <Cy a={[w * 0.36, w * 0.38, h - 0.05, 48]} p={[0, (h - 0.05) / 2, 0]} m={m.hard} />
              <Vase position={[w * 0.15, h, 0.05]} h={0.18} />
            </group>
          )
        case 'waterfall':
          return (
            <group>
              <B s={[w, 0.015, d]} p={[0, h - 0.0075, 0]} m={fixed.glass} c={false} />
              {[-1, 1].map((sx) => <B key={sx} s={[0.015, h, d]} p={[sx * (w / 2 - 0.0075), h / 2, 0]} m={fixed.glass} c={false} />)}
            </group>
          )
        case 'lift':
          return (
            <group>
              <RB s={[w, h - 0.06, d]} p={[0, (h - 0.06) / 2 + 0.03, 0]} m={m.hard} rad={0.015} />
              <B s={[w - 0.1, 0.004, 0.004]} p={[0, h * 0.5, d / 2 + 0.002]} m={fixed.shadow} c={false} />
              {legs(0.04, 0.05, 0.02)}
            </group>
          )
        case 'console':
          return (
            <group>
              <RB s={[w, 0.04, d]} p={[0, h - 0.02, 0]} m={m.hard} rad={0.01} />
              <B s={[w - 0.1, 0.025, d - 0.06]} p={[0, 0.16, 0]} m={m.hard} />
              {legs(h - 0.04, 0.04, 0.018, m.hard)}
              <Vase position={[w * 0.3, h, 0]} h={0.26} />
            </group>
          )
        case 'dining':
          return (
            <group>
              <RB s={[w, 0.045, d]} p={[0, h - 0.0225, 0]} m={m.hard} rad={0.015} />
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.035, 0.025, h - 0.045, 12]} p={[sx * (w / 2 - 0.1), (h - 0.045) / 2, sz * (d / 2 - 0.1)]} m={m.hard} />))}
            </group>
          )
        case 'pedestal':
          return (
            <group>
              <Cy a={[w / 2, w / 2, 0.04, 56]} p={[0, h - 0.02, 0]} m={m.hard} />
              <Cy a={[0.08, 0.14, h - 0.08, 32]} p={[0, (h - 0.08) / 2 + 0.04, 0]} m={m.hard} />
              <Cy a={[0.3, 0.32, 0.04, 40]} p={[0, 0.02, 0]} m={m.hard} />
            </group>
          )
        case 'cart':
          return (
            <group>
              {[0.22, h - 0.03].map((y) => <B key={y} s={[w, 0.01, d]} p={[0, y, 0]} m={fixed.glass} c={false} />)}
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.01, 0.01, h - 0.05, 8]} p={[sx * (w / 2 - 0.01), h / 2, sz * (d / 2 - 0.01)]} m={m.brass} />))}
              {[-1, 1].map((sx) => <Tor key={sx} a={[0.05, 0.012, 8, 20]} p={[sx * (w / 2 - 0.05), 0.05, d / 2 - 0.02]} r={[0, Math.PI / 2, 0]} m={fixed.matteBlack} />)}
              {[-0.15, 0, 0.12].map((x, i) => <Cy key={i} a={[0.035, 0.04, 0.22 - i * 0.04, 16]} p={[x, h + 0.11 - i * 0.02, 0]} m={fixed.glass} c={false} />)}
            </group>
          )
        default:
          return (
            <group>
              <RB s={[w, 0.06, d]} p={[0, h - 0.03, 0]} m={m.hard} rad={0.02} />
              <RB s={[w * 0.55, h - 0.06, d * 0.45]} p={[0, (h - 0.06) / 2, 0]} m={m.hard} rad={0.02} />
            </group>
          )
      }
    case 'sidetable':
      switch (shape) {
        case 'ctable':
          return (
            <group>
              <B s={[w, 0.02, d]} p={[0, 0.01, 0]} m={m.hard} />
              <B s={[w, 0.02, d]} p={[0, h - 0.01, 0]} m={m.hard} />
              <B s={[0.03, h, 0.03]} p={[0, h / 2, -d / 2 + 0.03]} m={m.hard} />
            </group>
          )
        case 'square':
          return (
            <group>
              <RB s={[w, 0.035, d]} p={[0, h - 0.0175, 0]} m={m.hard} rad={0.008} />
              <B s={[w - 0.04, 0.02, d - 0.04]} p={[0, 0.16, 0]} m={m.hard} />
              {legs(h - 0.03, 0.025, 0.018, m.hard)}
            </group>
          )
        case 'cube':
          return <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
        case 'drum':
          return (
            <group>
              <Cy a={[w / 2, w / 2, h, 40]} p={[0, h / 2, 0]} m={color === '#b8946a' ? m.weave : m.hard} />
              <Tor a={[w / 2 - 0.01, 0.015, 8, 40]} p={[0, h * 0.5, 0]} r={[Math.PI / 2, 0, 0]} m={m.hard} />
            </group>
          )
        case 'nesting':
          return (
            <group>
              {[
                [0, h, w / 2],
                [0.18, h * 0.82, w * 0.38],
              ].map(([x, hh, r], i) => (
                <group key={i} position={[x, 0, i * 0.1]}>
                  <Cy a={[r, r, 0.02, 40]} p={[0, hh - 0.01, 0]} m={m.hard} />
                  {[0, 1, 2].map((k) => {
                    const a = (k / 3) * Math.PI * 2 + i
                    return <Cy key={k} a={[0.008, 0.008, hh, 6]} p={[Math.cos(a) * r * 0.85, hh / 2, Math.sin(a) * r * 0.85]} m={m.brass} />
                  })}
                </group>
              ))}
            </group>
          )
        default:
          return (
            <group>
              <Cy a={[w / 2, w / 2, 0.035, 48]} p={[0, h - 0.0175, 0]} m={m.hard} />
              <Cy a={[0.035, 0.05, h - 0.06, 24]} p={[0, (h - 0.035) / 2, 0]} m={m.hard} />
              <Cy a={[w * 0.32, w * 0.36, 0.03, 40]} p={[0, 0.015, 0]} m={m.hard} />
            </group>
          )
      }
    case 'desk':
      if (shape === 'standing')
        return (
          <group>
            <RB s={[w, 0.03, d]} p={[0, h - 0.015, 0]} m={m.hard} rad={0.008} />
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <B s={[0.07, h - 0.03, 0.05]} p={[sx * (w / 2 - 0.12), (h - 0.03) / 2, 0]} m={fixed.matteBlack} />
                <B s={[0.07, 0.03, d - 0.05]} p={[sx * (w / 2 - 0.12), 0.015, 0]} m={fixed.matteBlack} />
              </group>
            ))}
            <B s={[w - 0.3, 0.04, 0.04]} p={[0, h - 0.08, 0]} m={fixed.matteBlack} />
          </group>
        )
      return (
        <group>
          <RB s={[w, 0.035, d]} p={[0, h - 0.0175, 0]} m={m.hard} rad={0.01} />
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.035, h - 0.035, 0.035]} p={[sx * (w / 2 - 0.05), (h - 0.035) / 2, sz * (d / 2 - 0.05)]} m={m.hard} />))}
          <B s={[w * 0.36, 0.11, d * 0.88]} p={[w * 0.24, h - 0.09, 0]} m={m.hard} />
        </group>
      )

    /* ------------------------------ LIGHTING ------------------------------ */
    case 'lamp': {
      if (shape === 'arc')
        return (
          <group>
            <Cy a={[0.17, 0.18, 0.06, 40]} p={[0, 0.03, 0]} m={m.pot} />
            <Tor a={[0.7, 0.012, 8, 40, Math.PI * 0.62]} p={[0.7, 1.15, 0]} r={[0, 0, Math.PI * 0.42]} m={m.hard} />
            <Cy a={[0.012, 0.012, 0.95, 8]} p={[0, 0.53, 0]} m={m.hard} />
            <mesh position={[1.05, 1.62, 0]} material={m.hard} castShadow>
              <sphereGeometry args={[0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
            <Sph r={0.06} p={[1.05, 1.58, 0]} m={m.glow} c={false} />
            <pointLight position={[1.05, 1.5, 0]} intensity={0.6} distance={2.4} decay={2} color="#ffd9a8" />
          </group>
        )
      if (shape === 'tripod')
        return (
          <group>
            {[0, 1, 2].map((k) => {
              const a = (k / 3) * Math.PI * 2
              return <Cy key={k} a={[0.014, 0.012, 1.25, 8]} p={[Math.cos(a) * 0.14, 0.6, Math.sin(a) * 0.14]} r={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]} m={m.hard} />
            })}
            <Cy a={[0.2, 0.23, 0.3, 40, 1, true]} p={[0, 1.36, 0]} m={m.shade} c={false} />
            <pointLight position={[0, 1.3, 0]} intensity={0.6} distance={2.4} decay={2} color="#ffd9a8" />
          </group>
        )
      if (shape === 'lantern')
        return (
          <group>
            <Cy a={[0.1, 0.12, 0.03, 24]} p={[0, 0.015, 0]} m={fixed.matteBlack} />
            <Cy a={[0.01, 0.01, 0.3, 8]} p={[0, 0.15, 0]} m={fixed.matteBlack} />
            <Cy a={[w / 2, w / 2, h - 0.3, 32]} p={[0, 0.3 + (h - 0.3) / 2, 0]} m={m.shade} />
            {Array.from({ length: 9 }, (_, i) => <Tor key={i} a={[w / 2 + 0.003, 0.003, 4, 32]} p={[0, 0.34 + i * ((h - 0.38) / 8), 0]} r={[Math.PI / 2, 0, 0]} m={fixed.shadow} c={false} />)}
            <pointLight position={[0, h * 0.6, 0]} intensity={0.7} distance={2.6} decay={2} color="#ffd9a8" />
          </group>
        )
      const r = Math.min(0.22, w / 2)
      return (
        <group>
          <Cy a={[0.13, 0.15, 0.03, 32]} p={[0, 0.015, 0]} m={fixed.matteBlack} />
          <Cy a={[0.012, 0.012, h - r * 1.6, 10]} p={[0, (h - r * 1.6) / 2, 0]} m={fixed.matteBlack} />
          <mesh position={[0, h - r, 0]} material={m.glow} scale={[1, 0.78, 1]}>
            <sphereGeometry args={[r, 40, 24]} />
          </mesh>
          <pointLight position={[0, h - r, 0]} intensity={0.6} distance={2.4} decay={2} color={m.glow.emissive} />
        </group>
      )
    }
    case 'tablelamp': {
      const glow = <pointLight position={[0, h * 0.78, 0]} intensity={0.3} distance={1.6} decay={2} color="#ffd9a8" />
      if (shape === 'mushroom')
        return (
          <group>
            <Cy a={[0.05, 0.08, h * 0.7, 32]} p={[0, h * 0.35, 0]} m={m.hard} />
            <mesh position={[0, h * 0.68, 0]} material={m.glow} castShadow>
              <sphereGeometry args={[w / 2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
            {glow}
          </group>
        )
      if (shape === 'brass')
        return (
          <group>
            <Cy a={[0.08, 0.09, 0.02, 32]} p={[0, 0.01, 0]} m={m.hard} />
            <Cy a={[0.008, 0.008, h * 0.7, 8]} p={[0, h * 0.35, 0]} m={m.hard} />
            <Cy a={[0.05, w / 2, h * 0.3, 32, 1, true]} p={[0, h * 0.8, 0]} m={m.hard} />
            <Sph r={0.035} p={[0, h * 0.7, 0]} m={m.glow} c={false} />
            {glow}
          </group>
        )
      return (
        <group>
          {shape === 'rattan' ? (
            <Cy a={[0.05, 0.07, h * 0.5, 24]} p={[0, h * 0.25, 0]} m={m.weave} />
          ) : (
            <>
              <Sph r={1} s={[w * 0.32, h * 0.3, w * 0.32]} p={[0, h * 0.28, 0]} m={m.hard} seg={[32, 20]} />
              <Cy a={[0.03, 0.04, h * 0.12, 16]} p={[0, h * 0.58, 0]} m={m.hard} />
            </>
          )}
          <Cy a={[w * 0.36, w / 2, h * 0.36, 40, 1, true]} p={[0, h * 0.8, 0]} m={shape === 'rattan' ? m.weave : m.shade} />
          {glow}
        </group>
      )
    }
    case 'candle': {
      const flame = (x, y, z, k) => <Sph key={k} r={0.008} s={[1, 2.2, 1]} p={[x, y + 0.016, z]} m={m.flame} c={false} />
      if (shape === 'jar')
        return (
          <group>
            <Cy a={[w / 2, w / 2, h * 0.85, 32]} p={[0, h * 0.425, 0]} m={m.hard} />
            <Cy a={[w / 2 - 0.006, w / 2 - 0.006, 0.01, 32]} p={[0, h * 0.86, 0]} m={m.paper} />
            {[-0.025, 0.025, 0].map((x, i) => flame(x, h * 0.86, i === 2 ? 0.03 : -0.01, i))}
            <pointLight position={[0, h + 0.06, 0]} intensity={0.15} distance={1.0} decay={2} color="#ffb860" />
          </group>
        )
      if (shape === 'taper')
        return (
          <group>
            {[-0.1, 0, 0.1].map((x, i) => {
              const hh = 0.08 + i * 0.03
              return (
                <group key={i} position={[x, 0, (i % 2) * 0.03]}>
                  <Cy a={[0.03, 0.04, 0.012, 20]} p={[0, 0.006, 0]} m={m.hard} />
                  <Cy a={[0.012, 0.018, hh, 12]} p={[0, hh / 2, 0]} m={m.hard} />
                  <Cy a={[0.01, 0.01, 0.22, 10]} p={[0, hh + 0.11, 0]} m={m.paper} />
                  {flame(0, hh + 0.22, 0, 'f')}
                </group>
              )
            })}
            <pointLight position={[0, 0.45, 0]} intensity={0.15} distance={1.0} decay={2} color="#ffb860" />
          </group>
        )
      if (shape === 'diffuser')
        return (
          <group>
            <Cy a={[0.03, w / 2, h * 0.35, 24]} p={[0, h * 0.175, 0]} m={m.hard} />
            {Array.from({ length: 7 }, (_, i) => <Cy key={i} a={[0.002, 0.002, h * 0.75, 4]} p={[Math.sin(i * 0.9) * 0.03, h * 0.6, Math.cos(i * 1.3) * 0.02]} r={[Math.cos(i) * 0.25, 0, Math.sin(i * 1.7) * 0.25]} m={m.wood} />)}
          </group>
        )
      return (
        <group>
          {[[-0.07, 0.2, 0], [0.05, 0.14, 0.02], [0.1, 0.1, -0.04]].map(([x, hh, z], i) => (
            <group key={i}>
              <Cy a={[0.04, 0.04, hh, 24]} p={[x, hh / 2, z]} m={m.hard} />
              {flame(x, hh, z, 'f')}
            </group>
          ))}
          <pointLight position={[0, 0.3, 0]} intensity={0.18} distance={1.1} decay={2} color="#ffb860" />
        </group>
      )
    }

    /* ------------------------------ STORAGE ------------------------------ */
    case 'bookcase':
    case 'cube':
    case 'shelf': {
      if (cat === 'shelf')
        return (
          <group rotation-x={-0.08} position={[0, 0, -0.05]}>
            {[-1, 1].map((sx) => (
              <B key={sx} s={[0.035, h, 0.04]} p={[sx * (w / 2 - 0.02), h / 2, -d / 2 + 0.02]} m={m.hard} />
            ))}
            {[0.2, 0.55, 0.9, 1.25, 1.6].filter((y) => y < h - 0.1).map((y, i) => (
              <B key={y} s={[w - 0.05, 0.02, d * (1 - i * 0.12)]} p={[0, y, -d / 2 + (d * (1 - i * 0.12)) / 2]} m={m.hard} />
            ))}
          </group>
        )
      const cube = cat === 'cube'
      const et = shape === 'etagere'
      const rows = cube ? 3 : 5
      const rh = (h - 0.06) / rows
      const rr = rng(Math.round(h * 100 + w * 1000))
      return (
        <group>
          {!et && <B s={[w, h, 0.02]} p={[0, h / 2, -d / 2 + 0.01]} m={m.hard} />}
          {[-1, 1].map((sx) =>
            et ? (
              [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.01, 0.01, h, 8]} p={[sx * (w / 2 - 0.01), h / 2, sz * (d / 2 - 0.01)]} m={m.hard} />)
            ) : (
              <B key={sx} s={[0.025, h, d]} p={[sx * (w / 2 - 0.0125), h / 2, 0]} m={m.hard} />
            )
          )}
          {Array.from({ length: rows + 1 }, (_, i) => <B key={i} s={[w, et ? 0.012 : 0.025, d]} p={[0, 0.03 + i * rh, 0]} m={et ? fixed.glass : m.hard} c={!et} />)}
          {cube && [-1, 1].map((sx) => <B key={`v${sx}`} s={[0.02, h, d]} p={[(sx * w) / 6, h / 2, 0]} m={m.hard} />)}
          {shape === 'arch' && <mesh position={[0, h, -d / 2 + 0.01]} material={m.hard}><cylinderGeometry args={[w / 2, w / 2, 0.02, 32, 1, false, -Math.PI / 2, Math.PI]} /></mesh>}
          {Array.from({ length: rows }, (_, row) => {
            const y0 = 0.03 + row * rh + 0.0125
            if (cube)
              return [-1, 0, 1].map((col) =>
                (row + col) % 2 === 0 ? <RB key={`${row}${col}`} s={[w / 3 - 0.05, rh - 0.05, d - 0.04]} p={[(col * w) / 3, y0 + (rh - 0.05) / 2, 0.01]} m={m.family[(row * 3 + col + 4) % 12]} rad={0.015} /> : null
              )
            if (et && row % 2) return <Vase key={row} position={[w * 0.15, y0, 0]} h={Math.min(0.24, rh - 0.08)} />
            const books = []
            let x = -w / 2 + 0.04
            const end = row % 2 ? w * 0.1 : w / 2 - 0.05
            while (x < end) {
              const bw = 0.025 + rr() * 0.025
              const bh = Math.min(rh - 0.06, 0.18 + rr() * 0.1)
              books.push(<B key={x} s={[bw, bh, d * 0.7]} p={[x + bw / 2, y0 + bh / 2, 0]} m={m.family[Math.floor(rr() * 12)]} />)
              x += bw + 0.003
            }
            return <group key={row}>{books}</group>
          })}
        </group>
      )
    }
    case 'cabinet':
      return (
        <group>
          {legs(0.12, 0.06, 0.014)}
          <B s={[w, h - 0.12, d]} p={[0, 0.12 + (h - 0.12) / 2, 0]} m={m.hard} />
          {shape === 'tall' ? (
            <>
              <B s={[0.004, h - 0.16, 0.004]} p={[0, 0.12 + (h - 0.12) / 2, d / 2 + 0.002]} m={fixed.shadow} c={false} />
              {[-1, 1].map((sx) => <Cy key={sx} a={[0.008, 0.008, 0.18, 8]} p={[sx * 0.04, h * 0.55, d / 2 + 0.015]} m={m.brass} />)}
            </>
          ) : (
            <>
              <B s={[0.004, h - 0.16, 0.004]} p={[0, 0.12 + (h - 0.12) / 2, d / 2 + 0.002]} m={fixed.shadow} c={false} />
              <B s={[w - 0.04, 0.004, 0.004]} p={[0, 0.12 + (h - 0.12) * 0.5, d / 2 + 0.002]} m={fixed.shadow} c={false} />
            </>
          )}
        </group>
      )
    case 'basket':
      return (
        <group>
          <Cy a={[w / 2, w * 0.42, h * 0.82, 40, 1, true]} p={[0, h * 0.41, 0]} m={m.weave} />
          <Cy a={[w * 0.42, w * 0.42, 0.01, 40]} p={[0, 0.005, 0]} m={m.weave} />
          <Tor a={[w / 2, 0.016, 8, 40]} p={[0, h * 0.82, 0]} r={[Math.PI / 2, 0, 0]} m={m.weave} />
          {shape === 'blanket' && <Sph r={1} s={[w * 0.4, h * 0.3, w * 0.35]} p={[0, h * 0.8, 0]} rot={[0.3, 0.4, 0.2]} m={m.white} />}
          {shape === 'blanket' && <RB s={[0.14, 0.32, 0.05]} p={[w * 0.32, h * 0.72, w * 0.22]} r={[0.4, 0.4, -0.3]} m={m.white} rad={0.02} />}
        </group>
      )
    case 'wallshelf':
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <group key={i} position={[(i - 1) * 0.08, i * 0.32, 0]}>
              <RB s={[w * (0.8 - i * 0.1), 0.035, d]} p={[0, 0.0175, 0]} m={m.hard} rad={0.008} />
              {i === 0 && [0, 1, 2, 3, 4].map((k) => <B key={k} s={[0.03, 0.2 - (k % 2) * 0.03, d * 0.7]} p={[-w * 0.3 + k * 0.035, 0.12 - (k % 2) * 0.015, 0]} m={m.family[k]} />)}
              {i === 1 && <Vase position={[0.1, 0.035, 0]} h={0.18} />}
              {i === 2 && <Sph r={0.05} p={[-0.08, 0.085, 0]} m={m.pot} />}
            </group>
          ))}
        </group>
      )

    /* ------------------------------ BOOKS ------------------------------ */
    case 'books': {
      if (shape === 'row') {
        const rr = rng(color.length * 31 + color.charCodeAt(1) * 7)
        const out = []
        let x = -w / 2 + 0.05
        while (x < w / 2 - 0.06) {
          const bw = 0.022 + rr() * 0.02
          const bh = h * (0.72 + rr() * 0.28)
          out.push(
            <group key={x} position={[x + bw / 2, bh / 2, 0]} rotation-z={x > w / 2 - 0.1 ? -0.18 : 0}>
              <B s={[bw, bh, d]} p={[0, 0, 0]} m={bookMats[Math.floor(rr() * bookMats.length)]} />
              <B s={[bw + 0.001, 0.008, d + 0.001]} p={[0, bh * 0.32, 0]} m={m.brass} c={false} />
            </group>
          )
          x += bw + 0.002
        }
        return (
          <group>
            {out}
            {[-1, 1].map((sx) => <RB key={sx} s={[0.04, h * 0.62, d * 0.8]} p={[sx * (w / 2 - 0.02), h * 0.31, 0]} m={color === '#b8925a' ? m.brass : m.pot} rad={0.01} />)}
          </group>
        )
      }
      if (shape === 'open')
        return (
          <group>
            <B s={[0.02, 0.02, 0.18]} p={[0, 0.01, 0.02]} m={fixed.glass} c={false} />
            {[-1, 1].map((sx) => (
              <group key={sx} position={[0, 0.12, -0.02]} rotation={[-0.35, 0, 0]}>
                <B s={[w / 2 - 0.01, 0.24, 0.012]} p={[(sx * w) / 4, 0, 0]} r={[0, -sx * 0.2, 0]} m={m.paper} />
                <B s={[w / 2, 0.25, 0.006]} p={[(sx * w) / 4, 0, -0.01]} r={[0, -sx * 0.2, 0]} m={m.hard} />
              </group>
            ))}
          </group>
        )
      const n = 3 + Math.round(h * 10) % 2
      const rr = rng(color.charCodeAt(1) * 13 + color.charCodeAt(3))
      let y = 0
      return (
        <group>
          {Array.from({ length: n }, (_, i) => {
            const bw = w * (1 - i * 0.08) - rr() * 0.03
            const bd = d * (1 - i * 0.07)
            const bt = 0.025 + rr() * 0.025
            const yy = y
            y += bt
            return (
              <group key={i} position={[(rr() - 0.5) * 0.03, yy + bt / 2, (rr() - 0.5) * 0.02]} rotation-y={(rr() - 0.5) * 0.25}>
                <B s={[bw, bt, bd]} p={[0, 0, 0]} m={i === 0 ? m.hard : m.family[(i * 5) % 12]} />
                <B s={[bw - 0.012, bt * 0.82, bd + 0.002]} p={[0.004, 0, 0]} m={m.paper} c={false} />
              </group>
            )
          })}
          <Sph r={0.035} p={[0.02, y + 0.035, 0]} m={fixed.matteBlack} />
        </group>
      )
    }

    /* ------------------------------ DECOR ------------------------------ */
    case 'vase': {
      if (shape === 'bud')
        return (
          <group>
            {[[-0.07, 0.16, 0.04], [0.02, 0.22, -0.02], [0.08, 0.12, 0.03]].map(([x, hh, z], i) => (
              <group key={i} position={[x, 0, z]}>
                <Sph r={0.035} s={[1, 1.1, 1]} p={[0, 0.04, 0]} m={m.hard} />
                <Cy a={[0.012, 0.02, hh - 0.06, 16]} p={[0, 0.04 + (hh - 0.06) / 2, 0]} m={m.hard} />
                <Cy a={[0.002, 0.002, 0.22, 4]} p={[0.01, hh + 0.08, 0]} r={[0, 0, 0.15 - i * 0.12]} m={fixed.stem} />
              </group>
            ))}
          </group>
        )
      if (shape === 'bubble')
        return (
          <group>
            <Sph r={1} s={[w / 2, h * 0.45, w / 2]} p={[0, h * 0.45, 0]} m={m.hard} seg={[40, 24]} />
            <Cy a={[0.03, 0.04, h * 0.14, 20]} p={[0, h * 0.92, 0]} m={m.hard} />
          </group>
        )
      const plumes = shape === 'pampas'
      const leafy = shape === 'stems'
      const vh = plumes ? 0.45 : leafy ? 0.22 : h * 0.7
      return (
        <group>
          <Cy a={[w * 0.28, w * 0.45, vh * 0.75, 40]} p={[0, vh * 0.375, 0]} m={leafy ? fixed.glass : m.hard} />
          <Cy a={[w * 0.16, w * 0.28, vh * 0.25, 40]} p={[0, vh * 0.875, 0]} m={leafy ? fixed.glass : m.hard} />
          {plumes &&
            Array.from({ length: 7 }, (_, i) => {
              const a = (i / 7) * Math.PI * 2
              const t = 0.18 + (i % 3) * 0.1
              return (
                <group key={i} position={[0, vh, 0]} rotation={[Math.sin(a) * t, 0, -Math.cos(a) * t]}>
                  <Cy a={[0.003, 0.004, 0.45, 4]} p={[0, 0.22, 0]} m={m.wood} />
                  <Sph r={1} s={[0.045, 0.16, 0.045]} p={[0, 0.5, 0]} m={m.soft} />
                </group>
              )
            })}
          {leafy &&
            Array.from({ length: 5 }, (_, i) => (
              <group key={i} position={[0, vh * 0.9, 0]} rotation={[Math.sin(i * 2.4) * 0.4, i, -Math.cos(i * 2.4) * 0.35]}>
                <Cy a={[0.003, 0.003, 0.42, 4]} p={[0, 0.21, 0]} m={fixed.stem} />
                {Array.from({ length: 6 }, (_, k) => <Sph key={k} r={1} s={[0.03, 0.006, 0.03]} p={[(k % 2 ? 1 : -1) * 0.02, 0.1 + k * 0.055, 0]} rot={[0, 0, (k % 2 ? 1 : -1) * 0.4]} m={m.leaf} />)}
              </group>
            ))}
          {!plumes && !leafy &&
            [-0.3, 0.1, 0.4].map((rz, i) => (
              <mesh key={i} position={[0, h + 0.25, 0]} rotation={[i * 0.25 - 0.25, 0, rz]} material={fixed.stem} castShadow>
                <cylinderGeometry args={[0.003, 0.006, 0.6, 5]} />
              </mesh>
            ))}
        </group>
      )
    }
    case 'sculpture':
      if (shape === 'loop')
        return (
          <group>
            <B s={[0.14, 0.03, 0.08]} p={[0, 0.015, 0]} m={m.pot} />
            <Tor a={[0.1, 0.022, 16, 48]} p={[0, 0.14, 0]} m={m.hard} />
          </group>
        )
      if (shape === 'cairn')
        return (
          <group>
            {[0.075, 0.06, 0.048, 0.036, 0.026].reduce(
              (acc, r, i) => {
                const y = acc.y + r * 0.6
                acc.out.push(<Sph key={i} r={1} s={[r * 1.2, r * 0.6, r]} p={[(i % 2 ? 0.006 : -0.006), y, 0]} m={m.hard} />)
                acc.y = y + r * 0.6
                return acc
              },
              { y: 0, out: [] }
            ).out}
          </group>
        )
      if (shape === 'bust')
        return (
          <group>
            <B s={[0.12, 0.06, 0.1]} p={[0, 0.03, 0]} m={m.hard} />
            <Sph r={1} s={[0.09, 0.07, 0.06]} p={[0, 0.12, 0]} m={m.hard} />
            <Cy a={[0.03, 0.035, 0.06, 16]} p={[0, 0.2, 0]} m={m.hard} />
            <Sph r={1} s={[0.055, 0.07, 0.06]} p={[0, 0.28, 0.005]} m={m.hard} />
          </group>
        )
      return (
        <group>
          <Cy a={[0.06, 0.07, 0.02, 24]} p={[0, 0.01, 0]} m={m.pot} />
          <mesh position={[0, 0.12, 0]} material={m.hard} castShadow>
            <torusKnotGeometry args={[0.055, 0.018, 96, 12]} />
          </mesh>
        </group>
      )
    case 'tray':
      return (
        <group>
          <RB s={[w, 0.012, d]} p={[0, 0.006, 0]} m={color === '#b8925a' ? fixed.mirror : m.hard} rad={0.004} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <B s={[w, 0.025, 0.01]} p={[0, 0.0125, (s * (d - 0.01)) / 2]} m={m.hard} />
              <B s={[0.01, 0.025, d]} p={[(s * (w - 0.01)) / 2, 0.0125, 0]} m={m.hard} />
            </group>
          ))}
          <Cy a={[0.035, 0.035, 0.08, 20]} p={[-w * 0.25, 0.052, 0]} m={m.paper} />
          <Sph r={0.008} s={[1, 2, 1]} p={[-w * 0.25, 0.105, 0]} m={m.flame} c={false} />
          <Vase position={[w * 0.18, 0.012, 0]} h={0.12} />
        </group>
      )
    case 'bowl':
      return (
        <group>
          <Cy a={[0.05, 0.06, 0.03, 24]} p={[0, 0.015, 0]} m={m.hard} />
          <mesh position={[0, h, 0]} rotation-x={Math.PI} material={m.hard} castShadow>
            <sphereGeometry args={[w / 2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
          </mesh>
          {[[-0.06, 0.02], [0.05, -0.03], [0.01, 0.06]].map(([x, z], i) => <Sph key={i} r={0.04} p={[x, h - 0.02, z]} m={i === 1 ? m.pot : m.leaf} />)}
        </group>
      )
    case 'globe':
      return (
        <group>
          <Cy a={[0.07, 0.08, 0.02, 24]} p={[0, 0.01, 0]} m={m.hard} />
          <Cy a={[0.008, 0.008, 0.1, 8]} p={[0, 0.06, 0]} m={m.hard} />
          <Tor a={[0.14, 0.006, 6, 48, Math.PI]} p={[0, 0.26, 0]} r={[0, 0, Math.PI * 0.6]} m={m.hard} />
          <Sph r={0.13} p={[0, 0.26, 0]} m={m.globe} seg={[32, 20]} />
        </group>
      )
    case 'frame':
      return (
        <group>
          {[[-0.13, 0.18, 0.12, 0.1], [0.03, 0.22, 0.16, -0.05], [0.17, 0.14, 0.11, 0.25]].map(([x, fh, fw, ry], i) => (
            <group key={i} position={[x, fh / 2, (i % 2) * 0.03]} rotation={[-0.12, ry, 0]}>
              <B s={[fw, fh, 0.012]} p={[0, 0, 0]} m={m.hard} />
              <mesh position={[0, 0, 0.007]}>
                <planeGeometry args={[fw - 0.025, fh - 0.025]} />
                <meshStandardMaterial map={findArtTexture(['#7f9a6a', '#b86a47', '#2f4a6a'][i], 'canvas')} roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>
      )

    /* ------------------------------ WALL ------------------------------ */
    case 'wallart':
      if (shape === 'gallery') {
        const frames = [[-0.42, 0.18, 0.3, 0.42], [0.0, 0.25, 0.36, 0.48], [0.4, 0.2, 0.28, 0.34], [-0.42, -0.25, 0.3, 0.3], [-0.02, -0.22, 0.3, 0.26], [0.36, -0.2, 0.36, 0.3], [0.62, 0.3, 0.12, 0.16]]
        return (
          <group position={[0, h / 2, 0]}>
            {frames.map(([x, y, fw, fh], i) => (
              <group key={i} position={[x, y, 0]}>
                <B s={[fw, fh, 0.022]} p={[0, 0, 0]} m={m.hard} />
                <mesh position={[0, 0, 0.012]}>
                  <planeGeometry args={[fw - 0.06, fh - 0.06]} />
                  <meshStandardMaterial map={findArtTexture(['#7f9a6a', '#b86a47', '#2f4a6a', '#d8c7a8', '#222222', '#c9962e', '#9aaa8e'][i], i % 3 ? 'canvas' : 'arch')} roughness={0.6} />
                </mesh>
              </group>
            ))}
          </group>
        )
      }
      if (shape === 'macrame')
        return (
          <group>
            <Cy a={[0.015, 0.015, w + 0.1, 10]} p={[0, h - 0.02, 0.02]} r={[0, 0, Math.PI / 2]} m={m.wood} />
            {Array.from({ length: 16 }, (_, i) => {
              const x = -w / 2 + 0.03 + i * ((w - 0.06) / 15)
              const len = h * (0.95 - Math.abs(i - 7.5) * 0.06)
              return <Cy key={i} a={[0.007, 0.007, len, 5]} p={[x, h - 0.02 - len / 2, 0.02]} m={m.soft} />
            })}
            {[0.3, 0.5].map((t) => <B key={t} s={[w * (0.9 - t), 0.03, 0.02]} p={[0, h * (1 - t), 0.03]} m={m.soft} />)}
          </group>
        )
      if (shape === 'plates')
        return (
          <group position={[0, h / 2, 0]}>
            {[[0, 0.05, 0.26], [-0.33, 0.12, 0.16], [0.32, -0.08, 0.2], [-0.25, -0.2, 0.12], [0.36, 0.22, 0.1]].map(([x, y, r], i) => (
              <group key={i} position={[x, y, 0.015]} rotation-x={Math.PI / 2}>
                <Cy a={[r, r * 0.9, 0.03, 40]} p={[0, 0, 0]} m={color === '#b8946a' ? m.weave : m.hard} />
                <Tor a={[r * 0.6, 0.005, 6, 40]} p={[0, 0.016, 0]} r={[Math.PI / 2, 0, 0]} m={color === '#b8946a' ? m.wood : m.cobalt} />
              </group>
            ))}
          </group>
        )
      if (shape === 'neon') {
        const pts = Array.from({ length: 40 }, (_, i) => new THREE.Vector3(-w / 2 + 0.05 + (i / 39) * (w - 0.1), h / 2 + Math.sin(i * 0.45) * h * 0.25, 0.03))
        return (
          <group>
            <B s={[w, h, 0.008]} p={[0, h / 2, 0.004]} m={fixed.glass} c={false} />
            <mesh material={m.neon}>
              <tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 120, 0.008, 8, false]} />
            </mesh>
            <pointLight position={[0, h / 2, 0.3]} intensity={0.4} distance={1.8} decay={2} color={color} />
          </group>
        )
      }
      return (
        <group>
          {shape === 'arch' ? (
            <>
              <B s={[w + 0.04, h + 0.04, 0.025]} p={[0, h / 2, 0]} m={m.wood} />
              <mesh position={[0, h / 2, 0.014]} material={m.canvas}>
                <planeGeometry args={[w, h]} />
              </mesh>
            </>
          ) : (
            <>
              <B s={[w, h, 0.035]} p={[0, h / 2, 0]} m={m.pot} />
              <mesh position={[0, h / 2, 0.018]} material={m.canvas}>
                <planeGeometry args={[w, h]} />
              </mesh>
            </>
          )}
        </group>
      )
    case 'wallmirror': {
      const R = Math.min(w, h) / 2
      return (
        <group position={[0, h / 2, 0]}>
          {shape === 'sun' &&
            Array.from({ length: 24 }, (_, i) => {
              const a = (i / 24) * Math.PI * 2
              const len = i % 2 ? 0.1 : 0.16
              return <B key={i} s={[0.012, len, 0.01]} p={[Math.cos(a) * (R * 0.62 + len / 2), Math.sin(a) * (R * 0.62 + len / 2), 0.01]} r={[0, 0, a - Math.PI / 2]} m={m.hard} />
            })}
          {shape === 'scallop' &&
            Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2
              return <Cy key={i} a={[R * 0.2, R * 0.2, 0.02, 24]} p={[Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, 0.008]} r={[Math.PI / 2, 0, 0]} m={color === '#b8946a' ? m.weave : m.hard} />
            })}
          <Cy a={[shape === 'sun' ? R * 0.62 : R, shape === 'sun' ? R * 0.62 : R, 0.03, 64]} p={[0, 0, 0.012]} r={[Math.PI / 2, 0, 0]} m={m.hard} />
          <mesh position={[0, 0, 0.029]} material={fixed.mirror}>
            <circleGeometry args={[(shape === 'sun' ? R * 0.62 : R) - 0.03, 64]} />
          </mesh>
        </group>
      )
    }
    case 'clock':
      return (
        <group position={[0, h / 2, 0]}>
          <Cy a={[w / 2, w / 2, 0.035, 56]} p={[0, 0, 0.0175]} r={[Math.PI / 2, 0, 0]} m={m.hard} />
          <mesh position={[0, 0, 0.036]} material={m.paper}>
            <circleGeometry args={[w / 2 - 0.025, 56]} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            return <B key={i} s={[0.006, i % 3 ? 0.015 : 0.03, 0.002]} p={[Math.sin(a) * (w / 2 - 0.05), Math.cos(a) * (w / 2 - 0.05), 0.038]} r={[0, 0, -a]} m={fixed.matteBlack} c={false} />
          })}
          <B s={[0.008, w * 0.28, 0.003]} p={[0.03, w * 0.1, 0.04]} r={[0, 0, -0.5]} m={fixed.matteBlack} c={false} />
          <B s={[0.006, w * 0.38, 0.003]} p={[-0.05, -w * 0.08, 0.042]} r={[0, 0, -2.3]} m={fixed.matteBlack} c={false} />
        </group>
      )
    case 'curtain':
      return (
        <group>
          <Cy a={[0.012, 0.012, w + 0.3, 10]} p={[0, h + 0.04, 0.06]} r={[0, 0, Math.PI / 2]} m={fixed.matteBlack} />
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * (w / 2 - 0.12), 0, 0.06]}>
              {Array.from({ length: 7 }, (_, i) => <Cy key={i} a={[0.028, 0.034, h, 10]} p={[(i - 3) * 0.045, h / 2, (i % 2) * 0.025]} m={m.soft} />)}
            </group>
          ))}
        </group>
      )

    /* ------------------------------ TEXTILES ------------------------------ */
    case 'pillow':
      if (shape === 'lumbar') return <Pillow w={w} h={h} t={0.13} p={[0, h / 2 + 0.02, 0]} r={[-0.25, 0, 0]} m={m.soft} />
      return (
        <group>
          <Pillow w={0.46} h={0.44} p={[-0.22, 0.24, -0.02]} r={[-0.28, 0.2, 0.06]} m={m.soft} />
          <Pillow w={0.42} h={0.4} t={0.15} p={[0.22, 0.22, 0.03]} r={[-0.22, -0.2, -0.05]} m={m.soft} />
        </group>
      )
    case 'throw':
      return (
        <group>
          {[0, 1, 2].map((i) => <RB key={i} s={[w - i * 0.02, 0.035, d - i * 0.01]} p={[i * 0.006, 0.0175 + i * 0.035, 0]} m={m.soft} rad={0.016} />)}
          <RB s={[0.05, 0.11, d]} p={[w / 2 - 0.01, 0.055, 0]} m={m.soft} rad={0.022} />
        </group>
      )
    case 'rug':
      if (shape === 'round') return <Cy a={[w / 2, w / 2, 0.014, 64]} p={[0, 0.007, 0]} m={m.soft} c={false} />
      if (shape === 'hide')
        return (
          <mesh geometry={hideGeometry()} position={[0, 0.006, 0]} scale={[w, 1, d / 2]} material={m.soft} receiveShadow />
        )
      if (shape === 'shag') return <RB s={[w, 0.035, d]} p={[0, 0.0175, 0]} m={m.soft} rad={0.015} c={false} />
      if (shape === 'pattern' || shape === 'runner') return <B s={[w, 0.012, d]} p={[0, 0.008, 0]} m={m.rug} c={false} />
      return <B s={[w, 0.012, d]} p={[0, 0.008, 0]} m={m.soft} c={false} />

    /* ------------------------------ PLANTS ------------------------------ */
    case 'plant': {
      if (shape === 'monstera')
        return (
          <group>
            <Cy a={[0.2, 0.16, 0.32, 32]} p={[0, 0.16, 0]} m={m.pot} />
            {Array.from({ length: 9 }, (_, i) => {
              const a = (i / 9) * Math.PI * 2 + i * 0.3
              const len = 0.45 + (i % 3) * 0.15
              return (
                <group key={i} position={[0, 0.3, 0]} rotation={[Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]}>
                  <Cy a={[0.005, 0.006, len, 5]} p={[0, len / 2, 0]} m={fixed.stem} />
                  <Sph r={1} s={[0.16, 0.012, 0.2]} p={[0, len + 0.05, 0.08]} rot={[0.9, 0, 0]} m={m.leaf} />
                </group>
              )
            })}
          </group>
        )
      if (shape === 'areca' || shape === 'peacelily' || shape === 'zz') {
        const n = shape === 'areca' ? 9 : 14
        return (
          <group>
            <Cy a={[w * 0.32, w * 0.26, h * 0.22, 32]} p={[0, h * 0.11, 0]} m={m.pot} />
            {Array.from({ length: n }, (_, i) => {
              const a = i * 2.399
              const tilt = shape === 'areca' ? 0.35 + (i % 3) * 0.12 : 0.25 + (i % 4) * 0.12
              const len = h * (shape === 'areca' ? 0.75 : 0.55) * (0.8 + ((i * 7) % 5) / 20)
              return (
                <group key={i} position={[0, h * 0.2, 0]} rotation={[Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]}>
                  <Cy a={[0.006, 0.006, len, 5]} p={[0, len / 2, 0]} m={m.green} />
                  {shape === 'areca' ? (
                    Array.from({ length: 7 }, (_, k) => (
                      <mesh key={k} position={[0, len * (0.35 + k * 0.09), 0]} rotation={[0, a, 0.9]} scale={[0.16 - k * 0.012, 0.01, 0.03]} material={m.leaf}>
                        <sphereGeometry args={[1, 8, 6]} />
                      </mesh>
                    ))
                  ) : (
                    <mesh position={[0, len, 0]} rotation-y={a} scale={[shape === 'zz' ? 0.03 : 0.05, shape === 'zz' ? 0.07 : 0.11, 0.012]} material={m.leaf}>
                      <sphereGeometry args={[1, 10, 8]} />
                    </mesh>
                  )}
                  {shape === 'peacelily' && i % 4 === 0 && <Sph r={1} s={[0.03, 0.06, 0.012]} p={[0.02, len + 0.1, 0]} m={m.white} />}
                </group>
              )
            })}
          </group>
        )
      }
      if (shape === 'snake')
        return (
          <group>
            <Cy a={[w * 0.4, w * 0.34, 0.28, 32]} p={[0, 0.14, 0]} m={color === '#5a7a46' ? m.terracotta : m.pot} />
            {Array.from({ length: 11 }, (_, i) => {
              const a = (i / 11) * Math.PI * 2
              const hh = h * (0.5 + ((i * 37) % 10) / 20)
              return <Sph key={i} r={1} s={[0.035, hh / 2, 0.008]} p={[Math.cos(a) * 0.06, 0.26 + hh / 2, Math.sin(a) * 0.06]} rot={[Math.sin(a) * 0.12, a, -Math.cos(a) * 0.12]} m={m.leaf} />
            })}
          </group>
        )
      if (shape === 'olive' || shape === 'bonsai') {
        const small = shape === 'bonsai'
        const k = small ? 0.16 : 1
        return (
          <group>
            {small ? <Cy a={[0.14, 0.12, 0.05, 32]} p={[0, 0.025, 0]} m={m.pot} /> : <Cy a={[0.22, 0.18, 0.4, 32]} p={[0, 0.2, 0]} m={m.terracotta} />}
            <Cy a={[0.02 * k + 0.008, 0.04 * k + 0.008, h * 0.55, 8]} p={[0.02, (small ? 0.05 : 0.38) + h * 0.27, 0]} r={[0, 0, 0.12]} m={m.wood} />
            {Array.from({ length: small ? 4 : 14 }, (_, i) => {
              const a = i * 2.39
              const y = (small ? 0.05 : 0.38) + h * (0.48 + ((i * 13) % 10) / 22)
              const rr = (small ? 0.05 : 0.25) * (0.6 + ((i * 7) % 5) / 8)
              return <Sph key={i} r={1} s={[rr, rr * 0.55, rr]} p={[Math.cos(a) * w * 0.25, y, Math.sin(a) * w * 0.25]} m={m.leaf} seg={[12, 8]} />
            })}
          </group>
        )
      }
      if (shape === 'palm')
        return (
          <group>
            <Cy a={[0.24, 0.2, 0.42, 32]} p={[0, 0.21, 0]} m={m.pot} />
            {Array.from({ length: 10 }, (_, i) => {
              const a = (i / 10) * Math.PI * 2
              const t = 0.35 + (i % 3) * 0.2
              return (
                <group key={i} position={[0, 0.4, 0]} rotation={[Math.sin(a) * t, 0, -Math.cos(a) * t]}>
                  <Cy a={[0.006, 0.008, h * 0.55, 5]} p={[0, h * 0.27, 0]} m={fixed.stem} />
                  {Array.from({ length: 8 }, (_, k) => (
                    <Sph key={k} r={1} s={[0.12, 0.012, 0.025]} p={[(k % 2 ? 1 : -1) * 0.1, h * 0.35 + k * 0.06, 0]} rot={[0, 0, (k % 2 ? 1 : -1) * -0.6]} m={m.leaf} seg={[10, 6]} />
                  ))}
                </group>
              )
            })}
          </group>
        )
      if (shape === 'cactus')
        return (
          <group>
            {[[-0.08, 0.16], [0.03, 0.22], [0.1, 0.12]].map(([x, hh], i) => (
              <group key={i} position={[x, 0, (i % 2) * 0.03]}>
                <Cy a={[0.04, 0.032, 0.06, 20]} p={[0, 0.03, 0]} m={m.terracotta} />
                <Cy a={[0.022, 0.025, hh - 0.06, 14]} p={[0, 0.06 + (hh - 0.06) / 2, 0]} m={m.leaf} />
                <Sph r={0.022} p={[0, hh, 0]} m={m.leaf} />
              </group>
            ))}
          </group>
        )
      if (shape === 'trailing')
        return (
          <group>
            <Cy a={[0.08, 0.06, 0.12, 24]} p={[0, 0.06, 0]} m={m.pot} />
            <Sph r={1} s={[0.1, 0.06, 0.1]} p={[0, 0.13, 0]} m={m.leaf} />
            {[-1, 1, 0].map((sx, v) =>
              Array.from({ length: 7 }, (_, k) => <Sph key={`${v}${k}`} r={0.018} s={[1, 0.5, 1]} p={[sx * 0.07 + Math.sin(k) * 0.01, 0.1 - k * 0.035, v === 2 ? 0.08 : 0]} m={m.leaf} seg={[8, 6]} />)
            )}
          </group>
        )
      return (
        <group>
          <Cy a={[w * 0.3, w * 0.24, h * 0.28, 32]} p={[0, h * 0.14, 0]} m={m.pot} />
          {Array.from({ length: 11 }, (_, i) => {
            const a = (i / 11) * Math.PI * 2
            const tilt = 0.25 + (i % 3) * 0.15
            return (
              <mesh key={i} position={[Math.cos(a) * 0.06, h * 0.28 + h * 0.3, Math.sin(a) * 0.06]} rotation={[Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]} scale={[w * 0.12, h * 0.36, 0.012]} material={m.leaf} castShadow>
                <sphereGeometry args={[1, 16, 12]} />
              </mesh>
            )
          })}
        </group>
      )
    }

    /* ------------------------------ TECH ------------------------------ */
    case 'tech':
      switch (shape) {
        case 'speaker':
          return (
            <group>
              <Cy a={[w / 2, w / 2, h, 32]} p={[0, h / 2, 0]} m={m.soft} />
              <Cy a={[w / 2 - 0.004, w / 2 - 0.004, 0.006, 32]} p={[0, h + 0.003, 0]} m={fixed.matteBlack} />
            </group>
          )
        case 'bookspeakers':
          return (
            <group>
              {[-1, 1].map((sx) => (
                <group key={sx} position={[sx * (w / 2 - 0.08), 0, 0]}>
                  <B s={[0.15, h, d]} p={[0, h / 2, 0]} m={m.hard} />
                  <Cy a={[0.05, 0.05, 0.006, 24]} p={[0, h * 0.38, d / 2 + 0.003]} r={[Math.PI / 2, 0, 0]} m={fixed.matteBlack} />
                  <Cy a={[0.018, 0.018, 0.006, 16]} p={[0, h * 0.78, d / 2 + 0.003]} r={[Math.PI / 2, 0, 0]} m={fixed.matteBlack} />
                </group>
              ))}
            </group>
          )
        case 'turntable':
          return (
            <group>
              <RB s={[w, 0.08, d]} p={[0, 0.04, 0]} m={m.hard} rad={0.008} />
              <Cy a={[0.15, 0.15, 0.02, 48]} p={[-0.05, 0.09, 0]} m={fixed.matteBlack} />
              <Cy a={[0.04, 0.04, 0.022, 24]} p={[-0.05, 0.092, 0]} m={m.accent} />
              <B s={[0.012, 0.012, 0.22]} p={[0.16, 0.11, 0.02]} r={[0, 0.3, 0]} m={fixed.chrome} />
              <B s={[w * 0.96, 0.004, d * 0.96]} p={[0, h, 0]} m={fixed.glass} c={false} />
            </group>
          )
        case 'smartdisplay':
          return (
            <group>
              <B s={[w * 0.4, 0.05, d * 0.6]} p={[0, 0.025, 0]} m={m.hard} />
              <group position={[0, h / 2 + 0.02, 0]} rotation-x={-0.25}>
                <B s={[w, h * 0.78, 0.015]} p={[0, 0, 0]} m={m.hard} />
                <mesh position={[0, 0, 0.008]}>
                  <planeGeometry args={[w - 0.02, h * 0.78 - 0.02]} />
                  <meshBasicMaterial map={findArtTexture('#2f4a6a', 'canvas')} toneMapped={false} />
                </mesh>
              </group>
            </group>
          )
        case 'purifier':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.06} />
              <Cy a={[w / 2 - 0.03, w / 2 - 0.03, 0.01, 32]} p={[0, h + 0.002, 0]} m={fixed.matteBlack} />
              {Array.from({ length: 10 }, (_, i) => <B key={i} s={[w * 0.7, 0.006, 0.004]} p={[0, 0.15 + i * 0.03, d / 2]} m={fixed.shadow} c={false} />)}
            </group>
          )
        default:
          return (
            <group>
              <RB s={[w, h * 0.7, d]} p={[0, h * 0.35, 0]} m={m.hard} rad={0.02} />
              <Cy a={[0.03, 0.03, 0.02, 24]} p={[0, h * 0.4, d / 2 + 0.01]} r={[Math.PI / 2, 0, 0]} m={fixed.glass} />
            </group>
          )
      }

    case 'mirror':
      return (
        <group rotation-x={-0.1} position={[0, 0, -0.08]}>
          <RB s={[w, h, 0.035]} p={[0, h / 2, 0]} m={m.hard} rad={0.015} />
          <mesh position={[0, h / 2, 0.019]} material={fixed.mirror}>
            <planeGeometry args={[w - 0.06, h - 0.06]} />
          </mesh>
        </group>
      )
    case 'bed': {
      const head =
        shape === 'canopy' ? (
          <>
            {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cy key={`${sx}${sz}`} a={[0.02, 0.02, h, 8]} p={[sx * (w / 2), h / 2, sz * (d / 2)]} m={m.hard} />))}
            {[-1, 1].map((sx) => <Cy key={`x${sx}`} a={[0.015, 0.015, d, 8]} p={[sx * (w / 2), h, 0]} r={[Math.PI / 2, 0, 0]} m={m.hard} />)}
            {[-1, 1].map((sz) => <Cy key={`z${sz}`} a={[0.015, 0.015, w, 8]} p={[0, h, sz * (d / 2)]} r={[0, 0, Math.PI / 2]} m={m.hard} />)}
            <B s={[w, 0.5, 0.03]} p={[0, 0.7, -d / 2]} m={m.hard} />
          </>
        ) : shape === 'cane' ? (
          <>
            <RB s={[w + 0.06, h, 0.06]} p={[0, h / 2, -d / 2]} m={m.wood} rad={0.025} />
            <RB s={[w - 0.12, h - 0.45, 0.02]} p={[0, h / 2 + 0.15, -d / 2 + 0.035]} m={m.cane} rad={0.01} />
          </>
        ) : shape === 'kids' ? (
          <>
            {[-1, 1].map((sz) => (
              <group key={sz} position={[0, 0, sz * (d / 2)]}>
                {[-1, 1].map((sx) => <B key={sx} s={[0.05, sz < 0 ? h + 0.5 : h, 0.05]} p={[sx * (w / 2), (sz < 0 ? h + 0.5 : h) / 2, 0]} m={m.hard} />)}
              </group>
            ))}
            {[-1, 1].map((sx) => <B key={`r${sx}`} s={[0.04, 0.6, d * 0.5]} p={[(sx * w) / 4, h + 0.55, -d / 2]} r={[0, 0, sx * -0.9]} m={m.hard} />)}
          </>
        ) : (
          <RB s={[w, h * 0.85, 0.12]} p={[0, h * 0.42 + 0.08, -d / 2]} m={shape === 'wood' ? m.hard : m.soft} rad={0.05} />
        )
      return (
        <group>
          <RB s={[w, 0.3, d]} p={[0, 0.17, 0]} m={shape === 'wood' || shape === 'kids' || shape === 'canopy' ? m.hard : m.soft} rad={0.04} />
          <RB s={[w - 0.08, 0.22, d - 0.12]} p={[0, 0.42, 0.03]} m={m.white} rad={0.06} />
          <RB s={[w - 0.02, 0.06, d * 0.62]} p={[0, 0.55, d * 0.17]} m={m.white} rad={0.03} />
          {[-1, 1].map((sx) => <Pillow key={sx} w={w / 2 - 0.12} h={0.36} t={0.14} p={[(sx * w) / 4, 0.62, -d / 2 + 0.25]} r={[-1.1, 0, 0]} m={m.white} />)}
          {head}
        </group>
      )
    }
    case 'flower': {
      const bloom = m.hard
      const leaf = m.green
      const pot = m.pot
      const blooms = (n, R, y0, yR, r0, seed = 1) =>
        Array.from({ length: n }, (_, i) => {
          const a = i * 2.399 + seed
          const rr = R * Math.sqrt((i + 0.5) / n)
          return <Sph key={i} r={r0 * (0.8 + ((i * 37) % 10) / 25)} p={[Math.cos(a) * rr, y0 + Math.sin(i * 1.7 + seed) * yR, Math.sin(a) * rr]} m={i % 5 === 0 ? leaf : bloom} />
        })
      switch (shape) {
        case 'orchid':
          return (
            <group>
              <Cy a={[w * 0.32, w * 0.26, h * 0.28, 24]} p={[0, h * 0.14, 0]} m={pot} />
              {[-0.3, 0.3].map((s, k) => (
                <group key={k} rotation-z={s}>
                  <Cy a={[0.005, 0.005, h * 0.7, 6]} p={[0, h * 0.62, 0]} m={leaf} />
                  {Array.from({ length: 6 }, (_, i) => (
                    <mesh key={i} position={[Math.sin(i * 0.5) * 0.05 + s * 0.15, h * 0.62 + i * h * 0.055, 0.02]} rotation-x={Math.PI / 2 - 0.2} material={bloom} scale={[1, 1, 0.35]}>
                      <sphereGeometry args={[w * 0.075, 12, 8]} />
                    </mesh>
                  ))}
                </group>
              ))}
              {[-1, 1].map((s) => <mesh key={s} position={[s * w * 0.15, h * 0.3, 0]} rotation-z={s * 1.1} scale={[w * 0.3, 0.012, w * 0.12]} material={leaf}><sphereGeometry args={[1, 12, 8]} /></mesh>)}
            </group>
          )
        case 'tulips':
        case 'peony':
          return (
            <group>
              <Cy a={[w * 0.22, w * 0.3, h * 0.42, 24]} p={[0, h * 0.21, 0]} m={shape === 'peony' ? m.paper : pot} />
              {Array.from({ length: shape === 'peony' ? 11 : 9 }, (_, i) => {
                const a = i * 2.399
                const r = w * 0.28 * Math.sqrt((i + 0.5) / 11)
                const y = h * (0.8 + ((i * 13) % 7) / 40)
                return (
                  <group key={i}>
                    <Cy a={[0.005, 0.005, y - h * 0.4, 5]} p={[Math.cos(a) * r * 0.5, h * 0.4 + (y - h * 0.4) / 2, Math.sin(a) * r * 0.5]} r={[Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]} m={leaf} />
                    {shape === 'tulips' ? (
                      <Cy a={[w * 0.07, w * 0.045, w * 0.13, 12]} p={[Math.cos(a) * r, y, Math.sin(a) * r]} m={bloom} />
                    ) : (
                      <Sph r={w * 0.11} p={[Math.cos(a) * r, y, Math.sin(a) * r]} s={[1, 0.8, 1]} m={i % 4 === 3 ? leaf : bloom} />
                    )}
                  </group>
                )
              })}
            </group>
          )
        case 'lavender':
        case 'planterbox':
          return (
            <group>
              <RB s={[w, h * 0.38, d]} p={[0, h * 0.19, 0]} m={shape === 'planterbox' ? m.wood : pot} rad={0.02} />
              {Array.from({ length: Math.round(w * 26) }, (_, i) => {
                const x = -w / 2 + 0.04 + ((i * 0.618) % 1) * (w - 0.08)
                const z = (((i * 0.37) % 1) - 0.5) * d * 0.6
                const hh = h * (0.45 + ((i * 7) % 5) / 25)
                return shape === 'lavender' ? (
                  <group key={i}>
                    <Cy a={[0.003, 0.003, hh, 4]} p={[x, h * 0.38 + hh / 2, z]} m={leaf} />
                    <Cy a={[0.012, 0.008, hh * 0.3, 6]} p={[x, h * 0.38 + hh * 0.85, z]} m={bloom} />
                  </group>
                ) : (
                  <Sph key={i} r={0.045} p={[x, h * 0.42 + (i % 3) * 0.05, z]} m={i % 3 === 1 ? leaf : bloom} />
                )
              })}
            </group>
          )
        case 'topiary':
          return (
            <group>
              <Cy a={[w * 0.34, w * 0.28, h * 0.3, 24]} p={[0, h * 0.15, 0]} m={pot} />
              <Cy a={[0.015, 0.015, h * 0.3, 8]} p={[0, h * 0.42, 0]} m={m.wood} />
              <Sph r={w * 0.42} p={[0, h * 0.72, 0]} m={leaf} />
            </group>
          )
        default: {
          // bushy flowering shrub in a planter: roses, hydrangea, bougainvillea, gardenia
          const big = shape === 'hydrangea'
          return (
            <group>
              <Cy a={[w * 0.38, w * 0.3, h * 0.32, 24]} p={[0, h * 0.16, 0]} m={pot} />
              {blooms(big ? 7 : 12, w * 0.32, h * 0.55, h * 0.04, w * 0.14, 0.3).map((el, i) => <group key={`l${i}`}>{el}</group>)}
              {blooms(big ? 9 : 16, w * 0.36, h * 0.72, h * 0.12, big ? w * 0.13 : w * 0.06, 2.1).map((el, i) => <group key={`b${i}`}>{el}</group>)}
            </group>
          )
        }
      }
    }
    case 'outdoor':
      switch (shape) {
        case 'chaise':
          return (
            <group>
              <B s={[w, 0.08, d]} p={[0, 0.28, 0]} m={m.wood} />
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.05, 0.26, 0.05]} p={[sx * (w / 2 - 0.05), 0.13, sz * (d / 2 - 0.08)]} m={m.wood} />))}
              <RB s={[w - 0.06, 0.1, d * 0.62]} p={[0, 0.37, d * 0.18]} m={m.soft} rad={0.04} />
              <group position={[0, 0.34, -d / 2 + d * 0.2]} rotation-x={-0.75}>
                <RB s={[w - 0.06, 0.1, d * 0.42]} p={[0, 0, d * 0.21]} m={m.soft} rad={0.04} />
              </group>
              <Pillow w={0.42} h={0.28} t={0.1} p={[0, 0.72, -d / 2 + 0.3]} r={[-0.75, 0, 0]} m={m.accent} />
            </group>
          )
        case 'umbrella':
          return (
            <group>
              <B s={[0.6, 0.12, 0.6]} p={[0, 0.06, 0]} m={fixed.spaceBlack} />
              <Cy a={[0.03, 0.03, h, 10]} p={[0, h / 2, 0]} m={fixed.spaceBlack} />
              <mesh position={[0, h - 0.15, 0]} material={m.soft} castShadow>
                <coneGeometry args={[w / 2, 0.45, 8, 1, true]} />
              </mesh>
              <Cy a={[0.04, 0.04, 0.08, 10]} p={[0, h + 0.1, 0]} m={fixed.spaceBlack} />
            </group>
          )
        case 'firepit':
          return (
            <group>
              <Cy a={[w / 2, w / 2 - 0.03, h, 32]} p={[0, h / 2, 0]} m={m.hard} />
              <Cy a={[w / 2 - 0.08, w / 2 - 0.08, 0.02, 32]} p={[0, h + 0.002, 0]} m={fixed.spaceBlack} />
              {Array.from({ length: 7 }, (_, i) => (
                <mesh key={i} position={[Math.cos(i) * 0.12, h + 0.08 + (i % 3) * 0.03, Math.sin(i) * 0.12]} material={m.flame}>
                  <coneGeometry args={[0.05, 0.2 + (i % 3) * 0.06, 8]} />
                </mesh>
              ))}
              <pointLight position={[0, h + 0.4, 0]} intensity={1.5} distance={4} decay={2} color="#ff9a4a" />
            </group>
          )
        case 'lantern':
          return (
            <group>
              <B s={[w, 0.03, w]} p={[0, 0.015, 0]} m={m.hard} />
              <B s={[w * 0.92, h * 0.8, w * 0.92]} p={[0, h * 0.43, 0]} m={fixed.glass} c={false} />
              {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} s={[0.015, h * 0.85, 0.015]} p={[sx * w * 0.46, h * 0.43, sz * w * 0.46]} m={m.hard} />))}
              <mesh position={[0, h * 0.86, 0]} material={m.hard}>
                <coneGeometry args={[w * 0.6, h * 0.14, 4]} />
              </mesh>
              <Cy a={[0.03, 0.03, h * 0.28, 12]} p={[0, h * 0.2, 0]} m={m.paper} />
              <mesh position={[0, h * 0.37, 0]} material={m.flame}>
                <coneGeometry args={[0.012, 0.04, 8]} />
              </mesh>
            </group>
          )
        case 'bistro':
          return (
            <group>
              <Cy a={[0.32, 0.32, 0.025, 32]} p={[0, h, 0]} m={m.hard} />
              <Cy a={[0.02, 0.02, h, 8]} p={[0, h / 2, 0]} m={m.hard} />
              <Cy a={[0.2, 0.2, 0.02, 24]} p={[0, 0.01, 0]} m={m.hard} />
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 0.55, 0, 0]} rotation-y={s * Math.PI / 2}>
                  <Cy a={[0.2, 0.2, 0.03, 24]} p={[0, 0.46, 0]} m={m.hard} />
                  {[0, 1, 2, 3].map((k) => <Cy key={k} a={[0.012, 0.012, 0.46, 6]} p={[Math.cos(k * 1.57 + 0.78) * 0.15, 0.23, Math.sin(k * 1.57 + 0.78) * 0.15]} m={m.hard} />)}
                  <Tor a={[0.19, 0.012, 6, 24, Math.PI]} p={[0, 0.66, -0.17]} r={[Math.PI / 2 - 0.2, 0, 0]} m={m.hard} />
                  <Cushion s={[0.36, 0.05, 0.36]} p={[0, 0.5, 0]} m={m.white} rad={0.02} crown={0.01} />
                </group>
              ))}
            </group>
          )
        case 'hammock':
          return (
            <group>
              {[-1, 1].map((s) => <Cy key={s} a={[0.03, 0.03, 1.4, 8]} p={[s * w * 0.48, 0.7, 0]} r={[0, 0, -s * 0.5]} m={m.wood} />)}
              <B s={[w, 0.04, 0.12]} p={[0, 0.03, 0]} m={m.wood} />
              <mesh position={[0, 0.75, 0]} rotation-z={Math.PI} material={m.weave}>
                <cylinderGeometry args={[w * 0.32, w * 0.32, d, 24, 1, true, -0.9, 1.8]} />
              </mesh>
            </group>
          )
        default:
          return <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.04} />
      }
    case 'tv': {
      const sh = shape === 'easel' ? h * 0.48 : shape === 'wall' ? h : h * 0.86
      const sw = shape === 'easel' ? w * 0.92 : w
      const screen = (y, z = 0) => (
        <group position={[0, y, z]}>
          <B s={[sw, sh, 0.03]} p={[0, 0, 0]} m={fixed.spaceBlack} />
          {shape === 'wall' && color !== '#2a2a2a' && <B s={[sw + 0.05, sh + 0.05, 0.026]} p={[0, 0, -0.004]} m={m.hard} />}
          <mesh position={[0, 0, 0.016]}>
            <planeGeometry args={[sw - 0.02, sh - 0.02]} />
            {shape === 'wall' ? <meshBasicMaterial map={findArtTexture('#b8875a', 'canvas')} toneMapped={false} /> : <ScreenMaterial kind="h" />}
          </mesh>
        </group>
      )
      if (shape === 'wall') return screen(h / 2, 0.02)
      if (shape === 'cinema') return <CinemaScreen w={w} h={h} />
      if (shape === 'easel')
        return (
          <group>
            {[-1, 1].map((sx) => <B key={sx} s={[0.045, h * 1.02, 0.045]} p={[sx * w * 0.32, h / 2, -0.05]} r={[0.12, 0, sx * 0.1]} m={m.hard} />)}
            <B s={[0.04, h * 0.9, 0.04]} p={[0, h * 0.44, -d * 0.3]} r={[-0.32, 0, 0]} m={m.hard} />
            <B s={[w * 0.6, 0.04, 0.05]} p={[0, h * 0.42, 0.0]} m={m.hard} />
            {screen(h * 0.68, 0.03)}
          </group>
        )
      return (
        <group>
          {[-1, 1].map((sx) => <B key={sx} s={[0.04, 0.08, d * 0.7]} p={[sx * w * 0.38, 0.04, 0]} r={[0, sx * 0.3, 0]} m={fixed.spaceBlack} />)}
          {screen(0.08 + sh / 2)}
        </group>
      )
    }
    case 'gadget':
    case 'appliance': {
      const scr = (pw, ph, pos, rot = [0, 0, 0], kind = 'h') => (
        <group position={pos} rotation={rot}>
          <mesh>
            <planeGeometry args={[pw, ph]} />
            <ScreenMaterial kind={kind} />
          </mesh>
        </group>
      )
      switch (shape) {
        case 'soundbar':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={h / 2.2} />
              <B s={[w - 0.04, h * 0.7, 0.004]} p={[0, h / 2, d / 2 + 0.001]} m={fixed.shadow} c={false} />
            </group>
          )
        case 'console':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
              <B s={[w * 0.4, h * 0.96, d + 0.004]} p={[0, h / 2, 0]} m={fixed.spaceBlack} />
              <RB s={[0.16, 0.05, 0.1]} p={[w + 0.06, 0.025, d * 0.2]} m={fixed.spaceBlack} rad={0.02} />
            </group>
          )
        case 'handheld':
          return (
            <group rotation-x={-1.2} position={[0, 0.05, 0]}>
              <RB s={[w, d * 0.9, 0.014]} p={[0, 0, 0]} m={fixed.spaceBlack} rad={0.006} />
              {[-1, 1].map((sx) => <RB key={sx} s={[0.05, d * 0.9, 0.016]} p={[sx * (w / 2 - 0.025), 0, 0]} m={sx < 0 ? m.accent : m.hard} rad={0.008} />)}
              {scr(w - 0.12, d * 0.72, [0, 0, 0.0075])}
            </group>
          )
        case 'monitor':
        case 'aio':
          return (
            <group>
              <B s={[0.2, 0.012, 0.16]} p={[0, 0.006, 0]} m={shape === 'aio' ? m.hard : fixed.spaceBlack} />
              <B s={[0.06, h * 0.45, 0.02]} p={[0, h * 0.22, -0.04]} r={[0.1, 0, 0]} m={shape === 'aio' ? m.hard : fixed.spaceBlack} />
              <B s={[w, h * 0.66, 0.02]} p={[0, h * 0.62, 0]} m={shape === 'aio' ? m.hard : fixed.spaceBlack} />
              {shape === 'aio' && <B s={[w, h * 0.13, 0.021]} p={[0, h * 0.34, 0]} m={m.hard} />}
              {scr(w - 0.03, h * (shape === 'aio' ? 0.5 : 0.62), [0, h * (shape === 'aio' ? 0.67 : 0.62), 0.011])}
            </group>
          )
        case 'mini':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.015} />
              <Cy a={[0.003, 0.003, 0.002, 8]} p={[w / 2 - 0.02, h * 0.5, d / 2 + 0.001]} r={[Math.PI / 2, 0, 0]} m={m.glow} />
            </group>
          )
        case 'tower':
          return (
            <group>
              <B s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} />
              <B s={[0.004, h - 0.04, d - 0.04]} p={[w / 2 + 0.001, h / 2, 0]} m={fixed.glass} c={false} />
              {[0.32, 0.22, 0.12].map((y, i) => (
                <Tor key={i} a={[0.055, 0.006, 8, 32]} p={[w / 2 - 0.02, h * (0.4 + i * 0.25) - y * 0.1, -d * 0.2 + i * 0.05]} r={[0, Math.PI / 2, 0]} m={m.glow} />
              ))}
            </group>
          )
        case 'laptop':
          return (
            <group>
              <RB s={[w, 0.014, d]} p={[0, 0.007, 0]} m={m.hard} rad={0.006} />
              <group position={[0, 0.014, -d / 2]} rotation-x={-0.32}>
                <B s={[w, d * 0.95, 0.006]} p={[0, (d * 0.95) / 2, 0]} m={m.hard} />
                {scr(w - 0.02, d * 0.85, [0, (d * 0.95) / 2, 0.0035], [0, 0, 0], 'laptop')}
              </group>
            </group>
          )
        case 'tablet':
          return (
            <group>
              <B s={[0.08, 0.01, 0.08]} p={[0, 0.005, 0]} m={m.hard} />
              <group position={[0, h * 0.55, 0]} rotation-x={-0.3}>
                <RB s={[w, h * 0.9, 0.012]} p={[0, 0, 0]} m={m.hard} rad={0.012} />
                {scr(w - 0.03, h * 0.9 - 0.03, [0, 0, 0.007])}
              </group>
            </group>
          )
        case 'printer':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
              <B s={[w * 0.7, 0.01, d * 0.4]} p={[0, h * 0.35, d / 2 + 0.1]} r={[0.2, 0, 0]} m={m.hard} />
              <B s={[w * 0.68, 0.004, 0.22]} p={[0, h + 0.05, -d * 0.2]} r={[-0.5, 0, 0]} m={m.soft} />
            </group>
          )
        case 'router':
          return (
            <group>
              {[-0.2, 0, 0.2].map((dx, i) => <RB key={i} s={[w * 0.9, h, w * 0.9]} p={[dx * (i === 1 ? 0 : 1), h / 2, i === 1 ? 0 : -0.1]} m={m.hard} rad={0.03} />)}
            </group>
          )
        case 'hub':
          return (
            <group>
              <Cy a={[d / 2, d / 2, w * 0.6, 32]} p={[0, d / 2, -d * 0.1]} r={[0, 0, Math.PI / 2]} m={m.soft} />
              <group position={[0, h * 0.58, d * 0.1]} rotation-x={-0.25}>
                <B s={[w, h * 0.7, 0.012]} p={[0, 0, 0]} m={fixed.spaceBlack} />
                {scr(w - 0.02, h * 0.7 - 0.02, [0, 0, 0.007])}
              </group>
            </group>
          )
        case 'speaker':
        case 'kidspeaker':
          return shape === 'kidspeaker' ? (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
              <B s={[w * 0.6, h * 0.45, 0.004]} p={[0, h * 0.5, d / 2 + 0.001]} m={fixed.spaceBlack} />
              {[-1, 1].map((sx) => <Cy key={sx} a={[0.014, 0.014, 0.02, 16]} p={[sx * w * 0.38, h + 0.008, 0]} m={m.accent} />)}
            </group>
          ) : (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.soft} rad={w / 2.4} />
              <Cy a={[w / 2 - 0.012, w / 2 - 0.012, 0.004, 32]} p={[0, h + 0.001, 0]} m={fixed.matteBlack} />
            </group>
          )
        case 'headphones':
          return (
            <group>
              <Cy a={[0.04, 0.05, 0.012, 24]} p={[0, 0.006, 0]} m={fixed.spaceBlack} />
              <Cy a={[0.008, 0.008, h * 0.8, 8]} p={[0, h * 0.4, 0]} m={fixed.chrome} />
              <Tor a={[w * 0.4, 0.014, 10, 32, Math.PI]} p={[0, h * 0.72, 0]} m={m.hard} />
              {[-1, 1].map((sx) => <RB key={sx} s={[0.035, 0.09, 0.075]} p={[sx * w * 0.4, h * 0.68, 0]} m={m.soft} rad={0.03} />)}
            </group>
          )
        case 'camera':
          return (
            <group>
              <Cy a={[w / 2, w / 2, 0.012, 24]} p={[0, 0.006, 0]} m={m.hard} />
              <Cy a={[0.012, 0.012, h * 0.4, 12]} p={[0, h * 0.25, 0]} m={m.hard} />
              <RB s={[w, w, w * 0.9]} p={[0, h * 0.7, 0]} m={m.hard} rad={w / 2.2} />
              <Cy a={[0.014, 0.014, 0.006, 16]} p={[0, h * 0.7, w * 0.45]} r={[Math.PI / 2, 0, 0]} m={fixed.spaceBlack} />
            </group>
          )
        case 'vr':
          return (
            <group position={[0, h * 0.45, 0]}>
              <RB s={[w * 0.9, h * 0.75, 0.11]} p={[0, 0, 0.04]} m={m.hard} rad={0.04} />
              <Tor a={[w * 0.45, 0.012, 8, 32]} p={[0, 0, -0.04]} r={[Math.PI / 2, 0, 0]} m={fixed.spaceBlack} />
            </group>
          )
        case 'robotvac':
          return (
            <group>
              <Cy a={[w / 2, w / 2, h * 0.9, 40]} p={[0, h * 0.45, 0]} m={m.hard} />
              <Cy a={[0.04, 0.04, 0.02, 24]} p={[0, h, -0.04]} m={fixed.chrome} />
              <B s={[w * 0.5, h * 0.4, 0.004]} p={[0, h * 0.4, w / 2 - 0.01]} m={fixed.shadow} c={false} />
              <B s={[0.38, 0.5, 0.3]} p={[0.32, 0.25, -0.35]} m={m.hard} />
            </group>
          )
        case 'fan':
          return (
            <group>
              <Cy a={[w / 2.2, w / 2, 0.04, 32]} p={[0, 0.02, 0]} m={m.hard} />
              <RB s={[w * 0.55, h * 0.55, w * 0.55]} p={[0, h * 0.3, 0]} m={m.hard} rad={w * 0.2} />
              <group position={[0, h * 0.78, 0]}>
                <Tor a={[w * 0.32, 0.03, 10, 40]} p={[0, 0, 0]} r={[0, 0, 0]} m={m.hard} />
              </group>
            </group>
          )
        case 'karaoke':
          return (
            <group>
              <Cy a={[0.012, 0.012, h * 0.9, 8]} p={[0, h * 0.45, 0]} m={fixed.chrome} />
              {[0, 1, 2].map((i) => {
                const a = (i / 3) * Math.PI * 2
                return <B key={i} s={[0.012, 0.012, 0.3]} p={[Math.sin(a) * 0.13, 0.04, Math.cos(a) * 0.13]} r={[0.3, a, 0]} m={fixed.chrome} />
              })}
              <Cy a={[0.025, 0.015, 0.16, 16]} p={[0, h * 0.95, 0.04]} r={[0.6, 0, 0]} m={m.hard} />
              <Sph r={0.03} p={[0, h * 0.99, 0.09]} m={fixed.chrome} />
              <RB s={[w * 0.7, 0.32, 0.25]} p={[w * 0.35, 0.16, -0.25]} m={m.hard} rad={0.05} />
              <Cy a={[0.08, 0.08, 0.01, 24]} p={[w * 0.35, 0.18, -0.12]} r={[Math.PI / 2, 0, 0]} m={m.glow} />
            </group>
          )
        case 'piano':
          return (
            <group>
              {[-1, 1].map((sx) => <B key={sx} s={[0.04, h * 0.85, 0.04]} p={[sx * w * 0.3, h * 0.42, 0]} r={[0, 0, sx * 0.35]} m={fixed.spaceBlack} />)}
              <RB s={[w, 0.1, d * 0.8]} p={[0, h * 0.82, 0]} m={m.hard} rad={0.02} />
              <B s={[w * 0.85, 0.02, d * 0.3]} p={[0, h * 0.87 + 0.005, d * 0.12]} m={m.paper} />
              {Array.from({ length: 24 }, (_, i) => (i % 7 === 2 || i % 7 === 6 ? null : <B key={i} s={[0.012, 0.012, d * 0.16]} p={[-w * 0.4 + i * (w * 0.8 / 24), h * 0.89, d * 0.06]} m={fixed.spaceBlack} />))}
            </group>
          )
        case 'robot':
          return (
            <group>
              <RB s={[w, h * 0.45, d]} p={[0, h * 0.28, 0]} m={m.hard} rad={0.03} />
              <RB s={[w * 0.8, h * 0.32, d * 0.85]} p={[0, h * 0.72, 0]} m={m.hard} rad={0.04} />
              {[-1, 1].map((sx) => <Sph key={sx} r={0.018} p={[sx * w * 0.18, h * 0.74, d * 0.42]} m={m.glow} />)}
              {[-1, 1].map((sx) => <Cy key={`w${sx}`} a={[0.04, 0.04, 0.03, 20]} p={[sx * (w / 2 + 0.01), 0.04, 0]} r={[0, 0, Math.PI / 2]} m={fixed.spaceBlack} />)}
            </group>
          )
        case 'nightlight':
          return (
            <group>
              <Cy a={[w / 2, w / 2, 0.03, 32]} p={[0, 0.015, 0]} m={m.hard} />
              <Sph r={w * 0.42} p={[0, h * 0.55, 0]} s={[1, 1.1, 1]} m={m.glow} />
            </group>
          )
        /* -------- kitchen appliances -------- */
        case 'microwave':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.015} />
              <B s={[w * 0.68, h * 0.8, 0.004]} p={[-w * 0.12, h / 2, d / 2 + 0.001]} m={fixed.spaceBlack} />
              <B s={[w * 0.18, h * 0.3, 0.004]} p={[w * 0.36, h * 0.65, d / 2 + 0.001]} m={fixed.spaceBlack} />
            </group>
          )
        case 'airfryer':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.05} />
              <RB s={[w * 0.8, h * 0.55, 0.02]} p={[0, h * 0.35, d / 2]} m={m.hard} rad={0.01} />
              <B s={[w * 0.3, 0.04, 0.05]} p={[0, h * 0.4, d / 2 + 0.03]} m={fixed.spaceBlack} />
              <B s={[w * 0.5, h * 0.12, 0.004]} p={[0, h * 0.86, d / 2 - 0.01]} r={[-0.4, 0, 0]} m={fixed.spaceBlack} />
            </group>
          )
        case 'toaster':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.06} />
              {[-1, 1].map((sx) => <B key={sx} s={[w * 0.32, 0.004, 0.03]} p={[sx * w * 0.2, h + 0.001, 0]} m={fixed.spaceBlack} />)}
              <B s={[0.02, 0.03, 0.04]} p={[w / 2 + 0.01, h * 0.6, 0]} m={fixed.chrome} />
            </group>
          )
        case 'kettle':
          return (
            <group>
              <Cy a={[w * 0.34, w * 0.34, 0.02, 32]} p={[0, 0.01, 0]} m={fixed.spaceBlack} />
              <Cy a={[w * 0.26, w * 0.32, h * 0.6, 32]} p={[0, 0.02 + h * 0.3, 0]} m={m.hard} />
              <Cy a={[0.006, 0.01, w * 0.55, 10]} p={[w * 0.36, h * 0.5, 0]} r={[0, 0, -1.1]} m={m.hard} />
              <Tor a={[h * 0.18, 0.012, 8, 20, Math.PI]} p={[-w * 0.3, h * 0.45, 0]} r={[0, 0, Math.PI / 2]} m={fixed.spaceBlack} />
              <Sph r={0.018} p={[0, h * 0.66, 0]} m={fixed.spaceBlack} />
            </group>
          )
        case 'blender':
          return (
            <group>
              <RB s={[w, h * 0.3, d]} p={[0, h * 0.15, 0]} m={m.hard} rad={0.03} />
              <Cy a={[w * 0.42, w * 0.3, h * 0.6, 4]} p={[0, h * 0.62, 0]} r={[0, Math.PI / 4, 0]} m={fixed.glass} c={false} />
              <Cy a={[w * 0.43, w * 0.43, 0.04, 4]} p={[0, h * 0.94, 0]} r={[0, Math.PI / 4, 0]} m={fixed.spaceBlack} />
              <Cy a={[0.02, 0.02, 0.006, 16]} p={[0, h * 0.15, d / 2 + 0.003]} r={[Math.PI / 2, 0, 0]} m={fixed.chrome} />
            </group>
          )
        case 'espresso':
        case 'coffeemaker':
          return (
            <group>
              <RB s={[w, h, d * 0.75]} p={[0, h / 2, -d * 0.12]} m={m.hard} rad={0.02} />
              <B s={[w * 0.9, 0.02, d * 0.35]} p={[0, 0.01, d * 0.3]} m={fixed.chrome} />
              {shape === 'espresso' ? (
                <>
                  <Cy a={[w * 0.18, w * 0.12, 0.14, 24]} p={[-w * 0.2, h + 0.07, -d * 0.2]} m={fixed.glass} c={false} />
                  <Cy a={[0.03, 0.03, 0.05, 16]} p={[0, h * 0.58, d * 0.3]} m={fixed.chrome} />
                  <B s={[0.1, 0.012, 0.012]} p={[0, h * 0.58, d * 0.38]} m={fixed.spaceBlack} />
                  <Cy a={[0.03, 0.025, 0.05, 16]} p={[0, 0.045, d * 0.3]} m={m.paper} />
                </>
              ) : (
                <>
                  <Cy a={[w * 0.32, w * 0.3, h * 0.35, 24]} p={[0, h * 0.2, d * 0.25]} m={fixed.glass} c={false} />
                  <Cy a={[w * 0.28, w * 0.28, h * 0.12, 24]} p={[0, h * 0.11, d * 0.25]} m={fixed.coffee} />
                </>
              )}
            </group>
          )
        case 'cooker':
          return (
            <group>
              <Cy a={[w / 2, w * 0.46, h * 0.75, 40]} p={[0, h * 0.375, 0]} m={m.hard} />
              <Cy a={[w * 0.46, w / 2, h * 0.18, 40]} p={[0, h * 0.84, 0]} m={fixed.spaceBlack} />
              <Cy a={[0.02, 0.02, 0.05, 12]} p={[0, h * 0.95, 0]} m={fixed.chrome} />
              <B s={[w * 0.4, h * 0.18, 0.004]} p={[0, h * 0.4, w / 2]} m={fixed.spaceBlack} />
            </group>
          )
        case 'mixer':
          return (
            <group>
              <RB s={[w, 0.04, d]} p={[0, 0.02, 0]} m={m.hard} rad={0.015} />
              <RB s={[w * 0.6, h * 0.75, d * 0.3]} p={[0, h * 0.4, -d * 0.32]} m={m.hard} rad={0.04} />
              <RB s={[w * 0.75, h * 0.32, d * 0.9]} p={[0, h * 0.84, 0]} m={m.hard} rad={0.06} />
              <Cy a={[w * 0.45, w * 0.32, h * 0.42, 24]} p={[0, h * 0.25, d * 0.1]} m={fixed.chrome} />
            </group>
          )
        case 'minifridge':
          return (
            <group>
              <RB s={[w, h, d]} p={[0, h / 2, 0]} m={color === '#222222' ? fixed.spaceBlack : m.hard} rad={0.03} />
              {color === '#222222' && <B s={[w - 0.08, h - 0.12, 0.005]} p={[0, h / 2, d / 2 + 0.002]} m={fixed.glass} c={false} />}
              <Cy a={[0.01, 0.01, h * 0.35, 8]} p={[w / 2 - 0.05, h * 0.6, d / 2 + 0.03]} m={fixed.chrome} />
            </group>
          )
        default:
          return <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.02} />
      }
    }
    default:
      return <RB s={[w, h, d]} p={[0, h / 2, 0]} m={m.hard} rad={0.04} />
  }
}

/** Undo the scene's Khronos-neutral tone mapping so photo pixels reach the screen with their real colour. */
const INV_NEUTRAL_GLSL = `
vec3 etudeInvNeutral(vec3 o) {
  const float start = 0.76;
  const float dd = 0.24;
  vec3 c = o;
  float np = max(o.r, max(o.g, o.b));
  if (np >= start) {
    float npc = min(np, 0.995);
    float peak = dd * dd / (1.0 - npc) - dd + start;
    c = o * (peak / max(np, 1e-4));
  }
  float m = min(c.r, min(c.g, c.b));
  float x = m >= 0.04 ? m + 0.04 : sqrt(max(m, 0.0) / 6.25);
  float off = m >= 0.04 ? 0.04 : x - 6.25 * x * x;
  return c + off;
}
`
function makePhotoMaterial(tex, shade = 1) {
  const m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })
  m.color.setScalar(shade)
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `${INV_NEUTRAL_GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = etudeInvNeutral(diffuseColor.rgb);')
  }
  m.customProgramCacheKey = () => 'etude-photo'
  return m
}
/**
 * The customer's exact product: their own photo cut-out, at the real size they typed, in its true colours (unlit, not tone-mapped,
 * so the room's lights never tint it). Owner, Dec 14 2026: "exactly the same size and colour as their picture… no glitches,
 * only pure smooth luxury feel". One clean card (no stacked slices to see from the side) that turns smoothly to face the
 * viewer, leaning back a little when you look from above, standing on a soft shadow the size of its real footprint.
 */
function PhotoModel({ url, size }) {
  const [w, h, d] = size
  const tex = useMemo(() => {
    const t = new THREE.TextureLoader().load(url)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    return t
  }, [url])
  const mat = useMemo(() => {
    const m = makePhotoMaterial(tex, 1)
    m.alphaTest = 0.04
    m.transparent = true
    m.depthWrite = true
    m.side = THREE.FrontSide
    m.fog = false // distance haze would dim the photo: its colours stay exact from any distance
    return m
  }, [tex])
  const depthMat = useMemo(() => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 }), [tex])
  useEffect(
    () => () => {
      tex.dispose()
      mat.dispose()
      depthMat.dispose()
    },
    [tex, mat, depthMat]
  )
  const card = useRef()
  const wp = useMemo(() => new THREE.Vector3(), [])
  const wq = useMemo(() => new THREE.Quaternion(), [])
  const eu = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), [])
  const first = useRef(true)
  useFrame(({ camera }, dt) => {
    const g = card.current
    if (!g?.parent) return
    g.parent.getWorldPosition(wp)
    g.parent.getWorldQuaternion(wq)
    eu.setFromQuaternion(wq)
    const dx = camera.position.x - wp.x
    const dz = camera.position.z - wp.z
    const flat = Math.hypot(dx, dz)
    let yaw = Math.atan2(dx, dz) - eu.y
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
    const elev = Math.atan2(camera.position.y - (wp.y + h / 2), flat)
    const lean = -Math.min(0.5, Math.max(0, elev - 0.35) * 0.6)
    if (first.current) {
      first.current = false
      g.rotation.set(lean, yaw, 0, 'YXZ')
      return
    }
    let dy = yaw - g.rotation.y
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    const k = 1 - Math.exp(-6 * Math.min(dt, 0.1)) // smooth, never snappy
    g.rotation.y += dy * k
    g.rotation.x += (lean - g.rotation.x) * k
  })
  return (
    <group>
      <group ref={card} rotation-order="YXZ">
        <mesh position={[0, h / 2, 0]} material={mat} castShadow customDepthMaterial={depthMat}>
          <planeGeometry args={[w, h]} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]} scale={[w * 0.56, Math.max(0.12, d) * 0.56, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.26} depthWrite={false} />
      </mesh>
    </group>
  )
}

function ExtraItem({ item, room }) {
  const { setHovered, onPick, registry, interactive, live, moveExtra } = useScene()
  const { camera, gl, controls } = useThree()
  const drag = useRef(null)
  const justDragged = useRef(false)
  const kind = placeKind(item.cat3d, item.shape)
  const draggable = interactive && moveExtra && kind !== 'hang' && kind !== 'wall'
  const ref = useRef()
  const inner = useRef()
  const ring = useRef()
  const born = useRef(performance.now())
  const [x, z] = item.pos
  const c = CAMERAS[room].center
  const rot = item.rot ?? Math.atan2(c[0] - x, c[2] - z)
  useLayoutEffect(() => {
    if (Date.now() - (item.addedAt || 0) < 4000) inner.current.scale.setScalar(0.001)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    registry.anchors.set(item.id, { obj: ref.current, anchor: new THREE.Vector3(0, item.size[1] + 0.2, 0), primary: true })
    return () => registry.anchors.delete(item.id)
  }, [item.id, item.size, registry])
  useFrame((_, dt) => {
    const g = inner.current
    if (g.scale.x < 0.999) g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, 1, 4.5, dt))
    if (ring.current) {
      const t = (performance.now() - born.current) / 1000
      ring.current.material.opacity = Math.max(0, 0.9 - t * 0.35)
      ring.current.scale.setScalar(1 + t * 0.5)
      ring.current.visible = ring.current.material.opacity > 0
    }
  })
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: live.accent.clone().multiplyScalar(2.5), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), [live])
  // drag to move: a floor-level plane under the piece, the orbit paused while you hold it
  useEffect(() => {
    if (!draggable) return
    const ray = new THREE.Raycaster()
    const hit = new THREE.Vector3()
    const ndc = new THREE.Vector2()
    const move = (e) => {
      const d = drag.current
      if (!d) return
      const r = gl.domElement.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      if (!ray.ray.intersectPlane(d.plane, hit)) return
      const nx = THREE.MathUtils.clamp(hit.x - d.off[0], -5.5, 5.5)
      const nz = THREE.MathUtils.clamp(hit.z - d.off[1], -5.5, 5.5)
      if (Math.abs(nx - ref.current.position.x) + Math.abs(nz - ref.current.position.z) > 0.002) d.moved = true
      ref.current.position.x = nx
      ref.current.position.z = nz
      document.body.style.cursor = 'grabbing'
    }
    const up = () => {
      const d = drag.current
      if (!d) return
      drag.current = null
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
      if (d.moved) {
        justDragged.current = true
        setTimeout(() => (justDragged.current = false), 50)
        moveExtra(item.id, ref.current.position.x, ref.current.position.z, d.rot)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [draggable, camera, gl, controls, moveExtra, item.id])
  return (
    <group
      ref={ref}
      userData={{ extraId: item.id }}
      position={[x, item.y || 0, z]}
      rotation-y={rot}
      onPointerDown={(e) => {
        if (!draggable || e.button > 0) return
        e.stopPropagation()
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(item.y || 0))
        const h = new THREE.Vector3()
        if (!e.ray.intersectPlane(plane, h)) return
        drag.current = { plane, off: [h.x - ref.current.position.x, h.z - ref.current.position.z], moved: false, rot }
        if (controls) controls.enabled = false
      }}
      onPointerOver={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered({ key: item.id, ids: [item.id] })
        document.body.style.cursor = draggable ? 'grab' : 'pointer'
      }}
      onPointerOut={() => {
        setHovered((h) => (h?.key === item.id ? null : h))
        document.body.style.cursor = ''
      }}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        if (justDragged.current) return
        onPick(item.id)
      }}
    >
      <group ref={inner}>
        {item.photo ? <PhotoModel url={item.photo} size={item.size} /> : <GenericModel cat={item.cat3d} color={item.color} size={item.size} shape={item.shape} finish={item.finish} />}
      </group>
      {placeKind(item.cat3d, item.shape) !== 'hang' && (
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} material={ringMat}>
        <ringGeometry args={[Math.max(item.size[0], item.size[2]) * 0.55, Math.max(item.size[0], item.size[2]) * 0.55 + (item.y ? 0.012 : 0.03), 64]} />
      </mesh>
      )}
    </group>
  )
}


/* ------------------------------------------------------------------------------------------------
 * NOTHING OVERLAPS (owner, Dec 18, 2026: "fix all errors related to getting jumbled inside each other — put the items so that
 * nothing overlaps anything"). Pieces used to land on a fixed list of floor spots that ignored the room's own furniture (a canopy
 * bed, the dresser, the arc lamp, an armchair) and each other. Now, after a piece is added, moved or the room's furniture changes,
 * the studio MEASURES the real 3D models on the floor (every room, style and variant — nothing hand-typed) and slides each new piece
 * to the nearest truly free spot, with a small walking gap. Things standing on a piece (diyas on the mandir) move with it.
 * ---------------------------------------------------------------------------------------------- */
const FREE = { x0: LEFT_X + 0.04, x1: 4.3, z0: WALL_Z + 0.04, z1: 1.25, cell: 0.04, gap: 0.06 }
/** A big rug is meant to lie under the furniture; a small mat (a prayer mat, a bath mat) needs clear floor like any piece. */
const isAreaRug = (e) => e.cat3d === 'rug' && e.size[0] * e.size[2] > 1.2
const kindOf = (e) => (e.tier === 'upload' ? 'floor' : placeKind(e.cat3d, e.shape))
/** Every piece standing on the floor, whatever it is (a dresser, a meditation cushion, a mandir), needs its own clear spot. */
export const needsFloorSpot = (e) => !(e.y > 0.02) && kindOf(e) !== 'hang' && !isAreaRug(e)
/** Decor standing on a table, dresser or mandir top must not sit inside a lamp or another piece on that top. */
export const needsTopSpot = (e) => e.y > 0.02 && kindOf(e) === 'surface'
export function footprintOf(e, room) {
  const c = CAMERAS[room]?.center || [0, 0, 0]
  const rot = e.rot ?? Math.atan2(c[0] - e.pos[0], c[2] - e.pos[1])
  const co = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot))
  return { w: e.size[0] * co + e.size[2] * sn, d: e.size[0] * sn + e.size[2] * co }
}
/** A floor grid of what is taken. `mark` adds a box (metres), `free` asks if a box is clear (constant time). */
export function floorGrid(gap = FREE.gap) {
  const nx = Math.ceil((FREE.x1 - FREE.x0) / FREE.cell), nz = Math.ceil((FREE.z1 - FREE.z0) / FREE.cell)
  const occ = new Uint8Array(nx * nz)
  let sat = null
  const ix = (x) => Math.max(0, Math.min(nx, Math.floor((x - FREE.x0) / FREE.cell)))
  const iz = (z) => Math.max(0, Math.min(nz, Math.floor((z - FREE.z0) / FREE.cell)))
  const mark = (x0, x1, z0, z1) => {
    const a = ix(x0), b = ix(x1 + FREE.cell * 0.999), c = iz(z0), d = iz(z1 + FREE.cell * 0.999)
    for (let j = c; j < d; j++) occ.fill(1, j * nx + a, j * nx + b)
    sat = null
  }
  const build = () => {
    sat = new Uint32Array((nx + 1) * (nz + 1))
    for (let j = 0; j < nz; j++) {
      let row = 0
      for (let i = 0; i < nx; i++) {
        row += occ[j * nx + i]
        sat[(j + 1) * (nx + 1) + i + 1] = sat[j * (nx + 1) + i + 1] + row
      }
    }
  }
  const span = (x0, x1, z0, z1) => [ix(x0), ix(x1 + FREE.cell * 0.999), iz(z0), iz(z1 + FREE.cell * 0.999)]
  const taken = (x0, x1, z0, z1) => {
    if (!sat) build()
    const [a, b, c, d] = span(x0, x1, z0, z1)
    return sat[d * (nx + 1) + b] - sat[c * (nx + 1) + b] - sat[d * (nx + 1) + a] + sat[c * (nx + 1) + a]
  }
  /** every cell of the box is taken (used for "is there a table top under this?") */
  const full = (x0, x1, z0, z1) => {
    const [a, b, c, d] = span(x0, x1, z0, z1)
    return (b - a) * (d - c) > 0 && taken(x0, x1, z0, z1) === (b - a) * (d - c)
  }
  const free = (x, z, w, d) => {
    if (x - w / 2 < FREE.x0 - 1e-6 || x + w / 2 > FREE.x1 || z - d / 2 < FREE.z0 - 1e-6 || z + d / 2 > FREE.z1) return false
    return taken(x - w / 2 - gap, x + w / 2 + gap, z - d / 2 - gap, z + d / 2 + gap) === 0
  }
  return { mark, free, taken, full }
}
/** The nearest free spot to (px, pz) for a w × d piece; `along` keeps a wall piece on its wall ('x' = slide along x only). */
export function nearestFree(grid, w, d, px, pz, along) {
  if (grid.free(px, pz, w, d)) return [px, pz]
  let best = null
  const step = 0.05
  const tryAt = (x, z) => {
    if (!grid.free(x, z, w, d)) return
    const dist = Math.hypot(x - px, z - pz) + (z + d / 2 > 0.95 ? 0.6 : 0) // keep the front of the room open when there's a choice
    if (!best || dist < best[2]) best = [x, z, dist]
  }
  if (along === 'x') for (let x = FREE.x0 + w / 2; x <= FREE.x1 - w / 2; x += step) tryAt(x, pz)
  else if (along === 'z') for (let z = FREE.z0 + d / 2; z <= FREE.z1 - d / 2; z += step) tryAt(px, z)
  if (!best) for (let x = FREE.x0 + w / 2; x <= FREE.x1 - w / 2; x += step) for (let z = FREE.z0 + d / 2; z <= FREE.z1 - d / 2; z += step) tryAt(x, z)
  return best ? [Math.round(best[0] * 100) / 100, Math.round(best[1] * 100) / 100] : null
}
const _box = new THREE.Box3()
/** The boxes of every visible model in the room (its own furniture + the pieces added), each with the piece it belongs to. */
function sceneBoxes(scene) {
  const out = []
  for (const name of ['etude-base', 'etude-extras']) {
    const root = scene.getObjectByName(name)
    root?.traverseVisible((o) => {
      if (!o.isMesh) return
      let id = null
      for (let p = o; p && p !== root && !id; p = p.parent) id = p.userData?.extraId || null
      const m = o.material
      if (m && !Array.isArray(m) && m.transparent && m.opacity < 0.08) return
      _box.setFromObject(o)
      if (_box.isEmpty() || _box.max.y - _box.min.y > 2.6) return
      if (_box.max.x < LEFT_X + 0.16 || _box.max.z < WALL_Z + 0.16) return // trims, art and windows flat on a wall
      if (_box.max.x - _box.min.x > 6 || _box.max.z - _box.min.z > 6) return
      out.push({ id, x0: _box.min.x, x1: _box.max.x, y0: _box.min.y, y1: _box.max.y, z0: _box.min.z, z1: _box.max.z })
    })
  }
  return out
}
/** Everything on the floor, except the pieces in `skip`. */
function floorFromBoxes(boxes, skip) {
  const grid = floorGrid()
  for (const b of boxes) if (!(b.id && skip.has(b.id)) && b.y0 <= 0.5 && b.y1 >= 0.06) grid.mark(b.x0, b.x1, b.z0, b.z1)
  return grid
}
/** For a piece standing on a top at height y: what fills the space it would take (`room`), and where a top is (`top`). */
function topGrids(boxes, skip, y, h) {
  const room = floorGrid(0.015), top = floorGrid(0)
  for (const b of boxes) {
    if (b.id && skip.has(b.id)) continue
    if (b.y1 > y + 0.02 && b.y0 < y + Math.min(h, 0.45)) room.mark(b.x0, b.x1, b.z0, b.z1)
    else if (b.y1 >= y - 0.05 && b.y1 <= y + 0.02) top.mark(b.x0, b.x1, b.z0, b.z1)
  }
  return { room, top }
}
/** The nearest spot on the same top where a small piece stands clear of everything (null if there is none within reach). */
function nearestOnTop(g, w, d, px, pz) {
  const fits = (x, z) => g.room.free(x, z, w, d) && g.top.full(x - 0.03, x + 0.03, z - 0.03, z + 0.03)
  if (fits(px, pz)) return [px, pz]
  let best = null
  for (let dx = -0.6; dx <= 0.6001; dx += 0.03)
    for (let dz = -0.6; dz <= 0.6001; dz += 0.03) {
      const dist = Math.hypot(dx, dz)
      if ((!best || dist < best[2]) && fits(px + dx, pz + dz)) best = [px + dx, pz + dz, dist]
    }
  return best ? [Math.round(best[0] * 1000) / 1000, Math.round(best[1] * 1000) / 1000] : null
}
/** The real outline of a piece as drawn (its 3D model can be wider than its listed size), relative to where it stands. */
function extentOf(boxes, e, room, band) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const b of boxes)
    if (b.id === e.id && (!band || band(b))) {
      x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1)
    }
  const f = footprintOf(e, room)
  if (x0 === Infinity) return { x0: -f.w / 2, x1: f.w / 2, z0: -f.d / 2, z1: f.d / 2 }
  // never smaller than its listed size (a model still loading draws a placeholder)
  return { x0: Math.min(x0 - e.pos[0], -f.w / 2), x1: Math.max(x1 - e.pos[0], f.w / 2), z0: Math.min(z0 - e.pos[1], -f.d / 2), z1: Math.max(z1 - e.pos[1], f.d / 2) }
}
const onFloorBand = (b) => b.y0 <= 0.5 && b.y1 >= 0.06
/** The yaw a piece is drawn with; kept fixed once it is settled, so moving it never turns it into its neighbours. */
const yawOf = (e, room) => {
  const c = CAMERAS[room]?.center || [0, 0, 0]
  return e.rot ?? Math.atan2(c[0] - e.pos[0], c[2] - e.pos[1])
}
/** Where each piece in `todo` should stand so nothing overlaps; returns { id: { pos } } plus riders that move with them.
 * A piece with no clear floor left anywhere in the room gets { away: true }: it is kept out rather than jammed into something. */
export function settleSpots(grid, room, extras, todo, boxes = []) {
  const out = {}
  for (const e of [...todo].sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))) {
    const x = extentOf(boxes, e, room, onFloorBand)
    const w = x.x1 - x.x0, d = x.z1 - x.z0, cx = (x.x0 + x.x1) / 2, cz = (x.z0 + x.z1) / 2
    const kind = kindOf(e)
    const rot = yawOf(e, room)
    const along = kind === 'wall' ? (Math.abs(Math.sin(rot)) > 0.7 ? 'z' : 'x') : null
    const c = nearestFree(grid, w, d, e.pos[0] + cx, e.pos[1] + cz, along)
    if (!c) {
      out[e.id] = { away: true }
      continue
    }
    const at = [Math.round((c[0] - cx) * 1000) / 1000, Math.round((c[1] - cz) * 1000) / 1000]
    grid.mark(c[0] - w / 2, c[0] + w / 2, c[1] - d / 2, c[1] + d / 2)
    out[e.id] = { settled: true, rot }
    if (Math.abs(at[0] - e.pos[0]) > 0.005 || Math.abs(at[1] - e.pos[1]) > 0.005) {
      out[e.id].pos = at
      const dx = at[0] - e.pos[0], dz = at[1] - e.pos[1]
      // riders keep standing on it; they are checked on their new top in the next pass
      for (const r of extras)
        if (r.y > 0.02 && !out[r.id] && r.pos[0] >= e.pos[0] + x.x0 - 0.02 && r.pos[0] <= e.pos[0] + x.x1 + 0.02 && r.pos[1] >= e.pos[1] + x.z0 - 0.02 && r.pos[1] <= e.pos[1] + x.z1 + 0.02)
          out[r.id] = { pos: [r.pos[0] + dx, r.pos[1] + dz], settled: false }
    }
  }
  return out
}
/** Pieces that are themselves a top to style (a mandir console, a side table, a desk Louis or the member added). */
const TOP_CATS = new Set(['table', 'sidetable', 'desk', 'cabinet', 'nightstand', 'console'])
const extraTops = (extras) =>
  extras.filter((e) => !(e.y > 0.02) && TOP_CATS.has(e.cat3d) && e.size[1] >= 0.3 && e.size[1] <= 1.2).map((e) => ({ x: e.pos[0], z: e.pos[1], y: e.size[1] }))
/** Decor on tops: each one slides to the nearest clear place on its own top; if that top is full (a bonsai beside a nightstand
 * lamp), it moves to the nearest other top in the room that has room for it. Never off a top, never into a lamp or another piece. */
export function settleTops(boxes, room, todo, spots = []) {
  const out = {}
  const skip = new Set(todo.map((e) => e.id))
  const placed = []
  const gridsAt = (y, h) => {
    const g = topGrids(boxes, skip, y, h)
    for (const p of placed) if (p.y1 > y + 0.02 && p.y0 < y + Math.min(h, 0.45)) g.room.mark(p.x0, p.x1, p.z0, p.z1)
    return g
  }
  for (const e of [...todo].sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))) {
    const x = extentOf(boxes, e, room, (b) => b.y0 >= e.y - 0.03)
    const f = { w: x.x1 - x.x0, d: x.z1 - x.z0 }
    let y = e.y
    let at = nearestOnTop(gridsAt(e.y, e.size[1]), f.w, f.d, e.pos[0], e.pos[1])
    if (!at)
      for (const sp of [...spots].sort((a, b) => Math.hypot(a.x - e.pos[0], a.z - e.pos[1]) - Math.hypot(b.x - e.pos[0], b.z - e.pos[1]))) {
        if (Math.hypot(sp.x - e.pos[0], sp.z - e.pos[1]) < 0.3 && Math.abs(sp.y - e.y) < 0.03) continue // the top it is already on
        at = nearestOnTop(gridsAt(sp.y, e.size[1]), f.w, f.d, sp.x, sp.z)
        if (at) {
          y = sp.y
          break
        }
      }
    if (!at) {
      out[e.id] = { away: true }
      continue
    }
    const pos = at
    placed.push({ x0: pos[0] - f.w / 2, x1: pos[0] + f.w / 2, z0: pos[1] - f.d / 2, z1: pos[1] + f.d / 2, y0: y, y1: y + e.size[1] })
    out[e.id] = { settled: true }
    if (at && (Math.abs(at[0] - e.pos[0]) > 0.003 || Math.abs(at[1] - e.pos[1]) > 0.003 || y !== e.y)) Object.assign(out[e.id], { pos: at, y })
  }
  return out
}
function OverlapGuard({ room, extras, base, settle, spots }) {
  const scene = useThree((s) => s.scene)
  // decor standing on something (a vase on an added coffee table) is not "on the floor": it never blocks a floor spot
  const ridersOf = (list) => list.filter((e) => e.y > 0.02).map((e) => e.id)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    // test hook: for every piece on the floor or on a top, how much of its real outline is covered by anything else (0 = nothing
    // overlaps) and, for decor, whether a top is really under it
    window.__overlapReport = () => {
      const boxes = sceneBoxes(scene)
      const riders = ridersOf(extras)
      return extras.filter((e) => needsFloorSpot(e) || needsTopSpot(e)).map((e) => {
        if (needsFloorSpot(e)) {
          const g = floorFromBoxes(boxes, new Set([e.id, ...riders]))
          const cells = boxes.filter((b) => b.id === e.id && onFloorBand(b)).reduce((n, b) => n + g.taken(b.x0 + 0.02, b.x1 - 0.02, b.z0 + 0.02, b.z1 - 0.02), 0)
          return { name: e.name, on: 'floor', cells, settled: !!e.settled, pos: e.pos }
        }
        const f = footprintOf(e, room)
        const box = [e.pos[0] - f.w / 2 + 0.02, e.pos[0] + f.w / 2 - 0.02, e.pos[1] - f.d / 2 + 0.02, e.pos[1] + f.d / 2 - 0.02]
        const g = topGrids(boxes, new Set([e.id]), e.y, e.size[1])
        return { name: e.name, on: 'top', cells: g.room.taken(...box), onTop: g.top.full(e.pos[0] - 0.03, e.pos[0] + 0.03, e.pos[1] - 0.03, e.pos[1] + 0.03), settled: !!e.settled, pos: e.pos, y: e.y }
      })
    }
    window.__boxesNear = (x, z, r = 0.3) => sceneBoxes(scene).filter((b) => b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r).map((b) => [b.id, ...[b.x0, b.x1, b.y0, b.y1, b.z0, b.z1].map((v) => Math.round(v * 100) / 100)])
  }, [extras, room, scene])
  const latest = useRef({ extras, spots, settle, room })
  latest.current = { extras, spots, settle, room }
  const measure = useCallback(
    (floorIds, topIds) => {
      const { extras: list, spots: sp, settle: done, room: r } = latest.current
      const floor = list.filter((e) => floorIds.has(e.id))
      const tops = list.filter((e) => topIds.has(e.id))
      const boxes = sceneBoxes(scene)
      if (floor.length) done(r, settleSpots(floorFromBoxes(boxes, new Set([...floor.map((e) => e.id), ...ridersOf(list)])), r, list, floor, boxes))
      else if (tops.length) done(r, settleTops(boxes, r, tops, [...(sp || []), ...extraTops(list)]))
    },
    [scene]
  )
  const last = useRef({ room: null, base: null })
  const recheck = useRef(null)
  useEffect(() => () => clearTimeout(recheck.current), [])
  useEffect(() => {
    const changed = last.current.room === room && last.current.base !== null && last.current.base !== base
    last.current = { room, base }
    // a model can finish loading after it was measured (bigger than its placeholder), and the room's own furniture can change
    // (a canopy bed is bigger): once the room has been quiet for a moment, look at everything again — floor, then tops
    clearTimeout(recheck.current)
    recheck.current = setTimeout(() => {
      measure(new Set(latest.current.extras.filter(needsFloorSpot).map((e) => e.id)), new Set())
      recheck.current = setTimeout(() => measure(new Set(), new Set(latest.current.extras.filter(needsTopSpot).map((e) => e.id))), 900)
    }, 2500)
    // floor pieces first (things on them move with them), then the decor on tops
    const floor = extras.filter((e) => needsFloorSpot(e) && (!e.settled || changed))
    const tops = floor.length ? [] : extras.filter((e) => needsTopSpot(e) && (!e.settled || changed))
    if (!floor.length && !tops.length) return
    // wait for the new models to be drawn, then measure
    const t = setTimeout(() => measure(new Set(floor.map((e) => e.id)), new Set(tops.map((e) => e.id))), changed ? 900 : 300)
    return () => clearTimeout(t)
  }, [room, extras, base, measure])
  return null
}

function Extras({ items, room }) {
  return items.map((it) => <ExtraItem key={it.id} item={it} room={room} />)
}

/* ---------- lighting rig: lerps smoothly between styles ---------- */

function LightRig({ style, cove, shelf }) {
  const { live } = useScene()
  const scene = useThree((s) => s.scene)
  const ambient = useRef()
  const hemi = useRef()
  const key = useRef()
  const fill = useRef()
  const bounce = useRef([])
  const target = useMemo(() => new THREE.Object3D(), [])
  const goal = useMemo(() => ({ a: new THREE.Color(), a2: new THREE.Color(), bg: new THREE.Color(), key: new THREE.Color(), white: new THREE.Color('#ffffff') }), [])
  const sc = style.scene

  useEffect(() => {
    scene.background = live.bg
    scene.fog = new THREE.Fog(live.bg, 8, 17)
    target.position.set(0.5, 0, -1.4)
    scene.add(target)
    return () => scene.remove(target)
  }, [scene, live, target])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3)
    goal.a.set(sc.accent)
    goal.a2.set(sc.accent2)
    goal.bg.set(sc.bg)
    goal.key.set(sc.keyColor)
    live.accent.lerp(goal.a, k)
    live.accent2.lerp(goal.a2, k)
    live.bg.lerp(goal.bg, k)
    live.power += (sc.ledPower - live.power) * k
    live.lampI += (sc.lampI - live.lampI) * k
    live.lampCone += ((sc.ledPower < 0.8 ? 0.025 : 0.06) - live.lampCone) * k
    live.ledMat.color.copy(live.accent).multiplyScalar(4.5 * live.power)
    live.ledMat2.color.copy(live.accent2).multiplyScalar(4.5 * live.power)
    live.halo.copy(live.accent).multiplyScalar(1.3 * live.power)
    live.halo2.copy(live.accent2).multiplyScalar(1.3 * live.power)
    if (ambient.current) {
      ambient.current.intensity += (sc.ambient - ambient.current.intensity) * k
      ambient.current.color.copy(live.accent).lerp(goal.white, 0.75)
    }
    if (hemi.current) {
      hemi.current.intensity += (sc.hemi - hemi.current.intensity) * k
      hemi.current.color.copy(live.accent).lerp(goal.white, 0.6)
    }
    if (key.current) {
      key.current.intensity += (sc.key - key.current.intensity) * k
      key.current.color.lerp(goal.key, k)
    }
    if (fill.current) fill.current.intensity += ((sc.ledPower < 0.8 ? 0.55 : 0.18) - fill.current.intensity) * k
    const on = [cove ? 2.6 : 0, 1.0, shelf ? 1.2 : 0]
    bounce.current.forEach((l, i) => {
      if (!l) return
      l.color.copy(i === 1 ? live.accent2 : live.accent)
      l.intensity += (on[i] * live.power - l.intensity) * k
    })
  })

  return (
    <>
      <ambientLight ref={ambient} intensity={sc.ambient} />
      <hemisphereLight ref={hemi} groundColor="#1a1612" intensity={sc.hemi} />
      <directionalLight
        ref={key}
        position={[-5.5, 6, 3.5]}
        target={target}
        intensity={sc.key}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-5.5}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      <directionalLight ref={fill} position={[5, 3, 4]} intensity={0.3} color="#f1ece4" />
      <pointLight ref={(r) => (bounce.current[0] = r)} position={[0.6, 2.55, WALL_Z + 0.35]} distance={5} decay={2} intensity={0} />
      <pointLight ref={(r) => (bounce.current[1] = r)} position={[0, 0.35, WALL_Z + 0.35]} distance={2.4} decay={2} intensity={0} />
      <pointLight ref={(r) => (bounce.current[2] = r)} position={[LEFT_X + 0.45, 1.3, -1.75]} distance={2.6} decay={2} intensity={0} />
    </>
  )
}

/* ---------- camera rig: presets, background orbit, cinematic ---------- */

function CameraRig({ room, preset, nonce, orbit, wide }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const anim = useRef({ active: true, pos: new THREE.Vector3(), tgt: new THREE.Vector3(), t: 0 })
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() }), [])

  useEffect(() => camera.layers.enable(1), [camera])

  // NB: declared before the preset effect so a preset change in the same commit wins.
  const prevOrbit = useRef(orbit)
  useEffect(() => {
    if (controls) controls.enabled = !orbit
    if (prevOrbit.current && !orbit) anim.current.active = false // leaving showcase: stay put
    prevOrbit.current = orbit
  }, [orbit, controls])

  const prevRoom = useRef(room)
  useEffect(() => {
    const p = CAMERAS[room][preset]
    anim.current.pos.set(...p.pos)
    anim.current.tgt.set(...p.tgt)
    anim.current.active = true
    // New room: start just behind the final view (under the veil) and glide in, never across the old room's walls.
    if (prevRoom.current !== room && controls && !orbit) {
      tmp.pos.set(...p.pos).sub(anim.current.tgt).multiplyScalar(1.12).add(anim.current.tgt)
      tmp.pos.y += 0.25
      camera.position.copy(tmp.pos)
      controls.target.copy(anim.current.tgt)
      controls.update()
    }
    prevRoom.current = room
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, preset, nonce])

  useEffect(() => {
    if (!controls) return
    const stop = () => (anim.current.active = false)
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  // THE OPENING FILM NEVER GRAZES A PIECE (owner, Dec 23 2026: "glitches in the starting video"): while the camera circles the
  // room, small pieces it passes too close to (a floor lamp's shade, a plant) are hidden instead of filling the frame as a blur.
  const scene = useThree((s) => s.scene)
  const near = useRef({ n: 0, hidden: new Set(), v: new THREE.Vector3(), sph: new THREE.Sphere() })
  useEffect(() => {
    if (orbit) return
    for (const o of near.current.hidden) o.visible = true
    near.current.hidden.clear()
  }, [orbit])
  useFrame(() => {
    if (!orbit) return
    const nr = near.current
    if (nr.n++ % 6) return
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      nr.sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld)
      if (nr.sph.radius > 1.1) return // walls, floors, big pieces stay
      const gap = nr.sph.center.distanceTo(camera.position) - nr.sph.radius
      if (gap < 0.7 && (o.visible || nr.hidden.has(o))) { o.visible = false; nr.hidden.add(o) }
      else if (gap > 0.95 && nr.hidden.has(o)) { o.visible = true; nr.hidden.delete(o) }
    })
  })

  useFrame((_, dt) => {
    if (!controls) return
    const a = anim.current
    const d = Math.min(dt, 0.1)
    if (orbit) {
      a.t += d
      const c = CAMERAS[room].center
      const ang = Math.sin(a.t * 0.09) * 0.85 + 0.3
      const r = (wide ? 6.0 : 4.8) + Math.sin(a.t * 0.07) * 0.5
      const y = (wide ? 2.4 : 1.8) + Math.sin(a.t * 0.13) * 0.4
      tmp.tgt.set(c[0], c[1], c[2])
      tmp.pos.set(c[0] + Math.sin(ang) * r, y, c[2] + Math.cos(ang) * r)
      const k = 1 - Math.exp(-d * 1.1)
      camera.position.lerp(tmp.pos, k)
      controls.target.lerp(tmp.tgt, k)
      controls.update()
      return
    }
    if (!a.active) return
    const k = 1 - Math.exp(-d * 2.4)
    camera.position.lerp(a.pos, k)
    controls.target.lerp(a.tgt, k)
    controls.update()
    if (camera.position.distanceTo(a.pos) < 0.004 && controls.target.distanceTo(a.tgt) < 0.004) a.active = false
  })
  return null
}

/* ---------- scene composition ---------- */

/** LED STRIPS (owner, Dec 10, 2026: "make it more colourful with LED lights"). Glowing strips that bloom, plus coloured light
 *  that washes the walls. 'rainbow' slowly cycles every segment through the spectrum, like a real addressable RGB strip. */
function LedStrips({ led }) {
  const segs = useMemo(() => {
    const out = []
    const run = (from, to, y, z, axis, off, place) => {
      const n = Math.max(1, Math.round(Math.abs(to - from) / 0.45))
      const step = (to - from) / n
      for (let i = 0; i < n; i++) {
        const c = from + step * (i + 0.5)
        out.push({ place, k: out.length, pos: axis === 'x' ? [c, y, z + off] : [z + off, y, c], size: axis === 'x' ? [Math.abs(step) * 0.98, 0.022, 0.02] : [0.02, 0.022, Math.abs(step) * 0.98] })
      }
    }
    if (led.places.includes('ceiling')) { run(LEFT_X, 6.5, WALL_H - 0.07, WALL_Z, 'x', 0.03, 'ceiling'); run(WALL_Z, 4.5, WALL_H - 0.07, LEFT_X, 'z', 0.03, 'ceiling') }
    if (led.places.includes('floor')) { run(LEFT_X, 6.5, 0.135, WALL_Z, 'x', 0.03, 'floor'); run(WALL_Z, 4.5, 0.135, LEFT_X, 'z', 0.03, 'floor') }
    if (led.places.includes('feature')) {
      // a glowing halo frame on the back wall, behind the room's main piece
      const x0 = -0.7, x1 = 1.35, y0 = 0.95, y1 = 2.35
      run(x0, x1, y1, WALL_Z, 'x', 0.02, 'feature')
      for (const x of [x0, x1]) {
        const n = 4
        for (let i = 0; i < n; i++) out.push({ place: 'feature', k: out.length, pos: [x, y0 + ((y1 - y0) / n) * (i + 0.5), WALL_Z + 0.02], size: [0.022, ((y1 - y0) / n) * 0.98, 0.02] })
      }
    }
    return out
  }, [led.places])
  const rainbow = led.color === 'rainbow'
  const mats = useMemo(() => segs.map(() => new THREE.MeshBasicMaterial({ toneMapped: false })), [segs])
  const lights = useRef([])
  const base = useMemo(() => new THREE.Color(rainbow ? '#ffffff' : led.color), [led.color, rainbow])
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    mats.forEach((m, i) => {
      if (rainbow) m.color.setHSL((t * 0.06 + i * 0.035) % 1, 1, 0.55).multiplyScalar(3.2 * led.power)
      else m.color.copy(base).multiplyScalar(3.2 * led.power)
    })
    lights.current.forEach((l, i) => {
      if (!l) return
      if (rainbow) l.color.setHSL((t * 0.06 + i * 0.33) % 1, 1, 0.55)
      else l.color.copy(base)
    })
  })
  const wash = [
    led.places.includes('ceiling') && [0.8, WALL_H - 0.35, WALL_Z + 0.5],
    led.places.includes('floor') && [0.8, 0.35, WALL_Z + 0.6],
    led.places.includes('feature') && [0.8, 1.65, WALL_Z + 0.45],
    (led.places.includes('ceiling') || led.places.includes('floor')) && [LEFT_X + 0.5, 1.5, 0.6],
  ].filter(Boolean)
  return (
    <group>
      {segs.map((s, i) => (
        <mesh key={s.k} position={s.pos} material={mats[i]}>
          <boxGeometry args={s.size} />
        </mesh>
      ))}
      {wash.map((p, i) => (
        <pointLight key={i} ref={(el) => (lights.current[i] = el)} position={p} intensity={2.4 * led.power} distance={5.5} decay={1.6} />
      ))}
    </group>
  )
}

export function Scene({ cfg, stage, preset, nonce, showcase, setHovered, onPick, registry, moveExtra, settleExtras = null, lite = false, film = false, penthouse = false }) {
  const style = STYLE_BY_ID[cfg.style]
  const mats = useStyleMaterials(style)
  const fixed = useFixedMaterials()
  useEffect(() => {
    mats.wall.color.set(cfg.wallColor || style.scene.wall)
  }, [mats, cfg.wallColor, style])
  const { camera, gl } = useThree()
  useEffect(() => {
    if (!import.meta.env.DEV) return
    window.__extraScreen = (id) => {
      const o = registry.anchors.get(id)?.obj
      if (!o) return null
      const v = new THREE.Vector3()
      o.getWorldPosition(v)
      v.y += 0.3
      v.project(camera)
      const r = gl.domElement.getBoundingClientRect()
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height, o.position.x, o.position.z]
    }
  }, [camera, gl, registry])
  const live = useMemo(() => {
    const a = new THREE.Color(style.scene.accent)
    const a2 = new THREE.Color(style.scene.accent2)
    return {
      accent: a,
      accent2: a2,
      halo: a.clone(),
      halo2: a2.clone(),
      bg: new THREE.Color(style.scene.bg),
      power: style.scene.ledPower,
      lampI: style.scene.lampI,
      lampCone: 0.06,
      ledMat: new THREE.MeshBasicMaterial({ color: a.clone().multiplyScalar(4), toneMapped: false }),
      ledMat2: new THREE.MeshBasicMaterial({ color: a2.clone().multiplyScalar(4), toneMapped: false }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const interactive = stage === 'studio' && !showcase
  const rc = cfg[cfg.room]
  // the room's own furniture as a key: when it changes (a bigger bed, a new variant), pieces are checked for overlaps again
  // eslint-disable-next-line no-unused-vars
  const baseKey = useMemo(() => { const { extras, ...rest } = rc || {}; return JSON.stringify(rest) }, [rc])
  const topSpots = useMemo(() => surfaceSpots(cfg.room, rc || {}), [cfg.room, baseKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useMemo(
    () => ({ mats, fixed, live, style, room: cfg.room, rc, setHovered, onPick, registry, interactive, moveExtra: interactive ? moveExtra : null, pick: (slot, v) => resolvePick(cfg.room, style.id, rc, slot, v) }),
    [mats, fixed, live, style, cfg.room, rc, setHovered, onPick, registry, interactive, moveExtra]
  )
  const isOffice = cfg.room === 'office'
  // soft floor shadows are baked for a moment after the room changes, not re-rendered on every one of 60 frames a second
  const shadowKey = useMemo(() => `${cfg.room}|${cfg.style}|${JSON.stringify(rc)}`, [cfg.room, cfg.style, rc])
  return (
    <SceneCtx.Provider value={ctx}>
      <LightRig style={style} cove={rc.cove} shelf={isOffice && rc.bookshelf} />
      {/* film mode (scripts/film): the camera is driven frame by frame from outside, for 4K ad clips */}
      {!film && <CameraRig room={cfg.room} preset={preset} nonce={nonce} orbit={stage !== 'studio' || showcase} wide={stage !== 'studio'} />}
      {!film && <LabelProjector registry={registry} />}
      {!film && <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        minDistance={0.9}
        maxDistance={9.5}
        minPolarAngle={0.05}
        maxPolarAngle={Math.PI / 2 - 0.06}
        minAzimuthAngle={-1.2}
        maxAzimuthAngle={1.3}
        rotateSpeed={0.6}
        zoomSpeed={0.8}
        enablePan={false}
      />}
      <Environment key={style.id} resolution={128} environmentIntensity={style.scene.env}>
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color={style.scene.window} position={[-5, 2, 1]} rotation-y={Math.PI / 2} scale={[3, 2.5, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#fff4e6" position={[5, 2, 2]} rotation-y={-Math.PI / 2} scale={[4, 2, 1]} />
        <Lightformer form="rect" intensity={0.5} color={style.scene.accent} position={[0, 1.4, -5]} scale={[6, 1.5, 1]} />
      </Environment>

      {cfg.room !== 'patio' && cfg.room !== 'balcony' && <RoomShell cove={rc.cove} glass={penthouse} />}
      <group name="etude-base">
        {isOffice && <Office o={rc} />}
        {cfg.room === 'bedroom' && <Bedroom b={rc} />}
        {cfg.room === 'living' && <Living l={rc} />}
        {cfg.room === 'kitchen' && <Kitchen k={rc} />}
        {cfg.room === 'kids' && <KidsRoom c={rc} />}
        {cfg.room === 'patio' && <Patio p={rc} />}
        {cfg.room === 'balcony' && <Balcony b={rc} />}
      </group>
      <group name="etude-extras">
        <Extras items={rc.extras || []} room={cfg.room} />
      </group>
      {settleExtras && <OverlapGuard room={cfg.room} extras={rc.extras || []} base={baseKey} settle={settleExtras} spots={topSpots} />}
      {cfg.led && cfg.room !== 'patio' && cfg.room !== 'balcony' && <LedStrips led={cfg.led} />}

      <ContactShadows key={`f${shadowKey}`} frames={90} position={[0.6, 0.016, -1.2]} scale={[8, 6]} resolution={1024} blur={2.6} far={1.6} opacity={0.5} color="#000000" />
      {isOffice && <ContactShadows key={`d${shadowKey}`} frames={90} position={[DESK.x, DESK.top + 0.0045, DESK.z]} scale={[DESK.w, DESK.d]} resolution={512} blur={1.6} far={0.35} opacity={0.55} color="#000000" />}

      <EffectComposer multisampling={lite ? 2 : 4}>
        <Bloom mipmapBlur luminanceThreshold={1.0} luminanceSmoothing={0.25} intensity={0.7} radius={lite ? 0.6 : 0.72} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.28} darkness={0.5} />
      </EffectComposer>
    </SceneCtx.Provider>
  )
}

/* =============================================================================
 * 5. UI
 * ========================================================================== */

const Icon = {
  bag: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M5 8h14l-1 12H6L5 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  ),
  close: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  arrow: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  ),
  right: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  ),
  left: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M20 12H5M11 6l-6 6 6 6" />
    </svg>
  ),
  check: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
  orbit: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" {...p}>
      <ellipse cx="12" cy="12" rx="9.5" ry="4" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  ),
  heart: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" {...p}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </svg>
  ),
  glove: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 3.5-2.5 6-6 6s-5-2-6.5-4.5L3 12.8a1.5 1.5 0 0 1 2.4-1.8L8 13.5" />
    </svg>
  ),
  search: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  ),
  home: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
    </svg>
  ),
  upload: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M12 15V4M7 9l5-5 5 5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  ),
  plus: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" {...p}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  trash: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  ),
  star: (p) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
    </svg>
  ),
  spark: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" {...p}>
      <path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" />
      <path d="M19 16c.2 1.4.9 2.1 2.3 2.3-1.4.2-2.1.9-2.3 2.3-.2-1.4-.9-2.1-2.3-2.3 1.4-.2 2.1-.9 2.3-2.3Z" />
    </svg>
  ),
  wallet: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" {...p}>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M16 12.5h2M3 9.5h18" />
    </svg>
  ),
  grid: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" {...p}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  ),
  alert: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </svg>
  ),
}

// a lighter blur over a live 3D scene keeps every frame smooth; the deeper tint keeps the same frosted look
const glass = 'border border-[#d8c3a0]/[0.13] bg-[#0c0b0a]/70 backdrop-blur-lg shadow-[0_18px_60px_-20px_rgba(0,0,0,0.75)]'
const BADGE_STYLE = {
  '#1 Viral': 'border-[#c8a96a]/40 text-[#e6d3a8]',
  "Editor's Pick": 'border-[#c8a96a]/40 text-[#e6d3a8]',
  Trending: 'border-white/15 text-white/70',
  'Best Seller': 'border-white/15 text-white/70',
  'Smart Buy': 'border-white/15 text-white/70',
}
function Badge({ label }) {
  if (!label) return null
  return <span className={`rounded-full border px-1.5 py-px text-[9.5px] font-medium tracking-wide ${BADGE_STYLE[label] || 'border-white/15 bg-white/10 text-white/80'}`}>{label}</span>
}
function SponsoredBadge() {
  return <span className="rounded-full border border-amber-200/25 bg-amber-200/10 px-1.5 py-px text-[9px] font-medium uppercase tracking-[0.12em] text-amber-100/85">Sponsored</span>
}
/** Ratings are not shown: only Amazon's own live ratings may appear, via its API. */
function Rating() {
  return null
}
function RatingUnused({ p }) {
  if (!p.rating) return null
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-white/55">
      <Icon.star className="h-3 w-3 text-amber-200/90" />
      {p.rating.toFixed(1)}
      <span className="text-white/30">({p.reviews >= 1000 ? `${(p.reviews / 1000).toFixed(1)}k` : p.reviews})</span>
    </span>
  )
}

function Wordmark({ onClick, small = false }) {
  return (
    <button onClick={onClick} className="group flex items-baseline gap-3 text-left">
      <span className={`font-serif font-medium text-[#f4efe7] ${small ? 'text-[22px] tracking-[0.34em]' : 'text-[22px] tracking-[0.2em] min-[360px]:tracking-[0.34em] sm:text-[26px]'}`}>ÉTUDE</span>
      <span className={`hidden whitespace-nowrap text-[10px] uppercase tracking-[0.42em] text-white/40 transition duration-700 group-hover:text-[#d8c3a0] ${small ? 'sm:inline' : '2xl:inline'}`}>Maison d'intérieurs</span>
    </button>
  )
}

function MagneticButton({ children, onClick, className = '', style, disabled }) {
  const ref = useRef()
  const [t, setT] = useState({ x: 0, y: 0 })
  return (
    <div
      className="-m-8 inline-block p-8"
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect()
        setT({ x: (e.clientX - (r.left + r.width / 2)) * 0.28, y: (e.clientY - (r.top + r.height / 2)) * 0.38 })
      }}
      onMouseLeave={() => setT({ x: 0, y: 0 })}
    >
      <button ref={ref} disabled={disabled} onClick={onClick} style={{ ...style, transform: `translate(${t.x}px, ${t.y}px)` }} className={`transition-transform duration-300 ease-out ${className}`}>
        <span className="inline-flex items-center gap-3 transition-transform duration-300 ease-out" style={{ transform: `translate(${t.x * 0.25}px, ${t.y * 0.25}px)` }}>
          {children}
        </span>
      </button>
    </div>
  )
}

/** Louis: a thin monogram, no glow; the same in the top bar and the studio. */
function LouisButton({ onClick, glassy, compact }) {
  // compact (top bar on phones): just the monogram, so every button fits on a 360-px screen
  return (
    <button onClick={onClick} aria-label="Louis, your personal shopper" className={`group flex items-center rounded-[2px] border text-[12.5px] text-white/90 transition hover:text-white ${compact ? 'h-10 w-10 shrink-0 justify-center sm:h-11 sm:w-auto sm:justify-start sm:gap-2.5 sm:pl-1.5 sm:pr-4' : 'h-11 gap-2.5 pl-1.5 pr-4'} ${glassy ? `${glass} border-transparent` : 'border-white/15 hover:border-white/35'}`}>
      <span className="grid h-8 w-8 place-items-center rounded-full border border-[#c8a96a]/60 font-serif text-[16px] italic text-[#efe8dc] transition-colors duration-500 group-hover:border-[#c8a96a]">L</span>
      <span className={`tracking-[0.18em] uppercase text-[10.5px] ${compact ? 'hidden sm:inline' : ''}`}>Louis</span>
    </button>
  )
}

/**
 * The phone menu (owner, Dec 25 2026: "I don't see the other sections on the phone"). Below the width where the text links
 * fit, every section is one tap away here: The Edit, Catalogue, Ecology, Louis, My Home 3D, your own product, Ask Étude,
 * White-Glove and the bag.
 */
function MenuSheet({ open, onClose, items }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    const o = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = o
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[90] flex flex-col bg-[#0c0b0a]/[0.97] px-7 pb-10 pt-6 text-white backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <span className="font-serif text-[22px] tracking-[0.42em]">ÉTUDE</span>
        <button onClick={onClose} aria-label="Close menu" className="grid h-10 w-10 place-items-center border border-white/15 text-white/80 transition hover:border-white/40 hover:text-white">
          <Icon.close className="h-4 w-4" />
        </button>
      </div>
      <span className="mt-6 h-px bg-gradient-to-r from-transparent via-[#d8c3a0]/45 to-transparent" />
      <nav className="thin-scroll mt-4 flex-1 overflow-y-auto">
        {items.map(([label, note, act, href], i) => {
          const cls = 'group flex w-full items-baseline justify-between gap-4 border-b border-white/[0.07] py-4 text-left'
          const inner = (
            <>
              <span className="flex items-baseline gap-4">
                <span className="w-5 text-[10px] tabular-nums tracking-[0.2em] text-[#d8c3a0]/70">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-serif text-[26px] font-light leading-none text-white/90 transition group-hover:text-white">{label}</span>
              </span>
              <span className="shrink-0 text-right text-[10px] uppercase tracking-[0.18em] text-white/40">{note}</span>
            </>
          )
          return href ? (
            <a key={label} href={href} className={cls} onClick={act ? (e) => { e.preventDefault(); onClose(); act() } : onClose}>{inner}</a>
          ) : (
            <button key={label} className={cls} onClick={() => { onClose(); act() }}>{inner}</button>
          )
        })}
      </nav>
      <p className="mt-6 text-[10.5px] leading-relaxed text-white/35">{AMAZON_DISCLOSURE}</p>
    </div>,
    document.body,
  )
}

function NavBar({ onHome, onCatalog, onGlove, onCart, onUpload, onAi, onHome3d, onLouis, onEcology, budget, total, count, member, onSignOut }) {
  const [menu, setMenu] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])
  const items = [
    ON_SITE && ['The Edit', 'Trending now', null, '/edit'],
    ['Catalogue', 'Every piece', onCatalog],
    onEcology && ['Ecology', 'Eco & biodegradable', onEcology, ON_SITE ? ECO_PATH : '#ecology'],
    onLouis && ['Louis', 'Your personal shopper', onLouis],
    ['My Home 3D', 'Your floor plan', onHome3d],
    ['Your own product', 'Photo → 3D', onUpload],
    onAi && ['Ask Étude', 'Design questions', onAi],
    !ON_SITE && ['White-Glove Setup', 'Delivered & set up', onGlove],
    ['Your room', `${count} pieces · budget`, onCart],
  ].filter(Boolean)
  return (
    <nav className="pointer-events-auto flex items-center justify-between gap-3 px-3 py-4 min-[360px]:px-4 sm:px-6 sm:py-5 md:px-12 md:py-7">
      <Wordmark onClick={onHome} />
      <div className="flex min-w-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2">
        {ON_SITE && (
          <>
            <a href="/edit" className="hidden whitespace-nowrap px-3 py-2 text-[10.5px] uppercase tracking-[0.2em] text-white/70 transition hover:text-white md:block">
              The Edit
            </a>
          </>
        )}
        <button onClick={onCatalog} className="hidden whitespace-nowrap px-3 py-2 text-[10.5px] uppercase tracking-[0.2em] text-white/70 transition hover:text-white lg:block">
          Catalogue
        </button>
        {onEcology && (
          <a
            href={ON_SITE ? ECO_PATH : '#ecology'}
            onClick={(e) => {
              e.preventDefault()
              onEcology()
            }}
            className="hidden h-10 shrink-0 items-center gap-1.5 px-3 text-[10.5px] uppercase tracking-[0.2em] text-white/70 transition hover:text-white min-[430px]:flex"
            aria-label="Ecology — eco-friendly and biodegradable items"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true">
              <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 19c3-4 6-6.5 10-8.5" strokeLinecap="round" />
            </svg>
            <span className="hidden md:inline">Ecology</span>
          </a>
        )}
        {!ON_SITE && (
          <button onClick={onGlove} className="hidden whitespace-nowrap px-3 py-2 text-[10.5px] uppercase tracking-[0.2em] text-white/70 transition hover:text-white 2xl:block">
            White-Glove Setup
          </button>
        )}
        {onLouis && <LouisButton onClick={onLouis} compact />}
        <button onClick={onHome3d} className="hidden h-10 shrink-0 min-[400px]:flex items-center justify-center gap-2 rounded-full border border-white/15 px-3 py-2 text-[10.5px] uppercase tracking-[0.16em] text-white/85 transition hover:border-white/35 hover:text-white sm:px-4" aria-label="My Home in 3D from your floor plan">
          <Icon.home className="h-4 w-4" /> <span className="hidden lg:inline">My Home 3D</span>
        </button>
        {onAi && (
          <button onClick={onAi} className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-[10.5px] uppercase tracking-[0.16em] text-white/85 transition hover:border-white/35 hover:text-white sm:px-4" aria-label="Ask Étude AI">
            <Icon.spark className="h-4 w-4" /> <span className="hidden xl:inline">Ask Étude</span>
          </button>
        )}
        <button onClick={onUpload} className="hidden h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-white/80 sm:grid transition hover:border-white/35 hover:text-white" aria-label="Add your own product" title="Add your own product">
          <Icon.upload className="h-4 w-4" />
        </button>
        <button onClick={onCart} aria-label={`Budget ${fmt(budget)} per room, ${count} pieces`} className="relative flex h-10 shrink-0 items-center gap-2.5 rounded-full border border-white/15 py-1.5 pl-1.5 pr-1.5 text-[10.5px] uppercase tracking-[0.16em] text-white/85 transition hover:border-white/35 hover:text-white sm:pl-4">
          <Icon.wallet className="hidden h-4 w-4 sm:block" />
          <span className="hidden whitespace-nowrap xl:inline">
            Budget <span className="tabular-nums text-white">{fmt(budget)}</span> <span className="text-white/45">/ room</span>
          </span>
          <span className="flex items-center gap-1.5 bg-[#efe8dc] px-2.5 py-1 text-[11px] font-medium tabular-nums text-black">
            <Icon.bag className="h-3.5 w-3.5" /> {SHOW_PRICES ? `${fmt(total)} · ` : ''}{count}
          </span>
        </button>
        <MemberChip member={member} onSignOut={onSignOut} />
        <button onClick={() => setMenu(true)} aria-label="Menu — all sections" aria-expanded={menu} className="grid h-10 w-10 shrink-0 place-items-center border border-white/15 text-white/85 transition hover:border-white/40 hover:text-white lg:hidden">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="h-4 w-4" aria-hidden="true"><path d="M4 8h16M4 16h16" strokeLinecap="round" /></svg>
        </button>
      </div>
      <MenuSheet open={menu} onClose={closeMenu} items={items} />
    </nav>
  )
}

/** Stage 1 — the budget comes first: it decides which pieces, tiers and room options get loaded everywhere else. */
function HeroStage({ onStart, active, budget, setBudget, wallColor, setWallColor, member }) {
  const hour = new Date().getHours()
  const first = (member?.name || '').trim().split(/\s+/)[0]
  const hello = first ? `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, ${first.charAt(0).toUpperCase() + first.slice(1)}` : ''
  const pos = budgetToSlider(budget)
  const db = useDeferredValue(budget)
  const plans = useMemo(() => ROOMS.map((r) => ({ r, plan: planRoom(r.id, 'organic', db) })), [db])
  const tier = [...BUDGET_TIERS].reverse().find((t) => budget >= t.id) || BUDGET_TIERS[0]
  const fade = (d) => `transition-all duration-1000 ${active ? 'opacity-100' : 'translate-y-3 opacity-0'}` + ` delay-[${d}ms]`
  return (
    <div
      className="thin-scroll flex h-full flex-col overflow-y-auto px-6 pb-10 pt-24 transition-[background] duration-1000 md:px-12 md:pb-14 md:pt-28"
      // text scrolling up fades out before it reaches the logo and menu, instead of running underneath them
      style={{ ...(wallColor ? { background: `radial-gradient(120% 95% at 85% 0%, ${wallColor}55 0%, ${wallColor}22 38%, transparent 70%)` } : {}), WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, transparent 56px, #000 96px)', maskImage: 'linear-gradient(to bottom, transparent 0, transparent 56px, #000 96px)' }}
    >
      <div className="grid items-end gap-8 lg:mt-auto lg:grid-cols-[1.25fr_1fr]">
        <div>
          <div className={`mb-4 flex items-center gap-3 text-[12px] text-white/55 ${fade(200)}`}>
            <span className="h-px w-10 bg-white/40" /> {hello ? <><span className="font-serif text-[15px] italic text-white/85">{hello}.</span> <span className="text-white/45">Step One · Your budget for each room</span></> : 'Step One · Your budget for each room'}
          </div>
          <h1 className={`font-serif text-[clamp(40px,min(7vw,10.5vh),112px)] font-light leading-[0.9] tracking-[-0.01em] text-white transition-all delay-300 duration-[1200ms] ${active ? 'opacity-100' : 'translate-y-6 opacity-0'}`}>
            What would you
            <br />
            <em className="font-light italic text-white/80">spend per room?</em>
          </h1>
          <p className={`mt-4 hidden max-w-lg text-[14.5px] leading-relaxed text-white/60 sm:block ${fade(500)}`}>
            This budget is for one room, not your whole home — every room you design gets its own. It decides which pieces we load, which tiers and how many decor details. Set it once and we guard it live in every room.
          </p>
          <div className={`mt-4 ${fade(550)}`}>
            <HomeColourChip value={wallColor} onChange={setWallColor} />
          </div>
          <div className={`mt-6 max-w-xl rounded-[26px] border border-white/12 bg-black/35 p-5 backdrop-blur-xl md:p-6 ${fade(600)}`}>
            <div className="flex items-baseline justify-between gap-4">
              <div><div className="font-serif text-[clamp(44px,5.5vw,76px)] font-light leading-none tabular-nums text-white" aria-live="polite">{budget === Infinity ? 'Unlimited' : fmt(budget)}</div><div className="mt-1.5 text-[11.5px] uppercase tracking-[0.18em] text-white/45">per room</div></div>
              <div className="text-right">
                <div className="font-serif text-[20px] italic text-white/85">{tier.name}</div>
                <div className="text-[11.5px] text-white/45">{tier.note}</div>
              </div>
            </div>
            <div className="relative mt-5">
              <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/10" />
              {/* the gold line ends exactly under the knob's centre */}
              <div className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full" style={{ width: trackAt(pos), background: 'linear-gradient(90deg, rgba(200,169,106,.55), #c8a96a)' }} />
              {BUDGET_MARKS.map(([v]) => (
                <span key={v} className={`pointer-events-none absolute top-1/2 h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-500 ${pos >= v - 0.5 ? 'bg-[#c8a96a]' : 'bg-white/25'}`} style={{ left: trackAt(v) }} />
              ))}
              <input type="range" min={0} max={1000} step="any" value={pos} onChange={(e) => setBudget(sliderToBudget(+e.target.value))} aria-label="Budget per room" aria-valuetext={budget === Infinity ? 'Unlimited' : `${fmt(budget)} per room`} className="budget-range relative w-full" />
              <div className="relative mt-1.5 h-4 text-[10.5px] tabular-nums">
                {BUDGET_MARKS.map(([v, b]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setBudget(b)}
                    className={`absolute top-0 -translate-x-1/2 whitespace-nowrap transition-colors duration-500 hover:text-white ${budget === b ? 'text-[#d8c3a0]' : 'text-white/35'}`}
                    style={{ left: trackAt(v) }}
                  >
                    {b === Infinity ? 'Unlimited' : fmt(b)}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {BUDGET_TIERS.map((t) => (
                <button
                  key={t.label}
                  onClick={() => setBudget(t.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium tabular-nums transition-all duration-300 ${budget === t.id ? 'border-white bg-white text-black' : 'border-white/15 text-white/75 hover:border-white/40 hover:text-white'}`}
                >
                  {t.label}
                </button>
              ))}
              <label className="flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-[12.5px] text-white/60 focus-within:border-white/40">
                ₹
                <input
                  inputMode="numeric"
                  placeholder="Type amount"
                  aria-label="Type your own budget"
                  className="w-[92px] bg-transparent text-white placeholder-white/35 outline-none"
                  onChange={(e) => {
                    const v = rupeesOf(e.target.value, { box: true }) || 0 // "20,000", "3 lakh", "50k" (owner, Dec 20 2026)
                    if (v >= 25000) setBudget(toUsd(Math.min(50000000, v))) // rupees: ₹25,000 to ₹5 crore
                  }}
                />
              </label>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <MagneticButton onClick={onStart} className="btn-lux">
                Design Your Space <Icon.right className="h-4 w-4" />
              </MagneticButton>
              <span className="max-w-[260px] text-[11px] leading-snug text-white/40">You can change it any time. Final prices are Amazon's live prices + your setup crew's quote.</span>
            </div>
          </div>
        </div>
        <div className={`hidden justify-self-end lg:block ${fade(900)}`}>
          <div className="w-[340px] rounded-[26px] border border-white/12 bg-black/35 p-5 backdrop-blur-xl">
            <div className="font-serif text-[15px] italic text-white/55">What this budget gets each room</div>
            <ul className="mt-3 space-y-3">
              {plans.map(({ r, plan }) => {
                const items = activeProducts({ room: r.id, style: 'organic', [r.id]: { ...plan.rc, extras: [] } })
                const c = items.reduce((m, p) => ((m[p.tier] = (m[p.tier] || 0) + 1), m), {})
                return (
                  <li key={r.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13.5px] text-white/90">{r.short}</span>
                      <span className="text-[12px] tabular-nums text-white/60">{items.length} pieces</span>
                    </div>
                    <div className="mt-1 flex gap-2 text-[10.5px] text-white/45">
                      {c.signature ? <span>{c.signature} Atelier</span> : null}
                      {c.trending ? <span>{c.trending} Trending</span> : null}
                      {c.value ? <span>{c.value} Smart Buy</span> : null}
                      {!plan.fits && <span className="italic text-[#d9c59a]/80">essentials only</span>}
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 text-[11px] leading-snug text-white/35">Then pick a style and a room. Every catalog piece you add is checked against this budget.</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function StepHeader({ step, title, onBack, backLabel, aside }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px] text-white/50">
          <span className="font-serif text-[15px] italic text-white/70">Step {step}</span>
          <span className="h-px w-8 bg-white/30" />
          <span>of 3</span>
          {aside}
        </div>
        <h2 className="font-serif text-[clamp(36px,4.6vw,68px)] font-light leading-[0.95] text-white">{title}</h2>
      </div>
      <button onClick={onBack} className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-[13px] text-white/75 transition hover:border-white/35 hover:text-white">
        <Icon.left className="h-4 w-4" /> {backLabel}
      </button>
    </div>
  )
}

function StyleCard({ s, onPick, onPreview, i, active }) {
  const ink = s.ui.light ? 'text-[#1a1612]' : 'text-white'
  const sub = s.ui.light ? 'text-[#1a1612]/60' : 'text-white/60'
  return (
    <button
      onMouseEnter={() => onPreview(s.id)}
      onMouseLeave={() => onPreview(null)}
      onFocus={() => onPreview(s.id)}
      onClick={() => onPick(s.id)}
      className={`group relative h-full min-w-[78vw] snap-center overflow-hidden rounded-[30px] border border-white/10 text-left outline-none transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1.5 hover:border-white/35 hover:shadow-[0_30px_80px_-30px_var(--glow)] focus-visible:border-white/60 sm:min-w-[46vw] lg:min-w-0 ${
        active ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
      }`}
      style={{ transitionDelay: active ? `${120 + i * 90}ms` : '0ms', '--glow': s.ui.accent }}
    >
      <div className="absolute inset-0 transition-transform duration-[1400ms] ease-out group-hover:scale-[1.07]" style={{ background: s.ui.cardBg }} />
      <div className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100" style={{ boxShadow: `inset 0 0 120px -30px ${s.ui.accent}` }} />
      <div className="absolute left-1/2 top-[7%] h-[27%] w-[58%] -translate-x-1/2 overflow-hidden rounded-t-full transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04] lg:top-[8%] lg:h-[40%]" style={{ background: s.ui.arch, boxShadow: 'inset 0 -30px 60px -30px rgba(0,0,0,.35)' }}>
        <div className="absolute bottom-[-30%] left-1/2 h-[80%] w-[90%] -translate-x-1/2 rounded-full opacity-70 blur-2xl transition-opacity duration-700 group-hover:opacity-100" style={{ background: s.ui.accent }} />
        <div className="absolute bottom-0 left-0 right-0 h-[18%]" style={{ background: s.swatches[3] }} />
      </div>
      <div className="absolute inset-x-6 bottom-6">
        <div className="mb-5 flex gap-2">
          {s.swatches.map((sw, k) => (
            <div key={k} className="h-8 flex-1 rounded-xl ring-1 ring-white/20 transition-transform duration-500 group-hover:-translate-y-1" style={{ background: sw, transitionDelay: `${k * 40}ms` }} />
          ))}
        </div>
        <div className={`font-serif text-[16px] italic ${sub}`}>{s.index}</div>
        <div className={`mt-1 font-serif text-[clamp(26px,2.2vw,34px)] leading-[1.02] ${ink}`}>{s.name}</div>
        <div className={`mt-2 line-clamp-2 text-[12.5px] leading-relaxed ${sub}`}>{s.tagline}</div>
        <div className={`mt-4 flex items-center gap-2 text-[12.5px] font-medium ${ink} translate-y-1 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100`}>
          Select this aesthetic <Icon.right className="h-3.5 w-3.5" />
        </div>
      </div>
    </button>
  )
}

const RAINBOW = 'conic-gradient(from 0deg, #ff6b6b, #ffd166, #06d6a0, #4cc9f0, #9b5de5, #ff6bd6, #ff6b6b)'

function RainbowButton({ onClick, children, className = '', label }) {
  return (
    <button onClick={onClick} aria-label={label} className={`group relative inline-flex items-center gap-2.5 overflow-hidden rounded-full p-[1.5px] text-[13px] font-semibold text-white ${className}`}>
      <span className="absolute inset-[-200%] animate-[rainbowspin_6s_linear_infinite]" style={{ background: RAINBOW }} />
      <span className="relative flex items-center gap-2.5 rounded-full bg-[#120f0d]/90 px-4 py-2.5 backdrop-blur-xl transition group-hover:bg-[#120f0d]/70">
        <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: RAINBOW }} />
        {children}
      </span>
    </button>
  )
}

function StyleStage({ active, onPick, onPreview, onBack, onCustomize, customStops, onHome }) {
  return (
    <div className="flex h-full flex-col px-6 pb-8 pt-24 md:px-12 md:pt-28">
      <StepHeader
        step="Two"
        title={<>Choose your signature <em className="italic">aesthetic.</em></>}
        onBack={onBack}
        backLabel="Back to Budget"
        aside={
          <div className="flex flex-wrap items-center gap-2">
          {onHome && <HomeMatchButton onClick={onHome} />}
          <RainbowButton onClick={onCustomize} label="Customize Rainbow" className="ml-2">
            Customize Rainbow
            {customStops && <span className="hidden h-2 w-14 rounded-full sm:block" style={{ background: paletteCss(customStops) }} />}
          </RainbowButton>
          </div>
        }
      />
      <div className="no-scrollbar mt-8 flex min-h-0 flex-1 snap-x snap-mandatory gap-4 overflow-x-auto lg:grid lg:grid-cols-4 lg:overflow-visible">
        {STYLES.map((s, i) => (
          <StyleCard key={s.id} s={s} i={i} onPick={onPick} onPreview={onPreview} active={active} />
        ))}
      </div>
    </div>
  )
}

const RoomDrawing = {
  bedroom: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <defs>
        <radialGradient id="glowB">
          <stop offset="0" stopColor={accent} stopOpacity=".85" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M10 205H390" opacity=".5" />
      <rect x="140" y="48" width="120" height="70" opacity=".6" />
      <path d="M150 105 Q200 70 250 105" opacity=".5" />
      <rect x="110" y="128" width="180" height="62" rx="6" />
      <path d="M110 150H290M118 190v15M282 190v15" />
      <rect x="114" y="118" width="172" height="12" rx="4" opacity=".6" />
      <rect x="62" y="160" width="36" height="30" />
      <rect x="302" y="160" width="36" height="30" />
      <circle cx="80" cy="146" r="40" fill="url(#glowB)" stroke="none" />
      <circle cx="320" cy="146" r="40" fill="url(#glowB)" stroke="none" />
      <circle cx="80" cy="148" r="9" />
      <circle cx="320" cy="148" r="9" />
      <path d="M368 205V70Q368 40 336 40Q312 40 304 60" />
      <path d="M296 62h16" />
    </svg>
  ),
  office: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <defs>
        <radialGradient id="glowO">
          <stop offset="0" stopColor={accent} stopOpacity=".8" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M10 205H390" opacity=".5" />
      {Array.from({ length: 18 }, (_, i) => (
        <path key={i} d={`M${112 + i * 10} 20V205`} opacity=".22" />
      ))}
      <ellipse cx="200" cy="150" rx="120" ry="26" fill="url(#glowO)" stroke="none" />
      <path d="M118 146H282V152H118Z" />
      <path d="M276 152V205" />
      <path d="M150 88Q200 80 250 88V124Q200 116 150 124Z" />
      <path d="M200 122V146M184 146h32" />
      <rect x="22" y="40" width="64" height="165" opacity=".7" />
      <path d="M22 80H86M22 120H86M22 160H86" opacity=".7" />
      <path d="M318 205V130Q318 112 336 112H350Q366 112 366 130V160H318" />
      <path d="M342 160V205" opacity=".7" />
    </svg>
  ),
  living: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <defs>
        <radialGradient id="glowL">
          <stop offset="0" stopColor={accent} stopOpacity=".85" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M10 205H390" opacity=".5" />
      <rect x="140" y="40" width="120" height="66" opacity=".6" />
      <circle cx="200" cy="73" r="16" opacity=".5" />
      <path d="M86 196V150Q86 136 100 136H300Q314 136 314 150V196" />
      <path d="M96 150H304M96 172H304" opacity=".7" />
      <path d="M100 136V120Q100 112 110 112H290Q300 112 300 120V136" />
      <path d="M150 196H250M160 196V186H240V196" />
      <ellipse cx="350" cy="120" rx="44" ry="60" fill="url(#glowL)" stroke="none" />
      <rect x="336" y="80" width="28" height="64" rx="6" />
      <path d="M342 92H358M342 104H358M342 116H358M342 128H358M350 144V205M338 205H362" opacity=".8" />
      <path d="M40 205V150M40 150c-14-10-16-30 0-44M40 150c14-12 18-30 4-46M40 132c-10-4-20-2-24 6" opacity=".75" />
      <path d="M28 205H52L48 176H32Z" />
    </svg>
  ),
  kitchen: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <defs>
        <radialGradient id="glowK">
          <stop offset="0" stopColor={accent} stopOpacity=".8" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="120" rx="150" ry="60" fill="url(#glowK)" opacity=".35" stroke="none" />
      <path d="M20 205H380" opacity=".5" />
      <rect x="30" y="70" width="44" height="135" rx="3" />
      <path d="M52 70V205M46 110V140M58 110V140" opacity=".7" />
      <path d="M80 130H340V205H80Z" />
      <path d="M80 136H340" opacity=".6" />
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${80 + i * 52} 140V205`} opacity=".45" />)}
      <path d="M180 120h56M190 120v-6h36v6" opacity=".7" />
      <path d="M186 40h44l12 40h-68Z" />
      <path d="M208 20V40" opacity=".6" />
      <path d="M300 130v-24c0-10 14-10 14 0" opacity=".8" />
      <path d="M90 60H170V100H90ZM250 60H340V100H250Z" opacity=".55" />
      <path d="M140 205V175H270V205" opacity=".0" />
      {[150, 205, 260].map((x) => (
        <g key={x}>
          <path d={`M${x} 0V28`} opacity=".5" />
          <path d={`M${x - 14} 40a14 12 0 0 1 28 0Z`} />
          <circle cx={x} cy="44" r="3" fill={accent} stroke="none" />
        </g>
      ))}
    </svg>
  ),
  kids: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <defs>
        <radialGradient id="glowC">
          <stop offset="0" stopColor={accent} stopOpacity=".85" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="50" rx="70" ry="40" fill="url(#glowC)" opacity=".5" stroke="none" />
      <path d="M20 205H380" opacity=".5" />
      <path d="M86 50c-14 0-18-18-4-20 2-12 22-14 26-2 12-4 22 8 14 18Z" />
      <path d="M30 205V95M190 205V95M30 145H190M30 190H190M30 108H190" />
      <path d="M40 140h140M40 185h140" opacity=".55" />
      <path d="M170 95L178 205M186 95L194 205" opacity=".7" />
      {[120, 145, 170].map((y) => <path key={y} d={`M172 ${y}h18`} opacity=".7" />)}
      <path d="M40 70l12 10 12-10 12 10 12-10 12 10 12-10 12 10 12-10 12 10 12-10" opacity=".7" />
      <path d="M300 205L330 95L360 205M330 95L318 70M330 95L342 70" />
      <path d="M318 205L330 160L342 205" opacity=".6" />
      <path d="M220 160h60v45h-60Z" />
      <path d="M220 175h60M250 160v45" opacity=".55" />
      <circle cx="250" cy="205" rx="40" r="0" />
      <ellipse cx="250" cy="208" rx="70" ry="6" opacity=".45" />
    </svg>
  ),
  patio: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <circle cx="330" cy="50" r="22" fill={accent} opacity=".45" stroke="none" />
      <path d="M20 205H380" opacity=".5" />
      <path d="M40 205V60H180V205" opacity=".6" />
      <path d="M70 205V90H150V205M110 90V205" opacity=".5" />
      <path d="M200 70l60-25 60 25Z" />
      <path d="M260 70V205M240 205h40" />
      <path d="M190 175h120v-25c0-8-120-8-120 0Z" />
      <path d="M200 175v30M300 175v30" opacity=".7" />
      <path d="M330 205c-10-20 0-40 10-45s20 10 18 25" opacity=".8" />
      <circle cx="342" cy="160" r="10" />
      <circle cx="352" cy="172" r="8" />
      <path d="M40 40q70 30 140 0q70 30 140 0" opacity=".55" strokeDasharray="2 6" />
    </svg>
  ),
  balcony: ({ accent }) => (
    <svg viewBox="0 0 400 240" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-full w-full">
      <path d="M230 120V60h30v60M270 120V40h40v80M320 120V75h30v45" opacity=".35" />
      <circle cx="90" cy="45" r="18" fill={accent} opacity=".4" stroke="none" />
      <path d="M20 205H380M20 150H380" />
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${30 + i * 38} 150V205`} opacity=".5" />)}
      <path d="M120 150c0-30 20-50 40-50s40 20 40 50" />
      <path d="M160 100V60" opacity=".7" />
      <rect x="40" y="128" width="60" height="22" rx="3" />
      <circle cx="55" cy="122" r="7" /><circle cx="70" cy="118" r="8" /><circle cx="86" cy="122" r="7" />
      <path d="M300 205v-40M290 205h20M280 165h40" />
    </svg>
  ),
}

function RoomStage({ active, style, onPick, onPreview, onBack, onHome3d, onType }) {
  const accent = style.scene.accent
  return (
    <div className="flex h-full flex-col px-6 pb-8 pt-24 md:px-12 md:pt-28">
      <StepHeader
        step="Three"
        title={<>Choose your <em className="italic">room.</em></>}
        onBack={onBack}
        backLabel="Back"
        aside={
          <span className="ml-2 flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-white/75">
            <span className="h-2 w-2 rounded-full" style={{ background: accent, boxShadow: `0 0 8px ${accent}` }} /> {style.name}
          </span>
        }
      />
      <div className="mt-6 grid gap-3 lg:grid-cols-2">
      <button onClick={onHome3d} className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/15 bg-white/[0.04] px-5 py-3 text-left backdrop-blur-md transition hover:border-white/40">
        <span>
          <span className="block font-serif text-[20px] leading-tight text-white">Start with your real home</span>
          <span className="block text-[12.5px] text-white/55">Apartment, flat, house or duplex. Walk it in 3D, in your own wall colour.</span>
        </span>
        <span className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-black" style={{ background: accent }}>Upload floor plan →</span>
      </button>
        <RoomFinder accent={accent} onType={onType} />
      </div>
      <div className="no-scrollbar mt-5 flex min-h-0 flex-1 snap-x snap-mandatory gap-4 overflow-x-auto lg:grid lg:grid-cols-4 lg:overflow-y-auto lg:pb-2">
        {ROOMS.map((r, i) => {
          const D = RoomDrawing[r.id]
          return (
            <button
              key={r.id}
              onMouseEnter={() => onPreview(r.id)}
              onMouseLeave={() => onPreview(null)}
              onFocus={() => onPreview(r.id)}
              onClick={() => onPick(r.id)}
              className={`group relative flex min-w-[80vw] snap-center flex-col overflow-hidden rounded-[30px] border border-white/10 bg-black/35 p-6 text-left backdrop-blur-md transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1.5 hover:border-white/35 hover:bg-black/25 sm:min-w-[46vw] lg:min-w-0 ${
                active ? 'translate-x-0 opacity-100' : 'translate-x-16 opacity-0'
              }`}
              style={{ transitionDelay: active ? `${150 + i * 110}ms` : '0ms' }}
            >
              <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl transition-opacity duration-700 group-hover:opacity-45" style={{ background: accent }} />
              <div className="font-serif text-[15px] italic text-white/50">0{i + 1}</div>
              <div className="relative mt-4 min-h-[120px] flex-1 text-white/70 transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05]">
                <D accent={accent} />
              </div>
              <div className="relative mt-5">
                <div className="font-serif text-[clamp(22px,1.7vw,30px)] leading-[1.04] text-white">{r.name}</div>
                <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-white/55">{r.desc}</p>
                <ul className="mt-4 space-y-1.5 text-[12px] text-white/60">
                  {r.includes.map((x) => (
                    <li key={x} className="flex items-center gap-2">
                      <span className="h-1 w-1 rounded-full bg-white/50" />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="relative mt-6 flex items-center gap-2 text-[13px] font-medium text-white">
                Set my budget <Icon.right className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1.5" />
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/*
 * The budget line has evenly spaced marks (₹1,00,000 · ₹5,00,000 · ₹15,00,000 · Unlimited) and the knob sits exactly on a mark
 * when the number says that amount: each third of the line is its own smooth (logarithmic) stretch between two marks.
 * Amounts land on clean rupee steps (₹10,000 under ₹5 lakh, ₹25,000 to ₹15 lakh, ₹50,000 above), never ₹7,43,712.
 * The line works in rupees; the budget it returns is in the studio's internal unit (toUsd).
 */
const BUDGET_KNOTS = [
  [0, BUDGET_MIN_INR],
  [1000 / 3, 500000],
  [2000 / 3, 1500000],
  [999, BUDGET_MAX_INR],
]
const BUDGET_MARKS = [
  [0, toUsd(BUDGET_MIN_INR)],
  [1000 / 3, toUsd(500000)],
  [2000 / 3, toUsd(1500000)],
  [1000, Infinity],
]
const budgetStep = (b) => (b < 500000 ? 10000 : b < 1500000 ? 25000 : 50000)
const sliderToBudget = (v) => toUsd(sliderToInr(v))
const sliderToInr = (v) => {
  if (v >= 1000) return Infinity
  if (v >= 999) return BUDGET_MAX_INR
  let i = 0
  while (i < BUDGET_KNOTS.length - 2 && v > BUDGET_KNOTS[i + 1][0]) i++
  const [v0, b0] = BUDGET_KNOTS[i]
  const [v1, b1] = BUDGET_KNOTS[i + 1]
  const raw = b0 * Math.pow(b1 / b0, (v - v0) / (v1 - v0))
  const st = budgetStep(raw)
  return Math.min(BUDGET_MAX_INR, Math.max(BUDGET_MIN_INR, Math.round(raw / st) * st))
}
const budgetToSlider = (b) => {
  if (b === Infinity) return 1000
  const x = Math.min(BUDGET_MAX_INR, Math.max(BUDGET_MIN_INR, toInr(b)))
  let i = 0
  while (i < BUDGET_KNOTS.length - 2 && x > BUDGET_KNOTS[i + 1][1]) i++
  const [v0, b0] = BUDGET_KNOTS[i]
  const [v1, b1] = BUDGET_KNOTS[i + 1]
  return v0 + ((v1 - v0) * Math.log(x / b0)) / Math.log(b1 / b0)
}
/** Where on the track (CSS) a slider value sits: the knob's centre travels 13px in from each end (26px knob). */
const trackAt = (v) => `calc(13px + (100% - 26px) * ${Math.min(1000, Math.max(0, v)) / 1000})`

/** A slow ink veil between scenes (owner, Dec 11: transitions must be smooth). It fades in, the new scene is built while
 *  the screen is covered, and it only lifts once that scene has drawn, so no half-loaded frame or hitch is ever seen. */
function CurtainWipe({ wipe }) {
  if (!wipe) return null
  const on = wipe.phase === 'in'
  return (
    <div
      className={`fixed inset-0 z-[66] grid place-items-center transition-opacity ease-[cubic-bezier(.65,0,.35,1)] ${on ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
      style={{ transitionDuration: wipe.phase === 'out' ? '800ms' : '480ms', background: 'radial-gradient(120% 90% at 50% 42%, #17130f 0%, #0b0a09 72%)' }}
    >
      <div className={`text-center transition-all duration-700 ease-out ${on ? 'translate-y-0 opacity-100 delay-150' : 'translate-y-2 opacity-0'}`}>
        <div className="font-serif text-[13px] italic text-white/45">{wipe.eyebrow}</div>
        <div className="mx-auto my-3 h-px w-14 bg-[#c8a96a]/60" />
        <div className="font-serif text-[clamp(26px,3.2vw,44px)] font-light text-white/90">{wipe.label}</div>
      </div>
    </div>
  )
}

/* ---------- studio HUD ---------- */

function CameraPill({ preset, setPreset, onShowcase }) {
  return (
    <div className={`${glass} no-scrollbar flex max-w-[calc(100vw-2.5rem)] items-center gap-1 overflow-x-auto rounded-full p-1`}>
      {CAMERA_LABELS.map((c) => (
        <button
          key={c.id}
          onClick={() => setPreset(c.id)}
          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all duration-300 ${preset === c.id ? 'bg-white text-black' : 'text-white/65 hover:bg-white/10 hover:text-white'}`}
        >
          {c.label}
        </button>
      ))}
      <div className="mx-1 h-4 w-px bg-white/15" />
      <button onClick={onShowcase} className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium text-white/65 transition hover:bg-white/10 hover:text-white">
        <Icon.orbit className="h-3.5 w-3.5" /> Cinematic Auto-Orbit
      </button>
    </div>
  )
}

function StylePill({ styleId, setStyle, onCustomize }) {
  const s = STYLE_BY_ID[styleId]
  return (
    <div className={`${glass} flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5`}>
      <span className="hidden font-serif text-[15px] text-white/85 xl:inline">{s.name}</span>
      <div className="flex gap-1">
        {STYLES.map((x) => (
          <button
            key={x.id}
            onClick={() => setStyle(x.id)}
            title={x.name}
            aria-label={`Style: ${x.name}`}
            className={`h-8 w-8 rounded-full p-[3px] transition ${x.id === styleId ? 'ring-1 ring-white/80' : 'ring-1 ring-transparent hover:ring-white/30'}`}
          >
            <span className="block h-full w-full rounded-full" style={{ background: `conic-gradient(from 210deg, ${x.ui.accent}, ${x.scene.wall}, ${x.scene.wood}, ${x.ui.accent})` }} />
          </button>
        ))}
        <button
          onClick={onCustomize}
          title="Customize your rainbow palette"
          aria-label="Customize Rainbow palette"
          className={`h-8 w-8 rounded-full p-[3px] transition ${styleId === 'custom' ? 'ring-1 ring-white/80' : 'ring-1 ring-transparent hover:ring-white/30'}`}
        >
          <span className="block h-full w-full rounded-full" style={{ background: styleId === 'custom' ? `conic-gradient(${s.stops.join(', ')}, ${s.stops[0]})` : RAINBOW }} />
        </button>
      </div>
    </div>
  )
}

function meterColor(ratio) {
  if (ratio > 1) return { bar: '#d9a48f', glow: 'none', text: 'text-[#e7b9a6]', label: 'Above budget' }
  if (ratio > 0.92) return { bar: '#c8a96a', glow: 'none', text: 'text-[#d9c59a]', label: 'At budget' }
  if (ratio > 0.7) return { bar: '#c8a96a', glow: 'none', text: 'text-white/60', label: 'On track' }
  return { bar: '#efe8dc', glow: 'none', text: 'text-white/60', label: 'Comfortable' }
}

function BudgetMeter({ total, budget, setBudget, onReplan }) {
  const [open, setOpen] = useState(false)
  const unlimited = budget === Infinity
  const ratio = unlimited ? 0 : total / budget
  const c = meterColor(ratio)
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className={`${glass} block w-[240px] rounded-2xl px-4 py-2.5 text-left transition hover:border-white/25`} aria-label="Budget meter">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/40">Budget</span>
          <span className={`text-[10.5px] font-medium ${unlimited ? 'text-white/50' : c.text}`}>{unlimited ? 'No limit' : c.label}</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
          {SHOW_PRICES ? (
            <>
              <span className="font-serif text-[22px] leading-none text-white">{fmt(total)}</span>
              <span className="text-[12px] text-white/45">/ {unlimited ? 'Unlimited' : fmt(budget)}</span>
            </>
          ) : (
            <>
              <span className="font-serif text-[19px] leading-none text-white">{unlimited ? 'Unlimited' : `${pctOf(total, budget)}%`}</span>
              <span className="text-[12px] text-white/45">{unlimited ? 'budget' : `of this room's ${fmt(budget)} budget`}</span>
            </>
          )}
        </div>
        <div className="mt-2 h-px overflow-hidden bg-white/10">
          <div className="h-full transition-all duration-700 ease-out" style={{ width: unlimited ? '100%' : `${Math.min(100, ratio * 100)}%`, background: unlimited ? 'rgba(255,255,255,.3)' : c.bar }} />
        </div>
      </button>
      {open && (
        <div className={`${glass} absolute right-0 top-[calc(100%+8px)] z-10 w-[300px] animate-[rise_.35s_ease] rounded-2xl p-3`} style={{ background: 'rgba(14,13,12,0.92)' }}>
          <div className="px-1 pb-2 text-[11.5px] text-white/50">Change the budget per room (keeps your current design)</div>
          <div className="flex flex-wrap gap-1.5">
            {BUDGET_TIERS.map((t) => (
              <button
                key={t.label}
                onClick={() => {
                  setBudget(t.id)
                  setOpen(false)
                }}
                className={`rounded-full border px-3 py-1.5 text-[12px] tabular-nums transition ${budget === t.id ? 'border-white bg-white text-black' : 'border-white/15 text-white/75 hover:border-white/40'}`}
              >
                {t.label}
              </button>
            ))}
            <button
              onClick={() => {
                setBudget(ceilInr(total))
                setOpen(false)
              }}
              className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/75 transition hover:border-white/40"
            >
              Match my room
            </button>
          </div>
          {onReplan && (
            <button
              onClick={() => {
                onReplan()
                setOpen(false)
              }}
              className="mt-2.5 w-full rounded-xl bg-white/90 px-3 py-2 text-[12px] font-semibold text-black transition hover:bg-white"
            >
              Re-plan this room for my budget
            </button>
          )}
          <div className="mt-2 px-1 text-[10.5px] leading-snug text-white/40">Budget is checked against current price estimates. Final price = Amazon live prices + crew quote.</div>
        </div>
      )}
    </div>
  )
}

/** The studio's quieter actions, folded into one menu so the room stays the hero. */
function StudioMore({ items }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const off = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', off)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', off)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="More" className={`${glass} grid h-11 w-11 place-items-center rounded-full text-white/80 transition hover:text-white`}>
        <span className="flex gap-[3px]">
          <i className="h-[3px] w-[3px] rounded-full bg-current" />
          <i className="h-[3px] w-[3px] rounded-full bg-current" />
          <i className="h-[3px] w-[3px] rounded-full bg-current" />
        </span>
      </button>
      <div
        className={`absolute right-0 top-[calc(100%+8px)] z-30 w-[236px] origin-top-right rounded-2xl border border-white/10 p-1.5 shadow-2xl backdrop-blur-xl transition duration-300 ease-out ${open ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'}`}
        style={{ background: 'rgba(14,13,12,0.9)' }}
      >
        {items.map((it) => (
          <button
            key={it.label}
            tabIndex={open ? 0 : -1}
            onClick={() => {
              setOpen(false)
              it.run()
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-white/80 transition hover:bg-white/[0.06] hover:text-white"
          >
            <it.icon className="h-4 w-4 text-[#c8a96a]" />
            {it.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** True when every piece a dock control changes is switched off by the designed room type (no sofa picker in a home cinema). */
function controlIsOff(room, rc, key, options) {
  if (!rc?.off?.length) return false
  const vals = options ? options.map((o) => o.id) : [false, true]
  let lists
  try {
    lists = vals.map((v) => activeSlotsAll(room, { ...rc, [key]: v }).map(([s, v2]) => `${s}:${v2}`))
  } catch {
    return false
  }
  const changing = [...new Set(lists.flat())].filter((x) => !lists.every((l) => l.includes(x))).map((x) => x.split(':')[0])
  return changing.length > 0 && changing.every((sl) => rc.off.includes(sl))
}

function Dock({ cfg, setRoomCfg, setRoom, accent, onUpload, onCatalog, onType }) {
  const rc = cfg[cfg.room]
  const tabs = useMemo(() => {
    const all = DOCKS[cfg.room]
    if (!rc?.off?.length) return all
    const kept = all
      .map((x) => ({ ...x, swaps: (x.swaps || []).filter((sw) => !controlIsOff(cfg.room, rc, sw.key, sw.options)), toggles: (x.toggles || []).filter((tg) => !controlIsOff(cfg.room, rc, tg.key)) }))
      .filter((x) => x.swaps.length || x.toggles.length)
    return kept.length ? kept : all
  }, [cfg.room, rc])
  const [tab, setTab] = useState(0)
  useEffect(() => setTab(0), [cfg.room, rc?.label])
  const t = tabs[Math.min(tab, tabs.length - 1)]
  return (
    <div className={`${glass} pointer-events-auto w-full rounded-[26px] p-2`}>
      <div className="flex items-center justify-between gap-3 px-2 pb-2 pt-1">
        <div className="no-scrollbar flex gap-0.5 overflow-x-auto">
          {tabs.map((x, i) => (
            <button key={x.tab} onClick={() => setTab(i)} className={`relative whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-medium transition ${i === tab ? 'text-white' : 'text-white/45 hover:text-white/80'}`}>
              {x.tab}
              {i === tab && <span className="absolute inset-x-3 -bottom-0.5 h-px bg-[#c8a96a]" />}
            </button>
          ))}
        </div>
        {onType && (
          <div className="hidden shrink-0 lg:block">
            <RoomFinder accent={accent} onType={onType} compact />
          </div>
        )}
        <div className="flex shrink-0 rounded-full border border-white/10 p-0.5">
          {ROOMS.map((r) => (
            <button key={r.id} onClick={() => setRoom(r.id)} className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition ${cfg.room === r.id ? 'bg-white text-black' : 'text-white/55 hover:text-white'}`}>
              {{ bedroom: 'Bedroom', office: 'Office', living: 'Living', kitchen: 'Kitchen', kids: 'Kids', patio: 'Patio', balcony: 'Balcony' }[r.id]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1 [mask-image:linear-gradient(90deg,#000_90%,transparent)]">
          {(t.swaps || []).flatMap((sw) =>
            sw.options.map((o) => {
              const on = rc[sw.key] === o.id
              return (
                <button
                  key={sw.key + o.id}
                  onClick={() => setRoomCfg({ [sw.key]: o.id }, o.label)}
                  aria-pressed={on}
                  className={`flex min-w-[148px] shrink-0 flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-300 ${on ? 'border-white/40 bg-white/12' : 'border-white/[0.06] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.07]'}`}
                >
                  <span className="flex items-center gap-2 text-[12.5px] font-medium text-white">
                    <span className={`h-1.5 w-1.5 rounded-full transition ${on ? '' : 'bg-white/20'}`} style={on ? { background: '#c8a96a' } : undefined} />
                    {o.label}
                  </span>
                  <span className="mt-0.5 pl-3.5 text-[11px] text-white/45">{o.sub}</span>
                </button>
              )
            })
          )}
          {(t.toggles || []).map((tg) => {
            const on = rc[tg.key]
            return (
              <button
                key={tg.key}
                onClick={() => setRoomCfg({ [tg.key]: !on }, tg.label)}
                aria-pressed={!!on}
                className={`flex min-w-[168px] shrink-0 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-300 ${on ? 'border-white/30 bg-white/[0.09]' : 'border-white/[0.06] bg-white/[0.03] hover:border-white/20'}`}
              >
                <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-300 ${on ? '' : 'bg-white/15'}`} style={on ? { background: '#c8a96a' } : undefined}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all duration-300 ${on ? 'left-[18px]' : 'left-0.5'}`} />
                </span>
                <span className="leading-tight">
                  <span className="block text-[12.5px] font-medium text-white">{tg.label}</span>
                  <span className="block text-[11px] text-white/45">{tg.sub}</span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5 pb-1 pr-1">
          <button onClick={onUpload} className="flex flex-1 items-center gap-2 rounded-2xl border border-[#c8a96a]/40 px-3.5 text-[12px] font-medium text-[#efe8dc] transition duration-300 hover:border-[#c8a96a] hover:bg-white/[0.04]">
            <Icon.upload className="h-4 w-4 text-[#c8a96a]" />
            <span className="whitespace-nowrap">Add from a photo</span>
          </button>
          <button onClick={onCatalog} className="flex flex-1 items-center gap-2 rounded-2xl border border-white/10 px-3.5 text-[12px] font-medium text-white/75 transition duration-300 hover:border-white/30 hover:text-white">
            <Icon.search className="h-4 w-4" /> Catalogue
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Native ad slot ("Featured Design Partner"). For Google AdSense, replace the
 * <a> card with:
 *   <ins className="adsbygoogle" style={{display:'block'}} data-ad-client="ca-pub-XXXX" data-ad-slot="YYYY" data-ad-format="fluid" />
 * and call (window.adsbygoogle = window.adsbygoogle || []).push({}) in an effect.
 */
function FeaturedPartnerAd() {
  if (!UI_FLAGS.showFeaturedPartnerAd) return null
  const p = FEATURED_PARTNER
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between px-1 text-[10.5px] text-white/40">
        <span className="font-serif text-[13px] italic text-white/60">{p.eyebrow}</span>
        <span className="uppercase tracking-[0.18em]">Sponsored</span>
      </div>
      <AmazonLink href={p.url} target="_blank" rel="noopener noreferrer sponsored" className="group block overflow-hidden rounded-2xl border border-white/10 transition hover:border-white/25">
        <div className="relative h-28 overflow-hidden" style={{ background: 'linear-gradient(160deg,#e9e1d3,#cbbca6)' }}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="absolute left-[-10%] h-16 w-[120%] rounded-[50%] transition-transform duration-[1400ms] ease-out group-hover:-translate-y-2"
              style={{ top: `${14 + i * 22}%`, background: `linear-gradient(180deg, rgba(255,255,255,.55), rgba(120,100,75,${0.15 + i * 0.05}))`, transform: `rotate(${-6 + i * 3}deg)` }}
            />
          ))}
          <div className="absolute bottom-3 left-4 font-serif text-[13px] tracking-[0.2em] text-[#3a2e22]/80">{p.brand.toUpperCase()}</div>
        </div>
        <div className="bg-white/[0.04] p-4">
          <div className="font-serif text-[22px] leading-none text-white">{p.headline}</div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-white/55">{p.body}</p>
          <div className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] text-white/80 group-hover:text-white">
            {p.cta} <Icon.arrow className="h-3 w-3" />
          </div>
        </div>
      </AmazonLink>
    </div>
  )
}

function BuyLinks({ p, compact = false }) {
  const cls = `flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] ${compact ? 'px-2.5 py-1 text-[10.5px]' : 'px-3 py-1.5 text-[11px]'} font-medium text-white transition hover:border-white/30 hover:bg-white hover:text-black`
  const pk = pickFor(p)
  return (
    <div className="flex shrink-0 flex-col items-stretch gap-1">
      {p.ownUrl && (
        <a href={p.ownUrl} target="_blank" rel="noopener noreferrer" className={`${cls} justify-center bg-white text-black`}>
          Your link <Icon.arrow className="h-3 w-3" />
        </a>
      )}
      <AmazonLink href={pk?.url} title={pk && !pk.exact ? `Closest real listing: ${pk.title}` : undefined} target="_blank" rel="noopener noreferrer sponsored" className={cls}>
        {pk?.exact === false ? 'Closest on Amazon' : 'Buy on Amazon'} <Icon.arrow className="h-3 w-3" />
      </AmazonLink>
      <a href={p.googleUrl} target="_blank" rel="noopener noreferrer" className={`${cls} justify-center border-transparent bg-transparent text-white/60`}>
        Google Shopping <Icon.arrow className="h-3 w-3" />
      </a>
    </div>
  )
}

/** Leaf badge on any home product made of an eco material (owner, Dec 19: luxury OR eco — the member chooses). */
function EcoTag({ p }) {
  const m = ecoMatchFor(p)
  if (!m) return null
  const strong = m.level === 'strong'
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        openEcology(m.slug)
      }}
      title={`${m.note} Material match from the product name — check the listing. Tap for the full end-of-life breakdown.`}
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-[1px] text-[10px] normal-case tracking-normal transition hover:bg-[#9fd6a4]/20 ${strong ? 'border-[#9fd6a4]/50 text-[#bfe6c2]' : 'border-[#9fd6a4]/25 text-[#9fd6a4]/80'}`}
      data-eco={m.slug}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-2.5 w-2.5" aria-hidden="true">
        <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 19c3-4 6-6.5 10-8.5" strokeLinecap="round" />
      </svg>
      {m.label}{strong ? '' : ' · partly'}
    </button>
  )
}

function RoomRow({ p, cfg, highlight, rowRef, onTier, onRemove }) {
  const alts = p.slot && p.tier !== 'find' && p.tier !== 'upload' && !p.extra ? candidatesFor(cfg.room, cfg.style, p.slot, p.variant) : []
  return (
    <div ref={rowRef} title={p.baseId || p.id} className={`rounded-2xl border px-3.5 py-3 transition-all duration-500 ${highlight ? 'border-white/35 bg-white/[0.1]' : 'border-white/[0.05] bg-white/[0.025] hover:bg-white/[0.05]'}`}>
      <div className="flex items-start gap-3">
        {p.image && <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-white/15" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-white/40">
            {p.brand} {p.isSponsored && <SponsoredBadge />} <Badge label={p.badge} /> <EcoTag p={p} />
          </div>
          <div className="mt-0.5 text-[13px] leading-snug text-white/90">
                    {p.swatch && <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle ring-1 ring-white/30" style={{ background: p.swatch }} />}
                    {p.name}
                  </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <PriceTag p={p} className="text-[13px]" />
            <Rating p={p} />
            {p.dims && <span className="text-[10.5px] text-white/35">{p.dims}</span>}
          </div>
        </div>
        <BuyLinks p={p} />
      </div>
      {alts.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {alts.map((a) => (
            <button
              key={a.id}
              onClick={() => onTier(p.slot, a.tier, a.name)}
              title={a.name}
              className={`rounded-full border px-2 py-0.5 text-[10.5px] tabular-nums transition ${a.tier === p.tier ? 'border-white/50 bg-white/15 text-white' : 'border-white/10 text-white/50 hover:border-white/30 hover:text-white'}`}
            >
              {TIER_LABEL[a.tier]} · {money(a.price)}
            </button>
          ))}
        </div>
      )}
      {onRemove && (
        <button onClick={onRemove} className="mt-2 flex items-center gap-1 text-[11px] text-white/45 transition hover:text-rose-200">
          <Icon.trash className="h-3.5 w-3.5" /> Remove from room
        </button>
      )}
    </div>
  )
}

const CATALOG_GROUPS = ['All', 'Sofas', 'Chairs', 'Recliners', 'Ottomans & Benches', 'Beds & Bedding', 'Tables & Desks', 'Lighting', 'Storage', 'Books', 'Decor', 'Wall Decor', 'Textiles & Rugs', 'Plants', 'Flowers', 'Outdoor', 'Electronics', 'Kitchen', 'Kids']

function CatalogPanel({ cfg, onAdd, canAdd, inRoomIds, onUpload }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [limit, setLimit] = useState(60)
  const mode = useCatalogMode() // 'all' | 'eco' | 'luxury' — the member's choice, every room and every style
  const dq = useDeferredValue(q)
  useEffect(() => setLimit(60), [dq, group, mode])
  const custom = cfg.style === 'custom'
  const results = useMemo(() => {
    const terms = dq.toLowerCase().split(/\s+/).filter(Boolean)
    const seen = new Set()
    const sty = custom ? 'organic' : cfg.style
    const source = custom
      ? GLOBAL_PRODUCT_CATALOG.filter((p) => !TECH_SLOTS.has(p.slot) && !['plant', 'tv'].includes(p.cat3d)).map((p) => (p.tier === 'find' ? paletteFind(p) : paletteProduct(p)))
      : GLOBAL_PRODUCT_CATALOG
    return source.filter((p) => {
      if (p.tier === 'signature' && !p.styles.includes(sty)) return false
      if (group !== 'All' && p.group !== group) return false
      if (mode === 'eco' && !ecoMatchFor(p)) return false
      if (mode === 'luxury' && !isLuxury(p)) return false
      if (!terms.every((t) => p.keywords.includes(t))) return false
      const k = `${p.name}|${p.price}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
      .map((p) => ({ p, s: (p.badge === '#1 Viral' ? 3 : p.badge ? 1.5 : 0) + p.rating + (p.room === cfg.room ? 1.2 : 0) + (p.tier === 'find' ? 0.8 : 0) + (mode === 'eco' && ecoMatchFor(p)?.level === 'strong' ? 2 : 0) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq, group, mode, cfg.style, cfg.room, cfg.palette])
  const suggestions = ['recliner', 'books', 'wingback', 'candles', 'bean bag', 'wall art', 'pillows', 'monstera', 'oled']
  return (
    <div className="pb-4">
      {onUpload && <UploadPromo onUpload={onUpload} />}
      {custom && (
        <div className="mb-3 rounded-2xl border border-white/12 bg-white/[0.04] p-3">
          <div className="h-2.5 rounded-full" style={{ background: paletteCss(STYLE_BY_ID.custom.stops) }} />
          <div className="mt-2 text-[11.5px] leading-snug text-white/60">
            Showing only pieces made in <span className="text-white">your gradient</span>: {[...new Set(STYLE_BY_ID.custom.stops.map(paletteColorName))].join(', ')}.
          </div>
        </div>
      )}
      <div className="sticky top-0 z-10 -mx-4 bg-[rgba(12,11,10,0.92)] px-4 pb-3 pt-1 backdrop-blur-xl">
        <label className="flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.05] px-3.5 py-2.5 focus-within:border-white/35">
          <Icon.search className="h-4 w-4 text-white/50" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Search "recliner", "books", "barrel chair", "candles"…' className="w-full bg-transparent text-[13.5px] text-white placeholder-white/35 outline-none" aria-label="Search catalog" />
          {q && (
            <button onClick={() => setQ('')} aria-label="Clear search" className="text-white/50 hover:text-white">
              <Icon.close className="h-4 w-4" />
            </button>
          )}
        </label>
        <div className="mt-2.5 flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1" role="group" aria-label="Show all, eco choices or luxury">
          {[
            ['all', 'All'],
            ['eco', 'Eco choices'],
            ['luxury', 'Luxury'],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setCatalogMode(id)} aria-pressed={mode === id} data-mode={id} className={`flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11.5px] transition ${mode === id ? (id === 'eco' ? 'bg-[#9fd6a4] text-black' : 'bg-white text-black') : 'text-white/60 hover:text-white'}`}>
              {id === 'eco' && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3 w-3" aria-hidden="true">
                  <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M5 19c3-4 6-6.5 10-8.5" strokeLinecap="round" />
                </svg>
              )}
              {label}
            </button>
          ))}
        </div>
        {mode === 'eco' && (
          <div className="mt-2 text-[11px] leading-snug text-white/50">
            Pieces made of natural materials. The leaf is read from the product name — check the listing.{' '}
            <button onClick={() => openEcology()} className="text-[#bfe6c2] underline decoration-[#9fd6a4]/40 underline-offset-2 hover:text-white">
              How each one ends its life
            </button>
          </div>
        )}
        <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto">
          {CATALOG_GROUPS.map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] transition ${group === g ? 'border-white bg-white text-black' : 'border-white/12 text-white/60 hover:text-white'}`}>
              {g}
            </button>
          ))}
        </div>
        {!q && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-white/40">
            Trending searches:
            {suggestions.map((s) => (
              <button key={s} onClick={() => setQ(s)} className="text-white/65 underline decoration-white/20 underline-offset-2 hover:text-white">
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="text-[11px] text-white/35">{results.length} {mode === 'eco' ? 'eco ' : mode === 'luxury' ? 'luxury ' : ''}pieces{group !== 'All' ? ` in ${group}` : ''} · prices are Amazon's live prices</div>
      <div className="mt-2 space-y-1.5">
        {results.slice(0, limit).map((p) => {
          const here = inRoomIds.has(p.id)
          const fitsRoom = p.room === cfg.room && p.slot
          const addable = canAdd && (fitsRoom || p.cat3d)
          return (
            <div key={p.id} className="rounded-2xl border border-white/[0.05] bg-white/[0.025] px-3.5 py-3 transition hover:bg-white/[0.05]">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-white/40">
                    {p.brand} <Badge label={p.badge} /> <EcoTag p={p} />
                  </div>
                  <div className="mt-0.5 text-[13px] leading-snug text-white/90">
                    {p.swatch && <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle ring-1 ring-white/30" style={{ background: p.swatch }} />}
                    {p.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <PriceTag p={p} className="text-[13px]" />
                    <Rating p={p} />
                    <span className="text-[10.5px] text-white/35">{p.dims}</span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-white/35">{p.room ? `${ROOM_BY_ID[p.room].short} · ${p.styleTag}` : p.group}</div>
                </div>
                <div className="flex shrink-0 flex-col items-stretch gap-1">
                  <button
                    disabled={!addable || here}
                    onClick={() => onAdd(p)}
                    className="flex items-center justify-center gap-1 rounded-full bg-[#f4efe7] px-3 py-1.5 text-[11px] font-semibold text-black transition enabled:hover:bg-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
                    title={!canAdd ? 'Enter the studio to drop items into your room' : !addable ? `Designed for the ${ROOM_BY_ID[p.room]?.short}` : ''}
                  >
                    {here ? (
                      <>
                        <Icon.check className="h-3 w-3" /> In room
                      </>
                    ) : (
                      <>
                        <Icon.plus className="h-3 w-3" /> {fitsRoom ? 'Swap in' : 'Drop in 3D'}
                      </>
                    )}
                  </button>
                  <AmazonLink href={pickFor(p)?.url} target="_blank" rel="noopener noreferrer sponsored" className="rounded-full border border-white/12 px-3 py-1 text-center text-[10.5px] text-white/75 transition hover:bg-white hover:text-black">
                    {pickFor(p)?.exact === false ? 'Closest · Amazon' : 'Amazon'}
                  </AmazonLink>
                  {/* said honestly instead of a missing button (owner, Dec 24 2026) */}
                  {!exactUrl(pickFor(p)?.url) && <span className="px-1 text-center text-[9.5px] leading-tight text-white/35">Not on<br />Amazon.in yet</span>}
                  <a href={p.googleUrl} target="_blank" rel="noopener noreferrer" className="rounded-full px-3 py-0.5 text-center text-[10.5px] text-white/50 transition hover:text-white">
                    Google
                  </a>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {results.length > limit && (
        <button onClick={() => setLimit((l) => l + 60)} className="mt-3 w-full rounded-2xl border border-white/15 py-2.5 text-[12.5px] text-white/80 transition hover:border-white/35 hover:text-white">
          Show more · {results.length - limit} more pieces
        </button>
      )}
      <FeaturedPartnerAd />
    </div>
  )
}

/** Prominent "bring your own product" entry point. */
function UploadPromo({ onUpload, className = '' }) {
  return (
    <button onClick={onUpload} className={`group relative mb-3 mt-1 flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-left transition hover:border-white/35 hover:bg-white/[0.08] ${className}`}>
      <span className="absolute inset-0 opacity-30 transition group-hover:opacity-50" style={{ background: 'linear-gradient(110deg, rgba(255,120,120,.25), rgba(255,210,120,.18), rgba(120,220,170,.18), rgba(120,170,255,.22), rgba(200,140,255,.25))' }} />
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-black">
        <Icon.upload className="h-5 w-5" />
      </span>
      <span className="relative min-w-0">
        <span className="block text-[13.5px] font-semibold text-white">Add your own product</span>
        <span className="block text-[11.5px] leading-snug text-white/60">Upload a photo or screenshot of anything you love. We build it in 3D and add it to your room and cart.</span>
      </span>
      <Icon.arrow className="relative ml-auto h-4 w-4 shrink-0 text-white/60" />
    </button>
  )
}

function ShopDrawer({ open, tab, setTab, onClose, items, total, highlight, cfg, budget, onBundle, onBook, onTier, onRemoveExtra, onAdd, canAdd, onUpload, onArrange }) {
  const rowRefs = useRef({})
  useEffect(() => {
    if (open && tab === 'room' && highlight && rowRefs.current[highlight]) rowRefs.current[highlight].scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [open, highlight, tab])
  const groups = useMemo(() => {
    const g = {}
    items.forEach((p) => (g[p.extra ? (p.tier === 'upload' ? 'Your Photo Uploads' : 'Dropped-In Catalog Finds') : p.category] ||= []).push(p))
    return Object.entries(g)
  }, [items])
  const inRoomIds = useMemo(() => new Set(items.map((p) => p.baseId || p.id)), [items])
  const style = STYLE_BY_ID[cfg.style]
  const fee = whiteGloveFee(items.length)
  const over = budget !== Infinity && total > budget
  return (
    <aside
      inert={!open}
      className={`${glass} pointer-events-auto fixed bottom-3 right-3 top-3 z-30 flex w-[calc(100vw-1.5rem)] max-w-[450px] flex-col rounded-[28px] transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] ${open ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-[110%] opacity-0'}`}
      style={{ background: 'rgba(12,11,10,0.78)' }}
    >
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11.5px] text-white/50">
              <span className="h-2 w-2 rounded-full" style={{ background: style.ui.accent }} />
              {style.name} · {roomTitle(cfg, 'short')}
            </div>
            <h2 className="mt-1 font-serif text-[30px] font-light leading-none text-white">Shop & Build This Room</h2>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close drawer">
            <Icon.close className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 rounded-full border border-white/10 p-0.5 text-[12px] font-medium">
          {[
            ['room', `This Room · ${items.length}`],
            ['catalog', 'Browse Global Catalog & Search'],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`truncate rounded-full px-3 py-1.5 transition ${tab === id ? 'bg-white text-black' : 'text-white/60 hover:text-white'}`}>
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="thin-scroll flex-1 overflow-y-auto px-4">
        {tab === 'catalog' ? (
          <CatalogPanel cfg={cfg} onAdd={onAdd} canAdd={canAdd} inRoomIds={inRoomIds} onUpload={onUpload} />
        ) : (
          <>
            {groups.map(([cat, list]) => (
              <div key={cat} className="mb-4">
                <div className="px-2 pb-1.5 font-serif text-[15px] italic text-white/55">{cat}</div>
                <div className="space-y-1.5">
                  {list.map((p) => (
                    <RoomRow key={p.id} p={p} cfg={cfg} highlight={highlight === p.id} rowRef={(el) => (rowRefs.current[p.id] = el)} onTier={onTier} onRemove={p.extra ? () => onRemoveExtra(p.id) : null} />
                  ))}
                </div>
              </div>
            ))}
            <p className="px-2 pb-4 pt-1 text-[10.5px] leading-relaxed text-white/30">
              As an Amazon Associate we earn from qualifying purchases. {FINAL_PRICE_NOTE}
            </p>
          </>
        )}
      </div>
      {tab === 'catalog' ? (
        <footer className="border-t border-white/10 px-4 pb-4 pt-3">
          <button onClick={() => setTab('room')} className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left transition hover:border-white/30">
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-white/45">Your room · {items.length} pieces</span>
              <span className="mt-0.5 flex items-baseline gap-2">
                <span className="whitespace-nowrap font-serif text-[18px] leading-none tabular-nums text-white">{budget === Infinity ? "No limit" : `≈ ${pctOf(total, budget)}% of budget`}</span>
                <span className={`text-[11px] ${over ? 'text-rose-200' : 'text-white/40'}`}>{over ? 'Estimated over budget' : 'Live Amazon prices at checkout'}</span>
              </span>
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-black">
              Checkout <Icon.right className="h-3.5 w-3.5" />
            </span>
          </button>
        </footer>
      ) : (
      <footer className="space-y-2 border-t border-white/10 px-4 pb-4 pt-3">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/45">Option A · Buy items separately</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-serif text-[20px] leading-none text-white">{items.length} exact products</span>
              <span className={`text-[11px] ${over ? 'text-rose-200' : 'text-white/40'}`}>{over ? 'Estimated over budget' : "DIY · Amazon's live prices"}</span>
            </div>
          </div>
          <button onClick={onBundle} className="shrink-0 rounded-xl border border-white/20 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-white hover:text-black">
            Amazon checklist
          </button>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-amber-100/25 p-3.5" style={{ background: 'linear-gradient(130deg, rgba(180,140,80,.22), rgba(255,220,170,.06) 50%, rgba(180,140,80,.18))' }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-amber-100/70">Option B · Bulk order + white-glove setup</div>
              <div className="mt-0.5 font-serif text-[22px] leading-tight text-white">Amazon live prices + crew quote</div>
              <div className="mt-0.5 text-[11px] text-white/50">The crew buys, ships, packs & sets up the exact {items.length} products in your room</div>
            </div>
            <span className="rounded-full border border-amber-100/30 px-2 py-0.5 text-[9.5px] text-amber-100/85">Premium</span>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-white/60">Our vetted local setup crew delivers every item, unboxes, manages all cables, and places every piece in the exact spot shown in your 3D room.</p>
          <button onClick={onBook} className="group relative mt-3 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#f4efe7] py-2.5 text-[13px] font-semibold text-black transition hover:bg-white">
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/70 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
            <Icon.glove className="relative h-4 w-4" /> <span className="relative">Book Bulk Delivery & Pro Setup</span>
          </button>
          {onArrange && (
            <button onClick={onArrange} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#c8a96a]/45 py-2 text-[12px] font-medium text-[#efe8dc] transition hover:border-[#c8a96a] hover:bg-white/[0.04]">
              <span className="grid h-5 w-5 place-items-center rounded-full border border-[#c8a96a]/60 font-serif text-[11px] italic">L</span> Louis, arrange my room
            </button>
          )}
          <div className="mt-1.5 text-center text-[10.5px] text-white/40">Before or after you order, Louis can rearrange your pieces any time; the crew sets up the latest plan.</div>
          <div className="mt-1.5 text-center text-[10.5px] text-white/40">
            {SHOW_PRICES ? `White-glove ${fmt(WHITE_GLOVE.min)} – ${fmt(WHITE_GLOVE.max)}, scaled by item count` : 'Price confirmed with you before anything is charged'}
          </div>
        </div>
      </footer>
      )}
    </aside>
  )
}

function SceneLabels({ registry, hovered, items, lookup }) {
  const bind = (k) => (el) => (el ? registry.els.set(k, el) : registry.els.delete(k))
  const sponsored = UI_FLAGS.showSponsoredBadgesIn3D ? items.filter((p) => p.isSponsored && registry.anchors.get(p.id)?.primary && p.id !== hovered?.key) : []
  const hp = hovered && lookup(hovered.key)
  const total = hovered ? hovered.ids.reduce((s, id) => s + (lookup(id)?.price || 0), 0) : 0
  const base = 'absolute left-0 top-0 opacity-0 transition-opacity duration-300 will-change-transform'
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {sponsored.map((p) => (
        <div key={p.id} ref={bind(p.id)} className={base}>
          <div className="whitespace-nowrap rounded-full border border-white/15 bg-black/45 px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.14em] text-white/75 backdrop-blur-md">Sponsored · {p.brand}</div>
        </div>
      ))}
      {hp && (
        <div key={hovered.key} ref={bind('__tooltip')} className={base}>
          <div className="mb-2 max-w-[290px] rounded-2xl border border-white/10 bg-black/65 px-4 py-3 text-white shadow-2xl backdrop-blur-xl">
            <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
              {hp.brand} <Badge label={hp.badge} />
            </div>
            <div className="mt-0.5 font-serif text-[18px] leading-tight">{hp.name}</div>
            {hovered.ids.length > 1 && <div className="text-[11px] text-white/45">+ {hovered.ids.length - 1} matching piece{hovered.ids.length > 2 ? 's' : ''}</div>}
            <div className="mt-1 flex items-center gap-2 text-[12px] text-white/65">
              <span className="text-white/85">Click to shop</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- modals ---------- */

function Modal({ open, onClose, children, wide = false, z = 'z-50' }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className={`pointer-events-auto fixed inset-0 ${z} grid place-items-center p-4`}>
      <div className="absolute inset-0 animate-[fade_.35s_ease] bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`${glass} thin-scroll relative max-h-[92vh] w-full animate-[rise_.8s_cubic-bezier(.19,1,.22,1)] overflow-y-auto rounded-[6px] ${wide ? 'max-w-[920px]' : 'max-w-[560px]'}`}
        style={{ background: 'rgba(14,13,12,0.9)' }}
      >
        <button onClick={onClose} className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Close">
          <Icon.close className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  )
}

/**
 * Over-limit alert (owner, Dec 12, 2026): Louis tells the member a change takes the room above budget (also as a device
 * notification, louisAlert). They can type a new budget, raise it to what the room now needs, or cancel the change.
 */
function BudgetAlert({ alert, budget, onRevert, onContinue, onSetBudget }) {
  const [typed, setTyped] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    setTyped('')
    setErr('')
  }, [alert])
  if (!alert) return null
  const need = ceilInr(alert.total)
  const submit = (e) => {
    e.preventDefault()
    const inr = rupeesOf(typed, { box: true }) || 0 // "3 lakh", "2.5L", "75k", "₹3,00,000" (owner, Dec 20 2026)
    if (!inr || inr < 25000) return setErr('Type an amount of at least ₹25,000.')
    if (inr > 50000000) return setErr('Type an amount up to ₹5,00,00,000.')
    onSetBudget(toUsd(Math.round(inr)))
  }
  return (
    <div className="pointer-events-auto fixed inset-0 z-[60] grid place-items-center p-4">
      <div className="absolute inset-0 animate-[fade_.3s_ease] bg-black/45 backdrop-blur-[3px]" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Above your budget"
        className="relative w-full max-w-[480px] animate-[rise_.45s_cubic-bezier(.22,1,.36,1)] overflow-hidden rounded-[28px] border border-[#c8a96a]/25 p-7 text-center shadow-[0_30px_120px_-20px_rgba(0,0,0,.8)] backdrop-blur-2xl"
        style={{ background: 'linear-gradient(160deg, rgba(26,23,20,.9), rgba(12,11,10,.92))' }}
      >
        <div className="relative mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#c8a96a]/50 font-serif text-[20px] italic text-[#e6d3a8]">L</div>
        <div className="relative mt-4 text-[11px] font-medium uppercase tracking-[0.22em] text-white/45">Louis · your budget</div>
        <h3 className="relative mt-2 font-serif text-[28px] font-light leading-[1.08] text-white">
          {alert.roomOpen ? (
            <>Your {alert.label} needs more than its {fmt(budget)} room budget.</>
          ) : SHOW_PRICES ? (
            <>You exceeded your {fmt(budget)} limit by <span className="text-[#e6d3a8]">{fmt(alert.over)}</span>.</>
          ) : (
            <>This is above this room's {fmt(budget)} budget <span className="text-[#e6d3a8]">(≈ {Math.max(1, pctOf(alert.over, budget))}% over)</span>.</>
          )}
        </h3>
        <p className="relative mt-3 text-[13px] text-white/55">
          {alert.roomOpen ? (
            <>I placed only its essential pieces at their most affordable, and they still come to ≈ {pctOf(alert.total, budget)}% of this room's budget, estimated from current Amazon prices.</>
          ) : (
            <>
              {alert.label ? <>“{alert.label}” </> : 'Your last change '}
              {SHOW_PRICES ? <>brings the room to <span className="tabular-nums text-white">{fmt(alert.total)}</span>.</> : <>puts the room at ≈ {pctOf(alert.total, budget)}% of its budget, estimated from current Amazon prices.</>}
            </>
          )}{' '}
          Each room has its own budget. Would you like to change it?
        </p>
        <form onSubmit={submit} className="relative mt-5 flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] p-1.5 pl-4 focus-within:border-[#c8a96a]/60">
          <span className="text-[14px] text-white/60">₹</span>
          <input
            value={typed}
            onChange={(e) => (setTyped(e.target.value), setErr(''))}
            inputMode="numeric"
            aria-label="Type a new budget in rupees"
            placeholder={`New budget, e.g. ${toInr(need).toLocaleString('en-IN')}`}
            className="min-w-0 flex-1 bg-transparent py-2 text-[14px] text-white outline-none placeholder:text-white/30"
          />
          <button type="submit" className="rounded-xl bg-[#c8a96a] px-4 py-2 text-[12.5px] font-semibold text-black transition hover:bg-[#e6d3a8]">
            Set budget
          </button>
        </form>
        {err && <div className="relative mt-2 text-[11.5px] text-[#e8a0a0]">{err}</div>}
        <div className="relative mt-3 grid gap-2 sm:grid-cols-2">
          <button onClick={onContinue} className="rounded-2xl bg-[#f4efe7] px-4 py-3 text-[13px] font-semibold text-black transition hover:bg-white">
            Raise to {fmt(need)}
          </button>
          <button onClick={onRevert} className="rounded-2xl border border-white/20 px-4 py-3 text-[13px] font-medium text-white transition hover:border-white/40 hover:bg-white/10">
            {alert.roomOpen ? 'Cancel · go back' : 'Cancel · remove it'}
          </button>
        </div>
      </div>
    </div>
  )
}

function WhiteGloveModal({ open, onClose, onCta, ctaLabel }) {
  const steps = [
    ['Bulk order, one invoice', 'We place every order in your room on your behalf: one delivery window, one point of contact.'],
    ['Delivered & unboxed', 'Our vetted local crew brings everything in, unboxes, assembles and removes all packaging.'],
    ['Placed exactly as designed', 'Your 3D layout blueprint travels with the crew: zones, coordinates, lighting mood and cable routing.'],
  ]
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-8 md:p-10">
        <div className="font-serif text-[15px] italic text-amber-100/70">White-Glove Setup</div>
        <h3 className="mt-1 font-serif text-[40px] font-light leading-none text-white">Don't lift a finger.</h3>
        <ol className="mt-7 space-y-5">
          {steps.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[40px_1fr] gap-3">
              <span className="font-serif text-[36px] font-light leading-none text-white/35">{i + 1}</span>
              <div>
                <div className="text-[14.5px] font-medium text-white">{t}</div>
                <p className="mt-1 text-[13px] leading-relaxed text-white/55">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px] text-white/70">
          <span className="text-white">How pricing works:</span> you pay Amazon's live price for each exact product in your room, plus one quote from your setup crew covering delivery,
          packing, shipping & setup, based on how many pieces your room has. You approve the final number before anything is charged.
        </div>
        <button onClick={onCta} className="mt-7 flex items-center gap-2 rounded-full bg-[#f4efe7] px-6 py-3 text-[13.5px] font-medium text-black transition hover:bg-white">
          {ctaLabel} <Icon.right className="h-4 w-4" />
        </button>
      </div>
    </Modal>
  )
}

function BundleModal({ open, onClose, items, total, notify }) {
  const [opened, setOpened] = useState({})
  useEffect(() => {
    if (open) setOpened({})
  }, [open])
  const done = items.filter((p) => opened[p.id]).length
  const openAll = () => {
    let blocked = 0
    items.forEach((p) => {
      const u = exactUrl(p.amazonAffiliateUrl)
      if (u && !window.open(u, '_blank', 'noopener')) blocked++
    })
    setOpened(Object.fromEntries(items.map((p) => [p.id, true])))
    if (blocked) notify('Pop-ups were blocked. Use the links in the list instead.')
  }
  const copyList = async () => {
    const text = items.map((p) => `• ${p.name} (${p.brand})${SHOW_PRICES ? ` — ${fmt(p.price)}` : ''}\n  Amazon: ${p.amazonAffiliateUrl}\n  Google: ${p.googleUrl}`).join('\n') + (SHOW_PRICES ? `\n\nRoom total: ${fmt(total)}` : `\n\n${items.length} pieces · prices = Amazon's live prices at checkout`)
    try {
      await navigator.clipboard.writeText(text)
      notify('Shopping list copied')
    } catch {
      notify('Clipboard unavailable in this browser')
    }
  }
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-7 md:p-8">
        <div className="font-serif text-[15px] italic text-white/50">Option A · Buy items separately</div>
        <h3 className="mt-1 font-serif text-[34px] font-light leading-none text-white">{items.length} pieces, one checklist.</h3>
        <p className="mt-2 text-[12.5px] text-white/50">Open each piece at retail price, add it to your cart and tick through the list.</p>
        <div className="mt-5 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${(done / Math.max(1, items.length)) * 100}%` }} />
        </div>
        <div className="mt-1.5 text-[11px] text-white/40">
          {done} of {items.length} opened
        </div>
        <ol className="mt-4 space-y-1.5">
          {items.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${opened[p.id] ? 'border-white/5 bg-white/[0.02]' : 'border-white/10 bg-white/[0.04]'}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold ${opened[p.id] ? 'bg-white text-black' : 'border border-white/20 text-white/60'}`}>
                {opened[p.id] ? <Icon.check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`min-w-0 flex-1 truncate text-[13px] ${opened[p.id] ? 'text-white/45 line-through decoration-white/20' : 'text-white/90'}`}>{p.name}</span>
              <AmazonLink href={pickFor(p)?.url} target="_blank" rel="noopener noreferrer sponsored" onClick={() => setOpened((o) => ({ ...o, [p.id]: true }))} className="rounded-full border border-white/15 px-2 py-0.5 text-[10.5px] text-white/80 hover:bg-white hover:text-black">
                {pickFor(p)?.exact === false ? 'Closest · Amazon' : 'Amazon'}
              </AmazonLink>
              <a href={p.googleUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpened((o) => ({ ...o, [p.id]: true }))} className="text-[10.5px] text-white/50 hover:text-white">
                Google
              </a>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-baseline justify-between border-t border-white/10 pt-4">
          <span className="text-[12px] text-white/50">{items.length} exact products</span>
          <span className="max-w-[60%] text-right text-[12px] leading-snug text-white/70">{SHOW_PRICES ? fmt(total) : "Each priced live on Amazon. You pay what Amazon shows."}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={copyList} className="rounded-2xl border border-white/15 py-3 text-[13px] font-medium text-white transition hover:bg-white/10">
            Copy shopping list
          </button>
          <button onClick={openAll} className="rounded-2xl bg-[#f4efe7] py-3 text-[13px] font-semibold text-black transition hover:bg-white">
            Open all in new tabs
          </button>
        </div>
      </div>
    </Modal>
  )
}

function ConciergeModal({ open, onClose, cfg, items, placements, snapshot, accent }) {
  const [form, setForm] = useState({ zip: '', date: '', window: 'Morning (8–12)', name: '', contact: '', notes: '' })
  const [state, setState] = useState({ status: 'idle' })
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (open) {
      setState({ status: 'idle' })
      setCopied(false)
    }
  }, [open])
  const subtotal = sumPrice(items)
  const fee = whiteGloveFee(items.length)
  const blueprint = useMemo(() => buildBlueprint(cfg, items, placements, form, fee), [cfg, items, placements, form, fee])
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const canSubmit = /^\d{5}$/.test(form.zip) && form.date && form.contact.trim().length > 3 && state.status !== 'sending'
  const submit = async (e) => {
    e.preventDefault()
    if (!canSubmit) return
    setState({ status: 'sending' })
    const res = await submitInstallRequest({
      createdAt: new Date().toISOString(),
      form,
      package: { products: subtotal, whiteGlove: fee, total: subtotal + fee },
      configuration: { style: cfg.style, room: cfg.room, layout: { ...cfg[cfg.room], extras: (cfg[cfg.room].extras || []).map(({ image, ...x }) => x) } },
      items: items.map((p) => ({ id: p.baseId || p.id, name: p.name, price: p.price, zone: placements[p.id]?.zone, coords: placements[p.id]?.coords, buy: p.amazonAffiliateUrl })),
      blueprint,
    })
    setState({ status: 'done', ref: res.ref })
  }
  const copyBlueprint = async () => {
    try {
      await navigator.clipboard.writeText(`Request ${state.ref}\n\n${blueprint}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  const d = new Date(Date.now() + 3 * 864e5)
  const minDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const input = 'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[14px] text-white placeholder-white/30 outline-none transition focus:border-white/35 focus:bg-white/[0.07]'
  const label = 'block text-[11.5px] font-medium text-white/50'
  const style = STYLE_BY_ID[cfg.style]
  const rc = cfg[cfg.room]
  return (
    <Modal open={open} onClose={onClose} wide>
      {state.status === 'done' ? (
        <div className="p-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: accent, boxShadow: `0 0 40px ${accent}` }}>
            <Icon.check className="h-7 w-7 text-black" />
          </div>
          <h3 className="mt-5 font-serif text-[38px] font-light leading-none text-white">Your room is in good hands.</h3>
          <p className="mx-auto mt-3 max-w-md text-[13.5px] text-white/55">
            Request <span className="font-mono text-white">{state.ref}</span> is received with your 3D layout blueprint attached. Your concierge confirms the bulk order and delivery slot within 24 hours. Nothing is charged until then.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <button onClick={copyBlueprint} className="rounded-2xl border border-white/15 px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-white/10">
              {copied ? 'Blueprint copied ✓' : 'Copy layout blueprint'}
            </button>
            <button onClick={onClose} className="rounded-2xl bg-[#f4efe7] px-5 py-2.5 text-[13px] font-semibold text-black">
              Back to my room
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="grid md:grid-cols-[1.05fr_1fr]">
          <div className="border-b border-white/10 p-7 md:border-b-0 md:border-r md:p-8">
            <div className="font-serif text-[15px] italic text-amber-100/70">Option B · Bulk delivery & pro setup</div>
            <h3 className="mt-1 font-serif text-[32px] font-light leading-[0.98] text-white">Your concierge builds this exact room.</h3>
            {snapshot && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">
                <img src={snapshot} alt="Your designed room" className="aspect-[16/9] w-full object-cover" />
                <div className="flex items-center justify-between bg-black/40 px-3 py-1.5 text-[11px] text-white/50">
                  <span>3D layout render</span>
                  <span>
                    {style.name} · {roomTitle(cfg, 'short')}
                  </span>
                </div>
              </div>
            )}
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-3.5">
              <div className="mb-2 flex items-center justify-between text-[11.5px] font-medium text-white/50">
                <span>3D Room Layout Blueprint · {items.length} pieces</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: style.scene.accent }} /> {rc.cove ? 'Cove LEDs on' : 'Lamps only'}
                </span>
              </div>
              <ul className="thin-scroll max-h-56 space-y-2 overflow-y-auto pr-1">
                {items.map((p) => (
                  <li key={p.id} className="grid grid-cols-[1fr_auto] gap-x-3 text-[12px] leading-snug">
                    <span className="truncate text-white/85">{p.name}</span>
                    <span className="text-right text-[11px] font-medium" style={{ color: style.ui.accent }}>
                      {placements[p.id]?.zone || 'With parent piece'}
                    </span>
                    <span className="col-span-2 text-[10.5px] text-white/35">{placements[p.id]?.coords || p.placement}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="p-7 pt-14 md:p-8 md:pt-8">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={label} htmlFor="zip">ZIP code</label>
                <input id="zip" className={`${input} mt-1.5 font-mono tracking-widest`} inputMode="numeric" maxLength={5} placeholder="10013" value={form.zip} onChange={(e) => setForm((f) => ({ ...f, zip: e.target.value.replace(/\D/g, '') }))} />
              </div>
              <div>
                <label className={label} htmlFor="date">Delivery & setup date</label>
                <input id="date" type="date" min={minDate} className={`${input} mt-1.5 [color-scheme:dark]`} value={form.date} onChange={set('date')} />
              </div>
            </div>
            <label className={`${label} mt-3`} htmlFor="window">Arrival window</label>
            <select id="window" className={`${input} mt-1.5 [color-scheme:dark]`} value={form.window} onChange={set('window')}>
              <option>Morning (8–12)</option>
              <option>Afternoon (12–4)</option>
              <option>Evening (4–8)</option>
            </select>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input className={input} placeholder="Full name" value={form.name} onChange={set('name')} aria-label="Full name" />
              <input className={input} placeholder="Email or phone" value={form.contact} onChange={set('contact')} aria-label="Email or phone" />
            </div>
            <textarea className={`${input} mt-2 h-20 resize-none`} placeholder="Access notes: stairs, elevator booking, parking, outlet locations…" value={form.notes} onChange={set('notes')} aria-label="Access notes" />
            <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[12.5px]">
              <div className="flex justify-between gap-3 text-white/60">
                <span>Exact products · {items.length} pieces</span>
                <span className="text-right text-white">{SHOW_PRICES ? fmt(subtotal) : "Amazon's live prices"}</span>
              </div>
              <div className="flex justify-between gap-3 text-white/60">
                <span>Setup crew: delivery, packing, shipping, assembly & placement</span>
                <span className="shrink-0 text-right text-white">{SHOW_PRICES ? fmt(fee) : 'Crew quote'}</span>
              </div>
              <div className="border-t border-white/10 pt-2 text-[11.5px] leading-snug text-white/55">{FINAL_PRICE_NOTE}</div>
            </div>
            <button type="submit" disabled={!canSubmit} className="mt-4 w-full rounded-2xl bg-[#f4efe7] py-3.5 text-[14px] font-semibold text-black transition enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-35">
              {state.status === 'sending' ? 'Sending to your concierge…' : 'Submit Bulk Order & Blueprint'}
            </button>
            <p className="mt-2 text-center text-[11px] text-white/35">{canSubmit || state.status === 'sending' ? 'No charge until your concierge confirms.' : 'Add your ZIP, a date and a contact to continue.'}</p>
          </div>
        </form>
      )}
    </Modal>
  )
}

/* ---------- AI Photo-to-3D (runs fully in the browser) ---------- */

const UPLOAD_CATS = [
  { id: 'sofa', label: 'Sofa', h: 0.82, d: 0.95, minW: 1.4, maxW: 2.8, price: 1490 },
  { id: 'chair', label: 'Chair', h: 0.82, d: 0.8, minW: 0.55, maxW: 1.0, price: 690 },
  { id: 'lamp', label: 'Lamp', h: 1.55, d: 0.42, minW: 0.3, maxW: 0.6, price: 249 },
  { id: 'table', label: 'Table', h: 0.42, d: 0.7, minW: 0.8, maxW: 1.5, price: 590 },
  { id: 'desk', label: 'Desk', h: 0.76, d: 0.65, minW: 1.0, maxW: 1.8, price: 690 },
  { id: 'ottoman', label: 'Ottoman', h: 0.42, d: 0.55, minW: 0.45, maxW: 0.9, price: 249 },
  { id: 'plant', label: 'Plant', h: 1.5, d: 0.7, minW: 0.5, maxW: 1.0, price: 189 },
  { id: 'shelf', label: 'Shelf', h: 1.8, d: 0.38, minW: 0.6, maxW: 1.2, price: 390 },
  { id: 'cabinet', label: 'Cabinet', h: 0.8, d: 0.45, minW: 0.8, maxW: 2.0, price: 690 },
  { id: 'tv', label: 'TV', h: 0.9, d: 0.3, minW: 0.9, maxW: 2.0, price: 999 },
]
const UPLOAD_CAT = Object.fromEntries(UPLOAD_CATS.map((c) => [c.id, c]))

function colorName(hex) {
  const c = new THREE.Color(hex)
  const { h, s, l } = c.getHSL({})
  const H = h * 360
  if (l < 0.13) return 'black'
  if (s < 0.12) return l > 0.82 ? 'white' : l > 0.62 ? 'light grey' : l > 0.35 ? 'grey' : 'charcoal'
  if (l > 0.78 && (H < 60 || H > 330)) return 'cream'
  if (H < 15 || H >= 345) return l < 0.35 ? 'burgundy' : 'red'
  if (H < 40) return l < 0.32 ? 'brown' : l < 0.55 ? 'cognac' : s < 0.45 ? 'beige' : 'terracotta'
  if (H < 65) return l < 0.4 ? 'olive' : s > 0.55 ? 'mustard' : 'sand'
  if (H < 165) return l < 0.3 ? 'forest green' : s < 0.3 ? 'sage' : 'green'
  if (H < 200) return 'teal'
  if (H < 250) return l < 0.3 ? 'navy' : 'blue'
  if (H < 290) return 'purple'
  return 'pink'
}
function materialGuess(hex, cat) {
  const { h, s, l } = new THREE.Color(hex).getHSL({})
  const H = h * 360
  if (['table', 'desk', 'shelf'].includes(cat)) return H > 15 && H < 45 && s > 0.25 && l < 0.6 ? 'Walnut / oak wood' : l > 0.75 ? 'Travertine / lacquer' : l < 0.2 ? 'Black steel / marble' : 'Stone or painted wood'
  if (cat === 'lamp') return l > 0.7 ? 'Opal glass / paper shade' : H > 35 && H < 55 && s > 0.35 ? 'Brushed brass' : 'Metal & linen shade'
  if (cat === 'plant') return 'Faux foliage in ceramic pot'
  if (l > 0.74 && s < 0.35) return 'Bouclé / light textile'
  if (H > 15 && H < 40 && l > 0.2 && l < 0.5 && s > 0.3) return 'Cognac leather'
  if (l < 0.2) return 'Black leather / velvet'
  if (s < 0.15) return 'Linen / woven textile'
  return 'Velvet upholstery'
}

function analyzeImage(img) {
  const S = 140
  const sc = S / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)
  const w = Math.max(16, Math.round((img.naturalWidth || img.width) * sc))
  const h = Math.max(16, Math.round((img.naturalHeight || img.height) * sc))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  const px = (x, y) => (y * w + x) * 4
  // background = median-ish of the border ring
  let br = 0, bg = 0, bb = 0, bn = 0
  for (let x = 0; x < w; x++)
    for (const y of [0, 1, h - 2, h - 1]) {
      const i = px(x, y)
      br += data[i]; bg += data[i + 1]; bb += data[i + 2]; bn++
    }
  for (let y = 0; y < h; y++)
    for (const x of [0, 1, w - 2, w - 1]) {
      const i = px(x, y)
      br += data[i]; bg += data[i + 1]; bb += data[i + 2]; bn++
    }
  br /= bn; bg /= bn; bb /= bn
  // Per-row background (handles gradient backdrops): average of the 3 outermost pixels on each side.
  const rowBg = []
  for (let y = 0; y < h; y++) {
    let r = 0, g = 0, b = 0
    for (const x of [0, 1, 2, w - 3, w - 2, w - 1]) {
      const i = px(x, y)
      r += data[i]; g += data[i + 1]; b += data[i + 2]
    }
    rowBg.push([r / 6, g / 6, b / 6])
  }
  const raw = new Uint8Array(w * h)
  let rawCount = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = px(x, y)
      const [rr, rg, rb] = rowBg[y]
      const d1 = Math.hypot(data[i] - rr, data[i + 1] - rg, data[i + 2] - rb)
      const d2 = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb)
      if (data[i + 3] > 128 && Math.min(d1, d2) > 26) {
        raw[y * w + x] = 1
        rawCount++
      }
    }
  // Keep the main object only (drops screenshot text, prices, buttons): largest central blob after a small dilation.
  const dil = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!raw[y * w + x]) continue
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const X = x + dx, Y = y + dy
          if (X >= 0 && Y >= 0 && X < w && Y < h) dil[Y * w + X] = 1
        }
    }
  const label = new Int32Array(w * h)
  let bestLabel = 0, bestScore = 0, nl = 0
  const stack = []
  for (let start = 0; start < w * h; start++) {
    if (!dil[start] || label[start]) continue
    nl++
    let cnt = 0, sx = 0, sy = 0
    stack.push(start)
    label[start] = nl
    while (stack.length) {
      const q = stack.pop()
      const qx = q % w, qy = (q / w) | 0
      if (raw[q]) { cnt++; sx += qx; sy += qy }
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = qx + dx, Y = qy + dy
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue
          const n = Y * w + X
          if (dil[n] && !label[n]) { label[n] = nl; stack.push(n) }
        }
    }
    if (!cnt) continue
    const off = Math.hypot(sx / cnt / w - 0.5, sy / cnt / h - 0.5) / 0.71
    const score = cnt * (1 - 0.6 * off)
    if (score > bestScore) { bestScore = score; bestLabel = nl }
  }
  const mask = new Uint8Array(w * h)
  let minX = w, minY = h, maxX = 0, maxY = 0, count = 0
  const buckets = new Map()
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = y * w + x
      if (!raw[q] || label[q] !== bestLabel) continue
      const i = px(x, y)
      mask[q] = 1
      count++
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      const k = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5)
      const b = buckets.get(k) || [0, 0, 0, 0]
      b[0] += data[i]; b[1] += data[i + 1]; b[2] += data[i + 2]; b[3]++
      buckets.set(k, b)
    }
  if (count < w * h * 0.004 || !rawCount) {
    minX = Math.round(w * 0.2); maxX = Math.round(w * 0.8); minY = Math.round(h * 0.2); maxY = Math.round(h * 0.8)
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      mask[y * w + x] = 1
      const i = px(x, y)
      const k = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5)
      const b = buckets.get(k) || [0, 0, 0, 0]
      b[0] += data[i]; b[1] += data[i + 1]; b[2] += data[i + 2]; b[3]++
      buckets.set(k, b)
    }
    count = (maxX - minX + 1) * (maxY - minY + 1)
  }
  let top = null
  buckets.forEach((b) => (!top || b[3] > top[3]) && (top = b))
  const color = rgbHex(top[0] / top[3], top[1] / top[3], top[2] / top[3])
  const bw = maxX - minX + 1
  const bh = maxY - minY + 1
  const aspect = bw / bh
  const fill = count / (bw * bh)
  const band = (y0, y1) => {
    let c = 0
    for (let y = Math.round(minY + bh * y0); y < Math.round(minY + bh * y1); y++) for (let x = minX; x <= maxX; x++) c += mask[y * w + x]
    return c / Math.max(1, bw * Math.round(bh * (y1 - y0)))
  }
  const topFill = band(0, 0.25)
  const botFill = band(0.6, 1)
  const { h: hue, s: sat } = new THREE.Color(color).getHSL({})
  const green = hue * 360 > 70 && hue * 360 < 170 && sat > 0.2
  let category
  if (green && aspect < 1.4) category = 'plant'
  else if (aspect >= 1.55) category = topFill > botFill * 1.6 ? (aspect < 2.1 ? 'desk' : 'table') : 'sofa'
  else if (aspect >= 1.1) category = topFill > botFill * 1.6 ? 'desk' : fill > 0.6 ? 'sofa' : 'chair'
  else if (aspect >= 0.62) category = fill > 0.82 && aspect > 0.9 ? 'ottoman' : 'chair'
  else category = fill < 0.55 ? 'lamp' : 'shelf'
  const confidence = Math.round(78 + Math.min(19, Math.abs(Math.log(aspect)) * 14 + fill * 6))
  // silhouette preview
  const mv = document.createElement('canvas')
  mv.width = w
  mv.height = h
  const mctx = mv.getContext('2d')
  const md = mctx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const on = mask[i]
    md.data[i * 4] = on ? 255 : 10
    md.data[i * 4 + 1] = on ? 255 : 10
    md.data[i * 4 + 2] = on ? 255 : 12
    md.data[i * 4 + 3] = 255
  }
  mctx.putImageData(md, 0, 0)
  mctx.strokeStyle = '#7dd3fc'
  mctx.lineWidth = 1
  mctx.strokeRect(minX + 0.5, minY + 0.5, bw - 1, bh - 1)
  // thumbnail for the drawer / saved room
  const tv = document.createElement('canvas')
  const ts = 160 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)
  tv.width = Math.round((img.naturalWidth || img.width) * ts)
  tv.height = Math.round((img.naturalHeight || img.height) * ts)
  tv.getContext('2d').drawImage(img, 0, 0, tv.width, tv.height)
  return { aspect, fill, color, category, confidence, silhouette: mv.toDataURL(), thumb: tv.toDataURL('image/jpeg', 0.82), cutout: cutoutPhoto(img, mask, w, h) }
}

/**
 * Exact-look cut-out: the customer's own photo, background removed at high resolution, cropped to the product.
 * The coarse mask picks WHICH object; the fine pass decides every edge pixel; holes inside the object are kept.
 */
function cutoutPhoto(img, lowMask, lw, lh) {
  const NW = img.naturalWidth || img.width
  const NH = img.naturalHeight || img.height
  const S = 1024 / Math.max(NW, NH)
  const W = Math.max(16, Math.round(NW * Math.min(1, S)))
  const H = Math.max(16, Math.round(NH * Math.min(1, S)))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, W, H)
  const id = ctx.getImageData(0, 0, W, H)
  const d = id.data
  // coarse object mask, dilated by 2 coarse cells, sampled at full res
  const near = new Uint8Array(lw * lh)
  for (let y = 0; y < lh; y++)
    for (let x = 0; x < lw; x++) {
      if (!lowMask[y * lw + x]) continue
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const X = x + dx, Y = y + dy
          if (X >= 0 && Y >= 0 && X < lw && Y < lh) near[Y * lw + X] = 1
        }
    }
  const rowBg = []
  for (let y = 0; y < H; y++) {
    let r = 0, g = 0, b = 0
    for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) {
      const i = (y * W + x) * 4
      r += d[i]; g += d[i + 1]; b += d[i + 2]
    }
    rowBg.push([r / 6, g / 6, b / 6])
  }
  const fg = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    const ly = Math.min(lh - 1, Math.floor((y / H) * lh))
    const [rr, rg, rb] = rowBg[y]
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      if (d[i + 3] < 128) continue
      if (!near[ly * lw + Math.min(lw - 1, Math.floor((x / W) * lw))]) continue
      if (Math.hypot(d[i] - rr, d[i + 1] - rg, d[i + 2] - rb) > 22) fg[y * W + x] = 1
    }
  }
  // background = everything reachable from the border without crossing the object
  const bg = new Uint8Array(W * H)
  const st = []
  const push = (q) => {
    if (!bg[q] && !fg[q]) {
      bg[q] = 1
      st.push(q)
    }
  }
  for (let x = 0; x < W; x++) push(x), push((H - 1) * W + x)
  for (let y = 0; y < H; y++) push(y * W), push(y * W + W - 1)
  while (st.length) {
    const q = st.pop()
    const x = q % W, y = (q / W) | 0
    if (x > 0) push(q - 1)
    if (x < W - 1) push(q + 1)
    if (y > 0) push(q - W)
    if (y < H - 1) push(q + W)
  }
  // keep the biggest connected piece (drops stray text / buttons that survived)
  const lab = new Int32Array(W * H)
  const parts = [0]
  let best = 0, bestN = 0, n = 0
  for (let s0 = 0; s0 < W * H; s0++) {
    if (bg[s0] || lab[s0]) continue
    n++
    let c = 0
    let bx0 = W, by0 = H, bx1 = 0, by1 = 0
    st.push(s0)
    lab[s0] = n
    while (st.length) {
      const q = st.pop()
      c++
      const x = q % W, y = (q / W) | 0
      if (x < bx0) bx0 = x
      if (x > bx1) bx1 = x
      if (y < by0) by0 = y
      if (y > by1) by1 = y
      for (const nb of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1]) if (nb >= 0 && !bg[nb] && !lab[nb]) (lab[nb] = n), st.push(nb)
    }
    parts.push({ c, bx0, by0, bx1, by1 })
    if (c > bestN) (bestN = c), (best = n)
  }
  if (bestN < W * H * 0.01) return null
  const B = parts[best]
  const gx = (B.bx1 - B.bx0) * 0.06 + 4
  const gy = (B.by1 - B.by0) * 0.06 + 4
  const keepPart = new Uint8Array(n + 1)
  keepPart[best] = 1
  for (let k = 1; k <= n; k++) {
    const P = parts[k]
    if (k === best || P.c < bestN * 0.004) continue
    // a leg, a handle or a lamp shade: touching (or almost) the main body's outline
    if (P.bx1 >= B.bx0 - gx && P.bx0 <= B.bx1 + gx && P.by1 >= B.by0 - gy && P.by0 <= B.by1 + gy) keepPart[k] = 1
  }
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let q = 0; q < W * H; q++) {
    const keep = !!keepPart[lab[q]]
    d[q * 4 + 3] = keep ? 255 : 0
    if (keep) {
      const x = q % W, y = (q / W) | 0
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  // a soft one-pixel edge (no jagged stair-steps in 3D); the colours inside are untouched
  const a0 = new Uint8Array(W * H)
  for (let q = 0; q < W * H; q++) a0[q] = d[q * 4 + 3]
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const q = y * W + x
      if (!a0[q]) continue
      let s = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += a0[q + dy * W + dx]
      if (s < 255 * 9) d[q * 4 + 3] = Math.round(s / 9)
    }
  ctx.putImageData(id, 0, 0)
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  let url = out.toDataURL('image/webp', 1) // lossless: the photo's exact colours
  if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/png')
  return { url, aspect: out.width / out.height }
}

/** Procedural "phone photos" for trying the scanner without an upload. */
function samplePhoto(kind) {
  const cv = document.createElement('canvas')
  cv.width = 640
  cv.height = 480
  const c = cv.getContext('2d')
  const g = c.createLinearGradient(0, 0, 0, 480)
  g.addColorStop(0, '#f2efea')
  g.addColorStop(1, '#e6e1d9')
  c.fillStyle = g
  c.fillRect(0, 0, 640, 480)
  const shadow = (x, y, rx) => {
    const s = c.createRadialGradient(x, y, 0, x, y, rx)
    s.addColorStop(0, 'rgba(0,0,0,.18)')
    s.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = s
    c.fillRect(x - rx, y - 30, rx * 2, 60)
  }
  const rr = (x, y, w, h, r, col) => {
    c.fillStyle = col
    rrect(c, x, y, w, h, r)
    c.fill()
  }
  if (kind === 'sofa') {
    shadow(320, 372, 260)
    rr(80, 170, 480, 120, 40, '#8f6a4e')
    rr(70, 240, 500, 110, 34, '#9c7556')
    rr(60, 220, 70, 140, 30, '#86624a')
    rr(510, 220, 70, 140, 30, '#86624a')
    rr(140, 250, 175, 50, 20, '#a57d5d')
    rr(325, 250, 175, 50, 20, '#a57d5d')
    c.fillStyle = '#3a2a1f'
    c.fillRect(100, 350, 10, 22)
    c.fillRect(530, 350, 10, 22)
  } else if (kind === 'lamp') {
    shadow(320, 440, 90)
    rr(270, 425, 100, 14, 7, '#2b2622')
    c.fillStyle = '#2b2622'
    c.fillRect(316, 170, 8, 260)
    c.fillStyle = '#efe1c6'
    c.beginPath()
    c.ellipse(320, 130, 82, 70, 0, 0, Math.PI * 2)
    c.fill()
  } else {
    shadow(320, 420, 150)
    rr(200, 110, 240, 180, 60, '#3d5a73')
    rr(180, 250, 280, 90, 36, '#45667f')
    rr(165, 220, 50, 130, 22, '#3a566d')
    rr(425, 220, 50, 130, 22, '#3a566d')
    c.fillStyle = '#c9a46b'
    ;[[205, 340], [425, 340]].forEach(([x, y]) => c.fillRect(x, y, 10, 70))
  }
  return cv.toDataURL('image/png')
}

const SCAN_STEPS = ['Normalising photo & lighting', 'Segmenting silhouette from background', 'Detecting furniture category', 'Extracting dominant colour & material', 'Reconstructing proportional 3D mesh', 'Optimising PBR materials for real-time']

const PREVIEW_SLOTS = [
  ['living', 'sofa', 'sectional'], ['living', 'accentchair', 'base'], ['living', 'rug', 'base'], ['living', 'pouf', 'base'],
  ['bedroom', 'bed', 'upholstered'], ['living', 'art', 'base'],
]
function PaletteModal({ open, onClose, initial, onApply, ctaLabel }) {
  const [stops, setStops] = useState(initial)
  const [preset, setPreset] = useState(null)
  useEffect(() => {
    if (open) {
      setStops(initial)
      setPreset(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (i, c) => {
    setPreset(null)
    setStops((s) => s.map((x, k) => (k === i ? c : x)))
  }
  const randomize = () => {
    const h0 = Math.random() * 360
    const n = 3 + Math.floor(Math.random() * 2)
    const c = new THREE.Color()
    setPreset(null)
    setStops(Array.from({ length: n }, (_, i) => '#' + c.setHSL(((h0 + i * (40 + Math.random() * 40)) % 360) / 360, 0.45 + Math.random() * 0.35, 0.45 + Math.random() * 0.3, THREE.SRGBColorSpace).getHexString()))
  }
  // Preview the products this gradient produces (same naming engine the studio uses).
  const preview = useMemo(() => {
    if (!open) return []
    const prev = paletteKey === stops.join() ? null : STYLE_BY_ID.custom.stops
    setCustomPalette(stops)
    const list = PREVIEW_SLOTS.map(([room, slot, v]) => candidatesFor(room, 'custom', slot, v)[1] || candidatesFor(room, 'custom', slot, v)[0]).filter(Boolean)
    if (prev) setCustomPalette(prev)
    return list
  }, [stops, open])
  return (
    <Modal open={open} onClose={onClose} wide z="z-[70]">
      <div className="p-7 md:p-9">
        <div className="flex items-center gap-2 font-serif text-[15px] italic text-white/55">
          <span className="h-4 w-4 rounded-full" style={{ background: RAINBOW }} /> Customize Rainbow
        </div>
        <h3 className="mt-1 font-serif text-[36px] font-light leading-none text-white">Design with your own gradient.</h3>
        <p className="mt-2 max-w-xl text-[13px] text-white/50">Pick 2–5 colours. Your 3D room, every product and the whole catalog switch to pieces in these colours only, with shopping links that search for each exact colour.</p>
        <div className="mt-6 h-16 rounded-2xl ring-1 ring-white/15" style={{ background: paletteCss(stops) }} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {stops.map((c, i) => (
            <div key={i} className="flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] py-1 pl-1 pr-2.5">
              <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full ring-1 ring-white/25" style={{ background: c }}>
                <input type="color" value={c} onChange={(e) => set(i, e.target.value)} aria-label={`Gradient colour ${i + 1}`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
              <span className="text-[11.5px] text-white/75">{paletteColorName(c)}</span>
              {stops.length > 2 && (
                <button onClick={() => setStops((s) => s.filter((_, k) => k !== i))} aria-label={`Remove colour ${i + 1}`} className="ml-0.5 text-white/35 transition hover:text-white">
                  <Icon.close className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
          {stops.length < 5 && (
            <button onClick={() => setStops((s) => [...s, mixHex(s[s.length - 1], '#ffffff', 0.35)])} className="flex items-center gap-1 rounded-full border border-dashed border-white/25 px-3 py-2 text-[12px] text-white/70 transition hover:border-white/50 hover:text-white">
              <Icon.plus className="h-3.5 w-3.5" /> Add colour
            </button>
          )}
          <button onClick={randomize} className="rounded-full border border-white/15 px-3 py-2 text-[12px] text-white/70 transition hover:border-white/40 hover:text-white">
            ✦ Surprise me
          </button>
        </div>
        <div className="mt-5 text-[11px] uppercase tracking-[0.14em] text-white/40">Presets</div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PALETTE_PRESETS.map((p) => (
            <button key={p.name} onClick={() => { setStops(p.stops); setPreset(p.name) }} className={`rounded-2xl border p-2 text-left transition ${preset === p.name ? 'border-white/60 bg-white/[0.08]' : 'border-white/10 hover:border-white/30'}`}>
              <div className="h-7 rounded-xl" style={{ background: paletteCss(p.stops) }} />
              <div className="mt-1.5 px-0.5 text-[11.5px] text-white/75">{p.name}</div>
            </button>
          ))}
        </div>
        <div className="mt-6 text-[11px] uppercase tracking-[0.14em] text-white/40">Products in your gradient</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {preview.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
              <span className="h-9 w-9 shrink-0 rounded-xl ring-1 ring-white/20" style={{ background: p.slot === 'art' ? paletteCss(stops, 135) : p.swatch }} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] text-white/90">{p.name}</div>
                <div className="text-[11px] text-white/45">{p.brand} · {money(p.price)}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button onClick={onClose} className="rounded-full px-4 py-2.5 text-[13px] text-white/60 transition hover:text-white">Cancel</button>
          <button onClick={() => onApply(stops)} className="flex items-center gap-2 rounded-full bg-[#f4efe7] px-6 py-3 text-[13.5px] font-semibold text-black transition hover:bg-white">
            {ctaLabel} <Icon.right className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Modal>
  )
}

function UploadModal({ open, onClose, onPlace, accent, z }) {
  const [src, setSrc] = useState(null)
  const [result, setResult] = useState(null)
  const [cat, setCat] = useState(null)
  const [step, setStep] = useState(-1)
  const [drag, setDrag] = useState(false)
  const [err, setErr] = useState('')
  const [own, setOwn] = useState({ name: '', price: '', url: '' })
  const [orig, setOrig] = useState(null)
  const [exactLook, setExactLook] = useState(true)
  const [dims, setDims] = useState({ w: '', d: '', h: '' }) // the real size in cm, from the product page (optional)
  const [sel, setSel] = useState(null)
  const [ai, setAi] = useState({ state: 'idle' })
  const fileRef = useRef()
  const boxRef = useRef()
  const dragFrom = useRef(null)
  const natural = useRef({ w: 1, h: 1 })
  const timers = useRef([])
  const sample = useClaudeSample()
  // Paste a screenshot straight from the clipboard (Ctrl/⌘+V).
  useEffect(() => {
    if (!open) return
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'))
      if (!item) return
      e.preventDefault()
      onFile(item.getAsFile())
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => {
    if (!open) {
      timers.current.forEach(clearTimeout)
      setSrc(null)
      setResult(null)
      setStep(-1)
      setErr('')
      setOwn({ name: '', price: '', url: '' })
      setDims({ w: '', d: '', h: '' })
      setOrig(null)
      setSel(null)
      setAi({ state: 'idle' })
    }
  }, [open])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const run = (dataUrl) => {
    timers.current.forEach(clearTimeout)
    setErr('')
    setSrc(dataUrl)
    setResult(null)
    setOwn({ name: '', price: '', url: '' })
    setDims({ w: '', d: '', h: '' })
    setAi({ state: 'idle' })
    setStep(0)
    const img = new Image()
    img.onload = () => {
      let r
      try {
        r = analyzeImage(img)
      } catch {
        setErr('That image could not be read. Try a JPG or PNG.')
        setStep(-1)
        return
      }
      const durs = [500, 850, 750, 650, 1000, 550]
      let t = 0
      durs.forEach((d, i) => {
        t += d
        timers.current.push(
          setTimeout(() => {
            setStep(i + 1)
            if (i === durs.length - 1) {
              setResult(r)
              setCat(r.category)
            }
          }, t)
        )
      })
    }
    img.onerror = () => {
      setErr('That file is not an image we can read.')
      setStep(-1)
    }
    img.src = dataUrl
  }
  const onFile = (f) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return setErr('Please choose an image file (JPG, PNG, HEIC exported as JPG).')
    if (f.size > 15 * 1024 * 1024) return setErr('That photo is over 15 MB. Try a smaller one.')
    const rd = new FileReader()
    rd.onload = () => choose(rd.result)
    rd.readAsDataURL(f)
  }
  /** New photo: let the customer box the exact object they want before scanning. */
  const choose = (dataUrl) => {
    timers.current.forEach(clearTimeout)
    setErr('')
    setResult(null)
    setStep(-1)
    setSel(null)
    setAi({ state: 'idle' })
    setOrig(dataUrl)
    setSrc(dataUrl)
    const im = new Image()
    im.onload = () => (natural.current = { w: im.naturalWidth, h: im.naturalHeight })
    im.src = dataUrl
  }
  const selecting = !!orig && src === orig && step < 0 && !result
  // Where the object-contain image actually sits inside the drop zone.
  const imgBox = () => {
    const r = boxRef.current.getBoundingClientRect()
    const { w, h } = natural.current
    const k = Math.min(r.width / w, r.height / h)
    const iw = w * k
    const ih = h * k
    return { left: r.left + (r.width - iw) / 2, top: r.top + (r.height - ih) / 2, w: iw, h: ih, cw: r.width, ch: r.height }
  }
  const frac = (e) => {
    const b = imgBox()
    return [Math.min(1, Math.max(0, (e.clientX - b.left) / b.w)), Math.min(1, Math.max(0, (e.clientY - b.top) / b.h))]
  }
  const onSelDown = (e) => {
    if (!selecting) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragFrom.current = frac(e)
    setSel(null)
  }
  const onSelMove = (e) => {
    if (!selecting || !dragFrom.current) return
    const [x, y] = frac(e)
    const [a, b] = dragFrom.current
    setSel({ x0: Math.min(a, x), y0: Math.min(b, y), x1: Math.max(a, x), y1: Math.max(b, y) })
  }
  const onSelUp = () => {
    dragFrom.current = null
    setSel((s0) => (s0 && (s0.x1 - s0.x0 < 0.03 || s0.y1 - s0.y0 < 0.03) ? null : s0))
  }
  const selStyle = () => {
    if (!sel || !boxRef.current) return null
    const b = imgBox()
    const r = boxRef.current.getBoundingClientRect()
    return { left: b.left - r.left + sel.x0 * b.w, top: b.top - r.top + sel.y0 * b.h, width: (sel.x1 - sel.x0) * b.w, height: (sel.y1 - sel.y0) * b.h }
  }
  const scanSelection = (whole) => {
    if (whole || !sel) return run(orig)
    const im = new Image()
    im.onload = () => {
      const W = im.naturalWidth
      const H = im.naturalHeight
      // a little breathing room so the background ring can be read
      const px = (sel.x1 - sel.x0) * 0.06
      const py = (sel.y1 - sel.y0) * 0.06
      const x0 = Math.max(0, sel.x0 - px) * W
      const y0 = Math.max(0, sel.y0 - py) * H
      const x1 = Math.min(1, sel.x1 + px) * W
      const y1 = Math.min(1, sel.y1 + py) * H
      const cv = document.createElement('canvas')
      const sc = Math.min(1, 1200 / Math.max(x1 - x0, y1 - y0))
      cv.width = Math.max(8, Math.round((x1 - x0) * sc))
      cv.height = Math.max(8, Math.round((y1 - y0) * sc))
      cv.getContext('2d').drawImage(im, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height)
      run(cv.toDataURL('image/png'))
    }
    im.src = orig
  }
  /** Optional: Claude looks at the selected object and names it precisely (runs on the viewer's own Claude account). */
  const identify = async () => {
    if (!sample || !src) return
    const ctl = new AbortController()
    setAi({ state: 'busy', ctl })
    try {
      const blob = await (await fetch(src)).blob()
      const out = await sample.json(
        `You are a furniture and electronics identification assistant for a home-shopping app. Look at the attached image (a cropped photo or screenshot of ONE product).
Return ONLY a JSON object: {"category": one of ${JSON.stringify(UPLOAD_CATS.map((c) => c.id))}, "name": short generic product name with colour and material (max 8 words, no brand unless the brand or model is clearly visible in the image), "brand": brand ONLY if clearly visible as text or an unmistakable logo, otherwise "", "color_hex": dominant colour as #rrggbb, "material": main material, "search": a precise shopping search query (max 9 words), "confidence": 0-100, "notes": one short sentence on anything you are unsure about}.
Do not guess a brand or model you cannot see. If the image does not show a home product, set confidence below 20.`,
        { images: [blob], signal: ctl.signal, modelTier: 'default', cache: false }
      )
      if (!out || typeof out !== 'object') throw { code: 'bad' }
      const catOk = UPLOAD_CAT[out.category] ? out.category : null
      if (catOk) setCat(catOk)
      setOwn((o) => ({ ...o, name: o.name || String(out.name || '').slice(0, 80) }))
      setAi({ state: 'done', out: { ...out, category: catOk, search: String(out.search || '').slice(0, 90), brand: String(out.brand || '').slice(0, 40), notes: String(out.notes || '').slice(0, 160), confidence: Math.max(0, Math.min(100, Number(out.confidence) || 0)) } })
    } catch (e) {
      if (e?.name === 'AbortError') return setAi({ state: 'idle' })
      const code = e?.code
      setAi({ state: 'error', msg: code === 'not_granted' || code === 'sampling_disabled' || code === 'capability_disabled' ? 'Claude identification is not available in this view.' : code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : 'Claude could not identify this one. The on-device scan still works.' })
    }
  }
  const scanning = step >= 0 && !result
  const C = result && UPLOAD_CAT[cat]
  const width = C ? Math.min(C.maxW, Math.max(C.minW, C.h * result.aspect * (cat === 'lamp' ? 1 : 1))) : 0
  const material = result ? materialGuess(result.color, cat) : ''
  const query = ai.state === 'done' && ai.out.search ? `${ai.out.brand ? ai.out.brand + ' ' : ''}${ai.out.search}` : result ? `${colorName(result.color)} ${material.split('/')[0].trim().toLowerCase()} ${C.label.toLowerCase()}` : ''
  const autoName = result && C ? `Your ${C.label} — ${colorName(result.color)} ${material.split('/')[0].trim().toLowerCase()}` : ''
  const estPrice = result && C ? Math.round((C.price * (0.8 + width / C.maxW / 2)) / 10) * 10 : 0
  const ownUrl = /^https?:\/\/\S+\.\S+/i.test(own.url.trim()) ? own.url.trim() : ''
  // THE REAL SIZE: what the customer typed (cm, from the product page) wins; a side left empty follows the photo's own proportions
  const cm = (v) => {
    const n = Number(String(v).replace(',', '.').replace(/[^0-9.]/g, ''))
    return n >= 5 && n <= 800 ? n / 100 : 0
  }
  const exactNow = !!(result?.cutout && exactLook)
  const aspect = exactNow ? result.cutout.aspect : 0
  const tw = cm(dims.w)
  const th = cm(dims.h)
  const realW = tw || (th && aspect ? th * aspect : width)
  const realH = th || (exactNow ? realW / aspect : C ? C.h : 0)
  const realD = cm(dims.d) || (C ? Math.min(C.d, Math.max(0.3, realW * 0.9)) : 0)
  const typed = !!(tw || th || cm(dims.d))
  const stretched = exactNow && tw && th && Math.abs(tw / th / aspect - 1) > 0.15
  const place = () => {
    const price = Number(String(own.price).replace(/[^0-9.]/g, ''))
    const exact = exactNow
    const width = realW
    const hgt = realH
    onPlace({
      cat3d: cat,
      color: result.color,
      photo: exact ? result.cutout.url : undefined,
      size: [width, hgt, realD],
      name: own.name.trim() || autoName,
      price: price > 0 ? Math.round(price) : estPrice,
      estimated: !(price > 0),
      ownUrl,
      q: own.name.trim() ? `${own.name.trim()}` : query,
      image: result.thumb,
      dims: `${Math.round(width * 100)} × ${Math.round(realD * 100)} × ${Math.round(hgt * 100)} cm${typed ? '' : ' (est.)'}`,
    })
  }
  return (
    <Modal open={open} onClose={onClose} wide>
      <div className="p-7 md:p-9">
        <div className="flex items-center gap-2 font-serif text-[15px] italic text-white/55">
          <Icon.spark className="h-4 w-4" style={{ color: accent }} /> Add your own product · AI Photo-to-3D
        </div>
        <h3 className="mt-1 font-serif text-[36px] font-light leading-none text-white">Bring any piece you love into your room.</h3>
        <p className="mt-2 max-w-xl text-[13px] text-white/50">
          Upload a photo or a <span className="text-white/80">screenshot</span> of any product, from any store, Instagram or your own home. You can also paste it with <kbd className="rounded border border-white/20 px-1 font-sans text-[11px] text-white/80">Ctrl / ⌘ + V</kbd>.
          We read its silhouette, category, colour and material, then build a proportional 3D model in your room. Your image stays in this browser.
        </p>
        <div className="mt-6 grid gap-5 md:grid-cols-[1.1fr_1fr]">
          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDrag(false)
                onFile(e.dataTransfer.files?.[0])
              }}
              ref={boxRef}
              onClick={() => !scanning && !src && fileRef.current?.click()}
              onPointerDown={onSelDown}
              onPointerMove={onSelMove}
              onPointerUp={onSelUp}
              onPointerCancel={onSelUp}
              role="button"
              tabIndex={0}
              aria-label={selecting ? 'Drag a box around the product you want' : 'Upload a photo'}
              onKeyDown={(e) => !src && (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              style={{ touchAction: selecting ? 'none' : undefined }}
              className={`relative grid aspect-[4/3] place-items-center overflow-hidden rounded-3xl border border-dashed transition ${selecting ? 'cursor-crosshair' : src ? '' : 'cursor-pointer'} ${drag ? 'border-white/70 bg-white/10' : 'border-white/20 bg-white/[0.03] hover:border-white/40'}`}
            >
              {src ? (
                <>
                  <img src={src} alt="Your upload" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain" />
                  {selecting && sel && <div className="pointer-events-none absolute rounded-md border-2" style={{ ...selStyle(), borderColor: accent, boxShadow: '0 0 0 9999px rgba(0,0,0,.55)' }} />}
                  {selecting && !sel && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-max rounded-full bg-black/70 px-3 py-1.5 text-[12px] text-white">Drag a box around the product you want</div>
                  )}
                  {scanning && <div className="scanline absolute inset-0" style={{ '--scan': accent }} />}
                  {result && <img src={result.silhouette} alt="Detected silhouette" className="absolute bottom-3 right-3 w-28 rounded-xl border border-white/20 opacity-90 [image-rendering:pixelated]" />}
                </>
              ) : (
                <div className="px-6 text-center">
                  <Icon.upload className="mx-auto h-8 w-8 text-white/60" />
                  <div className="mt-3 text-[14px] font-medium text-white">Drop a photo or screenshot, click to browse, or paste it</div>
                  <div className="mt-1 text-[12px] text-white/45">Product-page screenshots work great · one piece on a plain background · JPG / PNG / WebP</div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
            {orig && !scanning && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {selecting ? (
                  <>
                    <button onClick={() => scanSelection(false)} disabled={!sel} className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-black transition disabled:opacity-40" style={{ background: accent }}>
                      Scan selected object
                    </button>
                    <button onClick={() => scanSelection(true)} className="rounded-full border border-white/20 px-3.5 py-2 text-[12px] text-white/80 transition hover:border-white/50 hover:text-white">
                      Use whole image
                    </button>
                  </>
                ) : (
                  <button onClick={() => choose(orig)} className="rounded-full border border-white/20 px-3.5 py-2 text-[12px] text-white/80 transition hover:border-white/50 hover:text-white">
                    Select a different object
                  </button>
                )}
                <button onClick={() => fileRef.current?.click()} className="rounded-full px-2 py-2 text-[12px] text-white/55 underline-offset-2 hover:text-white hover:underline">
                  Choose another photo
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px] text-white/45">
              No photo handy? Try a sample:
              {['sofa', 'chair', 'lamp'].map((k) => (
                <button key={k} disabled={scanning} onClick={() => {
                    setOrig(null)
                    run(samplePhoto(k))
                  }} className="rounded-full border border-white/15 px-2.5 py-1 capitalize text-white/75 transition hover:border-white/40 hover:text-white disabled:opacity-40">
                  {k}
                </button>
              ))}
            </div>
            {err && <div className="mt-2 text-[12px] text-rose-200">{err}</div>}
          </div>
          <div>
            {step < 0 && !result && (
              <div className="grid h-full place-items-center rounded-3xl border border-white/10 bg-white/[0.02] p-6 text-center text-[12.5px] text-white/40">
                {selecting ? (
                  <div className="max-w-[260px] space-y-2">
                    <div className="text-[13.5px] text-white/80">Which piece do you want?</div>
                    <div>Screenshots often show several items, prices and buttons. Drag a box around just the product you want, then press <span className="text-white/75">Scan selected object</span>.</div>
                  </div>
                ) : (
                  'The AI scan pipeline appears here.'
                )}
              </div>
            )}
            {step >= 0 && (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-baseline justify-between text-[11.5px] text-white/50">
                  <span>AI Vision & Mesh Reconstruction</span>
                  <span className="tabular-nums">{Math.round((Math.min(step, SCAN_STEPS.length) / SCAN_STEPS.length) * 100)}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(Math.min(step, SCAN_STEPS.length) / SCAN_STEPS.length) * 100}%`, background: '#c8a96a' }} />
                </div>
                <ol className="mt-4 space-y-2">
                  {SCAN_STEPS.map((s, i) => (
                    <li key={s} className={`flex items-center gap-2.5 text-[12.5px] transition ${i < step ? 'text-white/80' : i === step ? 'text-white' : 'text-white/30'}`}>
                      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full ${i < step ? 'bg-white text-black' : i === step ? 'border border-white/60' : 'border border-white/15'}`}>
                        {i < step ? <Icon.check className="h-2.5 w-2.5" /> : i === step ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> : null}
                      </span>
                      {s}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {result && C && (
              <div className="mt-3 animate-[rise_.5s_ease] rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 rounded-xl ring-1 ring-white/20" style={{ background: result.color }} />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium capitalize text-white">
                      {C.label} · {result.confidence}% match
                    </div>
                    <div className="text-[11.5px] text-white/50">
                      <span className="font-mono">{result.color.toUpperCase()}</span> · {material}
                    </div>
                  </div>
                </div>
                {sample && (
                  <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                    {ai.state === 'idle' && (
                      <button onClick={identify} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 py-2 text-[12.5px] text-white transition hover:border-white/50">
                        <Icon.spark className="h-3.5 w-3.5" style={{ color: accent }} /> Identify it exactly with Claude
                      </button>
                    )}
                    {ai.state === 'busy' && (
                      <div className="flex items-center justify-between text-[12px] text-white/70">
                        <span className="animate-pulse">Claude is looking at your selection…</span>
                        <button onClick={() => ai.ctl?.abort()} className="rounded-full border border-white/20 px-2.5 py-1 text-[11px] text-white/70 hover:text-white">Stop</button>
                      </div>
                    )}
                    {ai.state === 'error' && <div className="text-[12px] text-amber-200/85">{ai.msg}</div>}
                    {ai.state === 'done' && (
                      <div className="text-[12px] text-white/70">
                        <div className="text-white">
                          {ai.out.brand ? `${ai.out.brand} · ` : ''}
                          {String(ai.out.name || '')}
                        </div>
                        <div className="mt-0.5 text-white/50">
                          {String(ai.out.material || '')} · Claude is {ai.out.confidence}% sure{ai.out.notes ? ` · ${ai.out.notes}` : ''}
                        </div>
                        <div className="mt-1 text-white/45">Search links below now use: “{query}”</div>
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-3 text-[11px] text-white/40">Not right? Pick the category:</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {UPLOAD_CATS.map((c) => (
                    <button key={c.id} onClick={() => setCat(c.id)} className={`rounded-full border px-2.5 py-1 text-[11px] transition ${cat === c.id ? 'border-white bg-white text-black' : 'border-white/12 text-white/60 hover:text-white'}`}>
                      {c.label}
                    </button>
                  ))}
                </div>
                {result.cutout && (
                  <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-2.5">
                    <img src={result.cutout.url} alt="Your product, background removed" className="h-14 w-20 shrink-0 rounded-lg bg-[repeating-conic-gradient(#2a2a2a_0_25%,#1c1c1c_0_50%)] bg-[length:12px_12px] object-contain" />
                    <label className="flex flex-1 cursor-pointer items-start gap-2 text-[12px] text-white/75">
                      <input type="checkbox" checked={exactLook} onChange={(e) => setExactLook(e.target.checked)} className="mt-0.5 accent-current" />
                      <span>
                        <span className="text-white">Exact look &amp; exact colour</span> · your real photo becomes the 3D piece (recommended). Untick for a re-modelled version in the room's style.
                      </span>
                    </label>
                  </div>
                )}
                <div className="mt-3 text-[11px] text-white/40">Its real size in cm (copy it from the product page for an exact fit)</div>
                <div className="mt-1.5 grid grid-cols-3 gap-2" data-upload-size>
                  {[['w', 'Width', realW], ['d', 'Depth', realD], ['h', 'Height', realH]].map(([k, label, v]) => (
                    <label key={k} className="flex min-w-0 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-2.5 py-2 focus-within:border-white/35">
                      <span className="shrink-0 text-[10.5px] uppercase tracking-[0.1em] text-white/40">{label}</span>
                      <input value={dims[k]} onChange={(e) => setDims((o) => ({ ...o, [k]: e.target.value }))} placeholder={String(Math.round(v * 100))} inputMode="decimal" aria-label={`${label} in cm`} className="w-full min-w-0 bg-transparent text-right text-[12.5px] tabular-nums text-white placeholder-white/35 outline-none" />
                      <span className="text-[10.5px] text-white/40">cm</span>
                    </label>
                  ))}
                </div>
                <div className="mt-1.5 text-[11.5px] text-white/50" data-upload-size-note>
                  {typed ? `It will stand in your room at exactly ${Math.round(realW * 100)} × ${Math.round(realD * 100)} × ${Math.round(realH * 100)} cm (W × D × H).` : `Our estimate: ${Math.round(realW * 100)} × ${Math.round(realD * 100)} × ${Math.round(realH * 100)} cm. Type the real size for an exact fit.`}
                  {stretched ? ' Your photo is a different shape from these numbers (it may be taken at an angle), so the picture is fitted to your measurements.' : ''}
                  {SHOW_PRICES ? ` · est. ${fmt(estPrice)}` : ''}
                </div>
                <div className="mt-3 text-[11px] text-white/40">Your product details (optional)</div>
                <div className="mt-1.5 grid grid-cols-[1fr_96px] gap-2">
                  <input value={own.name} onChange={(e) => setOwn((o) => ({ ...o, name: e.target.value }))} placeholder={autoName} aria-label="Product name" className="min-w-0 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[12.5px] text-white placeholder-white/30 outline-none focus:border-white/35" />
                  <input value={own.price} onChange={(e) => setOwn((o) => ({ ...o, price: e.target.value }))} placeholder="Your price" inputMode="decimal" aria-label="Product price (yours, optional)" className="min-w-0 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[12.5px] tabular-nums text-white placeholder-white/30 outline-none focus:border-white/35" />
                </div>
                <input value={own.url} onChange={(e) => setOwn((o) => ({ ...o, url: e.target.value }))} placeholder="Product link (https://…) so you can buy it later" aria-label="Product link" className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[12.5px] text-white placeholder-white/30 outline-none focus:border-white/35" />
                {own.url.trim() && !ownUrl && <div className="mt-1 text-[11px] text-amber-200/80">Links need to start with https://</div>}
                <button onClick={place} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#f4efe7] py-3 text-[13.5px] font-semibold text-black transition hover:bg-white">
                  <Icon.plus className="h-4 w-4" /> Place in My 3D Room
                </button>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <a href={googleShopping(query)} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/15 py-2 text-center text-[12px] text-white/80 transition hover:bg-white hover:text-black">
                    Find similar on Google
                  </a>
                  <AmazonLink href={pickFor({ upload: true, q: query, name: query })?.url} target="_blank" rel="noopener noreferrer sponsored" className="rounded-xl border border-white/15 py-2 text-center text-[12px] text-white/80 transition hover:bg-white hover:text-black">
                    Find on Amazon
                  </AmazonLink>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}

/* =============================================================================
 * ÉTUDE AI — shopping assistant (Claude in the page, grounded on the catalog)
 * ========================================================================== */

let samplePromise = null
/** The artifact's built-in Claude ("sample"), or null where this view cannot run it (then AI features stay hidden). */
function getSample() {
  if (!samplePromise) {
    samplePromise = new Promise((resolve) => {
      let tries = 0
      const tick = () => {
        if (window.claude?.use) {
          Promise.resolve(window.claude.use('sample'))
            .then(async (s) => {
              if (!s) return resolve(null)
              let lim = {}
              try {
                lim = (await s.limits?.()) || {}
              } catch {
                lim = {}
              }
              resolve({ fn: s, images: !!lim.images, tools: lim.tools !== false })
            })
            .catch(() => resolve(null))
        } else if (++tries < 20) setTimeout(tick, 500)
        else resolve(null)
      }
      tick()
    })
  }
  return samplePromise
}
function useClaudeAI() {
  const [s, setS] = useState(null)
  useEffect(() => {
    let live = true
    getSample().then((x) => live && setS(() => x))
    return () => {
      live = false
    }
  }, [])
  return s
}
/** The sample function itself, only when it can look at images (for the upload identifier). */
function useClaudeSample() {
  const ai = useClaudeAI()
  return ai && ai.images ? ai.fn : null
}

const AI_HIDE = ['not_granted', 'sampling_disabled', 'capability_disabled']
const TOKEN_RE = /[a-z0-9"]+/g
let budgetForAI = Infinity
const budgetFit = (price) => (budgetForAI === Infinity ? 'yes' : price <= budgetForAI * 0.12 ? 'comfortably' : price <= budgetForAI * 0.3 ? 'yes' : 'stretch')
function searchCatalog({ query = '', group = '', room = '', limit = 8 }) {
  const terms = String(query).toLowerCase().match(TOKEN_RE) || []
  const g = String(group).toLowerCase()
  const r = String(room).toLowerCase()
  const scored = []
  for (const p of GLOBAL_PRODUCT_CATALOG) {
    if (g && !p.group.toLowerCase().includes(g)) continue
    if (r && p.room && p.room !== r) continue
    const hay = p.keywords
    let sc = 0
    for (const t of terms) if (t.length > 1 && hay.includes(t)) sc += t.length > 3 ? 2 : 1
    if (sc > 0) scored.push([sc, p])
  }
  scored.sort((a, b) => b[0] - a[0])
  const seen = new Set()
  const out = []
  for (const [, p] of scored) {
    if (seen.has(p.name)) continue
    seen.add(p.name)
    out.push({ id: p.id, name: p.name, brand: p.brand, group: p.group, room: p.room || 'any', tier: TIER_LABEL[p.tier] || 'Catalog find', fits_budget: budgetFit(p.price), size: p.dims || '' })
    if (out.length >= Math.min(12, Math.max(1, Number(limit) || 8))) break
  }
  return out
}

const AI_SUGGESTIONS = [
  'Find me the best 65" TV for a bright living room',
  'Which espresso machine suits a beginner?',
  'A safe bunk bed for two kids under 8',
  'What is missing in this room for my budget?',
  'Best monitor and desk setup for coding',
]

function AiText({ text }) {
  // Plain text only (never HTML): paragraphs, "- " bullets and **bold** spans.
  return (
    <div className="space-y-1.5">
      {String(text)
        .split(/\n+/)
        .filter((l) => l.trim())
        .map((line, i) => {
          const bullet = /^\s*[-•*]\s+/.test(line)
          const body = line.replace(/^\s*[-•*]\s+/, '').replace(/^#+\s*/, '')
          const parts = body.split(/\*\*(.+?)\*\*/g)
          return (
            <div key={i} className={bullet ? 'flex gap-2' : ''}>
              {bullet && <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/50" />}
              <span>{parts.map((p, k) => (k % 2 ? <strong key={k} className="font-semibold text-white">{p}</strong> : p))}</span>
            </div>
          )
        })}
    </div>
  )
}

function ShopAssistant({ open, onClose, ai, cfg, budget, items, total, onDrop, accent, replacing, onReplace }) {
  const [msgs, setMsgs] = useState([])
  const askedFor = useRef(null)
  useEffect(() => {
    if (!open || !replacing || askedFor.current === replacing.nonce) return
    askedFor.current = replacing.nonce
    setMsgs((m) => [
      ...m,
      {
        role: 'assistant',
        content: `Let's replace the **${replacing.item.name}**. Why doesn't it work for you? Too big, wrong colour, not comfortable, over budget, or a different style? Describe what you'd love instead and I'll find the right piece.${replacing.why ? `\n\nYou mentioned: "${replacing.why}".` : ''}`,
        recs: [],
      },
    ])
  }, [open, replacing])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(null) // { ctl, text, step }
  const [blocked, setBlocked] = useState('')
  const listRef = useRef()
  const inputRef = useRef()
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250)
  }, [open])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  const room = ROOM_BY_ID[cfg.room]
  const roomState = () => ({
    room: room.name,
    room_id: cfg.room,
    style: STYLE_BY_ID[cfg.style]?.name,
    budget_usd: budget === Infinity ? 'unlimited' : budget,
    share_of_budget_used_pct: budget === Infinity ? null : pctOf(total, budget),
    pieces_in_room: items.map((p) => `${p.name} (${p.group || p.category || ''})`),
    available_rooms: ROOMS.map((r) => r.id),
  })

  const send = async (textIn) => {
    const q = String(textIn ?? input).trim()
    if (!q || busy || !ai) return
    budgetForAI = budget
    setInput('')
    const history = [...msgs, { role: 'user', content: q }]
    setMsgs(history)
    const recs = []
    const ctl = new AbortController()
    setBusy({ ctl, text: '', step: 'Thinking…' })
    const tools = [
      {
        name: 'search_catalog',
        description: "Search Étude's product catalog (furniture, decor, TVs, computers, consoles, audio, smart home, kitchen appliances, kids' items). Returns matching products with id, name, brand, group, room, price band and size. Prices are internal estimates only, never quote them as real prices. Call it several times with different words if needed.",
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Keywords, e.g. "oled tv 65", "espresso grinder", "bunk bed"' },
            group: { type: 'string', description: `Optional group filter, one of: ${CATALOG_GROUPS.slice(1).join(', ')}` },
            room: { type: 'string', description: 'Optional room filter: bedroom, office, living, kitchen, kids' },
            limit: { type: 'number' },
          },
          required: ['query'],
        },
        execute: (inp) => {
          setBusy((b) => b && { ...b, step: `Searching the catalog for “${String(inp?.query || '').slice(0, 40)}”…` })
          return searchCatalog(inp || {})
        },
      },
      {
        name: 'get_room_state',
        description: "The customer's current room, style, budget, share of budget used and the pieces already in the room.",
        inputSchema: { type: 'object', properties: {} },
        execute: () => roomState(),
      },
      {
        name: 'show_products',
        description:
          'Show product cards to the customer (max 4 per answer). Each card gets live Google Shopping and Amazon buttons, and a "Drop into my 3D room" button when id is a catalog id. Use catalog ids from search_catalog when the catalog has a good match; otherwise give no id and a precise search phrase.',
        inputSchema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'Catalog id from search_catalog, if any' },
                  title: { type: 'string', description: 'Product or product type' },
                  search: { type: 'string', description: 'Precise shopping search phrase for live prices' },
                  why: { type: 'string', description: 'One sentence: why it fits this customer' },
                },
                required: ['title', 'search', 'why'],
              },
            },
          },
          required: ['items'],
        },
        execute: (inp) => {
          const list = Array.isArray(inp?.items) ? inp.items.slice(0, 4) : []
          for (const it of list) {
            const p = it.id && PRODUCT_INDEX[it.id]
            recs.push({ id: p ? p.id : null, title: String(it.title || p?.name || '').slice(0, 90), search: String(it.search || p?.q || it.title || '').slice(0, 100), why: String(it.why || '').slice(0, 220), brand: p?.brand || '', group: p?.group || '' })
          }
          return { shown: list.length }
        },
      },
    ]
    const brief = `You are Étude AI, the shopping expert inside Étude Global, a 3D interior design and shopping app. Customers design a room in 3D (bedroom, office, living room, kitchen, kids' room), then buy every piece on Amazon; a setup crew delivers and installs it. The customer pays Amazon's live price plus the crew's quote.

How you work:
- Be a real consultant, not a search box. If something important is missing (budget for this item, room or screen size, viewing distance, who uses it, must-haves, style), ask ONE or TWO short clarifying questions first, and still give a useful starting direction.
- Start by calling get_room_state. Use search_catalog to ground suggestions in products the app can place in 3D; search more than once with different words when the first try is thin.
- Recommend at most 3–4 options with clear trade-offs (e.g. OLED vs Mini-LED, induction vs gas, bunk vs captain bed) and say who each is best for. Then call show_products with them.
- Accuracy rules: you have NO live internet access. Never invent prices, ratings, review counts, stock, release dates or exact specs. Never state any price, price range or $ tier (Amazon's rules): say a piece fits the budget comfortably, fits, or is a stretch (search_catalog gives fits_budget), and send the customer to the Amazon button for the price. Only state specs you are confident are true for that product line, and say "check the current model's spec sheet" when unsure. Always point to the live Google Shopping and Amazon buttons on the cards for today's prices and newest models.
- Keep within the customer's budget and the room they are in.${replacing ? `\n- The customer wants to REPLACE the "${replacing.item.name}" (${replacing.item.group || ''}, ${replacing.item.dims || ''}). Understand why, then search for better-fitting alternatives of the same kind and show them; the card button swaps it in place.` : ''} Mention safety where it matters (anti-tip kits, kids' guardrails, TV wall anchoring, ventilation for appliances).
- Style: warm, concise and specific. Plain text, short paragraphs and "- " bullets, **bold** for product names. No tables, no headings, no links (the cards carry the links). Under 180 words unless asked for more.`
    const turns = [
      { role: 'user', content: brief + '\n\nReply "Ready." and wait for the customer.' },
      { role: 'assistant', content: 'Ready.' },
      ...history.slice(-12).map((m) => ({ role: m.role, content: m.content + (m.role === 'assistant' && m.recs?.length ? `\n[Cards shown: ${m.recs.map((r) => r.title).join('; ')}]` : '') })),
    ]
    try {
      const res = await ai.fn(turns, {
        tools: ai.tools ? tools : undefined,
        signal: ctl.signal,
        modelTier: 'default',
        cache: false,
        onText: ({ text }) => setBusy((b) => b && { ...b, text }),
      })
      setMsgs((m) => [...m, { role: 'assistant', content: res.text || '…', recs, truncated: res.truncated }])
    } catch (e) {
      if (e?.name === 'AbortError' || e?.code === 'aborted') {
        setMsgs((m) => [...m, { role: 'assistant', content: (e?.text || '') + '\n(Stopped.)', recs }])
      } else if (AI_HIDE.includes(e?.code)) {
        setBlocked('Étude AI needs permission to use Claude in this view. Ask again and choose Allow, or open the app inside Claude.')
        setMsgs((m) => m.slice(0, -1))
      } else {
        setMsgs((m) => [...m, { role: 'assistant', content: e?.code === 'rate_limited' ? 'I am getting a lot of questions right now. Please wait a minute and ask again.' : 'Sorry, something went wrong on my side. Please try again.', recs: [], error: true }])
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={`fixed inset-y-0 right-0 z-[60] flex w-full max-w-[440px] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${open ? 'translate-x-0' : 'translate-x-[105%]'}`} inert={!open} role="dialog" aria-label="Étude AI shopping assistant">
      <div className="m-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#0e0d0c]/92 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
              <Icon.spark className="h-4 w-4" style={{ color: accent }} /> Étude AI
            </div>
            <div className="text-[11.5px] text-white/45">Shopping expert · {room.short} · {fmt(budget)} budget</div>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/70 transition hover:text-white" aria-label="Close assistant">
            <Icon.close className="h-4 w-4" />
          </button>
        </div>
        <div ref={listRef} className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 text-[13.5px] leading-relaxed text-white/80">
          {msgs.length === 0 && (
            <div>
              <div className="font-serif text-[26px] font-light leading-tight text-white">What are you shopping for?</div>
              <p className="mt-2 text-[12.5px] text-white/50">
                Tell me what you need and how you will use it. I will ask a couple of questions, compare real options, and show cards you can drop into your 3D room or open on Google Shopping and Amazon for today's price.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {AI_SUGGESTIONS.map((sug) => (
                  <button key={sug} onClick={() => send(sug)} className="rounded-2xl border border-white/12 px-3.5 py-2.5 text-left text-[12.5px] text-white/80 transition hover:border-white/35 hover:text-white">
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-white/[0.09] px-3.5 py-2.5 text-white">
                {m.content}
              </div>
            ) : (
              <div key={i}>
                <div className={m.error ? 'text-amber-200/85' : ''}>
                  <AiText text={m.content} />
                </div>
                {m.recs?.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {m.recs.map((r, k) => (
                      <div key={k} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                        <div className="text-[13px] font-medium text-white">{r.title}</div>
                        {(r.brand || r.group) && <div className="text-[11px] text-white/40">{[r.brand, r.group].filter(Boolean).join(' · ')}</div>}
                        {r.why && <div className="mt-1 text-[12px] text-white/60">{r.why}</div>}
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {r.id && (
                            <button onClick={() => (replacing ? onReplace(r.id) : onDrop(r.id))} className="rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-black" style={{ background: accent }}>
                              {replacing ? `Replace the ${replacing.item.name.split(' ').slice(0, 3).join(' ')}` : 'Drop into my 3D room'}
                            </button>
                          )}
                          <a href={googleShopping(r.search)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/15 px-3 py-1.5 text-[11.5px] text-white/80 transition hover:bg-white hover:text-black">
                            Google Shopping
                          </a>
                          {(() => {
                            // a real amazon.in listing (exact /dp/), never a search page: the catalogue piece's own pick, else the closest real listing
                            const pk = pickFor(r.id && PRODUCT_INDEX[r.id] ? PRODUCT_INDEX[r.id] : { name: r.title, q: r.search, brand: r.brand })
                            return pk ? (
                              <AmazonLink href={pk.url} title={pk.exact ? undefined : `Closest real listing: ${pk.title}`} target="_blank" rel="noopener noreferrer sponsored" className="rounded-full border border-white/15 px-3 py-1.5 text-[11.5px] text-white/80 transition hover:bg-white hover:text-black">
                                {pk.exact ? 'Amazon live price' : 'Closest on Amazon.in'}
                              </AmazonLink>
                            ) : (
                              <span className="px-1 py-1.5 text-[11px] text-white/40">Not on Amazon.in yet</span>
                            )
                          })()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
          {busy && (
            <div>
              {busy.text ? <AiText text={busy.text} /> : <div className="animate-pulse text-white/55">{busy.step}</div>}
            </div>
          )}
          {blocked && <div className="rounded-2xl border border-amber-200/20 bg-amber-200/5 p-3 text-[12px] text-amber-100/85">{blocked}</div>}
        </div>
        <div className="border-t border-white/10 p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              placeholder="e.g. a quiet 55&quot; TV for a small bedroom"
              aria-label="Message Étude AI"
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-white/12 bg-white/[0.05] px-3.5 py-3 text-[13px] text-white placeholder-white/30 outline-none focus:border-white/35"
            />
            {busy ? (
              <button type="button" onClick={() => busy.ctl.abort()} className="h-11 rounded-2xl border border-white/20 px-4 text-[12.5px] text-white/85 hover:text-white">
                Stop
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} className="h-11 rounded-2xl px-4 text-[12.5px] font-semibold text-black disabled:opacity-40" style={{ background: accent }}>
                Ask
              </button>
            )}
          </form>
          <div className="mt-2 px-1 text-[10.5px] leading-snug text-white/35">
            Runs on your own Claude account. It does not browse the web: it knows the catalog and general product knowledge, so always confirm today's price and specs on the Google Shopping / Amazon buttons.
          </div>
        </div>
      </div>
    </div>
  )
}

/* =============================================================================
 * MY HOME — floor plan (blueprint) → walkable 3D home
 *   1. on-device: thick dark strokes = walls; thin strokes (text, dimensions, door arcs) are dropped
 *   2. optional Claude read: room names, floor label, overall width in metres (from dimension labels)
 *   3. rooms = enclosed spaces (door gaps closed), named; floors stacked 3 m apart
 *   4. walk it like Street View: click the floor to move, drag to look, arrows / WASD, stairs between floors
 * ========================================================================== */

const STOREY = 3.0
const CEIL = 2.7
const ROOM_TYPES = ['living', 'bedroom', 'kitchen', 'bathroom', 'dining', 'office', 'kids', 'hall', 'closet', 'laundry', 'balcony', 'patio', 'garage', 'stairs', 'other']
const TYPE_TO_STUDIO = { living: 'living', dining: 'kitchen', bedroom: 'bedroom', kitchen: 'kitchen', office: 'office', kids: 'kids', balcony: 'balcony', patio: 'patio' }
const FLOOR_KIND = { kitchen: 'tile', bathroom: 'tile', laundry: 'tile', garage: 'tile', balcony: 'deck', patio: 'pavers' }
const yieldUI = () => new Promise((r) => setTimeout(r, 0))

/** Run-length encode a small-int array (for saving a home in localStorage). */
function rle(arr) {
  const out = []
  let prev = arr[0]
  let n = 0
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === prev) n++
    else {
      out.push(prev, n)
      prev = arr[i]
      n = 1
    }
  }
  out.push(prev, n)
  return out.join(',')
}
function unrle(str, len, Type = Uint8Array) {
  const a = new Type(len)
  const p = str.split(',').map(Number)
  let k = 0
  for (let i = 0; i < p.length; i += 2) {
    a.fill(p[i], k, k + p[i + 1])
    k += p[i + 1]
  }
  return a
}

/** Optional: Claude reads labels, floor name and overall size from the drawing. */
async function readPlanWithClaude(sampleFn, blob, signal) {
  const out = await sampleFn.json(
    `You are reading an architectural floor plan image for a home-design app. Return ONLY JSON:
{"floor_label": the floor name written on the plan (e.g. "Ground Floor", "Floor 1") or "",
 "building_width_m": overall exterior width of the building, left to right, in metres, from the dimension labels if any (convert feet/inches), else your best estimate from typical room sizes,
 "width_from_labels": true if building_width_m came from written dimensions,
 "rooms": [{"name": the room's label as written (e.g. "Master Bedroom", "Kitchen"), "type": one of ${JSON.stringify(ROOM_TYPES)}, "x": 0-1 horizontal position of the room's centre across the WHOLE image, "y": 0-1 vertical position from the top of the WHOLE image}],
 "stairs": {"x": 0-1, "y": 0-1} or null}
List every labelled room. Do not invent rooms that are not drawn. Use the label text exactly as written.`,
    { images: [blob], signal, modelTier: 'complex', cache: false }
  )
  if (!out || typeof out !== 'object') return null
  const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0))
  return {
    label: String(out.floor_label || '').slice(0, 40),
    widthM: Number(out.building_width_m) > 3 && Number(out.building_width_m) < 120 ? Number(out.building_width_m) : null,
    fromLabels: !!out.width_from_labels,
    rooms: (Array.isArray(out.rooms) ? out.rooms : []).slice(0, 40).map((r) => ({ name: String(r.name || '').slice(0, 40), type: ROOM_TYPES.includes(r.type) ? r.type : 'other', x: clamp01(r.x), y: clamp01(r.y) })),
    stairs: out.stairs && typeof out.stairs === 'object' ? { x: clamp01(out.stairs.x), y: clamp01(out.stairs.y) } : null,
  }
}

const guessType = (name) => {
  const n = name.toLowerCase()
  const pairs = [['kitchen', 'kitchen'], ['bath', 'bathroom'], ['wc', 'bathroom'], ['toilet', 'bathroom'], ['shower', 'bathroom'], ['bed', 'bedroom'], ['master', 'bedroom'], ['living', 'living'], ['lounge', 'living'], ['family', 'living'], ['dining', 'dining'], ['office', 'office'], ['study', 'office'], ['kid', 'kids'], ['nursery', 'kids'], ['hall', 'hall'], ['corridor', 'hall'], ['entry', 'hall'], ['foyer', 'hall'], ['closet', 'closet'], ['wardrobe', 'closet'], ['laundry', 'laundry'], ['utility', 'laundry'], ['balcony', 'balcony'], ['terrace', 'balcony'], ['patio', 'patio'], ['deck', 'patio'], ['garden', 'patio'], ['garage', 'garage'], ['stair', 'stairs']]
  for (const [k, t] of pairs) if (n.includes(k)) return t
  return 'other'
}

/**
 * The home's width when nobody typed it and nothing was read from the drawing.
 * Rooms are found at the drawing's own scale (door gaps closed at about 1 m of a typical home's width),
 * then sized so the middle-sized space (shrunk by the door closing) is about 6 m². Wall thickness alone misleads on plans
 * drawn with heavy outer walls (a 15 m house read as 8 m and every room sealed shut).
 */
export function guessWidthM(det) {
  const { W, H, walls, bbox, tw } = det
  const bw = bbox[2] - bbox[0] + 1
  const bh = bbox[3] - bbox[1] + 1
  const byWalls = Math.min(30, Math.max(7, bw * (0.18 / tw)))
  try {
    const closed = morph(walls, W, H, Math.max(2, Math.round(bw * 0.035)), true)
    const open = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) open[i] = closed[i] ? 0 : 1
    const { comps } = components(open, W, H)
    const rooms = comps.filter((c) => c.minX > 0 && c.minY > 0 && c.maxX < W - 1 && c.maxY < H - 1 && c.n >= bw * bh * 0.008).map((c) => c.n)
    rooms.sort((a, b) => a - b)
    // thin lines say nothing about the real wall: without enough rooms to compare, the home stays a believable size
    // (areas here are after the door closing: about 60 m² for a one-room plan, 30 m² for the largest of 2-3 rooms) — audit, Dec 29 2026: a small flat became 260 m²
    if (!rooms.length) return Math.min(12, byWalls)
    if (rooms.length < 4) return Math.max(5, Math.min(byWalls, bw * Math.sqrt((rooms.length === 1 ? 42 : 20) / rooms[rooms.length - 1])))
    const med = rooms[rooms.length >> 1]
    const byRooms = bw * Math.sqrt(6 / med)
    // hairline drawings hit the 30 m ceiling of the wall-thickness guess; the rooms are the better witness there
    if (byWalls >= 30) return Math.min(40, Math.max(6, byRooms * 1.3))
    // wall thickness may say "bigger" than the rooms do, but never so big that ordinary rooms become halls
    return Math.min(40, Math.max(6, Math.min(Math.max(byWalls, byRooms), byRooms * 1.6)))
  } catch {
    return byWalls
  }
}

/** Step 3 — rooms, walkable area, and everything the 3D view needs, at a given scale. */
export function buildFloor(det, read, widthM, name) {
  const { W, H, walls, bbox } = det
  const bw = bbox[2] - bbox[0] + 1
  const mpp = widthM / bw
  const g = Math.max(2, Math.min(60, Math.round(0.55 / mpp))) // closes door gaps up to ~1.1 m
  // the outside: closes even wide entrance openings (up to ~2.4 m), then grows back to the outer wall face
  const G = Math.max(g + 2, Math.min(90, Math.round(1.2 / mpp)))
  // measured on paper with room to spare all round: with a slim margin the closing swallowed the outside, the blank paper round
  // the house became its largest "room", and the walk-through began outdoors facing black (audit, Dec 31 2026)
  const pad = G + 2
  const PW = W + pad * 2
  const PH = H + pad * 2
  const pw = new Uint8Array(PW * PH)
  for (let y = 0; y < H; y++) pw.set(walls.subarray(y * W, y * W + W), (y + pad) * PW + pad)
  const extClosed = morph(pw, PW, PH, G, true)
  const ext = new Uint8Array(PW * PH)
  for (let i = 0; i < ext.length; i++) ext[i] = extClosed[i] ? 0 : 1
  const { lab: elab } = components(ext, PW, PH)
  const edge = new Set()
  for (let x = 0; x < PW; x++) edge.add(elab[x]), edge.add(elab[(PH - 1) * PW + x])
  for (let y = 0; y < PH; y++) edge.add(elab[y * PW]), edge.add(elab[y * PW + PW - 1])
  edge.delete(0)
  const outSeed = new Uint8Array(PW * PH)
  for (let i = 0; i < ext.length; i++) outSeed[i] = edge.has(elab[i]) ? 1 : 0
  const outP = morph(outSeed, PW, PH, G - 1, true)
  const outsideM = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) outsideM.set(outP.subarray((y + pad) * PW + pad, (y + pad) * PW + pad + W), y * W)
  const closedWalls = morph(walls, W, H, g, true)
  const open = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) open[i] = closedWalls[i] || outsideM[i] ? 0 : 1
  let { lab: clab, comps } = components(open, W, H)
  const minArea = 1.0 / (mpp * mpp)
  // a space whose middle lies outside the walls' outline is a yard, margin or title strip, not a room
  const inBox = (c) => {
    const x = c.sx / c.n
    const y = c.sy / c.n
    return x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3]
  }
  let roomComps = comps.filter((c) => c.n > minArea * 0.35 && inBox(c))
  if (!roomComps.length) {
    // a cropped or unusual drawing: the open space inside the walls' outline becomes one room, so every plan still opens
    const inside = new Uint8Array(W * H)
    for (let y = bbox[1]; y <= bbox[3]; y++) for (let x = bbox[0]; x <= bbox[2]; x++) inside[y * W + x] = closedWalls[y * W + x] ? 0 : 1
    ;({ lab: clab, comps } = components(inside, W, H))
    const big = comps.reduce((m, c) => (!m || c.n > m.n ? c : m), null)
    roomComps = big && big.n > 50 ? [big] : []
  }
  const roomOf = new Map()
  const rooms = roomComps.map((c, i) => {
    roomOf.set(c.id, i + 1)
    return { id: i + 1, name: '', type: '', px: c.sx / c.n, py: c.sy / c.n, area: (c.n + 0) * mpp * mpp, aspect: (c.maxX - c.minX + 1) / (c.maxY - c.minY + 1) }
  })
  // grow labels back out to the walls (multi-source BFS over the true free space)
  const labels = new Int32Array(W * H)
  const q = []
  for (let i = 0; i < W * H; i++) {
    const r = roomOf.get(clab[i])
    if (r) {
      labels[i] = r
      q.push(i)
    }
  }
  for (let h = 0; h < q.length; h++) {
    const p = q[h]
    const x = p % W
    const y = (p / W) | 0
    for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
      if (n < 0 || labels[n] || walls[n] || outsideM[n]) continue
      labels[n] = labels[p]
      q.push(n)
    }
  }
  const cnt = new Int32Array(rooms.length + 1)
  for (let i = 0; i < W * H; i++) cnt[labels[i]]++
  rooms.forEach((r) => (r.area = cnt[r.id] * mpp * mpp))
  // names from Claude's read (or a sensible fallback)
  if (read?.rooms?.length) {
    for (const rr of read.rooms) {
      let px = Math.round(rr.x * (W - 1))
      let py = Math.round(rr.y * (H - 1))
      let id = labels[py * W + px]
      for (let rad = 1; !id && rad < 40; rad++)
        for (let a = 0; a < 16 && !id; a++) {
          const X = Math.round(px + Math.cos(a * 0.39) * rad)
          const Y = Math.round(py + Math.sin(a * 0.39) * rad)
          if (X >= 0 && Y >= 0 && X < W && Y < H) id = labels[Y * W + X]
        }
      if (!id) continue
      const room = rooms[id - 1]
      if (!room.name) {
        room.name = rr.name || rr.type
        room.type = rr.type !== 'other' ? rr.type : guessType(rr.name)
      } else if (!room.name.includes(rr.name)) room.name = `${room.name} / ${rr.name}`
    }
  }
  const byArea = [...rooms].sort((a, b) => b.area - a.area)
  let bedN = 0
  byArea.forEach((r, i) => {
    if (r.name) return
    if (r.area < 3.2) (r.type = 'closet'), (r.name = 'Closet')
    else if (r.aspect > 3.2 || r.aspect < 0.31) (r.type = 'hall'), (r.name = 'Hallway')
    else if (i === 0) (r.type = 'living'), (r.name = 'Living Room')
    else if (r.area < 6) (r.type = 'bathroom'), (r.name = 'Bathroom')
    else (r.type = 'bedroom'), (r.name = `Bedroom ${++bedN}`)
  })
  // walkable = free, inside a room, at least ~25 cm from any wall
  const near = morph(walls, W, H, Math.max(1, Math.round(0.25 / mpp)), true)
  const walk = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) walk[i] = labels[i] && !near[i] ? 1 : 0
  // a standing spot for each room: walkable pixel nearest its centre
  for (const r of rooms) {
    let best = null
    let bd = Infinity
    for (let i = 0; i < W * H; i++) {
      if (labels[i] !== r.id || !walk[i]) continue
      const dx = (i % W) - r.px
      const dy = ((i / W) | 0) - r.py
      const dd = dx * dx + dy * dy
      if (dd < bd) (bd = dd), (best = i)
    }
    r.sx = best == null ? r.px : best % W
    r.sy = best == null ? r.py : (best / W) | 0
  }
  // merge wall pixels into boxes (greedy meshing on a coarse grid)
  const cell = Math.max(1, Math.round(det.tw / 3))
  const GW = Math.ceil(W / cell)
  const GH = Math.ceil(H / cell)
  const grid = new Uint8Array(GW * GH)
  for (let gy = 0; gy < GH; gy++)
    for (let gx = 0; gx < GW; gx++) {
      let on = 0
      let tot = 0
      for (let y = gy * cell; y < Math.min(H, gy * cell + cell); y++)
        for (let x = gx * cell; x < Math.min(W, gx * cell + cell); x++) {
          tot++
          on += walls[y * W + x]
        }
      grid[gy * GW + gx] = on * 2 >= tot ? 1 : 0
    }
  const used = new Uint8Array(GW * GH)
  const boxes = []
  for (let gy = 0; gy < GH; gy++)
    for (let gx = 0; gx < GW; gx++) {
      const i = gy * GW + gx
      if (!grid[i] || used[i]) continue
      let w = 1
      while (gx + w < GW && grid[i + w] && !used[i + w]) w++
      let h = 1
      outer: while (gy + h < GH) {
        for (let k = 0; k < w; k++) if (!grid[(gy + h) * GW + gx + k] || used[(gy + h) * GW + gx + k]) break outer
        h++
      }
      for (let yy = 0; yy < h; yy++) for (let k = 0; k < w; k++) used[(gy + yy) * GW + gx + k] = 1
      boxes.push([gx * cell, gy * cell, w * cell, h * cell])
    }
  let stairs = null
  if (read?.stairs) stairs = { px: read.stairs.x * (W - 1), py: read.stairs.y * (H - 1) }
  const st = rooms.find((r) => r.type === 'stairs')
  if (!stairs && st) stairs = { px: st.sx, py: st.sy }
  return { name, W, H, mpp, cx: (bbox[0] + bbox[2]) / 2, cy: (bbox[1] + bbox[3]) / 2, bbox, labels, walk, rooms, boxes, stairs, widthM }
}

/** Pixel ↔ world. */
const toWorld = (f, px, py) => [(px - f.cx) * f.mpp, (py - f.cy) * f.mpp]
const toPixel = (f, x, z) => [Math.round(x / f.mpp + f.cx), Math.round(z / f.mpp + f.cy)]
const walkableAt = (f, x, z) => {
  const [px, py] = toPixel(f, x, z)
  return px >= 0 && py >= 0 && px < f.W && py < f.H && f.walk[py * f.W + px] === 1
}
const roomAt = (f, x, z) => {
  const [px, py] = toPixel(f, x, z)
  if (px < 0 || py < 0 || px >= f.W || py >= f.H) return null
  const id = f.labels[py * f.W + px]
  return id ? f.rooms[id - 1] : null
}
function nearestWalkable(f, x, z) {
  if (walkableAt(f, x, z)) return [x, z]
  for (let r = 0.1; r < 6; r += 0.1)
    for (let a = 0; a < 24; a++) {
      const X = x + Math.cos((a / 24) * Math.PI * 2) * r
      const Z = z + Math.sin((a / 24) * Math.PI * 2) * r
      if (walkableAt(f, X, Z)) return [X, Z]
    }
  return [x, z]
}

/** Saved homes keep the processed plan (not the images). */
const HOUSE_KEY = 'etude.house'
function serializeHouse(h) {
  return JSON.stringify({
    ...h,
    floors: h.floors.map((f) => ({ ...f, labels: rle(f.labels), walk: rle(f.walk) })),
  })
}
function loadHouse() {
  try {
    const raw = JSON.parse(localStorage.getItem(HOUSE_KEY) || 'null')
    if (!raw?.floors?.length) return null
    return { ...raw, floors: raw.floors.map((f) => ({ ...f, labels: unrle(f.labels, f.W * f.H, Int32Array), walk: unrle(f.walk, f.W * f.H) })) }
  } catch {
    return null
  }
}

/** Demo plans so anyone can try it without a drawing to hand (a two-storey home). */
function samplePlan(level) {
  const cv = document.createElement('canvas')
  cv.width = 1000
  cv.height = 720
  const c = cv.getContext('2d')
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 1000, 720)
  c.strokeStyle = '#111'
  c.lineCap = 'square'
  const wall = (x0, y0, x1, y1, t = 12) => {
    c.lineWidth = t
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
  }
  const door = (x, y, r, a0) => {
    c.lineWidth = 1.2
    c.beginPath()
    c.arc(x, y, r, a0, a0 + Math.PI / 2)
    c.stroke()
  }
  const label = (t, x, y, s = 20) => {
    c.fillStyle = '#333'
    c.font = `${s}px sans-serif`
    c.textAlign = 'center'
    c.fillText(t, x, y)
  }
  // exterior 900 x 560 px  ≈ 13.5 m x 8.4 m
  const X0 = 50, Y0 = 90, X1 = 950, Y1 = 650
  wall(X0, Y0, X1, Y0, 16)
  wall(X0, Y1, 420, Y1, 16)
  wall(500, Y1, X1, Y1, 16)
  wall(X0, Y0, X0, Y1, 16)
  wall(X1, Y0, X1, Y1, 16)
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(X0, 50)
  c.lineTo(X1, 50)
  c.stroke()
  label('13.5 m', 500, 42, 18)
  if (level === 0) {
    label('GROUND FLOOR', 500, 700, 22)
    wall(560, Y0, 560, 300)
    wall(560, 356, 560, Y1)
    wall(560, 400, X1, 400)
    wall(760, 400, 760, Y1)
    wall(X0, 420, 300, 420)
    wall(356, 420, 400, 420)
    wall(400, 420, 400, Y1)
    door(560, 300, 56, 0)
    door(300, 420, 56, -Math.PI / 2)
    label('LIVING ROOM', 300, 250)
    label('KITCHEN / DINING', 755, 250)
    label('BATH', 855, 530)
    label('STAIRS', 660, 530)
    label('STUDY', 225, 540)
    for (let i = 0; i < 7; i++) wall(580 + i * 24, 420, 580 + i * 24, 640, 1)
  } else {
    label('FIRST FLOOR', 500, 700, 22)
    wall(420, Y0, 420, 330)
    wall(420, 386, 420, Y1)
    wall(X0, 360, 200, 360)
    wall(256, 360, 420, 360)
    wall(560, 400, X1, 400)
    wall(560, 400, 560, 470)
    wall(560, 526, 560, Y1)
    wall(760, 400, 760, Y1)
    wall(700, Y0, 700, 320)
    wall(700, 376, 700, 400)
    label('MASTER BEDROOM', 235, 230)
    label('BEDROOM 2', 235, 520)
    label('KIDS ROOM', 560, 250)
    label('BALCONY', 825, 250)
    label('BATH', 855, 530)
    label('STAIRS', 660, 530)
    door(420, 330, 56, 0)
    door(200, 360, 56, 0)
    door(560, 470, 56, Math.PI / 2)
  }
  return cv.toDataURL('image/png')
}

/* ---------- 3D ---------- */

function floorDetailTexture(kind, tone) {
  if (kind === 'tile') return stoneTexture({ kind: 'marble', base: '#ecebe6' })
  if (kind === 'pavers') return outdoorFloorTexture('pavers')
  if (kind === 'deck') return outdoorFloorTexture('deck')
  return plankTexture(tone)
}
function maskTexture(f, pick) {
  const cv = document.createElement('canvas')
  cv.width = f.W
  cv.height = f.H
  const ctx = cv.getContext('2d')
  const id = ctx.createImageData(f.W, f.H)
  for (let i = 0; i < f.W * f.H; i++) {
    const on = pick(i)
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = on ? 255 : 0
    id.data[i * 4 + 3] = 255
  }
  ctx.putImageData(id, 0, 0)
  return new THREE.CanvasTexture(cv) // flipY: plan row 0 lands at world −z, matching the walls
}

function HouseFloor({ f, level, wallColor, floorTone, showCeiling, onFloorClick, onFloorMove }) {
  const y0 = level * STOREY
  const wallsRef = useRef()
  const skirtRef = useRef()
  // matt plaster walls with painted skirting boards, like a finished home rather than a model
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88, envMapIntensity: 0.6 }), [wallColor])
  const skirtMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(wallColor).lerp(new THREE.Color('#ffffff'), 0.55), roughness: 0.45, envMapIntensity: 0.8 }), [wallColor])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    f.boxes.forEach(([x, y, w, h], i) => {
      const [wx, wz] = toWorld(f, x + w / 2, y + h / 2)
      m.compose(new THREE.Vector3(wx, y0 + CEIL / 2, wz), q, new THREE.Vector3(w * f.mpp, CEIL, h * f.mpp))
      wallsRef.current.setMatrixAt(i, m)
      m.compose(new THREE.Vector3(wx, y0 + 0.055, wz), q, new THREE.Vector3(w * f.mpp + 0.024, 0.11, h * f.mpp + 0.024))
      skirtRef.current.setMatrixAt(i, m)
    })
    for (const r of [wallsRef, skirtRef]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [f, y0])
  const floors = useMemo(() => {
    const kinds = {}
    f.rooms.forEach((r) => {
      const k = FLOOR_KIND[r.type] || 'wood'
      ;(kinds[k] ||= new Set()).add(r.id)
    })
    const sizeW = f.W * f.mpp
    const sizeH = f.H * f.mpp
    return Object.entries(kinds).map(([k, ids]) => {
      const alpha = maskTexture(f, (i) => ids.has(f.labels[i]))
      const map = floorDetailTexture(k, floorTone).clone()
      map.needsUpdate = true
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      const tile = k === 'wood' ? 2.4 : k === 'tile' ? 1.8 : 2.0
      map.repeat.set(sizeW / tile, sizeH / tile)
      return { k, mat: new THREE.MeshStandardMaterial({ map, alphaMap: alpha, alphaTest: 0.5, roughness: k === 'tile' ? 0.22 : 0.5, envMapIntensity: k === 'tile' ? 1.0 : 0.7 }) }
    })
  }, [f, floorTone])
  // a ceiling is lit by the room below it: a soft self-glow stops it reading as a dark lid
  const ceiling = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f6f3ee', emissive: '#ece5da', emissiveIntensity: 0.55, alphaMap: maskTexture(f, (i) => f.labels[i] > 0), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), [f])
  useEffect(
    () => () => {
      wallMat.dispose()
      skirtMat.dispose()
      geo.dispose()
      floors.forEach((x) => {
        x.mat.map.dispose()
        x.mat.alphaMap.dispose()
        x.mat.dispose()
      })
      ceiling.alphaMap.dispose()
      ceiling.dispose()
    },
    [wallMat, skirtMat, geo, floors, ceiling]
  )
  const cx = 0
  const W = f.W * f.mpp
  const H = f.H * f.mpp
  const center = [(f.W / 2 - f.cx) * f.mpp, (f.H / 2 - f.cy) * f.mpp]
  return (
    <group>
      <instancedMesh ref={wallsRef} args={[geo, wallMat, f.boxes.length]} castShadow receiveShadow />
      <instancedMesh ref={skirtRef} args={[geo, skirtMat, f.boxes.length]} receiveShadow />
      {floors.map(({ k, mat }) => (
        <mesh key={k} rotation-x={-Math.PI / 2} position={[center[0] + cx, y0 + 0.003, center[1]]} material={mat} receiveShadow onPointerUp={onFloorClick} onPointerMove={onFloorMove}>
          <planeGeometry args={[W, H]} />
        </mesh>
      ))}
      {/* the planes' UVs run +y up; flip so plan rows map to +z */}
      {showCeiling && (
        <mesh rotation-x={-Math.PI / 2} position={[center[0], y0 + CEIL, center[1]]} material={ceiling}>
          <planeGeometry args={[W, H]} />
        </mesh>
      )}
    </group>
  )
}

function HouseItem({ it, level, selected, onSelect, onDragStart }) {
  return (
    <group
      position={[it.x, level * STOREY, it.z]}
      rotation-y={it.rot || 0}
      onPointerDown={(e) => {
        e.stopPropagation()
        onSelect(it.id)
        onDragStart(it.id, e)
      }}
    >
      {it.photo ? <PhotoModel url={it.photo} size={it.size} /> : <GenericModel cat={it.cat3d} color={it.color} size={it.size} shape={it.shape} finish={it.finish} />}
      {selected && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
          <ringGeometry args={[Math.max(it.size[0], it.size[2]) * 0.6, Math.max(it.size[0], it.size[2]) * 0.6 + 0.04, 48]} />
          <meshBasicMaterial color="#ffd29a" toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

/**
 * Where to stand when you enter a room: back in its deepest corner, looking across it to the middle,
 * the way a room is photographed, so the furniture you placed is in view instead of a blank wall.
 */
function roomShot(f, x, z) {
  const [cx, cz] = nearestWalkable(f, x, z)
  const home = roomAt(f, cx, cz)?.id
  const free = (X, Z) => walkableAt(f, X, Z) && (home == null || roomAt(f, X, Z)?.id === home)
  // shoulder room on both sides (Dec 31 2026): a spot hard against a side wall filled half the screen with that wall
  for (const side of [0.7, 0.45, 0.25, 0]) {
    let best = -1
    let bt = 0
    for (let a = 0; a < 32; a++) {
      const t = (a / 32) * Math.PI * 2
      const [sx, sz] = [Math.cos(t) * side, -Math.sin(t) * side]
      let d = 0
      while (d < 30) {
        const X = cx - Math.sin(t) * (d + 0.1)
        const Z = cz - Math.cos(t) * (d + 0.1)
        if (!free(X, Z) || (side && !(free(X + sx, Z + sz) && free(X - sx, Z - sz)))) break
        d += 0.1
      }
      if (d > best) (best = d), (bt = t)
    }
    if (best < 0.8 && side) continue
    const back = Math.max(0, Math.min(best - 0.55, best * 0.8))
    return [cx - Math.sin(bt) * back, cz - Math.cos(bt) * back, bt + Math.PI]
  }
}

/** Walk + dollhouse camera. `nav` is filled with commands the HUD buttons call. */
function HouseCamera({ house, level, mode, nav, onRoom, dragging }) {
  const { camera, gl } = useThree()
  const f = house.floors[level]
  const st = useRef({ pos: new THREE.Vector3(), goal: new THREE.Vector3(), yaw: 0, yawGoal: 0, pitch: -0.05, init: false, keys: {} })
  const orbit = useRef()
  useEffect(() => {
    const s = st.current
    const start = f.rooms.slice().sort((a, b) => b.area - a.area)[0]
    const [x, z, yaw] = start ? roomShot(f, ...toWorld(f, start.sx, start.sy)) : [0, 0, 0]
    if (!s.init || mode === 'walk') {
      s.pos.set(x, level * STOREY + 1.6, z)
      s.goal.copy(s.pos)
      s.yaw = s.yawGoal = yaw
      s.init = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [house])
  useEffect(() => {
    const s = st.current
    s.goal.y = level * STOREY + 1.6
    const [x, z] = nearestWalkable(f, s.goal.x, s.goal.z)
    s.goal.x = x
    s.goal.z = z
  }, [level, f])
  useEffect(() => {
    const s = st.current
    const stepTo = (dist) => {
      const dir = new THREE.Vector3(-Math.sin(s.yawGoal), 0, -Math.cos(s.yawGoal))
      let last = [s.goal.x, s.goal.z]
      for (let t = 0.1; t <= Math.abs(dist); t += 0.1) {
        const X = s.goal.x + dir.x * t * Math.sign(dist)
        const Z = s.goal.z + dir.z * t * Math.sign(dist)
        if (!walkableAt(f, X, Z)) break
        last = [X, Z]
      }
      s.goal.x = last[0]
      s.goal.z = last[1]
    }
    nav.current = {
      forward: () => stepTo(1.4),
      back: () => stepTo(-1.0),
      turn: (a) => (s.yawGoal += a),
      goto: (x, z, face) => {
        let [X, Z] = nearestWalkable(f, x, z)
        if (face) {
          // step back into the room's far corner and turn the short way round to look across it
          const [sx, sz, t] = roomShot(f, x, z)
          X = sx
          Z = sz
          s.yawGoal = s.yaw + Math.atan2(Math.sin(t - s.yaw), Math.cos(t - s.yaw))
        }
        s.goal.x = X
        s.goal.z = Z
      },
      walkTowards: (x, z) => {
        // like clicking the street: face the spot and walk as far as the walls allow
        const dx = x - s.goal.x
        const dz = z - s.goal.z
        const dist = Math.hypot(dx, dz)
        if (dist < 0.2) return
        s.yawGoal = Math.atan2(-dx, -dz)
        let last = [s.goal.x, s.goal.z]
        for (let t = 0.1; t <= dist; t += 0.1) {
          const X = s.goal.x + (dx / dist) * t
          const Z = s.goal.z + (dz / dist) * t
          if (!walkableAt(f, X, Z)) {
            // doorways: allow passing through if free a little further
            let ok = false
            for (let t2 = t; t2 <= Math.min(dist, t + 0.6); t2 += 0.1) if (walkableAt(f, s.goal.x + (dx / dist) * t2, s.goal.z + (dz / dist) * t2)) ok = true
            if (!ok) break
            continue
          }
          last = [X, Z]
        }
        s.goal.x = last[0]
        s.goal.z = last[1]
      },
      ahead: (d = 1.6) => {
        const X = s.goal.x - Math.sin(s.yaw) * d
        const Z = s.goal.z - Math.cos(s.yaw) * d
        return nearestWalkable(f, X, Z)
      },
      look: (dx, dy) => {
        s.yawGoal -= dx * 0.005
        s.pitch = Math.max(-0.9, Math.min(0.6, s.pitch - dy * 0.004))
      },
    }
  }, [f, nav])
  useEffect(() => {
    const s = st.current
    const down = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
      s.keys[e.key.toLowerCase()] = true
    }
    const up = (e) => (s.keys[e.key.toLowerCase()] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
  // drag-to-look in walk mode
  useEffect(() => {
    if (mode !== 'walk') return
    const el = gl.domElement
    let last = null
    let moved = 0
    const pd = (e) => {
      last = [e.clientX, e.clientY]
      moved = 0
    }
    const pm = (e) => {
      if (!last || dragging.current) return
      const dx = e.clientX - last[0]
      const dy = e.clientY - last[1]
      moved += Math.abs(dx) + Math.abs(dy)
      last = [e.clientX, e.clientY]
      nav.current?.look(dx, dy)
    }
    const pu = () => (last = null)
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    return () => {
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
    }
  }, [mode, gl, nav, dragging])
  const lastRoom = useRef(null)
  useFrame((_, dt) => {
    const s = st.current
    const k = s.keys
    if (mode === 'walk') {
      const sp = 2.2 * dt
      if (k['w'] || k['arrowup']) {
        const X = s.goal.x - Math.sin(s.yawGoal) * sp
        const Z = s.goal.z - Math.cos(s.yawGoal) * sp
        if (walkableAt(f, X, Z)) (s.goal.x = X), (s.goal.z = Z)
      }
      if (k['s'] || k['arrowdown']) {
        const X = s.goal.x + Math.sin(s.yawGoal) * sp
        const Z = s.goal.z + Math.cos(s.yawGoal) * sp
        if (walkableAt(f, X, Z)) (s.goal.x = X), (s.goal.z = Z)
      }
      if (k['a'] || k['arrowleft']) s.yawGoal += 1.6 * dt
      if (k['d'] || k['arrowright']) s.yawGoal -= 1.6 * dt
      s.pos.x = THREE.MathUtils.damp(s.pos.x, s.goal.x, 4, dt)
      s.pos.z = THREE.MathUtils.damp(s.pos.z, s.goal.z, 4, dt)
      s.pos.y = THREE.MathUtils.damp(s.pos.y, s.goal.y, 2.5, dt)
      s.yaw = THREE.MathUtils.damp(s.yaw, s.yawGoal, 6, dt)
      // a faint, natural step rhythm while moving; perfectly still when you stop
      const moving = Math.min(1, Math.hypot(s.goal.x - s.pos.x, s.goal.z - s.pos.z) * 2.5)
      s.stride = (s.stride || 0) + dt * 7.5 * moving
      s.bob = THREE.MathUtils.damp(s.bob || 0, moving, 6, dt)
      camera.position.copy(s.pos)
      camera.position.y += Math.sin(s.stride * 2) * 0.012 * s.bob
      camera.rotation.set(0, 0, 0)
      camera.rotateY(s.yaw)
      camera.rotateX(s.pitch)
      const r = roomAt(f, s.pos.x, s.pos.z)
      if (r?.id !== lastRoom.current) {
        lastRoom.current = r?.id ?? null
        onRoom(r)
      }
    }
  })
  useEffect(() => {
    if (mode !== 'doll') return
    const W = f.W * f.mpp
    camera.position.set(W * 0.15, level * STOREY + W * 0.9, W * 0.75)
    camera.lookAt(0, level * STOREY, 0)
    if (orbit.current) {
      orbit.current.target.set(0, level * STOREY, 0)
      orbit.current.update()
    }
    onRoom(null)
  }, [mode, level, f, camera, onRoom])
  return mode === 'doll' ? <OrbitControls ref={orbit} makeDefault enableDamping maxPolarAngle={Math.PI / 2.15} minDistance={3} maxDistance={60} /> : null
}

/** Recessed ceiling lights, one per room: they glow softly (bloom) so a walk-through reads as a lit home at dusk. */
function Downlights({ f, level }) {
  const ref = useRef()
  const spots = useMemo(() => {
    const out = []
    f.rooms.forEach((r) => {
      const [x, z] = toWorld(f, r.sx, r.sy)
      if (!walkableAt(f, x, z)) return
      out.push([x, z])
    })
    return out
  }, [f])
  const geo = useMemo(() => new THREE.CircleGeometry(0.075, 24).rotateX(Math.PI / 2), [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2dc').multiplyScalar(3.2), toneMapped: false }), [])
  useLayoutEffect(() => {
    if (!ref.current) return
    const m = new THREE.Matrix4()
    spots.forEach(([x, z], i) => {
      m.makeTranslation(x, level * STOREY + CEIL - 0.004, z)
      ref.current.setMatrixAt(i, m)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [spots, level])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  if (!spots.length) return null
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} />
}

/** Shadows are drawn once when something changes, not again on every frame: walking stays smooth. */
function StillShadows({ deps }) {
  const gl = useThree((st) => st.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    // a couple of extra passes once models and textures have arrived
    const t = [setTimeout(() => (gl.shadowMap.needsUpdate = true), 300), setTimeout(() => (gl.shadowMap.needsUpdate = true), 1200)]
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, ...deps])
  useEffect(
    () => () => {
      gl.shadowMap.autoUpdate = true
    },
    [gl]
  )
  return null
}

function HouseScene({ house, level, mode, nav, style, onRoom, items, selected, setSelected, moveItem, dragging, lite = false }) {
  const mats = useStyleMaterials(style)
  const fixed = useFixedMaterials()
  const ctx = useMemo(
    () => ({ mats, fixed, style, live: { accent: new THREE.Color(style.scene.accent) }, room: 'house', rc: {}, registry: { anchors: new Map() }, interactive: false, setHovered: () => {}, onPick: () => {}, pick: () => null }),
    [mats, fixed, style]
  )
  const cursor = useRef()
  const dragOff = useRef(null)
  const controls = useThree((st) => st.controls)
  useEffect(() => {
    const up = () => {
      if (!dragging.current) return
      dragging.current = null
      if (controls) controls.enabled = true
    }
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [controls, dragging])
  const f = house.floors[level]
  const onFloorClick = (e) => {
    if (dragging.current) return
    if (mode !== 'walk' || e.delta > 6) return
    e.stopPropagation()
    nav.current?.walkTowards(e.point.x, e.point.z)
  }
  const onFloorMove = (e) => {
    if (!cursor.current) return
    cursor.current.visible = mode === 'walk' && !dragging.current
    cursor.current.position.set(e.point.x, level * STOREY + 0.02, e.point.z)
  }
  return (
    <SceneCtx.Provider value={ctx}>
      <color attach="background" args={[style.ui.light ? '#e9e3d8' : '#14110f']} />
      {/* soft daylight from every side (image-based, baked once) instead of ten live lamps: realistic and cheap */}
      <Environment resolution={128} frames={1} environmentIntensity={mode === 'walk' ? 1.25 : 0.75}>
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#fff6e8" position={[-6, 2.2, 2]} rotation-y={Math.PI / 2} scale={[6, 2.6, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#eef3ff" position={[6, 2.2, -2]} rotation-y={-Math.PI / 2} scale={[6, 2.6, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#ffe9cc" position={[0, 1.2, 6]} rotation-y={Math.PI} scale={[8, 1.6, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#d9c9b0" position={[0, -3, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>
      <hemisphereLight args={['#fffaf2', '#c9b89c', mode === 'walk' ? 0.75 : 0.45]} />
      <directionalLight position={[8, 18, 10]} intensity={mode === 'walk' ? 1.25 : 1.5} color="#fff4e4" castShadow shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <StillShadows deps={[house, level, mode, items, lite]} />
      {mode === 'walk' && <Downlights f={f} level={level} />}
      {/* the house stands on a soft ground shadow in the dollhouse view, like an architect's model */}
      {mode === 'doll' && (
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <shadowMaterial transparent opacity={0.16} />
        </mesh>
      )}
      {house.floors.map((fl, i) =>
        i === level || (mode === 'doll' && i < level) ? (
          <HouseFloor
            key={i}
            f={fl}
            level={i}
            wallColor={house.wallColor}
            floorTone={house.floorTone}
            showCeiling={mode === 'walk' && i === level}
            onFloorClick={i === level ? onFloorClick : undefined}
            onFloorMove={i === level ? onFloorMove : undefined}
          />
        ) : null
      )}
      {items
        .filter((it) => it.level === level)
        .map((it) => (
          <HouseItem
            key={it.id}
            it={it}
            level={level}
            selected={selected === it.id}
            onSelect={setSelected}
            onDragStart={(id, e) => {
              dragging.current = id
              if (controls) controls.enabled = false
              dragOff.current = [e.point.x - it.x, e.point.z - it.z]
            }}
          />
        ))}
      {/* invisible drag plane */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, level * STOREY + 0.01, 0]}
        visible={false}
        onPointerMove={(e) => {
          if (!dragging.current) return
          const [ox, oz] = dragOff.current || [0, 0]
          const x = e.point.x - ox
          const z = e.point.z - oz
          if (roomAt(f, x, z)) moveItem(dragging.current, x, z)
        }}
      >
        <planeGeometry args={[200, 200]} />
      </mesh>
      <mesh ref={cursor} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.18, 0.26, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
      <HouseCamera house={house} level={level} mode={mode} nav={nav} onRoom={onRoom} dragging={dragging} />
      <EffectComposer multisampling={lite ? 2 : 4} enableNormalPass={false}>
        {!lite && <N8AO halfRes quality="performance" aoRadius={mode === 'walk' ? 0.7 : 1.6} distanceFalloff={1} intensity={mode === 'walk' ? 2.2 : 2.8} color="#1a140e" />}
        <Bloom mipmapBlur luminanceThreshold={1.6} luminanceSmoothing={0.3} intensity={0.6} radius={0.6} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.3} darkness={mode === 'walk' ? 0.5 : 0.32} />
      </EffectComposer>
    </SceneCtx.Provider>
  )
}

/* ---------- UI ---------- */

function pickWallColour(img, fx, fy) {
  const cv = document.createElement('canvas')
  const NW = img.naturalWidth
  const NH = img.naturalHeight
  const k = 400 / Math.max(NW, NH)
  cv.width = Math.round(NW * k)
  cv.height = Math.round(NH * k)
  const c = cv.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0, cv.width, cv.height)
  if (fx == null) {
    // auto: most common light, low-saturation colour in the upper 60% (usually the walls)
    const d = c.getImageData(0, 0, cv.width, Math.round(cv.height * 0.6)).data
    const b = new Map()
    for (let i = 0; i < d.length; i += 16) {
      const col = new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace)
      const hsl = col.getHSL({}, THREE.SRGBColorSpace)
      if (hsl.l < 0.25 || hsl.s > 0.55) continue
      const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4)
      const e = b.get(key) || [0, 0, 0, 0]
      e[0] += d[i]; e[1] += d[i + 1]; e[2] += d[i + 2]; e[3]++
      b.set(key, e)
    }
    let top = null
    b.forEach((e) => (!top || e[3] > top[3]) && (top = e))
    if (!top) return '#e9e4dc'
    return rgbHex(top[0] / top[3], top[1] / top[3], top[2] / top[3])
  }
  const x = Math.round(fx * (cv.width - 1))
  const y = Math.round(fy * (cv.height - 1))
  const d = c.getImageData(Math.max(0, x - 3), Math.max(0, y - 3), 7, 7).data
  let r = 0, g = 0, bl = 0, n = 0
  for (let i = 0; i < d.length; i += 4) (r += d[i]), (g += d[i + 1]), (bl += d[i + 2]), n++
  return rgbHex(r / n, g / n, bl / n)
}

const FLOOR_TONES = [
  { id: '#e8e3da', label: 'White oak' },
  { id: '#c9a77c', label: 'Light oak' },
  { id: '#9a6b43', label: 'Walnut' },
  { id: '#5b3e2a', label: 'Dark wood' },
  { id: '#d8d2c8', label: 'Pale stone' },
]

const USE_TO_STUDIO = { bedroom: 'bedroom', guest: 'bedroom', living: 'living', dining: 'kitchen', office: 'office', kids: 'kids', prayer: null }
const sizeOfPiece = (p) => p.size || DEFAULT_SIZE[p.cat3d] || [0.8, 0.8, 0.8]
const BUDGET_CHIPS_INR = [50000, 100000, 200000, 500000]
/**
 * ADJUST THIS ROOM (owner, Dec 12, 2026). The room's real size from the plan, then either
 *  - "Fit what's here": the pieces already in the room are re-arranged for its space; what doesn't fit is taken out and named, or
 *  - "Let Louis furnish it": Louis asks what the room is for, the traditions to respect (Vastu, Qibla…), which way north is on the
 *    plan and the budget, then picks amazon.in pieces that fit the space, budget and beliefs and places them (roomAdjust.js).
 */
function RoomAdjust({ room, f, level, house, setHouse, budget, style, notify, onClose, glass, accent }) {
  const size = roomSize(room)
  const [step, setStep] = useState('menu')
  const [use, setUse] = useState(useOf(room.type))
  const [faiths, setFaiths] = useState([])
  const [north, setNorth] = useState('top')
  const [country, setCountry] = useState('India')
  const [roomBudget, setRoomBudget] = useState(() => (Number.isFinite(budget) ? budget : toUsd(200000))) // the budget is per room
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState(null)
  const undo = useRef(null)
  const inRoom = (it) => {
    if ((it.level || 0) !== level) return false
    const px = Math.round(it.x / f.mpp + f.cx)
    const py = Math.round(it.z / f.mpp + f.cy)
    return f.labels[py * f.W + px] === room.id
  }
  const here = house.items.filter(inRoom)
  const foot = here.filter((it) => it.cat3d !== 'rug').reduce((a, it) => a + (it.size?.[0] || 0.8) * (it.size?.[2] || 0.8), 0)
  const place = (pieces, studioRoom, opts) => layoutRoom(f, room, pieces, studioRoom, opts)
  const toItem = (piece, { px, py, yaw }, i, tag) => {
    const [x, z] = toWorld(f, px, py)
    return { id: `${tag}-${room.id}-${i}-${uid()}`, from: tag, level, x, z, rot: yaw, name: piece.name, q: piece.q || piece.name, price: piece.price || 0, cat3d: piece.cat3d, shape: piece.shape, finish: piece.finish, color: piece.amazonColor || piece.color, size: sizeOfPiece(piece), photo: piece.photo, url: piece.amazonAffiliateUrl }
  }
  const fitHere = () => {
    if (!here.length) return notify?.(`The ${room.name} is empty: let Louis furnish it.`)
    const placed = place(here.map((it) => ({ ...it, size: it.size || sizeOfPiece(it) })), USE_TO_STUDIO[useOf(room.type)])
    const kept = new Set(placed.map((x) => x.piece.id))
    const out = here.filter((it) => !kept.has(it.id))
    undo.current = house.items
    setHouse((h) => ({ ...h, items: [...h.items.filter((it) => !inRoom(it)), ...placed.map(({ piece, px, py, yaw }) => { const [x, z] = toWorld(f, px, py); return { ...piece, x, z, rot: yaw } })] }))
    setResult({ kind: 'fit', moved: placed.length, out: out.map((it) => it.name), notes: [] })
    setStep('done')
  }
  const furnish = () => {
    const plan = furnishRoom({ use, area: size.area, budget: roomBudget, faiths, northSide: north, country, products: FIND_PRODUCTS, sizeOf: sizeOfPiece, styleId: style?.id, amazonFor: exactFor, colorOf: (t, b) => colorOfListing(t, b)?.hex || null })
    const c = compass(north)
    const pieces = plan.pieces.map((x, i) => ({ ...x.product, id: `${x.product.id}#${i}`, size: sizeOfPiece(x.product), prefer: x.prefer, yaw: x.yaw, why: x.why }))
    const placed = place(pieces, USE_TO_STUDIO[use], { north: c.north })
    const out = pieces.filter((p) => !placed.some((x) => x.piece === p)).map((p) => p.name)
    undo.current = house.items
    setHouse((h) => ({ ...h, items: [...h.items.filter((it) => !inRoom(it)), ...placed.map((x, i) => toItem(x.piece, x, i, 'louis'))] }))
    const notes = [...plan.notes]
    if (out.length) notes.push(`No room on the floor for: ${[...new Set(out)].join(', ')}.`)
    setResult({ kind: 'louis', placed: placed.map((x) => ({ name: x.piece.name, why: x.piece.why, url: x.piece.amazonAffiliateUrl })), notes, pct: pctOf(placed.reduce((a, x) => a + (x.piece.price || 0), 0), roomBudget) })
    setStep('done')
    louisAlert(`Your ${room.name} is ready`, `${placed.length} amazon.in pieces placed for its ${size.area.toFixed(1)} m², your budget and your traditions.`)
  }
  const chip = (on) => `rounded-full border px-3 py-1.5 text-[12px] transition ${on ? 'border-white bg-white text-black' : 'border-white/15 text-white/80 hover:border-white/40'}`
  const Louis = ({ children }) => (
    <div className="flex gap-2.5">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#c8a96a]/50 font-serif text-[13px] italic text-[#e6d3a8]">L</span>
      <div className="text-[12.5px] leading-relaxed text-white/80">{children}</div>
    </div>
  )
  const next = (to) => <button onClick={() => setStep(to)} className="mt-3 rounded-full px-4 py-2 text-[12px] font-semibold text-black" style={{ background: accent }}>Next</button>
  return (
    <div role="dialog" aria-label={`Adjust the ${room.name}`} className={`${glass} pointer-events-auto absolute right-4 top-20 z-20 max-h-[calc(100%-7rem)] w-[min(380px,calc(100%-2rem))] overflow-y-auto rounded-3xl p-4 md:right-5`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-white/45">Adjust this room</div>
          <div className="mt-0.5 font-serif text-[22px] font-light leading-tight">{room.name}</div>
          <div className="mt-0.5 text-[12px] text-white/60">{size.area.toFixed(1)} m² · about {size.w.toFixed(1)} × {size.d.toFixed(1)} m · {here.length ? `furniture covers ${Math.round((foot / size.area) * 100)}% of the floor` : 'empty'}</div>
        </div>
        <button aria-label="Close" onClick={onClose} className="rounded-full border border-white/15 px-2.5 py-1 text-[12px] text-white/70 hover:text-white">✕</button>
      </div>
      <div className="mt-3 space-y-3">
        {step === 'menu' && (
          <>
            <Louis>
              This {room.name.toLowerCase()} has about {size.area.toFixed(1)} m² of floor. {foot / size.area > 0.45 ? 'It is crowded: I can make space by taking out what does not fit.' : here.length ? 'There is room to breathe.' : 'Shall I furnish it for you?'}
            </Louis>
            <div className="grid gap-2">
              <button onClick={() => setStep('use')} className="rounded-2xl px-4 py-3 text-left text-[13px] font-semibold text-black" style={{ background: accent }}>
                Let Louis furnish it
                <span className="block text-[11.5px] font-normal text-black/60">He asks a few questions first: use, traditions, directions, budget</span>
              </button>
              <button onClick={fitHere} disabled={!here.length} className="rounded-2xl border border-white/20 px-4 py-3 text-left text-[13px] text-white disabled:opacity-40">
                Fit what's here to the space
                <span className="block text-[11.5px] text-white/50">Re-arranges the {here.length} piece{here.length === 1 ? '' : 's'} in this room; anything too big comes out</span>
              </button>
            </div>
          </>
        )}
        {step === 'use' && (
          <>
            <Louis>What will you use this room for?</Louis>
            <div className="flex flex-wrap gap-1.5">{USES.map((u) => <button key={u.id} onClick={() => setUse(u.id)} className={chip(use === u.id)}>{u.label}</button>)}</div>
            {next('faith')}
          </>
        )}
        {step === 'faith' && (
          <>
            <Louis>Do you follow any religion or traditions I should respect in this room? Choose all that apply, or none.</Louis>
            <div className="flex flex-wrap gap-1.5">
              {FAITHS.map((t) => <button key={t.id} onClick={() => setFaiths((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id]))} className={chip(faiths.includes(t.id))}>{t.label}</button>)}
              <button onClick={() => setFaiths([])} className={chip(!faiths.length)}>None</button>
            </div>
            {faiths.length > 0 && <ul className="space-y-1 text-[11.5px] text-white/55">{faiths.map((id) => <li key={id}>• {FAITHS.find((t) => t.id === id).tip}</li>)}</ul>}
            {next('north')}
          </>
        )}
        {step === 'north' && (
          <>
            <Louis>Which way is north on your floor plan? {faiths.some((x) => ['vastu', 'jain', 'islam', 'buddhist', 'fengshui'].includes(x)) ? 'Your traditions depend on it.' : 'It helps with light and directions.'} A compass app at home tells you; most plans mark it with an arrow.</Louis>
            <div className="flex flex-wrap gap-1.5">
              {[['top', 'Top of the plan'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']].map(([id, l]) => <button key={id} onClick={() => setNorth(id)} className={chip(north === id)}>{l}</button>)}
            </div>
            {faiths.includes('islam') && (
              <label className="block text-[12px] text-white/70">
                Your country (for the Qibla)
                <select value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-[12.5px] text-white">
                  {Object.keys(QIBLA).map((k) => <option key={k}>{k}</option>)}
                </select>
              </label>
            )}
            {next('budget')}
          </>
        )}
        {step === 'budget' && (
          <>
            <Louis>How much would you like to spend on this room? I only choose pieces on amazon.in, and they all fit within it.</Louis>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_CHIPS_INR.map((inr) => <button key={inr} onClick={() => (setRoomBudget(toUsd(inr)), setTyped(''))} className={chip(!typed && Math.round(toInr(roomBudget)) === inr)}>Up to {fmt(toUsd(inr))}</button>)}
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 px-3 py-1.5">
              <span className="text-white/60">₹</span>
              <input value={typed} inputMode="numeric" aria-label="Budget for this room in rupees" placeholder="Or type an amount" onChange={(e) => { setTyped(e.target.value); const n = rupeesOf(e.target.value, { box: true }) || 0; if (n >= 5000) setRoomBudget(toUsd(n)) }} className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-white outline-none placeholder:text-white/30" />
            </div>
            <button onClick={furnish} className="mt-1 w-full rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-black" style={{ background: accent }}>Furnish my {room.name.toLowerCase()}</button>
          </>
        )}
        {step === 'done' && result && (
          <>
            {result.kind === 'fit' ? (
              <Louis>
                I re-arranged {result.moved} piece{result.moved === 1 ? '' : 's'} for the {size.area.toFixed(1)} m² of this room.
                {result.out.length ? ` These did not fit and came out: ${result.out.join(', ')}.` : ' Everything fits.'}
              </Louis>
            ) : (
              <>
                <Louis>
                  {result.placed.length ? `Here is your ${room.name.toLowerCase()}: ${result.placed.length} pieces from amazon.in, about ${result.pct}% of the ${fmt(roomBudget)} you gave me.` : 'I could not find pieces that fit this room and budget on amazon.in this month. Try a bigger budget, or another use for the room.'}
                </Louis>
                <ul className="space-y-1.5">
                  {result.placed.map((x, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-2 text-[12px]">
                      <span className="min-w-0"><span className="block truncate text-white/90">{x.name}</span><span className="text-[11px] text-white/45">{x.why}</span></span>
                      <AmazonLink href={x.url} target="_blank" rel="noopener noreferrer sponsored" className="shrink-0 rounded-full border border-white/20 px-2.5 py-1 text-[11px] hover:bg-white hover:text-black">Amazon.in</AmazonLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.notes.length > 0 && <ul className="space-y-1 text-[11.5px] leading-relaxed text-white/60">{result.notes.map((n, i) => <li key={i}>• {n}</li>)}</ul>}
            <div className="flex gap-2">
              <button onClick={() => { if (undo.current) setHouse((h) => ({ ...h, items: undo.current })); setStep('menu'); setResult(null) }} className="rounded-full border border-white/20 px-4 py-2 text-[12px]">Undo</button>
              <button onClick={onClose} className="rounded-full px-4 py-2 text-[12px] font-semibold text-black" style={{ background: accent }}>Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function HomeStudio({ open, onClose, ai, style, budget, onDesignRoom, uploads, accent, onWallColour, notify, onUpload, studioWall, pickedWall, designed = [] }) {
  const [camOpen, setCamOpen] = useState(false)
  const [house, setHouse] = useState(() => loadHouse())
  const [phase, setPhase] = useState(() => (loadHouse() ? 'view' : 'setup'))
  const [plans, setPlans] = useState([{ src: null, name: 'Floor 1' }])
  const [widthM, setWidthM] = useState('')
  // nothing chosen: the plainest, most common finishes — white walls, white oak floors (kitchens and baths get white tile)
  const [wall, setWall] = useState({ color: pickedWall || '#f3f1ec', photo: null })
  const [floorTone, setFloorTone] = useState('#e8e3da')
  const [log, setLog] = useState([])
  const [err, setErr] = useState('')
  const [level, setLevel] = useState(0)
  const [mode, setMode] = useState('walk')
  const [room, setRoom] = useState(null)
  const [selected, setSelected] = useState(null)
  const [q, setQ] = useState('')
  const [panel, setPanel] = useState(false)
  const [adjust, setAdjust] = useState(null) // the room being adjusted (Louis / fit to space)
  const nav = useRef(null)
  const dragging = useRef(null)
  const ctlRef = useRef(null)
  const wallImg = useRef(null)
  useEffect(() => {
    if (!house) return
    try {
      localStorage.setItem(HOUSE_KEY, serializeHouse(house))
    } catch {
      /* too large to save — the home still works this session */
    }
  }, [house])

  // The blueprint follows the studio: the member's wall colour, and the rooms they designed, placed in their real rooms.
  const placeDesigned = (h, quiet) => {
    if (!h || !designed.length) return h
    const hits = matchRooms(h.floors, designed)
    const keep = h.items.filter((it) => !it.from)
    const add = []
    for (const m of hits) {
      const fl = h.floors[m.level]
      for (const { piece, px, py, yaw } of layoutRoom(fl, m.houseRoom, m.items, m.room)) {
        const [x, z] = toWorld(fl, px, py)
        add.push({ id: `d-${m.room}-${add.length}`, from: m.room, level: m.level, x, z, rot: yaw, name: piece.name, q: piece.q || piece.name, price: piece.price || 0, cat3d: piece.cat3d, shape: piece.shape, finish: piece.finish, color: piece.color, size: piece.size, photo: piece.photo, url: piece.amazonAffiliateUrl })
      }
    }
    if (!quiet) {
      const said = hits.map((m) => `${m.short} → ${m.houseRoom.name}`).join(' · ')
      const missing = designed.filter((d) => !hits.some((m) => m.room === d.room)).map((d) => d.short)
      notify?.(said ? `Placed as designed: ${said}${missing.length ? `. No matching room for ${missing.join(', ')}` : ''}` : 'None of your designed rooms has a matching room in this plan yet.')
    }
    return { ...h, items: [...keep, ...add] }
  }
  const wallTouched = useRef(false)
  // a wall colour the member picked in the studio follows into the house; otherwise walls stay plain white
  useEffect(() => {
    if (pickedWall && !wallTouched.current) setWall((w) => (w.color === pickedWall ? w : { ...w, color: pickedWall }))
  }, [pickedWall, open])
  useEffect(() => {
    if (!open || !house || !pickedWall || house.wallManual || house.wallColor === pickedWall) return
    setHouse((h) => ({ ...h, wallColor: pickedWall }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pickedWall])

  const readFile = (file) =>
    new Promise((res, rej) => {
      if (!file?.type?.startsWith('image/')) return rej(new Error('Please choose an image (PNG or JPG). For a PDF plan, take a screenshot of each floor.'))
      const rd = new FileReader()
      rd.onload = () => res(rd.result)
      rd.onerror = () => rej(new Error('Could not read that file.'))
      rd.readAsDataURL(file)
    })
  const loadImg = (src) =>
    new Promise((res, rej) => {
      const im = new Image()
      im.onload = () => res(im)
      im.onerror = () => rej(new Error('That image could not be opened.'))
      im.src = src
    })

  const build = async () => {
    setErr('')
    const list = plans.filter((p) => p.src)
    if (!list.length) return setErr('Upload at least one floor plan, or try the sample home.')
    setPhase('building')
    const ctl = new AbortController()
    ctlRef.current = ctl
    const say = (t) => setLog((l) => [...l, t])
    setLog([])
    try {
      const floors = []
      for (let i = 0; i < list.length; i++) {
        const p = list[i]
        say(`${p.name}: finding the walls…`)
        await yieldUI()
        const img = await loadImg(p.src)
        const det = detectWalls(img)
        say(det.mode === 'outline' ? `${p.name}: the inner walls are hard to read in this picture, so the outer walls are raised from the drawing's outline — you can still furnish it.` : `${p.name}: walls found (${Math.round((det.bbox[2] - det.bbox[0]) / 6.4)}% of the drawing width).`)
        let read = null
        if (ai?.images) {
          say(`${p.name}: Claude is reading the room names and dimensions (up to a minute)…`)
          try {
            const blob = await (await fetch(p.src)).blob()
            read = await readPlanWithClaude(ai.fn, blob, ctl.signal)
            if (read) say(`${p.name}: Claude read ${read.rooms.length} rooms${read.widthM ? `, ${read.widthM.toFixed(1)} m wide${read.fromLabels ? ' (from the dimensions)' : ' (estimated)'}` : ''}.`)
          } catch (e) {
            if (e?.name === 'AbortError') throw e
            say(`${p.name}: Claude could not read it (${e?.code || 'error'}); naming rooms on the device instead.`)
          }
        }
        const typed = Number(widthM)
        const wM = typed > 3 && typed < 120 ? typed : read?.widthM || guessWidthM(det)
        say(`${p.name}: building rooms at ${wM.toFixed(1)} m wide…`)
        await yieldUI()
        const f = buildFloor(det, read, wM, read?.label || p.name)
        say(`${p.name}: ${f.rooms.length} rooms — ${f.rooms.map((r) => r.name).join(', ')}.`)
        floors.push(f)
      }
      say('Raising walls, laying floors and lighting your home…')
      await yieldUI()
      say(designed.length ? `Placing the rooms you designed: ${designed.map((d) => d.short).join(', ')}…` : 'Ready for furniture.')
      const h = placeDesigned({ floors, wallColor: wall.color, wallManual: wall.color !== (pickedWall || '#f3f1ec'), floorTone, items: house?.items?.filter((it) => it.level < floors.length && !it.from) || [], builtAt: Date.now() }, true)
      setHouse(h)
      setLevel(0)
      setMode('walk')
      setTimeout(() => setPhase('view'), 400)
    } catch (e) {
      if (e?.name === 'AbortError') {
        setPhase('setup')
        return
      }
      setErr(e?.message || 'Something went wrong reading that plan.')
      setPhase('setup')
    }
  }

  const f = house?.floors[level]
  const addItem = (p) => {
    if (!house) return
    let x = 0
    let z = 0
    if (mode === 'walk' && nav.current) [x, z] = nav.current.ahead(1.8)
    else if (room) [x, z] = toWorld(f, room.sx, room.sy)
    else {
      const big = f.rooms.slice().sort((a, b) => b.area - a.area)[0]
      if (big) [x, z] = toWorld(f, big.sx, big.sy)
    }
    const it = {
      id: `h-${Math.random().toString(36).slice(2, 9)}`,
      level,
      x,
      z,
      rot: 0,
      name: p.name,
      q: p.q || p.name,
      price: p.price || 0,
      cat3d: p.cat3d || 'cabinet',
      shape: p.shape,
      finish: p.finish,
      color: p.color || p.swatch || '#bba58a',
      size: p.size || DEFAULT_SIZE[p.cat3d] || [0.8, 0.8, 0.8],
      photo: p.photo,
      url: p.amazonAffiliateUrl,
      amazonTitle: p.amazonTitle,
      amazonExact: p.amazon || p.amazonExact,
      amazonGuess: p.amazonGuess,
      brand: p.brand,
      upload: !!(p.upload || p.tier === 'upload'),
      ownUrl: p.ownUrl,
    }
    setHouse((h) => ({ ...h, items: [...h.items, it] }))
    setSelected(it.id)
    const r = roomAt(f, x, z)
    const inR = r ? house.items.filter((o) => (o.level || 0) === level && roomAt(f, o.x, o.z)?.id === r.id).reduce((s, o) => s + (o.price || 0), 0) + it.price : 0
    if (r && Number.isFinite(budget) && inR > budget) {
      notify?.(`Placed · ${p.name}. The ${r.name} is now ≈ ${pctOf(inR, budget)}% of its ${fmt(budget)} budget — remove a piece or choose a value version.`)
      louisAlert(`Your ${r.name} is above its budget`, `${p.name} takes the ${r.name} past its ${fmt(budget)} room budget. Every room has its own budget.`)
    } else notify?.(`Placed · ${p.name}. Drag it to move it.`)
  }
  const addRef = useRef(addItem)
  addRef.current = addItem
  useEffect(() => {
    const on = (e) => addRef.current(e.detail)
    window.addEventListener('etude-home-upload', on)
    return () => window.removeEventListener('etude-home-upload', on)
  }, [])
  const moveItem = useCallback((id, x, z) => setHouse((h) => ({ ...h, items: h.items.map((it) => (it.id === id ? { ...it, x, z } : it)) })), [])
  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    const pool = GLOBAL_PRODUCT_CATALOG.filter((p) => p.cat3d && (p.size || DEFAULT_SIZE[p.cat3d]))
    const list = t ? pool.filter((p) => t.split(/\s+/).every((w) => p.keywords.includes(w))) : pool.filter((p) => p.badge)
    return list.slice(0, 40)
  }, [q])
  // sharp and fully lit where the device has room; lighter (no ambient-occlusion pass) the moment it struggles
  const [houseQ, setHouseQ] = useState(() => ({ dpr: Math.min(1.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1), lite: false }))
  const sel = house?.items.find((it) => it.id === selected)
  const total = house ? house.items.reduce((s, it) => s + (it.price || 0), 0) : 0
  // owner, Dec 14: the budget is for EACH ROOM, not the whole house (a whole-house total would worry the customer)
  const roomItems = (r) => (house && f && r ? house.items.filter((it) => (it.level || 0) === level && roomAt(f, it.x, it.z)?.id === r.id) : [])
  const roomTotal = (r) => roomItems(r).reduce((s, it) => s + (it.price || 0), 0)

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[65] bg-[#0b0a09] text-white" role="dialog" aria-label="My Home in 3D">
      {phase === 'view' && house && (
        <div className="absolute inset-0">
          <Canvas shadows="soft" dpr={houseQ.dpr} camera={{ position: [6, 12, 10], fov: mode === 'walk' ? 70 : 45, near: 0.05, far: 200 }} gl={{ antialias: false, powerPreference: 'high-performance' }}>
            <PerformanceMonitor bounds={PERF_BOUNDS} onDecline={() => setHouseQ({ dpr: Math.min(1.25, dprFloor()), lite: true })} onIncline={() => setHouseQ({ dpr: Math.min(1.5, window.devicePixelRatio || 1), lite: false })} flipflops={3} onFallback={() => setHouseQ({ dpr: Math.min(1.25, dprFloor()), lite: true })} />
            <HouseScene house={house} level={level} mode={mode} nav={nav} style={style} onRoom={setRoom} items={house.items} selected={selected} setSelected={setSelected} moveItem={moveItem} dragging={dragging} lite={houseQ.lite} />
          </Canvas>
        </div>
      )}
      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 p-4 md:p-5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button onClick={onClose} className={`${glass} flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] text-white/85 hover:text-white`}>
            <Icon.left className="h-3.5 w-3.5" /> Back to studio
          </button>
          <div className={`${glass} rounded-full px-4 py-2 text-[13px] font-medium`}>My Home in 3D</div>
          {phase === 'view' && (
            <button onClick={() => setPhase('setup')} className={`${glass} rounded-full px-3.5 py-2 text-[12.5px] text-white/80 hover:text-white`}>
              New floor plan
            </button>
          )}
        </div>
        {phase === 'view' && house && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            {house.floors.length > 1 && (
              <div className={`${glass} flex rounded-full p-1`}>
                {house.floors.map((fl, i) => (
                  <button key={i} onClick={() => setLevel(i)} className={`rounded-full px-3 py-1.5 text-[12px] transition ${i === level ? 'bg-white text-black' : 'text-white/75 hover:text-white'}`}>
                    {fl.name || `Floor ${i + 1}`}
                  </button>
                ))}
              </div>
            )}
            <div className={`${glass} flex rounded-full p-1`}>
              {[
                ['walk', 'Walk through'],
                ['doll', 'Dollhouse'],
              ].map(([id, label]) => (
                <button key={id} onClick={() => setMode(id)} className={`rounded-full px-3 py-1.5 text-[12px] transition ${mode === id ? 'bg-white text-black' : 'text-white/75 hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            {designed.length > 0 && (
              <button onClick={() => setHouse((h) => placeDesigned(h))} className={`${glass} rounded-full px-3.5 py-2 text-[12.5px] text-white/85 hover:text-white`}>
                Place my designed rooms
              </button>
            )}
            {studioWall && house.wallColor !== studioWall && (
              <button onClick={() => setHouse((h) => ({ ...h, wallColor: studioWall, wallManual: false }))} className={`${glass} flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] text-white/85 hover:text-white`}>
                <span className="h-3 w-3 rounded-full ring-1 ring-white/40" style={{ background: studioWall }} /> Use my studio colour
              </button>
            )}
            {house.items.length > 0 && (
              <button
                onClick={() => {
                  downloadSetupPlan(house, { title: 'My home' })
                  notify?.('Setup plan saved — send it to your installer, or open it and print to PDF.')
                }}
                title="A printable plan for whoever sets up your pieces: every piece numbered on the plan, where it goes and which way it faces"
                className={`${glass} rounded-full px-3.5 py-2 text-[12.5px] text-white/85 hover:text-white`}
                data-setup-plan
              >
                Setup plan
              </button>
            )}
            <button onClick={() => setPanel((p) => !p)} className="rounded-full bg-[#f4efe7] px-4 py-2 text-[12.5px] font-semibold text-black">
              Furnish · {house.items.length}
            </button>
          </div>
        )}
      </div>

      {phase === 'setup' && (
        <div className="no-scrollbar absolute inset-0 overflow-y-auto px-4 pb-10 pt-20 md:px-10">
          <div className="mx-auto max-w-5xl">
            <div className="font-serif text-[15px] italic text-white/55">Before you design · your real home</div>
            <h2 className="mt-1 font-serif text-[clamp(30px,4vw,48px)] font-light leading-[1.05]">Upload your floor plan. Walk through your home in 3D.</h2>
            <p className="mt-3 max-w-2xl text-[13.5px] text-white/55">
              Apartment, flat or house. For a duplex or more, add each floor (Floor 1, Floor 2…). We trace the walls, name every room and build a walkable 3D home. Then move room to room and floor to floor, and drop real products in. It can take a minute or two. Your plans stay in this browser.
            </p>
            <div className="mt-7 grid gap-4 md:grid-cols-2">
              {plans.map((p, i) => (
                <div key={i} className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2">
                    <input
                      value={p.name}
                      onChange={(e) => setPlans((ps) => ps.map((x, k) => (k === i ? { ...x, name: e.target.value.slice(0, 30) } : x)))}
                      aria-label={`Name of floor ${i + 1}`}
                      className="min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[13px] outline-none focus:border-white/35"
                    />
                    {plans.length > 1 && (
                      <button onClick={() => setPlans((ps) => ps.filter((_, k) => k !== i))} className="rounded-full border border-white/15 px-3 py-1.5 text-[11.5px] text-white/70 hover:text-white">
                        Remove
                      </button>
                    )}
                  </div>
                  <label className="mt-3 grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-white/20 bg-black/20 hover:border-white/40">
                    {p.src ? <img src={p.src} alt={`${p.name} plan`} className="h-full w-full bg-white object-contain" /> : <span className="px-6 text-center text-[12.5px] text-white/55">Click to upload {p.name} (PNG / JPG, or a screenshot of a PDF)</span>}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        try {
                          const src = await readFile(e.target.files?.[0])
                          setPlans((ps) => ps.map((x, k) => (k === i ? { ...x, src } : x)))
                        } catch (er) {
                          setErr(er.message)
                        }
                      }}
                    />
                  </label>
                </div>
              ))}
              {plans.length < 4 && (
                <button onClick={() => setPlans((ps) => [...ps, { src: null, name: `Floor ${ps.length + 1}` }])} className="grid min-h-[160px] place-items-center rounded-3xl border border-dashed border-white/15 text-[13px] text-white/60 hover:border-white/40 hover:text-white">
                  + Add another floor (duplex / house)
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-white/45">
              No plan handy?
              <button
                onClick={() => {
                  setPlans([
                    { src: samplePlan(0), name: 'Ground Floor' },
                    { src: samplePlan(1), name: 'First Floor' },
                  ])
                  setWidthM('13.5')
                }}
                className="rounded-full border border-white/15 px-3 py-1 text-white/80 hover:border-white/40 hover:text-white"
              >
                Load the sample duplex
              </button>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[13px] font-medium">Home width</div>
                <p className="mt-1 text-[11.5px] text-white/50">Outside wall to outside wall, left to right, in metres. Leave empty and Claude reads it from the plan's dimensions.</p>
                <input value={widthM} onChange={(e) => setWidthM(e.target.value.replace(/[^0-9.]/g, '').slice(0, 5))} placeholder="e.g. 12.5" inputMode="decimal" aria-label="Home width in metres" className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[13px] outline-none focus:border-white/35" />
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[13px] font-medium">Your wall colour</div>
                <p className="mt-1 text-[11.5px] text-white/50">Take a photo or video with your camera, or upload a photo or listing screenshot, then tap a wall. We use that exact colour.</p>
                {wall.photo ? (
                  <img
                    ref={wallImg}
                    src={wall.photo}
                    alt="Your interior"
                    className="mt-2 max-h-36 w-full cursor-crosshair rounded-xl object-cover"
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect()
                      // object-cover: approximate by relative click position
                      wallTouched.current = true
                      setWall((w) => ({ ...w, color: pickWallColour(wallImg.current, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }))
                    }}
                  />
                ) : (
                  <label className="mt-2 block cursor-pointer rounded-xl border border-dashed border-white/20 px-3 py-3 text-center text-[12px] text-white/60 hover:border-white/40">
                    Upload interior photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        try {
                          const src = await readFile(e.target.files?.[0])
                          const im = await loadImg(src)
                          wallTouched.current = true
                          setWall({ photo: src, color: pickWallColour(im) })
                        } catch (er) {
                          setErr(er.message)
                        }
                      }}
                    />
                  </label>
                )}
                <button onClick={() => setCamOpen(true)} className="mt-2 w-full rounded-xl border border-white/15 px-3 py-2 text-[12px] text-white/75 hover:border-white/40 hover:text-white">
                  Camera, video or listing screenshot
                </button>
                <RoomColourModal open={camOpen} onClose={() => setCamOpen(false)} onApply={(c, photo) => { wallTouched.current = true; setWall({ color: c, photo: photo || wall.photo }) }} accent={accent} />
                <div className="mt-2 flex items-center gap-2">
                  <input type="color" value={wall.color} onChange={(e) => { wallTouched.current = true; setWall((w) => ({ ...w, color: e.target.value })) }} aria-label="Wall colour" className="h-8 w-10 cursor-pointer rounded border border-white/20 bg-transparent" />
                  <span className="font-mono text-[12px] text-white/70">{wall.color.toUpperCase()}</span>
                </div>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[13px] font-medium">Floors</div>
                <p className="mt-1 text-[11.5px] text-white/50">Kitchens and bathrooms get tile, balconies get decking, patios get pavers automatically.</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FLOOR_TONES.map((t) => (
                    <button key={t.id} onClick={() => setFloorTone(t.id)} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] ${floorTone === t.id ? 'border-white bg-white text-black' : 'border-white/15 text-white/70'}`}>
                      <span className="h-3 w-3 rounded-full" style={{ background: t.id }} /> {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {err && <div className="mt-4 rounded-2xl border border-rose-200/20 bg-rose-200/5 p-3 text-[12.5px] text-rose-100">{err}</div>}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button onClick={build} className="rounded-full px-6 py-3 text-[14px] font-semibold text-black" style={{ background: accent }}>
                Build my 3D home
              </button>
              {house && (
                <button onClick={() => setPhase('view')} className="rounded-full border border-white/20 px-5 py-3 text-[13px] text-white/80 hover:text-white">
                  Back to my saved home
                </button>
              )}
              <span className="text-[11.5px] text-white/40">{ai?.images ? 'Claude reads the room names and dimensions; walls are traced on your device.' : 'Walls are traced on your device. Open the app inside Claude to also have the room names and dimensions read.'}</span>
            </div>
          </div>
        </div>
      )}

      {phase === 'building' && (
        <div className="absolute inset-0 grid place-items-center px-6">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <div className="font-serif text-[28px] font-light">Building your home…</div>
            <div className="mt-1 text-[12px] text-white/45">This can take a minute or two. Keep this tab open.</div>
            <ol className="mt-4 space-y-1.5 text-[12.5px] text-white/75">
              {log.map((l, i) => (
                <li key={i} className={i === log.length - 1 ? 'animate-pulse text-white' : ''}>
                  {l}
                </li>
              ))}
            </ol>
            <button onClick={() => ctlRef.current?.abort()} className="mt-5 rounded-full border border-white/20 px-4 py-2 text-[12px] text-white/75 hover:text-white">
              Cancel
            </button>
          </div>
        </div>
      )}

      {phase === 'view' && house && (
        <>
          {/* rooms on this floor */}
          <div className="no-scrollbar absolute bottom-4 left-4 right-4 z-10 flex flex-col-reverse items-end justify-between gap-3 md:left-5 md:right-5 md:flex-row">
            <div className={`${glass} pointer-events-auto w-full min-w-0 max-w-[720px] rounded-3xl p-3 md:w-auto`}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
                <div className="text-[12px] text-white/60">
                  {mode === 'walk' ? (room ? <>You are in the <span className="text-white">{room.name}</span></> : 'Click the floor to walk there · drag to look around · W A S D') : 'Dollhouse view · drag to orbit · pick a room to walk in'}
                </div>
                {room && (
                  <button onClick={() => setAdjust(room)} className="shrink-0 rounded-full border border-white/25 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:border-white/60">
                    Adjust this room · {room.area.toFixed(0)} m²
                  </button>
                )}
                {room && TYPE_TO_STUDIO[room.type] && (
                  <button onClick={() => onDesignRoom(TYPE_TO_STUDIO[room.type])} className="shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-black" style={{ background: accent }}>
                    Design this {room.type === 'dining' ? 'kitchen / dining' : room.type} in the studio
                  </button>
                )}
              </div>
              <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
                {f.rooms
                  .filter((r) => r.type !== 'closet')
                  .map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setMode('walk')
                        setTimeout(() => {
                          const [x, z] = toWorld(f, r.sx, r.sy)
                          nav.current?.goto(x, z, true)
                        }, 30)
                      }}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] transition ${room?.id === r.id ? 'border-white bg-white text-black' : 'border-white/15 text-white/80 hover:border-white/40'}`}
                    >
                      {r.name} <span className="opacity-50">{r.area.toFixed(0)} m²</span>
                    </button>
                  ))}
                {house.floors.length > 1 &&
                  house.floors.map((fl, i) =>
                    i === level ? null : (
                      <button key={`f${i}`} onClick={() => setLevel(i)} className="shrink-0 rounded-full border border-dashed border-white/30 px-3 py-1.5 text-[12px] text-white/80 hover:border-white/60">
                        {i > level ? '↑' : '↓'} Take the stairs to {fl.name || `Floor ${i + 1}`}
                      </button>
                    )
                  )}
              </div>
            </div>
            {mode === 'walk' && (
              <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
                <span />
                <button aria-label="Walk forward" onClick={() => nav.current?.forward()} className={`${glass} grid h-12 w-12 place-items-center rounded-2xl text-[20px]`}>↑</button>
                <span />
                <button aria-label="Turn left" onClick={() => nav.current?.turn(Math.PI / 4)} className={`${glass} grid h-12 w-12 place-items-center rounded-2xl text-[18px]`}>↺</button>
                <button aria-label="Step back" onClick={() => nav.current?.back()} className={`${glass} grid h-12 w-12 place-items-center rounded-2xl text-[20px]`}>↓</button>
                <button aria-label="Turn right" onClick={() => nav.current?.turn(-Math.PI / 4)} className={`${glass} grid h-12 w-12 place-items-center rounded-2xl text-[18px]`}>↻</button>
              </div>
            )}
          </div>

          {adjust && f.rooms.some((r) => r.id === adjust.id) && (
            <RoomAdjust key={`${level}-${adjust.id}`} room={adjust} f={f} level={level} house={house} setHouse={setHouse} budget={budget} style={style} notify={notify} onClose={() => setAdjust(null)} glass={glass} accent={accent} />
          )}
          {sel && (
            <div className={`${glass} absolute left-4 top-20 z-10 w-72 rounded-3xl p-4 md:left-5`}>
              <div className="text-[13px] font-medium">{sel.name}</div>
              <div className="mt-0.5 text-[11.5px] text-white/50">Drag it on the floor to move it.</div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button onClick={() => setHouse((h) => ({ ...h, items: h.items.map((it) => (it.id === sel.id ? { ...it, rot: (it.rot || 0) + Math.PI / 4 } : it)) }))} className="rounded-full border border-white/20 px-3 py-1.5 text-[11.5px]">
                  Rotate 45°
                </button>
                <AmazonLink href={pickFor({ ...sel, amazonAffiliateUrl: sel.url })?.url} target="_blank" rel="noopener noreferrer sponsored" className="rounded-full border border-white/20 px-3 py-1.5 text-[11.5px]">
                  {pickFor({ ...sel, amazonAffiliateUrl: sel.url })?.exact === false ? 'Closest on Amazon.in' : 'Amazon live price'}
                </AmazonLink>
                <button
                  onClick={() => {
                    setHouse((h) => ({ ...h, items: h.items.filter((it) => it.id !== sel.id) }))
                    setSelected(null)
                  }}
                  className="rounded-full border border-rose-200/30 px-3 py-1.5 text-[11.5px] text-rose-100"
                >
                  Remove
                </button>
                <button onClick={() => setSelected(null)} className="rounded-full px-2 py-1.5 text-[11.5px] text-white/60">
                  Done
                </button>
              </div>
            </div>
          )}

          {panel && (
            <div className={`${glass} absolute bottom-4 right-4 top-20 z-20 flex w-[min(360px,calc(100%-2rem))] flex-col rounded-3xl p-4 md:right-5`}>
              <div className="flex items-center justify-between">
                <div className="text-[14px] font-medium">Furnish {room ? `the ${room.name}` : 'your home'}</div>
                <button onClick={() => setPanel(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full border border-white/15">
                  <Icon.close className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1 text-[11.5px] text-white/50">
                {budget === Infinity
                  ? `${house.items.length} pieces · no budget limit`
                  : room
                    ? `${roomItems(room).length} pieces in the ${room.name} · ≈ ${pctOf(roomTotal(room), budget)}% of its ${fmt(budget)} budget`
                    : `${house.items.length} pieces · each room has its own ${fmt(budget)} budget`}
              </div>
              <button onClick={onUpload} className="mt-3 flex items-center justify-center gap-2 rounded-2xl py-2 text-[12.5px] font-semibold text-black" style={{ background: accent }}>
                <Icon.upload className="h-4 w-4" /> Upload a photo of your own piece
              </button>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: sofa, orchid, 65 tv, bunk bed…" aria-label="Search products" className="mt-3 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-[12.5px] outline-none focus:border-white/35" />
              <div className="no-scrollbar mt-3 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
                {uploads.length > 0 && !q && (
                  <>
                    <div className="px-1 text-[11px] uppercase tracking-[0.12em] text-white/40">Your uploads (exact look)</div>
                    {uploads.map((u) => (
                      <button key={u.id} onClick={() => addItem(u)} className="flex w-full items-center gap-2.5 rounded-2xl border border-white/10 p-2 text-left hover:border-white/35">
                        {u.photo || u.image ? <img src={u.photo || u.image} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="h-10 w-10 rounded-lg" style={{ background: u.color }} />}
                        <span className="min-w-0 flex-1 truncate text-[12.5px]">{u.name}</span>
                        <span className="text-[11px] text-white/50">Add</span>
                      </button>
                    ))}
                    <div className="px-1 pt-2 text-[11px] uppercase tracking-[0.12em] text-white/40">Popular</div>
                  </>
                )}
                {results.map((p) => (
                  <button key={p.id} onClick={() => addItem(p)} className="flex w-full items-center gap-2.5 rounded-2xl border border-white/10 p-2 text-left hover:border-white/35">
                    <span className="h-10 w-10 shrink-0 rounded-lg ring-1 ring-white/15" style={{ background: p.color || p.swatch || '#bba58a' }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px]">{p.name}</span>
                      <span className="block text-[11px] text-white/45">
                        {p.group}
                      </span>
                    </span>
                    <span className="text-[11px] text-white/50">Add</span>
                  </button>
                ))}
                {!results.length && <div className="p-3 text-[12px] text-white/50">Nothing matches. Try fewer words.</div>}
              </div>
              <button
                onClick={() => {
                  onWallColour(house.wallColor)
                  notify?.('Your wall colour is now used in every studio room.')
                }}
                className="mt-3 rounded-2xl border border-white/15 py-2 text-[12px] text-white/80 hover:text-white"
              >
                Use my wall colour in the studio rooms
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}


/* ---------- item card: features, pros, and the × → Replace / Delete flow ---------- */

const PRO_BY_TIER = {
  signature: 'Atelier piece, made for this exact look',
  trending: 'Trending worldwide this season',
  value: 'Smart buy: the same look for less',
  find: 'Hand-picked catalog find',
  upload: 'Your own piece, in its exact look and colour',
}
/** Re-renders when the Amazon shelf arrives (the buttons wait for it), and asks for it once. */
function useShelf() {
  const [, tick] = useState(0)
  useEffect(() => {
    loadShelf()
    return onShelf(() => tick((n) => n + 1))
  }, [])
}
/** The amazon.in listing a placed piece opens: its saved exact /dp/ link, else amazonPick (exact twin, else closest of its kind), else null. */
function pickFor(p) {
  if (!p) return null
  // the customer's own uploaded piece: Amazon can only offer the closest listing of its kind, never "this exact product"
  if (p.upload || p.tier === 'upload') {
    const k = amazonPick({ cat3d: p.cat3d, q: p.q, name: p.q || p.name })
    return k ? { ...k, exact: false } : null
  }
  const own = p.amazonAffiliateUrl && EXACT_URL.test(p.amazonAffiliateUrl) ? p.amazonAffiliateUrl : null
  // a stored link is "this exact product" only when it really is: a real listing itself (Louis), or a listing of the same brand and
  // model line. The matched link saved on catalogue pieces and palette versions is otherwise the closest listing (owner, Dec 25 2026)
  if (own) return { url: own, title: p.amazonTitle || '', exact: !!(p.amazon || p.amazonExact || (p.amazonTitle ? sameProduct(p, { name: p.amazonTitle }) : false)) }
  return amazonPick(p)
}
const PRICE_LINE = (pick) => (!pick ? 'Not on Amazon.in yet' : pick.exact ? 'Live on Amazon.in' : 'Closest listing on Amazon.in')
function itemFeatures(p, style, pick) {
  return [
    ['Brand', p.brand],
    ['Category', p.group || p.category],
    ['Size', p.dims || (p.size ? `${Math.round(p.size[0] * 100)} × ${Math.round(p.size[2] * 100)} × ${Math.round(p.size[1] * 100)} cm` : '')],
    ['Style', p.styleTag === 'Catalog Find' ? style.name : p.styleTag || style.name],
    ['Price', p.tier === 'upload' || p.upload ? (p.ownUrl ? 'At your own link' : pick ? 'Similar on Amazon.in' : 'Your own piece') : PRICE_LINE(pick)],
  ].filter(([, v]) => v)
}
function itemPros(p, budget) {
  const out = [PRO_BY_TIER[p.tier] || PRO_BY_TIER.find]
  if (p.badge) out.push(p.badge)
  if (p.placement && !/^Place as/i.test(p.placement)) out.push(p.placement)
  out.push('Delivered and set up by the white-glove crew')
  return out.slice(0, 5)
}
const REPLACE_REASONS = ['Too big', 'Too small', 'Different colour', 'Cheaper option', 'More luxurious', 'Different style']

/** Ranked replacements: other versions of the same piece first, then catalog pieces of the same kind; a description re-ranks everything. */
function replacementsFor(p, cfg, text) {
  const room = cfg.room
  const t = String(text || '').toLowerCase()
  const words = t.match(TOKEN_RE) || []
  const wantCheaper = /cheap|budget|less|afford|lower price/.test(t)
  const wantLux = /lux|premium|high.?end|designer|expensive|better/.test(t)
  const wantSmaller = /small|big|large|huge|space/.test(t) && /too big|too large|smaller|space|huge/.test(t)
  const wantBigger = /too small|bigger|larger/.test(t)
  const size = p.size || DEFAULT_SIZE[p.cat3d] || null
  const vol = (s) => (s ? s[0] * s[1] * s[2] : 0)
  const pool = GLOBAL_PRODUCT_CATALOG.filter((x) => {
    if (x.id === p.id || x.id === p.baseId || x.name === p.name) return false
    if (p.slot && x.room === room && x.slot === p.slot) return x.styles?.includes(cfg.style) || cfg.style === 'custom'
    if (x.room && x.room !== room) return false
    if (!x.cat3d) return false
    return (p.cat3d && x.cat3d === p.cat3d) || (p.group && x.group === p.group) || words.length > 0
  })
  const scored = pool.map((x) => {
    let s = 0
    if (p.slot && x.slot === p.slot) s += 6
    if (p.cat3d && x.cat3d === p.cat3d) s += 4
    if (p.group && x.group === p.group) s += 2
    for (const w of words) if (w.length > 2 && x.keywords.includes(w)) s += w.length > 3 ? 3 : 1.5
    if (wantCheaper) s += x.price < (p.price || 0) ? 4 : -4
    if (wantLux) s += x.price > (p.price || 0) ? 3 : -2
    const xs = x.size || DEFAULT_SIZE[x.cat3d]
    if (wantSmaller && size && xs) s += vol(xs) < vol(size) ? 3 : -3
    if (wantBigger && size && xs) s += vol(xs) > vol(size) ? 3 : -3
    return [s, x]
  })
  scored.sort((a, b) => b[0] - a[0])
  const seen = new Set()
  const out = []
  for (const [s, x] of scored) {
    if (s <= 0 || seen.has(x.name)) continue
    seen.add(x.name)
    out.push(x)
    if (out.length >= 8) break
  }
  return out
}

const finderUrl = () => (import.meta.env.DEV && window.__finderUrl) || (AUTH_LIVE ? PRODUCT_FINDER_URL : '')
/** Ask the Firebase product finder for the exact real product (listings ranked cheapest first; no prices shown). */
async function findExact(item) {
  const r = await fetch(finderUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await idToken()) || ''}` },
    body: JSON.stringify({ name: item.q || item.name, size: item.dims || '' }), // catalog brand names are house labels, so they are not sent
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'The product search is unavailable right now.')
  return j
}
const httpsOnly = (u) => (typeof u === 'string' && u.startsWith('https://') ? u : null)

function ExactFinder({ item, accent }) {
  const [state, setState] = useState(null) // null | 'busy' | {matches, amazon} | {error}
  useEffect(() => setState(null), [item.id])
  if (!finderUrl()) return null
  if (!state)
    return (
      <button onClick={async () => {
          setState('busy')
          try {
            setState(await findExact(item))
          } catch (e) {
            setState({ error: e.message })
          }
        }}
        className="mt-3 w-full rounded-full border border-[#d8c3a0]/35 py-2.5 text-[12px] tracking-[0.06em] text-[#f4efe7] transition hover:border-[#d8c3a0]/80"
      >
        Find this exact product
      </button>
    )
  if (state === 'busy') return <div className="mt-3 text-center text-[12px] text-white/50">Searching Google Shopping…</div>
  if (state.error) return <div className="mt-3 text-[12px] text-[#f0c2b4]">{state.error}</div>
  const amazon = state.amazon?.asin && /^[A-Z0-9]{10}$/.test(state.amazon.asin) ? amazonProduct(state.amazon.asin) : null
  return (
    <div className="mt-4">
      <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">Exact matches · lowest price first</div>
      {amazon && (
        <AmazonLink href={amazon} target="_blank" rel="noopener noreferrer sponsored" className="mt-2 flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-[12.5px] font-semibold text-black" style={{ background: accent }}>
          <span className="min-w-0 truncate">{state.amazon.title || 'Exact product on Amazon'}</span>
          <span className="shrink-0 pl-2 text-[11px] opacity-70">Amazon</span>
        </AmazonLink>
      )}
      <div className="mt-2 space-y-1.5">
        {(state.matches || []).slice(0, 6).map((m, i) =>
          httpsOnly(m.link) ? (
            <a key={i} href={httpsOnly(m.link)} target="_blank" rel="noopener noreferrer" className="block rounded-2xl border border-white/[0.08] px-3 py-2 hover:border-white/30">
              <span className="block truncate text-[12px] text-white/85">{m.title}</span>
              <span className="mt-0.5 block text-[10.5px] text-white/40">
                {[m.store, m.brand && m.brand !== m.store ? m.brand : '', m.size, i === 0 && m.sortPrice ? 'Lowest price found' : ''].filter(Boolean).join(' · ')}
              </span>
            </a>
          ) : null
        )}
        {!state.matches?.length && !amazon && <div className="text-[12px] text-white/50">No exact match found on Amazon.in.</div>}
      </div>
    </div>
  )
}

function ItemCard({ item, cfg, budget, style, accent, ai, onClose, onDelete, onReplace, onAskAI, onBrowse }) {
  const [mode, setMode] = useState('info') // info | choose | replace
  const [why, setWhy] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    setMode('info')
    setWhy('')
    setQuery('')
  }, [item?.id])
  useShelf()
  const options = useMemo(() => {
    if (!item || mode !== 'replace') return []
    const rank = (x) => { const k = pickFor(x); return k ? (k.exact ? 0 : 1) : 2 } // pieces with a real Amazon.in listing first
    return replacementsFor(item, cfg, query).map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((r) => r[2])
  }, [item, cfg, query, mode, shelfNow()])
  if (!item) return null
  const pick = pickFor(item)
  const swatch = item.color || item.swatch
  return (
    <div className="pointer-events-auto fixed left-4 top-[170px] z-40 w-[min(360px,calc(100%-2rem))] animate-[fade_.35s_ease] md:left-6" role="dialog" aria-label={`${item.name} details`}>
      <div className="max-h-[calc(100vh-270px)] overflow-y-auto rounded-[28px] border border-white/10 bg-[#0f0e0d]/80 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-2xl no-scrollbar">
        <div className="flex items-start gap-3">
          {item.image ? (
            <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
          ) : (
            <span className="h-12 w-12 shrink-0 rounded-2xl ring-1 ring-white/10" style={{ background: `linear-gradient(145deg, ${swatch || swatchOf(item, style)}, ${shade(swatch || swatchOf(item, style), -0.28)})` }} />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">{TIER_LABEL[item.tier] || (item.tier === 'upload' ? 'Your piece' : 'Catalog find')}</div>
            <div className="mt-0.5 font-serif text-[21px] leading-[1.1] text-white">{item.name}</div>
          </div>
          <button
            onClick={() => setMode((m) => (m === 'info' ? 'choose' : 'info'))}
            aria-label={mode === 'info' ? `Remove or replace ${item.name}` : 'Back'}
            title="Remove or replace"
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition ${mode === 'info' ? 'border-white/15 text-white/70 hover:border-white/40 hover:text-white' : 'border-white bg-white text-black'}`}
          >
            <Icon.close className="h-3.5 w-3.5" />
          </button>
        </div>

        {mode === 'info' && (
          <>
            <dl className="mt-5 space-y-2 text-[12.5px]">
              {itemFeatures(item, style, pick).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-white/[0.06] pb-2">
                  <dt className="text-white/40">{k}</dt>
                  <dd className="text-right text-white/85">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 text-[10.5px] uppercase tracking-[0.18em] text-white/40">Why it works</div>
            <ul className="mt-2 space-y-1.5 text-[12.5px] text-white/80">
              {itemPros(item, budget).map((x) => (
                <li key={x} className="flex gap-2">
                  <Icon.check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                  {x}
                </li>
              ))}
            </ul>
            {(item.tier === 'upload' || item.upload) && item.ownUrl && (
              <a href={item.ownUrl} target="_blank" rel="noopener noreferrer" className="mt-5 block w-full rounded-full border border-white/20 py-2.5 text-center text-[12.5px] font-semibold text-white hover:border-white/50">
                Open your product link
              </a>
            )}
            {pick ? (
              <div className="mt-5">
                <AmazonLink href={pick.url} target="_blank" rel="noopener noreferrer sponsored" data-amazon-pick={pick.exact ? 'exact' : 'closest'} className="block w-full rounded-full bg-[#f4efe7] py-2.5 text-center text-[12.5px] font-semibold text-black hover:bg-white">
                  {pick.exact ? 'View on Amazon.in · live price' : 'Closest on Amazon.in · live price'}
                </AmazonLink>
                {!pick.exact && pick.title && <div className="mt-2 text-[11.5px] leading-snug text-white/50">The exact piece is not on Amazon.in yet. The closest real listing: “{pick.title}”.</div>}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-white/10 px-3.5 py-3 text-[12px] leading-snug text-white/65" data-amazon-pick="none">
                {shelfNow() ? 'This piece is not on Amazon.in yet, so there is no link to buy it.' : 'Loading the Amazon.in listing…'}
                {shelfNow() && (
                  <button onClick={() => setMode('replace')} className="mt-2 block w-full rounded-full bg-[#f4efe7] py-2 text-center text-[12px] font-semibold text-black hover:bg-white">
                    Replace it with one on Amazon.in
                  </button>
                )}
              </div>
            )}
            <ExactFinder item={item} accent={accent} />
            <button onClick={onClose} className="mt-3 w-full text-center text-[11.5px] text-white/40 hover:text-white/70">
              Close
            </button>
          </>
        )}

        {mode === 'choose' && (
          <div className="mt-5 space-y-2">
            <div className="text-[12.5px] text-white/55">Not right for your room?</div>
            <button onClick={() => setMode('replace')} className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[14px] font-semibold text-black transition hover:brightness-105" style={{ background: accent }}>
              Replace it
              <span className="text-[11.5px] font-normal opacity-70">browse or ask AI</span>
            </button>
            <button onClick={() => onDelete(item)} className="flex w-full items-center justify-between rounded-2xl border border-white/12 px-4 py-3 text-left text-[13px] text-white/85 transition hover:border-rose-200/40 hover:text-rose-100">
              <span className="flex items-center gap-2">
                <Icon.trash className="h-4 w-4" /> Delete
              </span>
              <span className="text-[11.5px] text-white/40">removes it from the room</span>
            </button>
          </div>
        )}

        {mode === 'replace' && (
          <div className="mt-5">
            <div className="text-[12.5px] text-white/60">Why would you like to replace it? Tap a reason or describe what you want instead.</div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {REPLACE_REASONS.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    const v = why.includes(r) ? why : `${why ? why + ', ' : ''}${r.toLowerCase()}`
                    setWhy(v)
                    setQuery(v)
                  }}
                  className="rounded-full border border-white/12 px-3 py-1.5 text-[11.5px] text-white/75 hover:border-white/40 hover:text-white"
                >
                  {r}
                </button>
              ))}
            </div>
            <form
              className="mt-2.5 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                setQuery(why)
              }}
            >
              <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. green velvet, smaller, cheaper" aria-label="Describe what you want instead" className="min-w-0 flex-1 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-[12.5px] text-white outline-none placeholder:text-white/30 focus:border-white/35" />
              <button className="rounded-full border border-white/20 px-3.5 text-[12px] text-white/85 hover:border-white/50">Find</button>
            </form>
            <div className="mt-3 space-y-1.5">
              {options.map((x) => (
                <div key={x.id} className="flex items-center gap-2.5 rounded-2xl border border-white/[0.08] p-2 pr-2.5">
                  <span className="h-9 w-9 shrink-0 rounded-xl ring-1 ring-white/10" style={{ background: swatchOf(x, style) }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] text-white">{x.name}</span>
                    <span className="block text-[11px] text-white/40">
                      {TIER_LABEL[x.tier] || x.group} · {(() => { const k = pickFor(x); return !k ? 'not on Amazon.in yet' : k.exact ? 'on Amazon.in' : 'closest on Amazon.in' })()}
                    </span>
                  </span>
                  <button onClick={() => onReplace(item, x)} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-black">
                    Use
                  </button>
                </div>
              ))}
              {!options.length && <div className="rounded-2xl border border-white/[0.08] p-3 text-[12px] text-white/50">Nothing close in our catalog. Try other words, ask the AI, or search Google Shopping below.</div>}
            </div>
            <div className="mt-3 grid gap-2">
              {ai && (
                <button onClick={() => onAskAI(item, why)} className="flex items-center justify-center gap-2 rounded-full py-2.5 text-[12.5px] font-semibold text-black" style={{ background: accent }}>
                  <Icon.spark className="h-4 w-4" /> Ask Étude AI to find the right one
                </button>
              )}
              <div className="flex gap-2">
                <button onClick={() => onBrowse(item)} className="flex-1 rounded-full border border-white/15 py-2 text-[12px] text-white/80 hover:border-white/40 hover:text-white">
                  Browse full catalog
                </button>
                <a href={googleShopping(why ? `${why} ${item.group || ''}` : item.q || item.name)} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-full border border-white/15 py-2 text-center text-[12px] text-white/80 hover:border-white/40 hover:text-white">
                  Google Shopping
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** "Your home's colour" — a photo of the customer's interior sets the wall colour everywhere, starting on the first page. */
/* ---------- Room colour: camera (photo or a short scan video), photo/video upload, or a listing screenshot ---------- */

/** Accumulate colour buckets from one frame (a canvas, image or video element). */
function addFrameColours(src, w0, h0, acc) {
  const k = 160 / Math.max(w0, h0)
  const w = Math.max(16, Math.round(w0 * k))
  const h = Math.max(16, Math.round(h0 * k))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d', { willReadFrequently: true })
  c.drawImage(src, 0, 0, w, h)
  const d = c.getImageData(0, 0, w, h).data
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = d[i], g = d[i + 1], b = d[i + 2]
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
      const e = acc.get(key) || { r: 0, g: 0, b: 0, n: 0, top: 0 }
      e.r += r; e.g += g; e.b += b; e.n++
      if (y < h * 0.65) e.top++ // walls live in the upper part of a room photo
      acc.set(key, e)
    }
  return acc
}

/** Turn buckets into a palette: merged similar colours, each with its share and how wall-like it is. */
function paletteFrom(acc) {
  const total = [...acc.values()].reduce((s, e) => s + e.n, 0) || 1
  const raw = [...acc.values()].filter((e) => e.n / total > 0.002).map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n, n: e.n, top: e.top }))
  raw.sort((a, b) => b.n - a.n)
  const merged = []
  for (const c of raw) {
    const m = merged.find((x) => Math.hypot(x.r - c.r, x.g - c.g, x.b - c.b) < 26)
    if (m) {
      const n = m.n + c.n
      m.r = (m.r * m.n + c.r * c.n) / n
      m.g = (m.g * m.n + c.g * c.n) / n
      m.b = (m.b * m.n + c.b * c.n) / n
      m.top += c.top
      m.n = n
    } else merged.push({ ...c })
  }
  const col = new THREE.Color()
  return merged
    .map((c) => {
      col.setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace)
      const hsl = col.getHSL({}, THREE.SRGBColorSpace)
      // walls: big, mostly in the upper frame, fairly light, not very saturated
      const wall = (c.n / total) * (c.top / c.n) * (hsl.l > 0.3 ? 1 : 0.25) * (hsl.s < 0.5 ? 1 : 0.35) * (hsl.l > 0.92 ? 0.6 : 1)
      return { hex: rgbHex(c.r, c.g, c.b), share: c.n / total, wall }
    })
    .sort((a, b) => b.share - a.share)
    .slice(0, 8)
}

const loadMedia = (file) =>
  new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video')
      v.muted = true
      v.playsInline = true
      v.preload = 'auto'
      v.onloadeddata = () => res({ kind: 'video', el: v, url })
      v.onerror = () => rej(new Error('That video could not be opened. Try a photo instead.'))
      v.src = url
    } else {
      const im = new Image()
      im.onload = () => res({ kind: 'image', el: im, url })
      im.onerror = () => rej(new Error('That image could not be opened.'))
      im.src = url
    }
  })

/** Sample up to 12 frames across a video. */
async function videoFrames(v, onFrame) {
  const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1
  const n = Math.min(12, Math.max(3, Math.round(dur * 2)))
  for (let i = 0; i < n; i++) {
    await new Promise((r) => {
      v.onseeked = r
      v.currentTime = Math.min(dur - 0.05, (dur * (i + 0.5)) / n)
    })
    onFrame(v, v.videoWidth, v.videoHeight)
  }
}

function ColourOption({ title, sub, children, onClick, as = 'button' }) {
  const Cmp = as
  return (
    <Cmp onClick={onClick} className="group relative flex cursor-pointer flex-col justify-between rounded-[4px] border border-white/10 bg-white/[0.02] p-5 text-left transition duration-500 hover:border-[#d8c3a0]/50 hover:bg-white/[0.04]">
      <div>
        <div className="font-serif text-[21px] leading-tight text-[#f4efe7]">{title}</div>
        <div className="mt-1.5 text-[12px] leading-relaxed text-white/50">{sub}</div>
      </div>
      {children}
    </Cmp>
  )
}


function RoomColourModal({ open, onClose, onApply, accent }) {
  const [step, setStep] = useState('choose') // choose | camera | result
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [palette, setPalette] = useState([])
  const [chosen, setChosen] = useState(null)
  const [preview, setPreview] = useState(null) // dataURL of a representative frame
  const [facing, setFacing] = useState('environment')
  const [scan, setScan] = useState(0)
  const videoRef = useRef()
  const streamRef = useRef(null)
  const previewImg = useRef()
  const camOK = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }
  useEffect(() => {
    if (!open) {
      stop()
      setStep('choose')
      setErr('')
      setPalette([])
      setChosen(null)
      setPreview(null)
    }
  }, [open])
  useEffect(() => () => stop(), [])
  const snapshot = (src, w, h) => {
    const k = 900 / Math.max(w, h)
    const cv = document.createElement('canvas')
    cv.width = Math.round(w * k)
    cv.height = Math.round(h * k)
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height)
    return cv.toDataURL('image/jpeg', 0.9)
  }
  const finish = (acc, frameUrl) => {
    const pal = paletteFrom(acc)
    if (!pal.length) return setErr('No colours found. Try a brighter photo.')
    const best = [...pal].sort((a, b) => b.wall - a.wall)[0]
    setPalette(pal)
    setChosen(best.hex)
    setPreview(frameUrl)
    setStep('result')
  }
  const startCamera = async (mode = facing) => {
    setErr('')
    stop()
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode }, width: { ideal: 1280 } }, audio: false })
      streamRef.current = s
      setStep('camera')
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s
          videoRef.current.play().catch(() => {})
        }
      }, 30)
    } catch (e) {
      setErr(
        e?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow the camera for this site, or use "Take a photo or video" below, which opens your phone’s camera.'
          : 'No camera could be opened here. Use "Take a photo or video" below instead.'
      )
    }
  }
  const ready = async () => {
    for (let i = 0; i < 40 && !videoRef.current?.videoWidth; i++) await new Promise((r) => setTimeout(r, 100))
    if (!videoRef.current?.videoWidth) setErr('The camera is still starting. Try again in a moment.')
    return videoRef.current?.videoWidth ? videoRef.current : null
  }
  const takePhoto = async () => {
    const v = await ready()
    if (!v) return
    const acc = addFrameColours(v, v.videoWidth, v.videoHeight, new Map())
    const url = snapshot(v, v.videoWidth, v.videoHeight)
    stop()
    finish(acc, url)
  }
  const scanRoom = async () => {
    const v = await ready()
    if (!v) return
    const acc = new Map()
    let url = null
    for (let i = 0; i < 16; i++) {
      setScan((i + 1) / 16)
      addFrameColours(v, v.videoWidth, v.videoHeight, acc)
      if (i === 8) url = snapshot(v, v.videoWidth, v.videoHeight)
      await new Promise((r) => setTimeout(r, 250))
    }
    setScan(0)
    stop()
    finish(acc, url)
  }
  const fromFile = async (file) => {
    if (!file) return
    setErr('')
    if (!/^(image|video)\//.test(file.type)) return setErr('Please choose a photo, screenshot or video.')
    setBusy(file.type.startsWith('video/') ? 'Reading your video, frame by frame…' : 'Reading the colours…')
    try {
      const m = await loadMedia(file)
      const acc = new Map()
      let url
      if (m.kind === 'video') {
        await videoFrames(m.el, (el, w, h) => {
          addFrameColours(el, w, h, acc)
          url ||= snapshot(el, w, h)
        })
      } else {
        addFrameColours(m.el, m.el.naturalWidth, m.el.naturalHeight, acc)
        url = snapshot(m.el, m.el.naturalWidth, m.el.naturalHeight)
      }
      URL.revokeObjectURL(m.url)
      finish(acc, url)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy('')
    }
  }
  const pickInPreview = (e) => {
    const im = previewImg.current
    if (!im) return
    const r = im.getBoundingClientRect()
    setChosen(pickWallColour(im, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height))
  }
  return (
    <Modal open={open} onClose={() => { stop(); onClose() }} wide z="z-[95]">
      <div className="p-6 md:p-8">
        <div className="text-[10.5px] uppercase tracking-[0.22em] text-[#d8c3a0]/80">Your room colour</div>
        <h2 className="mt-1 font-serif text-[clamp(26px,3vw,38px)] font-light leading-tight">Show us your walls. We match the colour.</h2>

        {step === 'choose' && (
          <>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <ColourOption title="Use my camera" sub="Point your camera at a wall. Take a photo, or slowly pan across the room for a 4-second scan." onClick={() => (camOK ? startCamera() : setErr('This browser has no camera access here. Use "Take a photo or video" instead.'))}>
                <div className="mt-4 text-[11px] uppercase tracking-[0.24em] text-[#d8c3a0]">Live camera →</div>
              </ColourOption>
              <ColourOption as="label" title="Take a photo or video" sub="On a phone this opens your camera app. On a computer, choose a photo or video of your room.">
                <div className="mt-4 text-[11px] uppercase tracking-[0.24em] text-[#d8c3a0]">Phone camera or file →</div>
                <input type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => { fromFile(e.target.files?.[0]); e.target.value = '' }} />
              </ColourOption>
              <ColourOption as="label" title="Buying a home?" sub="Upload a screenshot or photo from the listing. We read the wall colour from it.">
                <div className="mt-4 text-[11px] uppercase tracking-[0.24em] text-[#d8c3a0]">Upload screenshot →</div>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { fromFile(e.target.files?.[0]); e.target.value = '' }} />
              </ColourOption>
            </div>
            <p className="mt-4 text-[11.5px] text-white/40">Your photos and videos are read on this device and never uploaded.</p>
          </>
        )}

        {step === 'camera' && (
          <div className="mt-5">
            <div className="relative overflow-hidden rounded-[4px] bg-black">
              <video ref={videoRef} playsInline muted autoPlay className="aspect-video w-full object-cover" />
              <div className="pointer-events-none absolute inset-x-[12%] top-[10%] bottom-[40%] rounded-[2px] border border-dashed border-white/40">
                <span className="absolute left-2 top-2 text-[10.5px] uppercase tracking-[0.2em] text-white/70">Aim at a wall</span>
              </div>
              {scan > 0 && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                  <div className="h-full bg-[#d8c3a0] transition-[width] duration-200" style={{ width: `${scan * 100}%` }} />
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={takePhoto} disabled={scan > 0} className="btn-lux">Take photo</button>
              <button onClick={scanRoom} disabled={scan > 0} className="btn-ghost-lux px-5">{scan > 0 ? 'Keep panning slowly…' : 'Scan the room (4 s video)'}</button>
              <button
                onClick={() => {
                  const f = facing === 'environment' ? 'user' : 'environment'
                  setFacing(f)
                  startCamera(f)
                }}
                className="btn-ghost-lux px-5"
              >
                Flip camera
              </button>
              <button onClick={() => { stop(); setStep('choose') }} className="px-3 text-[12px] text-white/50 hover:text-white">Back</button>
            </div>
          </div>
        )}

        {step === 'result' && (
          <div className="mt-5 grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <div>
              {preview && <img ref={previewImg} src={preview} alt="Your room" onClick={pickInPreview} className="w-full cursor-crosshair rounded-[4px]" />}
              <div className="mt-2 text-[11.5px] text-white/45">Tap any wall in the picture to take its exact colour.</div>
            </div>
            <div>
              <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">Colours we found</div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {palette.map((c) => (
                  <button key={c.hex} onClick={() => setChosen(c.hex)} className={`rounded-[4px] p-1 text-center ring-1 transition ${chosen === c.hex ? 'ring-[#d8c3a0]' : 'ring-white/10 hover:ring-white/30'}`} aria-label={`Use ${c.hex}`}>
                    <span className="block aspect-square w-full rounded-[2px]" style={{ background: c.hex }} />
                    <span className="mt-1 block font-mono text-[9.5px] uppercase text-white/45">{c.hex.slice(1)}</span>
                  </button>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-3">
                <span className="h-14 w-14 rounded-[4px] ring-1 ring-white/20" style={{ background: chosen || '#000' }} />
                <div>
                  <div className="text-[12px] text-white/50">Your wall colour</div>
                  <div className="font-mono text-[15px] uppercase">{chosen}</div>
                </div>
                <input type="color" value={chosen || '#e9e4dc'} onChange={(e) => setChosen(e.target.value)} aria-label="Fine-tune the colour" className="ml-auto h-9 w-11 cursor-pointer rounded border border-white/20 bg-transparent" />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-white/40">Lighting changes how a camera sees paint. For the truest match, shoot in daylight, or tap the evenly lit part of the wall.</p>
              <button onClick={() => { onApply(chosen, preview); onClose() }} className="btn-lux mt-5 w-full" style={{ boxShadow: `0 18px 50px -20px ${accent}` }}>
                Use this colour
              </button>
              <button onClick={() => setStep('choose')} className="mt-3 w-full text-[12px] text-white/50 hover:text-white">Try another photo or video</button>
            </div>
          </div>
        )}
        {busy && <div className="mt-4 text-[12.5px] text-[#d8c3a0]">{busy}</div>}
        {err && <div role="alert" className="mt-4 text-[12.5px] text-[#f0c2b4]">{err}</div>}
      </div>
    </Modal>
  )
}


const WISH_CHIPS = ['Make it more colourful with LED lights', 'A soft, warm glow', 'Gold hotel-style cove light', 'Violet neon behind the TV', 'Calm blue evening light']

/** YOUR OWN HOME (owner, Dec 10, 2026): snap the wall with the camera or upload a screenshot, Étude matches the exact shade,
 *  then the member says what they'd change ("more colourful with LED lights") and the studio builds it. */
function HomeMatch({ open, onClose, onDesign, start = 'capture', startHex = null }) {
  const [phase, setPhase] = useState(start)
  const [hex, setHex] = useState(startHex)
  const [photo, setPhoto] = useState(null)
  const [text, setText] = useState('')
  const applied = useRef(false)
  useEffect(() => {
    if (!open) return
    applied.current = false
    setPhase(start)
    setHex(startHex)
    setPhoto(null)
    setText('')
  }, [open, start, startHex])
  const wish = useMemo(() => readWish(text), [text])
  const near = useMemo(() => (hex ? nearestStyle(hex, STYLES.filter((s) => s.id !== 'custom')) : null), [hex])
  const ledSwatch = wish.led ? (wish.led.color === 'rainbow' ? RAINBOW : wish.led.color) : null
  const design = () => onDesign({ wallColor: hex, style: near?.id, led: wish.led, keepStyle: start === 'wish' })
  return (
    <>
      <RoomColourModal
        open={open && phase === 'capture'}
        onClose={() => { if (!applied.current) onClose() }}
        onApply={(c, p) => { applied.current = true; setHex(c); setPhoto(p || null); setPhase('wish') }}
        accent="#c8a96a"
      />
      <Modal open={open && phase === 'wish'} onClose={onClose} wide>
        <div className="grid md:grid-cols-[1fr_1.15fr]">
          <div className="relative min-h-[220px] overflow-hidden md:min-h-[520px]" style={{ background: hex || '#1a1714' }}>
            {photo && <img src={photo} alt="Your room" className="absolute inset-0 h-full w-full object-cover opacity-80" />}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 40%, rgba(8,7,6,.85))' }} />
            {ledSwatch && <div className="absolute inset-x-6 top-6 h-[3px] rounded-full blur-[1px]" style={{ background: ledSwatch, boxShadow: `0 0 24px 6px ${wish.led.color === 'rainbow' ? '#b66bff' : wish.led.color}` }} />}
            <div className="absolute bottom-6 left-6 right-6 flex items-end gap-4">
              <span className="h-16 w-16 shrink-0 rounded-full ring-1 ring-white/40" style={{ background: hex, boxShadow: '0 20px 50px -18px rgba(0,0,0,.9)' }} />
              <div>
                <div className="text-[10px] uppercase tracking-[.38em] text-[#c8a96a]">Your shade</div>
                <div className="font-display text-[26px] leading-tight text-white">{String(hex || '').toUpperCase()}</div>
              </div>
            </div>
          </div>
          <div className="p-7 md:p-10">
            <div className="text-[10px] uppercase tracking-[.42em] text-[#c8a96a]">Bespoke · Your own home</div>
            <h3 className="mt-4 font-display text-[34px] leading-[1.05] text-white">Matched to the <em className="italic">exact</em> shade.</h3>
            <p className="mt-3 text-[13px] leading-relaxed text-white/55">
              Your walls will be painted this colour. {near && <>It sits closest to our <span className="text-white/85">{near.name}</span> signature, so the pieces follow that mood.</>}
            </p>
            <div className="mt-6 h-px w-full bg-gradient-to-r from-[#c8a96a]/60 via-white/10 to-transparent" />
            <label className="mt-6 block text-[10px] uppercase tracking-[.36em] text-white/45" htmlFor="home-wish">Anything you'd change?</label>
            <textarea
              id="home-wish"
              aria-label="What would you change about your room"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder="I want to make it more colourful with LED lights…"
              className="mt-3 w-full resize-none rounded-[3px] border border-white/12 bg-white/[.03] px-4 py-3 font-display text-[17px] text-white placeholder:text-white/25 focus:border-[#c8a96a]/60 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {WISH_CHIPS.map((c) => (
                <button key={c} onClick={() => setText(c)} className={`rounded-full border px-3 py-1.5 text-[11.5px] transition ${text === c ? 'border-[#c8a96a] text-white' : 'border-white/12 text-white/55 hover:border-white/35 hover:text-white'}`}>
                  {c}
                </button>
              ))}
            </div>
            <ul className="mt-6 space-y-2 text-[12.5px] text-white/70">
              <li className="flex gap-3"><span className="text-[#c8a96a]">—</span>Walls in your shade, {String(hex || '').toUpperCase()}</li>
              {wish.said.map((s) => <li key={s} className="flex gap-3"><span className="text-[#c8a96a]">—</span>{s}</li>)}
              {wish.rest && <li className="flex gap-3 text-white/45"><span className="text-[#c8a96a]">—</span>For “{wish.rest.slice(0, 60)}”, tap Louis in the studio. He'll choose and place the pieces for you.</li>}
            </ul>
            <button onClick={design} className="btn-lux mt-8 w-full" style={{ boxShadow: '0 18px 50px -22px #c8a96a' }}>
              {start === 'wish' ? 'Apply to my room' : 'Design my room'}
            </button>
            <div className="mt-4 flex justify-between text-[12px]">
              <button onClick={() => { applied.current = false; setPhase('capture') }} className="text-white/45 hover:text-white">Use another photo</button>
              {wish.led === null && start === 'wish' && <span className="text-white/30">No lighting wish: LED strips switch off</span>}
            </div>
          </div>
        </div>
      </Modal>
    </>
  )
}

function HomeMatchButton({ onClick }) {
  return (
    <button onClick={onClick} aria-label="Match my home: camera or screenshot" className="group relative inline-flex items-center gap-2.5 rounded-full border border-[#c8a96a]/55 bg-[#120f0d]/80 px-4 py-2.5 text-[13px] font-semibold text-white backdrop-blur-xl transition hover:border-[#c8a96a] hover:bg-[#1a1511]">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] text-[#c8a96a]" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.6" /></svg>
      Match my home
    </button>
  )
}

function HomeColourChip({ value, onChange }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-2 text-[12px] text-white/60">
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 transition hover:border-white/40 hover:text-white">
        <span className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30" style={{ background: value || 'conic-gradient(#e9e3d8,#c9b8a0,#8c9a8a,#e9e3d8)' }} />
        {value ? 'Your home colour' : 'Match my room colour: camera, video or screenshot'}
      </button>
      {value && (
        <>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Adjust wall colour" className="h-7 w-8 cursor-pointer rounded border border-white/20 bg-transparent" />
          <button onClick={() => onChange(null)} className="text-white/40 hover:text-white/75">
            Reset
          </button>
        </>
      )}
      <RoomColourModal open={open} onClose={() => setOpen(false)} onApply={(c) => onChange(c)} accent="#d8c3a0" />
    </div>
  )
}


/* ---------- Design Board: mood board + client-ready proposal (print / PNG / copy) ---------- */

let downloadsPromise = null
/** The artifact viewer's file-save capability, or null where the page runs elsewhere. */
const getDownloads = () => (downloadsPromise ||= window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null))

const swatchOf = (p, style) => p.color || p.swatch || (p.cat3d ? defaultColor(p.cat3d, style) : null) || style.scene.wood

function DesignBoard({ open, onClose, items, cfg, style, budget, total, snapshot, notify }) {
  const room = ROOM_BY_ID[cfg.room]
  const palette = useMemo(() => {
    const cols = [cfg.wallColor || style.scene.wall, style.scene.accent, ...items.map((p) => swatchOf(p, style))]
    const out = []
    for (const c of cols) {
      if (!c) continue
      const col = new THREE.Color(c)
      if (out.some((o) => new THREE.Color(o).sub(col).r ** 2 + new THREE.Color(o).sub(col).g ** 2 + new THREE.Color(o).sub(col).b ** 2 < 0.012)) continue
      out.push('#' + col.getHexString())
      if (out.length >= 7) break
    }
    return out
  }, [items, cfg.wallColor, style])
  const list = () => items.map((p, i) => `${i + 1}. ${p.name} (${p.brand || ''})  ${p.amazonAffiliateUrl || amazonSearch(p.q || p.name, p.cat3d) || 'not on Amazon this month'}`).join('\n')
  const downloadPng = () => {
    const W = 1600
    const H = 1000
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    const c = cv.getContext('2d')
    c.fillStyle = '#f5f1ea'
    c.fillRect(0, 0, W, H)
    const draw = (img) => {
      if (img) {
        const iw = 1000
        const ih = (img.height / img.width) * iw
        c.drawImage(img, 60, 140, iw, Math.min(ih, 640))
      }
      c.fillStyle = '#1b1916'
      c.font = '300 54px Georgia, serif'
      c.fillText(`${style.name} ${room.name}`, 60, 100)
      c.font = '15px sans-serif'
      c.fillStyle = '#6b645b'
      c.fillText('ÉTUDE · DESIGN BOARD', 1110, 70)
      palette.forEach((col, i) => {
        c.fillStyle = col
        c.beginPath()
        c.arc(1135 + i * 62, 120, 24, 0, Math.PI * 2)
        c.fill()
      })
      c.fillStyle = '#1b1916'
      c.font = '17px sans-serif'
      items.slice(0, 22).forEach((p, i) => {
        c.fillStyle = swatchOf(p, style)
        c.fillRect(1110, 175 + i * 34, 18, 18)
        c.fillStyle = '#1b1916'
        c.fillText(`${p.name}`.slice(0, 40), 1140, 190 + i * 34)
      })
      c.fillStyle = '#6b645b'
      c.font = '15px sans-serif'
      c.fillText(`${items.length} pieces · ${budget === Infinity ? 'no budget limit' : `≈ ${pctOf(total, budget)}% of a ${fmt(budget)} budget`} · live prices on Amazon`, 60, 830)
      cv.toBlob(async (blob) => {
        if (!blob) return notify?.('Could not create the image')
        const dl = await getDownloads()
        if (!dl) return notify?.('Saving files is not available here. Use Print instead.')
        try {
          await dl.save({ filename: `etude-${cfg.room}-board.png`, data: blob })
          notify?.('Board saved')
        } catch (e) {
          if (e?.code !== 'declined') notify?.(e?.code === 'host_unavailable' ? 'Open the app in a browser to save files.' : 'Could not save the board. Use Print instead.')
        }
      }, 'image/png')
    }
    if (!snapshot) return draw(null)
    const img = new Image()
    img.onload = () => draw(img)
    img.onerror = () => draw(null)
    img.src = snapshot
  }
  return (
    <Modal open={open} onClose={onClose} wide z="z-[70]">
      <div className="print-board p-6 md:p-8">
        <div className="text-[10.5px] uppercase tracking-[0.22em] text-white/40">Design board · proposal</div>
        <h2 className="mt-1 font-serif text-[clamp(28px,3.4vw,42px)] font-light leading-tight text-white">
          {style.name} <em className="italic text-white/75">{room.name}</em>
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-[1.35fr_1fr]">
          <div>
            {snapshot ? <img src={snapshot} alt={`${room.name} design`} className="aspect-[16/10] w-full rounded-[22px] object-cover" /> : <div className="grid aspect-[16/10] place-items-center rounded-[22px] border border-white/10 text-[12px] text-white/40">Room preview</div>}
            <div className="mt-4 text-[10.5px] uppercase tracking-[0.18em] text-white/40">Palette</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {palette.map((c) => (
                <div key={c} className="text-center">
                  <div className="h-11 w-11 rounded-full ring-1 ring-white/15" style={{ background: c }} />
                  <div className="mt-1 font-mono text-[9.5px] uppercase text-white/40">{c.slice(1)}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {items.slice(0, 8).map((p) => (
                <div key={p.id} className="overflow-hidden rounded-2xl border border-white/[0.08]">
                  {p.image ? <img src={p.image} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square w-full" style={{ background: `linear-gradient(150deg, ${swatchOf(p, style)}, ${shade(swatchOf(p, style), -0.3)})` }} />}
                  <div className="truncate px-2 py-1.5 text-[10.5px] text-white/70">{p.name}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">Selections · {items.length} pieces</div>
            <ol className="mt-2 divide-y divide-white/[0.06] text-[12.5px]">
              {items.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 py-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: swatchOf(p, style) }} />
                  <span className="min-w-0 flex-1 truncate text-white/85">{p.name}</span>
                  <AmazonLink href={pickFor(p)?.url} target="_blank" rel="noopener noreferrer sponsored" className="text-[11px] text-white/55 underline-offset-2 hover:text-white hover:underline">
                    Buy
                  </AmazonLink>
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-2xl border border-white/[0.08] p-3 text-[11.5px] leading-relaxed text-white/55">
              {budget === Infinity ? 'No budget limit.' : <>About <span className="text-white">{pctOf(total, budget)}%</span> of this room's {fmt(budget)} budget. </>} {FINAL_PRICE_NOTE}
            </div>
          </div>
        </div>
        <div className="no-print mt-6 flex flex-wrap gap-2">
          <button onClick={() => window.print()} className="rounded-full bg-[#f4efe7] px-5 py-2.5 text-[12.5px] font-semibold text-black hover:bg-white">
            Print / save as PDF
          </button>
          <button onClick={downloadPng} className="rounded-full border border-white/15 px-5 py-2.5 text-[12.5px] text-white/85 hover:border-white/40 hover:text-white">
            Download board image
          </button>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(list()).then(
                () => notify?.('Shopping list copied'),
                () => notify?.('Copy is blocked here. Use Print instead.')
              )
            }}
            className="rounded-full border border-white/15 px-5 py-2.5 text-[12.5px] text-white/85 hover:border-white/40 hover:text-white"
          >
            Copy shopping list
          </button>
        </div>
      </div>
    </Modal>
  )
}


/* =============================================================================
 * THE ATELIER ENTRANCE — members' sign in / create account (18+), over live 3D room "slides"
 * ========================================================================== */

// Low Power Mode on iPhones caps the page at 30 fps: that is smooth, so it must not count as "struggling".
const PERF_BOUNDS = (refreshrate) => (refreshrate > 100 ? [45, 100] : [24, 50])
// lowest render scale: sharp (retina) screens keep 1.5x so edges never look blocky
const dprFloor = () => ((typeof window !== 'undefined' && window.devicePixelRatio) >= 2 ? 1.5 : 1)

const ENTRANCE_SLIDES = [
  { room: 'living', style: 'organic', no: 'I', kicker: 'The Living Room', title: ['Rooms that feel', 'like a private suite.'], line: 'Designed in 3D around your budget, then delivered and set up by hand.' },
  { room: 'bedroom', style: 'obsidian', no: 'II', kicker: 'The Bedroom', title: ['Quiet, dark,', 'impossibly soft.'], line: 'Every piece is a real product you can buy, in the exact colour you see.' },
  { room: 'kitchen', style: 'milanese', no: 'III', kicker: 'The Kitchen', title: ['Stone, brass', 'and morning light.'], line: 'Swap a finish, a range or a stool in a second. The room redraws itself.' },
  { room: 'balcony', style: 'organic', no: 'IV', kicker: 'The Balcony', title: ['Orchids above', 'the city.'], line: 'Patios and balconies, from rare blooms to simple oxygen plants.' },
  { room: 'office', style: 'tokyo', no: 'V', kicker: 'The Study', title: ['Work, elevated', 'to an art.'], line: 'Upload your floor plan and walk your own home, floor by floor.' },
]
const SLIDE_MS = 7000

/** Letters that rise one by one. */
function Letters({ text, delay = 0, step = 55, className = '' }) {
  return (
    <span className={className} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={i} aria-hidden="true" className="lux-letter" style={{ animationDelay: `${delay + i * step}ms` }}>
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </span>
  )
}

/** A headline whose lines slide up from behind a mask, re-played on every slide. */
function MaskedLines({ lines, k, base = 0 }) {
  return lines.map((l, i) => (
    <span key={`${k}-${i}`} className="lux-mask">
      <span className="lux-line" style={{ animationDelay: `${base + i * 120}ms` }}>
        {l}
      </span>
    </span>
  ))
}

function LuxField({ label, type = 'text', value, onChange, autoComplete, max, inputMode }) {
  const id = useId()
  return (
    <label htmlFor={id} className="lux-field group relative block">
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" "
        autoComplete={autoComplete}
        max={max}
        inputMode={inputMode}
        required
        className="peer w-full border-0 border-b border-white/15 bg-transparent pb-2.5 pt-6 text-[15px] tracking-[0.01em] text-[#f4efe7] outline-none transition-colors duration-500 focus:border-[#d8c3a0]/70 [color-scheme:dark]"
      />
      <span className="pointer-events-none absolute left-0 top-6 origin-left text-[13px] tracking-[0.04em] text-white/45 transition-all duration-500 ease-[cubic-bezier(.19,1,.22,1)] peer-focus:top-0 peer-focus:scale-[0.82] peer-focus:text-[#d8c3a0] peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:scale-[0.82]">
        {label}
      </span>
      <span className="pointer-events-none absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-[#d8c3a0] transition-transform duration-700 ease-[cubic-bezier(.19,1,.22,1)] peer-focus:scale-x-100" />
    </label>
  )
}

/** Date of birth as Day / Month / Year (the Indian order, never the US mm/dd/yyyy box). Value: 'YYYY-MM-DD' once complete. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function DobField({ value, onChange }) {
  const [y0, m0, d0] = String(value || '').split('-')
  const [p, setP] = useState({ d: d0 || '', m: m0 || '', y: y0 || '' })
  const top = new Date().getFullYear() - 18
  const upd = (k) => (e) => {
    const n = { ...p, [k]: e.target.value }
    setP(n)
    onChange(n.d && n.m && n.y ? `${n.y}-${n.m}-${n.d}` : '')
  }
  const sel = 'w-full appearance-none border-0 border-b border-white/15 bg-transparent pb-2.5 pt-1 text-[15px] text-[#f4efe7] outline-none transition-colors duration-500 focus:border-[#d8c3a0]/70 [color-scheme:dark]'
  return (
    <fieldset className="lux-dob pt-3">
      <legend className="text-[11px] tracking-[0.04em] text-white/45">Date of birth</legend>
      <div className="mt-1 grid grid-cols-[1fr_1.6fr_1.2fr] gap-4">
        <select aria-label="Day" value={p.d} onChange={upd('d')} className={`${sel} ${p.d ? '' : 'text-white/40'}`}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => <option key={d} value={d}>{Number(d)}</option>)}
        </select>
        <select aria-label="Month" value={p.m} onChange={upd('m')} className={`${sel} ${p.m ? '' : 'text-white/40'}`}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
        </select>
        <select aria-label="Year" value={p.y} onChange={upd('y')} className={`${sel} ${p.y ? '' : 'text-white/40'}`}>
          <option value="">Year</option>
          {Array.from({ length: 90 }, (_, i) => String(top - i)).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </fieldset>
  )
}

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
  </svg>
)

function AtelierEntrance({ member, needsAge, slide, setSlide, onDone, onMember, ready }) {
  const [mode, setMode] = useState('join') // join | signin | reset
  const [f, setF] = useState({ name: '', email: '', password: '', dob: '' })
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const s = ENTRANCE_SLIDES[slide]
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  useEffect(() => {
    if (paused || !ready) return
    const t = setTimeout(() => setSlide((i) => (i + 1) % ENTRANCE_SLIDES.length), SLIDE_MS)
    return () => clearTimeout(t)
  }, [slide, paused, ready, setSlide])
  const leave = (m) => {
    onMember(m)
    // members without a confirmed date of birth (Google, or a new device) answer the age step first
    if (ageFrom(dobOf(m.uid) || '') < 18) return
    setLeaving(true)
    setTimeout(() => onDone(m), 1250)
  }
  const run = async (fn) => {
    setErr('')
    setNote('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setErr(e?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const submit = (e) => {
    e.preventDefault()
    if (mode === 'reset')
      return run(async () => {
        await resetPassword(f.email)
        setNote('If that email belongs to a member, a reset link is on its way.')
      })
    if (mode === 'join') {
      if (ageFrom(f.dob) < 0) return setErr('Please choose your date of birth: day, month and year.')
      if (ageFrom(f.dob) < 18) return setErr('Étude membership is for adults 18 and over.')
      if (!agree) return setErr('Please confirm you are 18 or older and accept the terms.')
      if (AUTH_LIVE && f.password.length < 8) return setErr('Choose a password of at least 8 characters.')
      return run(async () => leave(await signUp(f)))
    }
    return run(async () => leave(await signIn(f)))
  }
  const confirmAge = (e) => {
    e.preventDefault()
    const a = ageFrom(f.dob)
    if (a < 0) return setErr('Please enter your date of birth.')
    if (a < 18) {
      setErr('Étude membership is for adults 18 and over.')
      signOut()
      return
    }
    saveDob(member.uid, f.dob)
    leave({ ...member })
  }

  return (
    <div className={`fixed inset-0 z-[78] text-[#f4efe7] ${leaving ? 'pointer-events-none' : ''}`} role="dialog" aria-label="Étude members' entrance">
      {/* veil over the live 3D slides */}
      <div className={`absolute inset-0 transition-opacity duration-[1200ms] ${leaving ? 'opacity-0' : 'opacity-100'}`}>
        <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(7,6,5,.9) 0%, rgba(7,6,5,.6) 32%, rgba(7,6,5,.06) 58%, rgba(7,6,5,.5) 100%), linear-gradient(0deg, rgba(7,6,5,.75) 0%, transparent 38%)' }} />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(140% 110% at 55% 40%, transparent 50%, rgba(5,4,3,.7) 100%)' }} />
        <div key={`flash-${slide}`} className="lux-slide-veil absolute inset-0 bg-[#070605]" />
        <div className="grain absolute inset-0 opacity-[0.08]" />
      </div>

      {/* doors that part when you enter */}
      {leaving && (
        <>
          <div className="lux-door-l absolute inset-y-0 left-0 w-1/2 bg-[#0a0908]" />
          <div className="lux-door-r absolute inset-y-0 right-0 w-1/2 bg-[#0a0908]" />
          <div className="lux-door-seam absolute inset-y-0 left-1/2 w-px bg-[#d8c3a0]/60" />
        </>
      )}

      <div className={`relative flex h-full flex-col transition-all duration-[900ms] ease-[cubic-bezier(.19,1,.22,1)] ${leaving ? '-translate-y-4 opacity-0' : ''}`}>
        {/* header */}
        <header className="flex items-center justify-between px-6 pt-6 md:px-14 md:pt-10">
          <div className="flex items-baseline gap-4">
            <Letters text="ÉTUDE" delay={300} step={90} className="font-serif text-[28px] font-medium tracking-[0.34em]" />
            <span className="lux-fade hidden text-[10px] uppercase tracking-[0.42em] text-white/40 sm:inline" style={{ animationDelay: '900ms' }}>
              Maison d'intérieurs
            </span>
          </div>
          <div className="lux-fade flex items-center gap-3 text-[10px] uppercase tracking-[0.32em] text-white/45" style={{ animationDelay: '1100ms' }}>
            <span className="hidden sm:inline">By membership</span>
            <span className="h-3 w-px bg-white/20" />
            <span>18+</span>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-10 overflow-y-auto px-6 pb-8 pt-6 no-scrollbar md:px-14 lg:grid-cols-[1.25fr_minmax(360px,440px)] lg:items-end lg:gap-16 lg:pb-12">
          {/* slide copy */}
          <section className="order-2 flex flex-col justify-end lg:order-1" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <div key={`k-${slide}`} className="lux-fade flex items-center gap-4 text-[11px] uppercase tracking-[0.36em] text-[#d8c3a0]/85" style={{ animationDelay: '150ms' }}>
              <span className="font-serif text-[15px] normal-case italic tracking-normal">{s.no}</span>
              <span className="h-px w-10 bg-[#d8c3a0]/40" />
              {s.kicker}
            </div>
            <h1 className="mt-5 font-serif text-[clamp(40px,min(6.2vw,10.5vh),104px)] font-light leading-[0.98] tracking-[-0.015em]">
              <MaskedLines lines={s.title} k={slide} base={250} />
            </h1>
            <p key={`p-${slide}`} className="lux-fade mt-6 max-w-md text-[14.5px] leading-relaxed text-white/55" style={{ animationDelay: '650ms' }}>
              {s.line}
            </p>
            <div className="mt-10 flex items-center gap-5">
              <div className="flex gap-2.5">
                {ENTRANCE_SLIDES.map((x, i) => (
                  <button key={x.no} onClick={() => setSlide(i)} aria-label={`Show ${x.kicker}`} className="group relative h-6 w-12 md:w-16">
                    <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/15 transition group-hover:bg-white/35" />
                    {i === slide && <span key={`bar-${slide}`} className={`lux-progress absolute left-0 top-1/2 h-px -translate-y-1/2 bg-[#f4efe7] ${paused ? '[animation-play-state:paused]' : ''}`} style={{ animationDuration: `${SLIDE_MS}ms` }} />}
                    {i < slide && <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/45" />}
                  </button>
                ))}
              </div>
              <span className="font-serif text-[13px] italic tabular-nums text-white/45">
                {String(slide + 1).padStart(2, '0')} / {String(ENTRANCE_SLIDES.length).padStart(2, '0')}
              </span>
            </div>
          </section>

          {/* the members' panel */}
          <section className="lux-panel order-1 self-center lg:order-2 lg:self-end">
            <div className="relative overflow-hidden rounded-[2px] border border-[#d8c3a0]/18 bg-[#0c0b0a] px-7 pb-6 pt-7 shadow-[0_40px_120px_-30px_rgba(0,0,0,.9)] backdrop-blur-2xl md:px-9 md:pb-7 md:pt-8">
              <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#d8c3a0]/50 to-transparent" />
              {needsAge && member ? (
                <form onSubmit={confirmAge}>
                  <div className="text-[10px] uppercase tracking-[0.38em] text-[#d8c3a0]/80">One final detail</div>
                  <h2 className="mt-3 font-serif text-[34px] font-light leading-[1.05]">Welcome, {member.name}.</h2>
                  <p className="mt-3 text-[13px] leading-relaxed text-white/50">Étude is for adults. Please confirm your date of birth to continue.</p>
                  <div className="mt-7">
                    <DobField value={f.dob} onChange={set('dob')} />
                  </div>
                  {err && <div className="mt-5 text-[12.5px] text-[#f0c2b4]">{err}</div>}
                  <button className="btn-lux mt-8 w-full">Enter the Maison</button>
                </form>
              ) : (
                <form onSubmit={submit} noValidate>
                  <div className="flex gap-7 text-[11px] uppercase tracking-[0.3em]">
                    {[
                      ['join', 'Become a member'],
                      ['signin', 'Sign in'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setMode(id)
                          setErr('')
                          setNote('')
                        }}
                        className={`relative pb-2 transition-colors duration-500 ${mode === id || (id === 'signin' && mode === 'reset') ? 'text-[#f4efe7]' : 'text-white/35 hover:text-white/70'}`}
                      >
                        {label}
                        <span className={`absolute bottom-0 left-0 h-px bg-[#d8c3a0] transition-all duration-700 ease-[cubic-bezier(.19,1,.22,1)] ${mode === id || (id === 'signin' && mode === 'reset') ? 'w-full' : 'w-0'}`} />
                      </button>
                    ))}
                  </div>
                  <h2 key={mode} className="lux-fade mt-6 font-serif text-[30px] font-light leading-[1.05]">
                    {mode === 'join' ? 'Your home, by invitation.' : mode === 'signin' ? 'Welcome back.' : 'Reset your password.'}
                  </h2>

                  {mode !== 'reset' && (
                    <>
                      <button type="button" disabled={busy} onClick={() => run(async () => leave(await signInWithGoogle()))} className="btn-ghost-lux mt-6 w-full">
                        <GoogleMark /> Continue with Google
                      </button>
                      <div className="my-4 flex items-center gap-4 text-[10px] uppercase tracking-[0.34em] text-white/30">
                        <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
                      </div>
                    </>
                  )}
                  <div className={`space-y-2 ${mode === 'reset' ? 'mt-6' : ''}`}>
                    {mode === 'join' && <LuxField label="Full name" value={f.name} onChange={set('name')} autoComplete="name" />}
                    <LuxField label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" inputMode="email" />
                    {mode !== 'reset' && <LuxField label="Password" type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'join' ? 'new-password' : 'current-password'} />}
                    {mode === 'join' && <DobField value={f.dob} onChange={set('dob')} />}
                  </div>
                  {mode === 'join' && (
                    <label className="mt-5 flex cursor-pointer items-start gap-3 text-[12px] leading-relaxed text-white/50">
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="lux-check mt-0.5" />
                      I confirm I am 18 or older and accept the Terms of Membership and Privacy Policy.
                    </label>
                  )}
                  {err && (
                    <div role="alert" className="lux-fade mt-5 text-[12.5px] leading-relaxed text-[#f0c2b4]">
                      {err}
                    </div>
                  )}
                  {note && <div className="lux-fade mt-5 text-[12.5px] text-[#d8c3a0]">{note}</div>}
                  <button disabled={busy || !f.email} className="btn-lux mt-6 w-full disabled:opacity-40">
                    {busy ? <span className="lux-dots" aria-label="Please wait" /> : mode === 'join' ? 'Request membership' : mode === 'signin' ? 'Sign in' : 'Send reset link'}
                  </button>
                  <div className="mt-5 flex justify-between text-[11.5px] text-white/40">
                    {mode === 'signin' ? (
                      <button type="button" onClick={() => setMode('reset')} className="hover:text-white/75">
                        Forgot password?
                      </button>
                    ) : mode === 'reset' ? (
                      <button type="button" onClick={() => setMode('signin')} className="hover:text-white/75">
                        ← Back to sign in
                      </button>
                    ) : (
                      <span>Complimentary. No card needed.</span>
                    )}
                    <span className="text-white/30">{AUTH_LIVE ? 'Secured by Firebase' : 'Preview'}</span>
                  </div>
                  {!AUTH_LIVE && <p className="mt-3 text-[10.5px] leading-relaxed text-white/30">Preview: a private profile in this browser, no password stored. Real accounts and Google sign-in open on the Étude website.</p>}
                </form>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

/** A soft ring that follows the pointer and opens over anything you can press (desktop only). */
function LuxCursor() {
  const ring = useRef()
  const dot = useRef()
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.classList.add('lux-cursor-on')
    const p = { x: -100, y: -100 }
    const r = { x: -100, y: -100 }
    let raf
    let hot = false
    const move = (e) => {
      p.x = e.clientX
      p.y = e.clientY
      const t = e.target.closest?.('a,button,label,input,select,textarea,[role=button]')
      if (!!t !== hot) {
        hot = !!t
        ring.current?.classList.toggle('is-hot', hot)
      }
    }
    const down = () => ring.current?.classList.add('is-down')
    const up = () => ring.current?.classList.remove('is-down')
    const tick = () => {
      r.x += (p.x - r.x) * 0.2
      r.y += (p.y - r.y) * 0.2
      if (ring.current) ring.current.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`
      if (dot.current) dot.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove('lux-cursor-on')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [])
  return (
    <>
      <div ref={ring} className="lux-cursor-ring" aria-hidden="true">
        <span />
      </div>
      <div ref={dot} className="lux-cursor-dot" aria-hidden="true" />
    </>
  )
}

/** Member menu in the top bar. */
function MemberChip({ member, onSignOut }) {
  const [open, setOpen] = useState(false)
  if (!member) return null
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Your membership" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#d8c3a0]/35 font-serif text-[16px] text-[#f4efe7] transition hover:border-[#d8c3a0]/80">
        {(member.name || '?').slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div className="lux-fade absolute right-0 top-12 w-60 rounded-[2px] border border-[#d8c3a0]/18 bg-[#0d0c0b]/92 p-4 text-[12.5px] shadow-2xl backdrop-blur-2xl">
          <div className="text-[10px] uppercase tracking-[0.32em] text-[#d8c3a0]/80">Member</div>
          <div className="mt-1.5 font-serif text-[20px] leading-tight">{member.name}</div>
          <div className="truncate text-white/40">{member.email}</div>
          <button onClick={onSignOut} className="mt-4 w-full border-t border-white/[0.08] pt-3 text-left text-white/60 hover:text-white">
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}


function Toast({ message }) {
  return (
    <div className={`pointer-events-none fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 transition-all duration-500 ${message ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
      <div className={`${glass} rounded-full px-4 py-2 text-[12.5px] text-white`}>{message}</div>
    </div>
  )
}

/* =============================================================================
 * 6. APP
 * ========================================================================== */

const STAGES = ['hero', 'style', 'room', 'studio']

function StageLayer({ id, stage, children }) {
  const i = STAGES.indexOf(id)
  const cur = STAGES.indexOf(stage)
  const state = i === cur ? 'in' : i < cur ? 'past' : 'future'
  return (
    <section
      aria-hidden={state !== 'in'}
      inert={state !== 'in'}
      className={`absolute inset-0 transition-all duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] ${
        state === 'in' ? 'pointer-events-auto translate-x-0 scale-100 opacity-100' : state === 'past' ? 'pointer-events-none -translate-x-[5%] scale-[0.96] opacity-0' : 'pointer-events-none translate-x-[5%] scale-[1.03] opacity-0'
      }`}
    >
      {children}
    </section>
  )
}

/** Which dock setting brings a catalog piece into its room. */
const ACTIVATE = {
  bedroom: {
    bed: (v) => ({ bed: v }), nightstand: (v) => ({ nightstand: v }), lighting: (v) => ({ nightstand: v }), cove: () => ({ cove: true }),
    nookdesk: () => ({ nook: true }), nookchair: () => ({ nook: true }), nookmirror: () => ({ nook: true }), nooklaptop: () => ({ nook: true }),
    rug: () => ({ rug: true }), accentchair: () => ({ chair: true }), floorlamp: () => ({ chair: true }), art: () => ({ art: true }), bench: () => ({ bench: true }),
  },
  office: {
    desk: (v) => ({ desk: v }), display: (v) => ({ display: v === 'ultrawide' ? 'ultrawide' : ['laptop', 'dock'].includes(v) ? 'laptop' : 'dual' }), chair: (v) => ({ chair: v }),
    credenza: () => ({ credenza: true }), bookshelf: () => ({ bookshelf: true }), desklamp: () => ({ lamp: true }), cove: () => ({ cove: true }), slats: () => ({ slats: true }), coffee: () => ({ coffee: true }),
    accentchair: () => ({ lounge: true }), plant: () => ({ plant: true }),
  },
  living: {
    sofa: (v) => ({ sofa: v }), coffeetable: (v) => ({ table: v }), accentchair: () => ({ chair: true }), console: () => ({ media: true }), tv: () => ({ media: true }), tvlight: () => ({ media: true }),
    cove: () => ({ cove: true }), floorlamp: () => ({ lamp: true }), rug: () => ({ rug: true }), sidetable: () => ({ decor: true }), plant: () => ({ decor: true }), art: () => ({ art: true }), pouf: () => ({ pouf: true }),
  },
  kitchen: {
    cabinets: (v) => ({ cabinets: v }), upper: (v) => ({ upper: v }), island: (v) => ({ island: v }), stools: () => ({ stools: true }), pendants: () => ({ pendants: true }),
    fridge: () => ({}), range: () => ({}), sink: () => ({}), espresso: () => ({ appliances: true }), mixer: () => ({ appliances: true }), tv: () => ({ tv: true }),
    runner: () => ({ runner: true }), herbs: () => ({ herbs: true }), cove: () => ({ cove: true }),
  },
  kids: {
    kidsbed: (v) => ({ bed: v }), kidsbedding: () => ({}), kidsdesk: () => ({ desk: true }), kidschair: () => ({ desk: true }), toystorage: () => ({ storage: true }),
    bookledge: () => ({ shelves: true }), tent: () => ({ tent: true }), beanbag: () => ({ beanbag: true }), rug: () => ({ rug: true }), nightlight: () => ({ light: true }), art: () => ({ art: true }),
  },
  patio: {
    patioseating: (v) => ({ seating: v }), umbrella: () => ({ umbrella: true }), pergola: () => ({ pergola: true }), firepit: () => ({ firepit: true }), planters: () => ({ planters: true }),
    stringlights: () => ({ lights: true }), outdoorrug: () => ({ rug: true }),
  },
  balcony: {
    balseating: (v) => ({ seating: v }), railplanters: () => ({ flowers: true }), oxygenplants: () => ({ oxygen: true }), stringlights: () => ({ lights: true }), outdoorrug: () => ({ rug: true }), lantern: () => ({ lantern: true }),
  },
}
const DEFAULT_SIZE = {
  sofa: [2.1, 0.8, 0.95], chair: [0.78, 0.8, 0.8], lamp: [0.4, 1.6, 0.4], desk: [1.3, 0.76, 0.65], table: [1.1, 0.38, 0.65], sidetable: [0.45, 0.5, 0.45], plant: [0.7, 1.6, 0.7],
  shelf: [0.8, 1.8, 0.38], cabinet: [1.4, 0.75, 0.45], mirror: [0.8, 1.8, 0.05], rug: [2.4, 0.01, 1.7], bed: [1.9, 1.0, 2.2], tv: [1.45, 1.3, 0.3], ottoman: [0.55, 0.42, 0.55],
  bench: [1.3, 0.46, 0.42], stool: [0.38, 0.45, 0.38], vase: [0.32, 0.7, 0.32],
}
const defaultColor = (cat, st) =>
  ({ sofa: st.scene.upholstery, chair: st.scene.chairKind === 'leather' ? st.scene.leather : st.scene.fabric, ottoman: st.scene.fabric, bench: st.scene.fabric, bed: st.scene.upholstery, rug: st.scene.rug, lamp: '#f1e6d2', plant: '#6f8f6a', mirror: st.scene.metal.color, tv: '#111111', vase: st.scene.ceramic }[cat] || st.scene.wood)
const uid = () => Math.random().toString(36).slice(2, 9)
const UPHOLSTERED = new Set(['sofa', 'chair', 'recliner', 'club', 'wing', 'chaise', 'ottoman', 'bench', 'beanbag', 'bed', 'gaming', 'rocker', 'egg', 'barstool', 'stool', 'pouf'])
/** The colour a style wants a piece in (seats in its upholstery / leather, the rest in its default), for picking the Amazon twin. */
const styleWant = (cat, st, fallback) => (UPHOLSTERED.has(cat) ? (st.scene.chairKind === 'leather' ? st.scene.leather : st.scene.upholstery) : fallback || defaultColor(cat, st))
/** In-app notices also reach the device (browser notification) when the member allowed it; asks once. */
function louisAlert(title, body) {
  try {
    if (typeof Notification === 'undefined') return
    const send = () => new Notification(`Louis · ${title}`, { body, icon: '/favicon.svg', tag: 'louis-budget' })
    if (Notification.permission === 'granted') send()
    else if (Notification.permission === 'default') Notification.requestPermission().then((r) => r === 'granted' && send()).catch(() => {})
  } catch {
    /* sandboxed preview: the in-app notice still shows */
  }
}

const LS_KEY = 'etude.global.room'
function loadInitial() {
  const blank = { style: 'obsidian', room: 'bedroom', ...Object.fromEntries(ROOMS.map((r) => [r.id, freshRoom(r.id)])) }
  let cfg = blank
  let budget = toUsd(750000) // ₹7,50,000 (Elevated)
  let hadSaved = false
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null')
    if (saved?.cfg && STYLE_BY_ID[saved.cfg.style] && ROOM_BY_ID[saved.cfg.room]) {
      hadSaved = true
      cfg = { ...blank, style: saved.cfg.style, room: saved.cfg.room }
      if (Array.isArray(saved.cfg.palette)) {
        setCustomPalette(saved.cfg.palette)
        cfg.palette = STYLE_BY_ID.custom.stops
      }
      ROOMS.forEach((r) => (cfg[r.id] = { ...blank[r.id], ...saved.cfg[r.id] }))
      budget = saved.budget === 'inf' ? Infinity : +saved.budget || toUsd(750000)
      // a budget saved before rupees (Dec 12, 2026) snaps to the nearest clean ₹10,000
      if (budget !== Infinity) budget = toUsd(Math.max(10000, Math.round(toInr(budget) / 10000) * 10000))
    }
  } catch {
    /* storage unavailable */
  }
  let stage = 'hero'
  const m = /^#([a-z]+)-([a-z]+)$/.exec(window.location.hash || '')
  if (m && STYLE_BY_ID[m[1]] && ROOM_BY_ID[m[2]]) {
    cfg = { ...cfg, style: m[1], room: m[2] }
    if (!cfg[m[2]].planned) cfg[m[2]] = { ...planRoom(m[2], m[1], budget, cfg[m[2]].off, cfg[m[2]].on).rc, extras: cfg[m[2]].extras || [], label: cfg[m[2]].label, on: cfg[m[2]].on, planned: true }
    stage = 'studio'
  }
  return { cfg, stage, budget, hadSaved }
}

const STAGE_COPY = (target, cfg) =>
  ({
    hero: { eyebrow: 'Étude', label: 'Interiors, composed' },
    style: { eyebrow: 'Step 1 of 3', label: 'Signature Aesthetic' },
    room: { eyebrow: 'Step 2 of 3', label: 'Choose Your Room' },
    budget: { eyebrow: 'Step 3 of 3', label: 'Set Your Budget per Room' },
    studio: { eyebrow: `${STYLE_BY_ID[cfg.style].name} · ${ROOM_BY_ID[cfg.room].short}`, label: 'Entering the 3D Studio' },
  })[target]

export default function App() {
  const init = useMemo(loadInitial, [])
  const [stage, setStage] = useState(init.stage)
  const stageRef = useRef(init.stage)
  stageRef.current = stage
  const [wipe, setWipe] = useState(null)
  const [cfg, setCfgState] = useState(init.cfg)
  const [budget, setBudgetState] = useState(init.budget)
  const [previewStyle, setPreviewStyle] = useState(null)
  const [previewRoom, setPreviewRoom] = useState(null)
  const [preset, setPresetState] = useState('full')
  const [nonce, setNonce] = useState(0)
  const [showcase, setShowcase] = useState(false)
  const [exitVisible, setExitVisible] = useState(false)
  const [drawer, setDrawer] = useState({ open: false, tab: 'room' })
  const [modal, setModal] = useState(null) // 'glove' | 'bundle' | 'book' | 'upload'
  const [alert, setAlert] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [highlight, setHighlight] = useState(null)
  const [toast, setToast] = useState('')
  const [flash, setFlash] = useState(0)
  const [snapshot, setSnapshot] = useState(null)
  const [placements, setPlacements] = useState({})
  const [ready, setReady] = useState(false)
  // render quality: phones with sharp screens never drop below 1.5x (1x looked blocky/jagged on iPhone), and smoothing (MSAA) stays on
  const [q, setQ] = useState(() => ({ dpr: Math.min(1.75, (typeof window !== 'undefined' && window.devicePixelRatio) || 1), lite: false }))
  const dpr = q.dpr
  const glRef = useRef()
  const registry = useMemo(() => ({ anchors: new Map(), els: new Map(), hovered: null }), [])
  registry.hovered = hovered?.key ?? null

  const cfgRef = useRef(cfg)
  const budgetRef = useRef(budget)
  budgetRef.current = budget
  const setCfg = useCallback((next) => {
    cfgRef.current = next
    setCfgState(next)
  }, [])
  const setBudget = useCallback((b) => {
    budgetRef.current = b
    setBudgetState(b)
  }, [])

  const style = STYLE_BY_ID[cfg.style]
  const accent = style.ui.accent
  const items = useMemo(() => activeProducts(cfg), [cfg])
  const ai = useClaudeAI()
  const [aiOpen, setAiOpen] = useState(false)
  const [louisOpen, setLouisOpen] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const closeFind = useCallback(() => {
    setFindOpen(false)
    setFindSeed('')
  }, [])
  const [louisRun, setLouisRun] = useState(null)
  const [louisDone, setLouisDone] = useState(null)
  const [homeOpen, setHomeOpen] = useState(false)
  // ECOLOGY page: its own address on the site (/ecology), #ecology in the preview. Back button closes it.
  const [eco, setEco] = useState(() => (atEcology() ? { slug: null } : null))
  const openEco = useCallback((slug = null) => {
    setEco({ slug, key: Date.now() })
    if (!atEcology()) window.history.pushState({ eco: 1 }, '', ON_SITE ? ECO_PATH : '#ecology')
  }, [])
  const closeEco = useCallback(() => {
    setEco(null)
    if (atEcology()) {
      if (window.history.state?.eco) window.history.back()
      else window.history.replaceState(null, '', ON_SITE ? '/' : window.location.pathname + window.location.search)
    }
  }, [])
  useEffect(() => {
    const onPop = () => setEco((e) => (atEcology() ? e || { slug: null } : null))
    const onOpen = (ev) => openEco(ev.detail?.slug || null)
    window.addEventListener('popstate', onPop)
    window.addEventListener('etude-ecology', onOpen)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('etude-ecology', onOpen)
    }
  }, [openEco])
  const ecoCount = useMemo(() => new Set(GLOBAL_PRODUCT_CATALOG.filter((p) => ecoMatchFor(p)).map((p) => p.name)).size, [])
  const [homeMatch, setHomeMatch] = useState(null) // null | 'capture' | 'wish'
  const [member, setMember] = useState(undefined) // undefined = still checking
  // LOUIS = THE PERSONAL SHOPPER (owner, Dec 18, 2026): the Louis button opens the shopper; arranging a room with Louis stays in the
  // studio's menu and My Home in 3D. A request typed into the room consultation ("find me a curved monitor…") is handed to him.
  const [findSeed, setFindSeed] = useState('')
  const openShopper = useCallback((seed) => {
    setFindSeed(typeof seed === 'string' ? seed : '')
    setFindOpen(true)
  }, [])
  // who is shopping: the Edit profile's gender (and the account's age) are only Louis's starting hint — he asks, and what the
  // person says in the chat wins (a daughter on her dad's account)
  const [shopperProfile, setShopperProfile] = useState(null)
  useEffect(() => {
    if (!findOpen) return
    const dob = member?.uid ? dobOf(member.uid) : null
    const local = dob && ageFrom(dob) > 0 ? { age: ageFrom(dob) } : {}
    setShopperProfile((p) => ({ ...local, ...(p || {}) }))
    if (!ON_SITE || !member) return
    let gone = false
    fetch('/api/me', { credentials: 'same-origin', headers: { 'X-Requested-With': 'Etude' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (gone || !me?.authenticated) return
        const g = me.context?.gender
        const age = Number(me.user?.age) > 0 ? Number(me.user.age) : local.age
        setShopperProfile({ ...(g ? { gender: g } : {}), ...(age ? { age } : {}) })
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [findOpen, member])
  const [, setShelfTick] = useState(0)
  useEffect(() => {
    if (!member) return
    let stop = false
    loadShelf().then((shelf) => {
      if (!shelf || stop) return
      const list = GLOBAL_PRODUCT_CATALOG.filter((p) => !p.exact)
      let i = 0
      const step = () => {
        if (stop) return
        const end = Math.min(list.length, i + 60)
        for (; i < end; i++) {
          const p = list[i]
          // the listing whose real colour is the piece's own colour in the 3D (its style's) comes first
          if (p.want === undefined) p.want = p.color || p.swatch || (p.styles?.length === 1 && p.cat3d ? styleWant(p.cat3d, STYLE_BY_ID[p.styles[0]]) : null)
          const m = exactFor(p)
          p.amazonAffiliateUrl = m ? m.amazonAffiliateUrl : null
          p.amazonTitle = m ? m.name : null
          // and the 3D model takes the colour that listing names (owner, Dec 12: "it has to look exactly like it shows on Amazon")
          p.amazonColor = m ? colorOfListing(m.name, m.brand)?.hex || null : null
        }
        if (i < list.length) setTimeout(step, 16)
        else setShelfTick((t) => t + 1)
      }
      step()
    })
    return () => {
      stop = true
    }
  }, [member])
  const [entered, setEntered] = useState(null) // null = not decided yet
  const [slide, setSlide] = useState(0)
  useEffect(() => watchMember(setMember), [])
  const needsAge = !!member && ageFrom(dobOf(member.uid) || '') < 18
  // decided in the same render the membership is known, so returning members never see a flash of the entrance
  if (member !== undefined && entered === null) setEntered(!!member && !needsAge)
  const gate = entered === false
  // while membership is still being checked, nothing of the inside shows (no flash of the budget page before the entrance)
  const deciding = entered === null
  useEffect(() => {
    if (gate && stageRef.current === 'studio') setStage('hero')
  }, [gate])
  const [uploads, setUploads] = useState([])
  const homeOpenRef = useRef(false)
  homeOpenRef.current = homeOpen
  const total = useMemo(() => sumPrice(items), [items])
  // Rooms the member designed in the studio, with the same pieces, colours and sizes, for the My Home blueprint.
  const designedRooms = useMemo(
    () =>
      ['bedroom', 'living', 'kitchen', 'office', 'kids']
        .filter((r) => cfg[r]?.planned)
        .map((r) => ({
          room: r,
          short: ROOM_BY_ID[r].short,
          items: activeProducts({ ...cfg, room: r })
            .filter((p) => p.cat3d)
            .map((p) => ({ ...p, color: swatchOf(p, style), size: p.size || DEFAULT_SIZE[p.cat3d] || [0.8, 0.8, 0.8] })),
        })),
    [cfg, style]
  )
  const lookup = useCallback((id) => PRODUCT_INDEX[id] || items.find((p) => p.id === id), [items])

  const toastTimer = useRef()
  const notify = useCallback((m) => {
    setToast(m)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2800)
  }, [])

  /** Every design change goes through here so the Budget Guardian can step in. */
  const mutate = useCallback(
    (updater, label) => {
      const prev = cfgRef.current
      const next = updater(prev)
      if (!next || next === prev) return
      setCfg(next)
      const before = sumPrice(activeProducts(prev))
      const after = sumPrice(activeProducts(next))
      const lim = budgetRef.current
      if (lim !== Infinity && after > lim && after > before) {
        setAlert({ prev, over: after - lim, total: after, label })
        // Louis tells them in the app (the alert) and on their device
        louisAlert('This is above your budget', `${label ? `“${label}” ` : 'Your last change '}takes this room past its ${fmtInr(lim)} room budget. Type a new budget or cancel it.`)
      }
    },
    [setCfg]
  )

  useEffect(() => {
    try {
      const h = stage === 'studio' ? `#${cfg.style}-${cfg.room}` : ''
      window.history.replaceState(null, '', h || window.location.pathname + window.location.search)
    } catch {
      /* sandboxed */
    }
  }, [stage, cfg.style, cfg.room])

  const setPreset = useCallback((p) => {
    setPresetState(p)
    setNonce((n) => n + 1)
  }, [])

  const wiping = useRef(false)
  // Veil: fade to ink, swap the scene while covered, lift only after the new scene has drawn two frames.
  const veil = useCallback((copy, swap) => {
    if (wiping.current) return
    wiping.current = true
    setWipe({ n: Date.now(), phase: 'pre', ...copy })
    requestAnimationFrame(() => requestAnimationFrame(() => setWipe((w) => w && { ...w, phase: 'in' })))
    setTimeout(() => {
      swap()
      const lift = () => {
        setWipe((w) => w && { ...w, phase: 'out' })
        setTimeout(() => {
          setWipe(null)
          wiping.current = false
        }, 820)
      }
      setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(lift, 160)))), 30)
    }, 520)
  }, [])
  const go = useCallback(
    (target, mid) =>
      veil(STAGE_COPY(target, cfgRef.current), () => {
        mid?.()
        setPreviewStyle(null)
        setPreviewRoom(null)
        setStage(target)
      }),
    [veil]
  )

  const planRoomFor = (c, room, b) => ({ ...planRoom(room, c.style, b, c[room].off, c[room].on).rc, extras: c[room].extras || [], label: c[room].label, on: c[room].on, planned: true })

  const enterStudio = (roomId) =>
    go('studio', () => {
      const c = typeof roomId === 'string' ? { ...cfgRef.current, room: roomId } : cfgRef.current
      // the plain room: a designed room type's switched-off pieces and signature extras do not carry over
      const plain = c[c.room].label ? { ...c, [c.room]: { ...c[c.room], off: undefined, on: undefined, extras: [] } } : c
      // a plain room also opens within the budget (optional pieces left out when needed)
      const fit = fitRoomType({ base: c.room, extras: [], off: plain[c.room].off || [], on: plain[c.room].on || {} }, plain.style, budgetRef.current)
      setCfg({ ...plain, [c.room]: { ...fit.rc, extras: plain[c.room].extras || [], on: plain[c.room].on, planned: true, label: undefined } })
      if (!fit.fits) {
        setAlert({ prev: null, over: fit.total - budgetRef.current, total: fit.total, label: ROOM_BY_ID[c.room].name, roomOpen: false, essentials: true })
        louisAlert(`Your ${ROOM_BY_ID[c.room].short} needs a bigger budget`, `Even its essential pieces come to more than its ${fmt(budgetRef.current)} room budget. Type a new budget or cancel.`)
      }
      setPreset('full')
      setDrawer((d) => ({ ...d, open: false }))
    })

  const setStyle = useCallback(
    (id) => {
      mutate((c) => (c.style === id ? c : { ...c, style: id }), `Switching to ${STYLE_BY_ID[id].name}`)
      setFlash((f) => f + 1)
    },
    [mutate]
  )
  const applyPalette = useCallback(
    (stops) => {
      setModal(null)
      setCustomPalette(stops)
      if (stageRef.current === 'style') {
        go('room', () => setCfg({ ...cfgRef.current, style: 'custom', palette: stops }))
        return
      }
      mutate((c) => ({ ...c, style: 'custom', palette: stops }), 'Your Palette')
      setFlash((f) => f + 1)
      notify('Your gradient is live: every piece is now in your colours.')
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutate, notify]
  )
  const setRoom = useCallback(
    (id) => {
      if (cfgRef.current.room === id) return
      veil({ eyebrow: STYLE_BY_ID[cfgRef.current.style].name, label: `The ${ROOM_BY_ID[id].short}` }, () => {
        mutate((c) => (c.room === id ? c : { ...c, room: id, [id]: c[id].planned ? c[id] : planRoomFor(c, id, budgetRef.current) }), `Switching to the ${ROOM_BY_ID[id].short}`)
        setHovered(null)
        setPreset('full')
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutate, setPreset, veil]
  )
  const setRoomCfg = useCallback((patch, label) => mutate((c) => ({ ...c, [c.room]: { ...c[c.room], ...patch } }), label), [mutate])
  const setTier = useCallback(
    (slot, tier, name) => mutate((c) => ({ ...c, [c.room]: { ...c[c.room], picks: { ...c[c.room].picks, [slot]: tier } } }), name),
    [mutate]
  )
  const moveExtra = useCallback(
    (id, x, z, rot) => setCfg({ ...cfgRef.current, [cfgRef.current.room]: { ...cfgRef.current[cfgRef.current.room], extras: (cfgRef.current[cfgRef.current.room].extras || []).map((e) => (e.id === id ? { ...e, pos: [x, z], rot, settled: false } : e)) } }),
    [setCfg]
  )
  const settleExtras = useCallback(
    (room, upd) => {
      const c = cfgRef.current
      if (!c[room]) return
      const list = c[room].extras || []
      // only real changes are saved (a re-check that finds everything in place changes nothing, and so never loops)
      const same = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-4) : a === b)
      upd = Object.fromEntries(Object.entries(upd).filter(([id, u]) => {
        const e = list.find((x) => x.id === id)
        return e && Object.entries(u).some(([k, v]) => !same(e[k], v))
      }))
      if (!Object.keys(upd).length) return
      // no clear floor or table top left anywhere: keep it out of the room rather than inside another piece, and say so
      const away = list.filter((e) => upd[e.id]?.away)
      setCfg({ ...c, [room]: { ...c[room], extras: list.filter((e) => !upd[e.id]?.away).map((e) => (upd[e.id] ? { ...e, ...upd[e.id] } : e)) } })
      if (away.length) {
        const names = away.map((e) => `“${e.name}”`).join(', ')
        notify(`There is no clear ${away.some((e) => e.y > 0.02) ? 'spot' : 'floor'} left in this room for ${names}, so I kept it out — nothing overlaps. Remove a piece or choose a smaller one, then add it again.`)
      }
    },
    [setCfg, notify]
  )
  useEffect(() => {
    if (!import.meta.env.DEV) return
    // test hooks: walk to a room, drop catalogue pieces, drag one, re-arrange, change a piece of the room's own furniture
    window.__studio = {
      room: (r) => setRoom(r),
      budget: (b) => setBudget(b ?? Infinity),
      drop: (ids) => ids.map((id) => dropExtra({ ...PRODUCT_INDEX[id], baseId: id }, id)),
      finds: () => FIND_PRODUCTS.map((p) => ({ id: p.id, cat3d: p.cat3d, shape: p.shape, size: p.size })),
      move: (id, x, z) => moveExtra(id, x, z),
      clear: () => setCfg({ ...cfgRef.current, [cfgRef.current.room]: { ...cfgRef.current[cfgRef.current.room], extras: [] } }),
      extras: () => cfgRef.current[cfgRef.current.room].extras || [],
      variant: (slot, v) => mutate((c) => ({ ...c, [c.room]: { ...c[c.room], ...(ACTIVATE[c.room]?.[slot]?.(v) || {}) } })),
    }
  })
  const removeExtra = useCallback((id) => mutate((c) => ({ ...c, [c.room]: { ...c[c.room], extras: c[c.room].extras.filter((e) => e.id !== id) } })), [mutate])

  const dropExtra = useCallback(
    (data, label) => {
      let newId
      mutate((c) => {
        const rc = c[c.room]
        const used = new Set((rc.extras || []).map((e) => e.spot))
        let spot = 0
        while (used.has(spot)) spot++
        const st = STYLE_BY_ID[c.style]
        const cat = data.cat3d
        const size = data.size || DEFAULT_SIZE[cat] || [0.8, 0.8, 0.8]
        let place = { pos: spotPosition(c.room, spot), rot: undefined, y: 0 }
        const kind = data.tier === 'upload' ? 'floor' : placeKind(cat, data.shape)
        const pick = (prefix, list, make) => {
          for (let i = 0; i < list.length; i++) {
            if (used.has(`${prefix}${i}`)) continue
            place = make(list[i], i)
            spot = `${prefix}${i}`
            return true
          }
          return false
        }
        const onTop = (sp) => ({ pos: [sp.x, sp.z], rot: sp.rot, y: sp.y })
        if (data.forcePlace) {
          place = data.forcePlace
          spot = `L${uid()}`
        } else if (kind === 'wall') pick('w', WALL_SPOTS[c.room] || [], (_, i) => wallPlacement(c.room, i, size[2]))
        else if (kind === 'hang') pick('h', HANG_SPOTS[c.room] || [], (_, i) => hangPlacement(c.room, i, size))
        else if (kind === 'seat') pick('k', seatSpots(c.room, rc), onTop) || pick('s', surfaceSpots(c.room, rc), onTop)
        else if (kind === 'surface') pick('s', surfaceSpots(c.room, rc), onTop)
        newId = `${data.tier === 'upload' ? 'up' : 'x'}-${uid()}`
        const item = {
          ...data,
          id: newId,
          extra: true,
          color: data.amazonColor || data.color || defaultColor(cat, st),
          size,
          pos: place.pos,
          rot: place.rot,
          y: place.y || 0,
          spot,
          addedAt: Date.now(),
          placement: data.tier === 'upload' ? 'Client-supplied piece; place exactly as shown in the 3D layout.' : data.placement || 'Free-standing; place exactly as shown in the 3D layout.',
        }
        return { ...c, [c.room]: { ...rc, extras: [...(rc.extras || []), item] } }
      }, label)
      return newId
    },
    [mutate]
  )

  const addFromCatalog = useCallback(
    (p) => {
      const room = cfgRef.current.room
      const act = p.room === room && ACTIVATE[room][p.slot]
      if (act) {
        mutate((c) => ({ ...c, [room]: { ...c[room], ...act(p.variant), picks: { ...c[room].picks, [p.slot]: p.tier } } }), p.name)
        setHighlight(p.id)
        notify(`Swapped in · ${p.name}`)
      } else if (p.cat3d) {
        const id = dropExtra({ ...p, baseId: p.id }, p.name)
        setHighlight(id)
        notify(`Dropped into your 3D room · ${p.name}`)
      }
    },
    [mutate, dropExtra, notify]
  )
  /** Louis re-places every piece the member added: seats facing the TV, tall pieces on walls, nothing blocking the view. */
  const arrangeWithLouis = useCallback(() => {
    const c = cfgRef.current
    const rc = c[c.room]
    const r = arrangeRoom(c.room, rc)
    if (!r.total) {
      notify('Louis: add a few pieces first, then I will arrange them for you. The room\'s own furniture is already placed by our designers.')
      return
    }
    // every re-placed piece is measured again, so nothing lands inside the room's own furniture or another piece
    mutate((c2) => ({ ...c2, [c2.room]: { ...c2[c2.room], extras: r.extras.map((e) => ({ ...e, settled: false })) } }), 'Louis arranged your room')
    setDrawer((d) => ({ ...d, open: false }))
    setPreset('overhead')
    notify(`Louis arranged ${r.moved} of your ${r.total} pieces: seats face the ${c.room === 'living' || (rc.extras || []).some((e) => e.cat3d === 'tv') ? 'TV' : 'room'}, tall pieces stand against the walls, nothing blocks the view. Your setup crew follows this exact plan.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mutate, notify])
  /** Any room of the world: its 3D base, then its signature pieces placed in the room. */
  const enterRoomType = useCallback(
    (t) => {
      const build = () => {
        const before = cfgRef.current
        const c0 = { ...before, room: t.base }
        const on = t.on || {}
        const lim = budgetRef.current
        // everything placed on the first open fits the budget (fitRoomType: cheaper twins, then optional pieces left out)
        const fit = fitRoomType(t, c0.style, lim)
        setCfg({ ...c0, [t.base]: { ...fit.rc, extras: [], label: t.name, on, planned: true } })
        setPreset('full')
        setDrawer((d) => ({ ...d, open: false }))
        budgetRef.current = Infinity // already fitted above; the guardian bar still shows the total
        fit.pieces.forEach(({ x, p, sub }) => {
          // designed rooms place each signature piece where it works (facing the screen, against the right wall),
          // at the size and form the layout was drawn for; its colour is the real Amazon listing's when we know it
          const twin = exactFor({ ...p, want: styleWant(x.cat3d, STYLE_BY_ID[c0.style], x.color) })
          const real = twin ? colorOfListing(twin.name, twin.brand)?.hex || null : null
          const link = twin ? { amazonAffiliateUrl: twin.amazonAffiliateUrl, amazonTitle: twin.name, amazonColor: real } : {}
          const placed = x.at ? { designed: true, forcePlace: { pos: [x.at[0], x.at[1]], rot: ((x.at[2] || 0) * Math.PI) / 180, y: x.at[3] || 0 }, ...(sub ? {} : { size: x.size, ...(x.shape ? { shape: x.shape } : {}) }), color: real || (sub ? p.color : x.color) } : real ? { color: real } : {}
          dropExtra({ ...p, baseId: p.id, ...link, ...placed }, `${t.name} · ${p.name}`)
        })
        budgetRef.current = lim
        const left = [...new Set(fit.dropped)]
        if (!fit.fits) {
          // even the room's essentials are above the budget: Louis says so and offers to change it (never silently over)
          setAlert({ prev: before, over: fit.total - lim, total: fit.total, label: t.name, roomOpen: t })
          louisAlert(`Your ${t.name} needs a bigger budget`, `Even its essential pieces come to more than its ${fmt(lim)} room budget. Type a new budget or cancel.`)
        } else
          notify(
            t.custom
              ? `Your ${t.name}, designed from our ${ROOM_BY_ID[t.base].short}. Add any piece from the catalogue.`
              : left.length
                ? `Your ${t.name} · fitted to its ${fmt(lim)} room budget, ${fit.seats} seat${fit.seats === 1 ? '' : 's'} kept${fit.cheaper.length ? ` with value versions of ${fit.cheaper.slice(0, 2).join(', ').toLowerCase()}${fit.cheaper.length > 2 ? ` +${fit.cheaper.length - 2} more` : ''}` : ''}. Left out for now: ${left.slice(0, 3).join(', ')}${left.length > 3 ? ` +${left.length - 3} more` : ''}. Add them any time from Shop & Build.`
                : fit.cheaper.length
                  ? `Your ${t.name} · all ${fit.pieces.length} pieces fit its ${fmt(lim)} room budget — every seat stays, with value versions of ${fit.cheaper.slice(0, 3).join(', ').toLowerCase()}${fit.cheaper.length > 3 ? ` +${fit.cheaper.length - 3} more` : ''}.`
                  : fit.better.length
                    ? `Your ${t.name} · ${fit.pieces.length} signature pieces, stepped up to better ${fit.better.slice(0, 2).join(', ').toLowerCase()} for your ${fmt(lim)} budget.`
                    : `Your ${t.name} · ${fit.pieces.length} signature pieces placed${Number.isFinite(lim) ? `, within your ${fmt(lim)} budget` : ''}.`
          )
      }
      if (stageRef.current === 'studio') build()
      else go('studio', build)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dropExtra, notify, go]
  )
  const aiDrop = useCallback(
    (id) => {
      const p = PRODUCT_INDEX[id]
      if (!p) return
      const room = cfgRef.current.room
      if (p.room && p.room !== room) return notify(`${p.name} belongs to the ${ROOM_BY_ID[p.room]?.short || p.room}. Switch rooms in the dock to place it.`)
      addFromCatalog(p)
    },
    [addFromCatalog, notify]
  )
  useEffect(() => {
    if (import.meta.env.DEV) window.__cfg = () => cfgRef.current
    if (import.meta.env.DEV) window.__anchors = () => [...registry.anchors.keys()]
    if (import.meta.env.DEV) window.__drop = (id) => { const p = PRODUCT_INDEX[id] || FIND_PRODUCTS.find((x) => x.id.includes(id) || x.name.includes(id)); if (p) addFromCatalog(p); return p ? p.id : 'MISSING ' + id }
  }, [addFromCatalog])

  const placeUpload = useCallback(
    (u) => {
      const up = { ...u, id: `up-${uid()}`, upload: true, amazonAffiliateUrl: amazonSearch(u.q, u.cat3d) }
      setUploads((l) => [up, ...l].slice(0, 12))
      if (homeOpenRef.current) {
        setModal(null)
        window.dispatchEvent(new CustomEvent('etude-home-upload', { detail: up }))
        return
      }
      const drop = () => {
        const id = dropExtra(
          {
            ...u,
            tier: 'upload',
            brand: u.ownUrl ? 'Your Product' : 'AI Photo-to-3D',
            estimated: u.estimated ?? true,
            category: 'Your Photo Uploads',
            amazonAffiliateUrl: amazonSearch(u.q, u.cat3d),
            googleUrl: googleShopping(u.q),
          },
          u.name
        )
        setHighlight(id)
        setPreset('full')
        notify('Your piece is in the room. Find it in Shop & Build.')
      }
      setModal(null)
      if (stageRef.current === 'studio') drop()
      else
        go('studio', () => {
          const c = cfgRef.current
          setCfg({ ...c, [c.room]: planRoomFor(c, c.room, budgetRef.current) })
          setDrawer((d) => ({ ...d, open: false }))
          drop()
        })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dropExtra, notify, setPreset]
  )

  const [card, setCard] = useState(null)
  if (import.meta.env.DEV) { window.__card = setCard; window.__items = () => items }
  const [replaceTarget, setReplaceTarget] = useState(null)
  const onPick = useCallback((id) => {
    setHighlight(id)
    setCard(id)
    setDrawer((d) => ({ ...d, open: false }))
  }, [])
  /** Delete any piece: dropped-in pieces are removed, built-in pieces are hidden (restorable). */
  const deleteItem = useCallback(
    (p, silent) => {
      const c = cfgRef.current
      const rc = c[c.room]
      if ((rc.extras || []).some((e) => e.id === p.id)) mutate((x) => ({ ...x, [x.room]: { ...x[x.room], extras: x[x.room].extras.filter((e) => e.id !== p.id) } }))
      else if (p.slot) mutate((x) => ({ ...x, [x.room]: { ...x[x.room], hidden: withCompanions([...(x[x.room].hidden || []), p.slot]) } }))
      setCard(null)
      setHighlight(null)
      if (!silent) notify(`Removed · ${p.name}`)
    },
    [mutate, notify]
  )
  const restoreHidden = useCallback(() => mutate((x) => ({ ...x, [x.room]: { ...x[x.room], hidden: [] } }), 'Restored removed pieces'), [mutate])
  /** Swap a piece for another, in the same spot. */
  const replaceWith = useCallback(
    (old, p) => {
      const room = cfgRef.current.room
      setReplaceTarget(null)
      if (p.room === room && p.slot && p.slot === old.slot && ACTIVATE[room][p.slot]) {
        mutate((x) => ({ ...x, [room]: { ...x[room], ...ACTIVATE[room][p.slot](p.variant), picks: { ...x[room].picks, [p.slot]: p.tier }, hidden: (x[room].hidden || []).filter((h) => !withCompanions([p.slot]).includes(h)) } }), p.name)
        setHighlight(p.id)
        setCard(p.id)
        return notify(`Replaced with · ${p.name}`)
      }
      if (!p.cat3d) return notify('That piece cannot be placed in 3D. Use its shopping links instead.')
      // where the old piece stood
      const a = registry.anchors.get(old.id)
      let at = null
      if (a?.obj) {
        const v = new THREE.Vector3()
        a.obj.getWorldPosition(v)
        at = [v.x, v.z]
      }
      const oldExtra = (cfgRef.current[room].extras || []).find((e) => e.id === old.id)
      deleteItem(old, true)
      const id = dropExtra({ ...p, baseId: p.id }, p.name)
      const kind = placeKind(p.cat3d, p.shape)
      if (id && at && (kind === 'floor' || kind === 'seat') && (!oldExtra || !oldExtra.y)) {
        const c = cfgRef.current
        setCfg({ ...c, [room]: { ...c[room], extras: c[room].extras.map((e) => (e.id === id ? { ...e, pos: at, rot: oldExtra?.rot } : e)) } })
      }
      setHighlight(id)
      setCard(id)
      notify(`Replaced with · ${p.name}`)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutate, deleteItem, notify, registry, setCfg]
  )

  /*
   * LOUIS "PLACE IN MY ROOM" (owner, Dec 22 2026: "the TV already there by default should get replaced by this"): every pick
   * can be placed. A one-per-room piece (TV, bed, sofa, desk, rug, coffee/dining table) REPLACES the one already standing in the
   * room — the room's own or one the member added — in the same spot; other pieces are added. A pick with no 3D model of its own
   * is shown with the closest Étude model of the same kind (p.template), carrying the pick's own name and Amazon link.
   */
  const placeFromLouis = useCallback(
    (p) => {
      const room = cfgRef.current.room
      const rc = cfgRef.current[room]
      const named = (t) => ({ ...t, id: p.id, name: p.name, brand: p.brand, q: p.q || p.name, amazonAffiliateUrl: p.amazonAffiliateUrl || t.amazonAffiliateUrl, amazonExact: !!p.amazon, price: p.amazon ? t.price : p.price ?? t.price, room: undefined, slot: undefined })
      // the room's own slot for this piece (a TV in the living room): swap it in
      if (p.room === room && p.slot && ACTIVATE[room]?.[p.slot]) return addFromCatalog(p)
      const piece = p.amazon ? named(p.template || {}) : p.cat3d ? p : p.template ? named(p.template) : null
      if (!piece?.cat3d) return notify('That piece cannot be placed in 3D yet. Use its Amazon.in button instead.')
      const kind = piece.cat3d
      if (REPLACE_KINDS.has(kind)) {
        // what already stands in the room: pieces the member added, then the room's own (built-in) furniture
        const extra = (rc.extras || []).find((e) => e.cat3d === kind)
        const own = extra ? null : [...registry.anchors.entries()].filter(([, a]) => a.primary).map(([id]) => PRODUCT_INDEX[id]).find((x) => x && x.room === room && x.cat3d === kind && !(rc.hidden || []).includes(x.slot))
        const old = extra || own
        if (old) return replaceWith(old, { ...piece, room: undefined, slot: undefined })
      }
      return addFromCatalog(piece)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addFromCatalog, replaceWith, notify, registry]
  )

  const save = () => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ cfg, budget: budget === Infinity ? 'inf' : budget }))
      notify(`Saved · ${style.name} ${ROOM_BY_ID[cfg.room].short}`)
    } catch {
      notify('Saving is unavailable in this browser')
    }
  }

  /* ---------- Louis: consultation -> pieces placed one by one on screen -> "your room is ready" ---------- */
  const louisRan = useRef(0)
  const openLouis = () => {
    if (stageRef.current === 'studio') return setLouisOpen(true)
    enterStudio(cfgRef.current.room)
    setTimeout(() => setLouisOpen(true), 1400)
  }
  const louisPlace = (place, room, size, altar) => {
    const ws = WALL_SPOTS[room] || []
    const backX = ws.find((w) => w.wall === 'back')?.x ?? -2.3
    const leftZ = ws.find((w) => w.wall === 'left')?.z ?? 0.35
    if (place.kind === 'altar') {
      const d = size[2]
      if (place.side === 'left') return { pos: [LEFT_X + d / 2 + 0.05, leftZ], rot: Math.PI / 2, y: 0 }
      if (place.side === 'right') return { pos: [3.35, -1.0], rot: -Math.PI / 2, y: 0 }
      if (place.side === 'front') return { pos: [0.6, 1.25], rot: Math.PI, y: 0 }
      return { pos: [backX, WALL_Z + d / 2 + 0.05], rot: 0, y: 0 }
    }
    if ((place.kind === 'altar-side' || place.kind === 'altar-front') && altar) {
      const th = altar.rot || 0
      const t = [Math.cos(th), -Math.sin(th)] // along the altar
      const n = [Math.sin(th), Math.cos(th)] // out from its front
      if (place.kind === 'altar-front') return { pos: [altar.pos[0] + n[0] * 0.95, altar.pos[1] + n[1] * 0.95], rot: th, y: 0 }
      const k = (altar.sides = (altar.sides || 0) + 1)
      const off = (k % 2 ? -1 : 1) * Math.min(altar.w / 2 - 0.12, 0.22 + 0.1 * Math.floor((k - 1) / 2))
      return { pos: [altar.pos[0] + t[0] * off, altar.pos[1] + t[1] * off], rot: th, y: altar.h }
    }
    if (place.kind === 'qibla') {
      const [x, z] = (EXTRA_SPOTS[room] || [[0.4, 0.6]])[3] || [0.4, 0.6]
      return { pos: [x, z], rot: -place.rel, y: 0 }
    }
    if (place.kind === 'corner') {
      const k = (louisPlace.corner = (louisPlace.corner || 0) + 1)
      return { pos: [LEFT_X + 0.45 + (k - 1) * 0.55, WALL_Z + 0.45], rot: 0, y: 0 }
    }
    return null
  }
  // what Louis needs to know about a room before he walks into it
  const louisTotalFor = useCallback(
    (r) => (r === cfg.room ? total : sumPrice(activeProducts({ ...cfg, room: r, [r]: cfg[r].planned ? cfg[r] : planRoomFor(cfg, r, budget) }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg, total, budget]
  )
  const louisOwnedFor = useCallback((r) => (cfg[r].extras || []).flatMap((e) => [e.cat3d, e.shape]), [cfg])
  const louisRoomName = useCallback((r) => roomTitle({ ...cfg, room: r }), [cfg])
  const composeLouis = ({ plan, brief, room: target, rebalance }) => {
    setLouisOpen(false)
    setLouisDone(null)
    const run = ++louisRan.current
    const before = cfgRef.current
    const room = target || before.room
    const switching = room !== before.room
    // the member described another room ("our home office…"): walk there first, then arrange it
    if (switching) setRoom(room)
    const lead = switching ? 1500 : 0
    // "LED strips behind the desk" → the studio's own LED lighting, exactly as Match my home does it
    const wish = /\b(led|leds|light ?strips?|strip lights?|neon|rgb|backlit|backlight(ing)?|cove light(ing|s)?)\b/i.test(brief.text || '') ? readWish(brief.text) : null
    louisPlace.corner = 0
    setTimeout(() => {
      if (louisRan.current !== run) return
      let next = cfgRef.current
      if (brief.wallColor) next = { ...next, wallColor: brief.wallColor }
      if (wish?.led) next = { ...next, led: wish.led }
      if (rebalance != null && budgetRef.current !== Infinity) {
        // make room in the budget for Louis's pieces: the main pieces are re-planned for what is left
        const extras = next[room].extras || []
        const b = budgetRef.current - rebalance - extras.reduce((s, e) => s + (e.price || 0), 0)
        next = { ...next, [room]: { ...planRoomFor(next, room, Math.max(0, b)), label: next[room].label } }
      }
      if (next !== cfgRef.current) setCfg(next)
    }, lead)
    const notes = wish?.said?.length ? [...wish.said.map((x) => `${x}.`), ...plan.notes] : plan.notes
    setPreset('full')
    let altar = null
    const placed = []
    const ids = []
    const total = plan.pieces.length
    plan.pieces.forEach((pc, i) => {
      setTimeout(() => {
        if (louisRan.current !== run) return
        const p = pc.product
        const size = p.size || DEFAULT_SIZE[p.cat3d] || [0.8, 0.8, 0.8]
        // the mandir may have slid to a clear spot since it was placed: its diyas and flowers follow where it really stands
        if (altar?.id) {
          const now = (cfgRef.current[room]?.extras || []).find((e) => e.id === altar.id)
          if (now) altar = { ...altar, pos: now.pos, rot: now.rot ?? altar.rot }
        }
        const force = louisPlace(pc.place, room, size, altar)
        const lim = budgetRef.current
        budgetRef.current = Infinity // Louis already kept the plan inside the budget: no pop-up mid-arrangement
        const id = dropExtra({ ...p, baseId: p.id, louis: pc.why, ...(force ? { forcePlace: force } : {}) }, `Louis · ${p.name}`)
        budgetRef.current = lim
        ids.push(id)
        if (pc.place.kind === 'altar' && force) altar = { id, pos: force.pos, rot: force.rot, w: size[0], h: size[1] }
        setHighlight(id)
        placed.push(p.name)
        setLouisRun({ i: i + 1, n: total, label: `${p.name}`, why: pc.why })
        if (i + 1 === total) {
          setTimeout(() => {
            if (louisRan.current !== run) return
            setLouisRun(null)
            setHighlight(null)
            // honest count: a piece with no clear spot left in the room was kept out (nothing overlaps)
            const here = new Set((cfgRef.current[room]?.extras || []).map((e) => e.id))
            const count = ids.filter((x) => here.has(x)).length
            const kept = total - count
            setLouisDone({ summary: plan.summary, notes: kept ? [`${kept} piece${kept > 1 ? 's' : ''} had no clear spot left in this room, so I kept ${kept > 1 ? 'them' : 'it'} out rather than crowd your furniture.`, ...notes] : notes, count, before })
            const body = `${count} pieces are set in your ${ROOM_BY_ID[room].short.toLowerCase()}. Every one fits this room's budget.`
            try {
              if ('Notification' in window && Notification.permission === 'granted') new Notification('Louis · Your room is ready', { body, icon: '/favicon.svg', tag: 'louis-room' })
            } catch {
              /* the in-studio card below says the same */
            }
            if (document.hidden) {
              const t = document.title
              document.title = '● Your room is ready · Étude'
              const back = () => {
                document.title = t
                document.removeEventListener('visibilitychange', back)
              }
              document.addEventListener('visibilitychange', back)
            }
          }, 1400)
        }
      }, 700 + lead + i * 850)
    })
  }
  const siteBrief = ON_SITE
    ? (b) =>
        fetch('/api/louis/brief', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Etude' }, body: JSON.stringify(b) })
          .then((r) => (r.ok ? r.json() : null))
          .then((r) => r?.ai || null)
    : null
  const siteFind = ON_SITE
    ? (b) =>
        fetch('/api/louis/ask', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Etude' }, body: JSON.stringify(b) })
          .then((r) => (r.ok ? r.json() : null))
          .then((r) => r?.ai || null)
    : null

  const openBoard = () => {
    try {
      setSnapshot(glRef.current?.domElement.toDataURL('image/jpeg', 0.88) || null)
    } catch {
      setSnapshot(null)
    }
    setCard(null)
    setModal('board')
  }
  const openBooking = () => {
    try {
      setSnapshot(glRef.current?.domElement.toDataURL('image/jpeg', 0.85) || null)
    } catch {
      setSnapshot(null)
    }
    const v = new THREE.Vector3()
    const out = {}
    items.forEach((p) => {
      if (p.extra) return (out[p.id] = zoneOf(p.pos[0], p.pos[1]))
      const a = registry.anchors.get(p.id)
      if (a?.obj) {
        v.copy(a.anchor)
        a.obj.localToWorld(v)
        out[p.id] = zoneOf(v.x, v.z)
      }
    })
    setPlacements(out)
    setModal('book')
  }

  const startShowcase = () => {
    setShowcase(true)
    setDrawer((d) => ({ ...d, open: false }))
    setHovered(null)
    setExitVisible(true)
  }
  useEffect(() => {
    if (!showcase) return
    let t
    const move = () => {
      setExitVisible(true)
      clearTimeout(t)
      t = setTimeout(() => setExitVisible(false), 2200)
    }
    const key = (e) => e.key === 'Escape' && setShowcase(false)
    move()
    window.addEventListener('pointermove', move)
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(t)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('keydown', key)
    }
  }, [showcase])

  useEffect(() => {
    if (stage !== 'studio') {
      setShowcase(false)
      setHovered(null)
    }
  }, [stage])

  const sceneCfg = useMemo(() => {
    if (gate) return { ...cfg, style: ENTRANCE_SLIDES[slide].style, room: ENTRANCE_SLIDES[slide].room, [ENTRANCE_SLIDES[slide].room]: cfg[ENTRANCE_SLIDES[slide].room].planned ? cfg[ENTRANCE_SLIDES[slide].room] : { ...planRoom(ENTRANCE_SLIDES[slide].room, ENTRANCE_SLIDES[slide].style, 15000).rc, extras: [] } }
    return { ...cfg, style: (stage === 'style' && previewStyle) || cfg.style, room: (stage === 'room' && previewRoom) || cfg.room }
  }, [cfg, stage, previewStyle, previewRoom, gate, slide])
  const sceneAccent = STYLE_BY_ID[sceneCfg.style].ui.accent
  const inStudio = stage === 'studio'
  const hud = inStudio && !showcase && !gate
  const drawerOpen = drawer.open && !showcase

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0a0908] font-sans text-white antialiased selection:bg-white/20">
      <div className={`absolute inset-0 transition-opacity duration-[1600ms] ${ready ? 'opacity-100' : 'opacity-0'}`}>
        <Canvas
          shadows="soft"
          frameloop={homeOpen || eco ? 'never' : 'always'}
          dpr={dpr}
          camera={{ position: [7, 4.5, 7], fov: 36, near: 0.05, far: 60 }}
          gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            glRef.current = gl
            setTimeout(() => setReady(true), 120)
          }}
          onPointerMissed={() => setHighlight(null)}
        >
          {/* slower devices get a lighter render instead of a stutter; it sharpens again when there is room */}
          <PerformanceMonitor bounds={PERF_BOUNDS} onDecline={() => setQ({ dpr: dprFloor(), lite: true })} onIncline={() => setQ({ dpr: Math.min(1.75, window.devicePixelRatio || 1), lite: false })} flipflops={3} onFallback={() => setQ({ dpr: dprFloor(), lite: true })} />
          <Scene cfg={sceneCfg} stage={stage} preset={preset} nonce={nonce} showcase={showcase} setHovered={setHovered} onPick={onPick} registry={registry} moveExtra={moveExtra} settleExtras={settleExtras} lite={q.lite} />
        </Canvas>
      </div>
      {hud && <SceneLabels registry={registry} hovered={hovered} items={items} lookup={lookup} />}

      {/* frosted glass + atmospheric veil for the editorial stages */}
      {!inStudio && <div className={`pointer-events-none absolute inset-0 backdrop-blur-[5px] transition-opacity duration-[1200ms] ${stage === 'hero' && !gate ? 'opacity-100' : 'opacity-0'}`} />}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-[1200ms] ${inStudio || gate ? 'opacity-0' : 'opacity-100'}`}
        style={{
          background: `radial-gradient(120% 90% at 75% 30%, transparent 0%, rgba(8,7,6,.35) 45%, rgba(8,7,6,.88) 100%), linear-gradient(180deg, rgba(8,7,6,.55) 0%, rgba(8,7,6,0) 30%, rgba(8,7,6,.15) 60%, rgba(8,7,6,.92) 100%)`,
        }}
      />
      <div className={`pointer-events-none absolute inset-0 mix-blend-soft-light transition-opacity duration-1000 ${inStudio ? 'opacity-0' : 'opacity-60'}`} style={{ background: `radial-gradient(60% 50% at 70% 45%, ${sceneAccent}55, transparent 70%)` }} />
      <div className="grain pointer-events-none absolute inset-0 opacity-[0.07]" />

      {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 z-20 animate-[flash_1.1s_ease-out_forwards]" style={{ background: `radial-gradient(circle at 50% 55%, ${accent}40, transparent 70%)` }} />}

      {/* editorial stages */}
      <div inert={inStudio || gate || deciding} className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-700 ${inStudio || gate || deciding ? 'opacity-0' : 'opacity-100'}`}>
        <div className="absolute inset-x-0 top-0 z-10">
          <NavBar
            onHome={() => stage !== 'hero' && go('hero')}
            onCatalog={() => setDrawer({ open: true, tab: 'catalog' })}
            onGlove={() => setModal('glove')}
            onUpload={() => setModal('upload')}
            onAi={ai ? () => setAiOpen(true) : null}
            onLouis={openShopper}
            onHome3d={() => setHomeOpen(true)}
            onEcology={() => openEco()}
            member={member}
            onSignOut={async () => {
              await signOut()
              setMember(null)
              setEntered(false)
            }}
            onCart={() => setDrawer({ open: true, tab: 'room' })}
            budget={budget}
            total={total}
            count={items.length}
          />
        </div>
        <StageLayer id="hero" stage={stage}>
          <HeroStage member={member} active={stage === 'hero' && ready} onStart={() => go('style')} budget={budget} setBudget={setBudget} wallColor={cfg.wallColor || null} setWallColor={(c) => setCfg({ ...cfgRef.current, wallColor: c || undefined })} />
        </StageLayer>
        <StageLayer id="style" stage={stage}>
          <StyleStage
            active={stage === 'style'}
            onBack={() => go('hero')}
            onPreview={setPreviewStyle}
            onCustomize={() => setModal('palette')}
            customStops={cfg.palette}
            onHome={() => setHomeMatch('capture')}
            onPick={(id) =>
              go('room', () => {
                setCfg({ ...cfgRef.current, style: id })
              })
            }
          />
        </StageLayer>
        <StageLayer id="room" stage={stage}>
          <RoomStage active={stage === 'room'} style={style} onBack={() => go('style')} onPreview={setPreviewRoom} onPick={enterStudio} onType={enterRoomType} onHome3d={() => setHomeOpen(true)} />
        </StageLayer>
      </div>

      {/* studio HUD */}
      <div inert={!hud} className={`pointer-events-none absolute inset-0 z-20 transition-all duration-700 ${hud ? 'opacity-100' : 'opacity-0'}`}>
        <div className={`absolute left-4 right-4 top-4 flex flex-wrap items-start justify-between gap-3 transition-transform duration-700 md:left-6 md:right-6 md:top-5 ${hud ? 'translate-y-0' : '-translate-y-4'}`}>
          <div className={`flex flex-col gap-3 ${hud ? 'pointer-events-auto' : ''}`}>
            <div className="flex items-center gap-3">
              <Wordmark small onClick={() => go('hero')} />
              <button onClick={() => go('hero')} className={`${glass} flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-white/75 transition hover:text-white`}>
                <Icon.left className="h-3.5 w-3.5" /> Budget {fmt(budget)} / room
              </button>
            </div>
            <CameraPill preset={preset} setPreset={setPreset} onShowcase={startShowcase} />
          </div>
          <div className={`flex flex-col items-end gap-2 ${hud ? 'pointer-events-auto' : ''}`}>
            <div className="flex items-center gap-2">
              <StylePill styleId={cfg.style} setStyle={setStyle} onCustomize={() => setModal('palette')} />
              <LouisButton glassy onClick={() => openShopper()} />
              <button onClick={() => setHomeMatch('wish')} className={`${glass} flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-medium text-white transition hover:bg-white/15`} aria-label="Lighting and wall colour">
                <span className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30" style={{ background: cfg.led ? (cfg.led.color === 'rainbow' ? RAINBOW : cfg.led.color) : cfg.wallColor || style.scene.wall }} />
                <span className="hidden sm:inline">Glow</span>
              </button>
              <StudioMore
                items={[
                  ai && { label: 'Ask Étude', icon: Icon.spark, run: () => setAiOpen((o) => !o) },
                  { label: 'Louis, your personal shopper', icon: Icon.spark, run: () => openShopper() },
                  { label: 'Louis, design this room', icon: Icon.spark, run: openLouis },
                  { label: 'Louis, arrange my pieces', icon: Icon.spark, run: arrangeWithLouis },
                  { label: 'My Home in 3D', icon: Icon.home, run: () => setHomeOpen(true) },
                  { label: 'Ecology · eco choices', icon: Icon.spark, run: () => openEco() },
                  { label: 'Mood board & proposal', icon: Icon.grid, run: openBoard },
                  { label: 'Save this room', icon: Icon.heart, run: save },
                  { label: 'Add a piece from a photo', icon: Icon.upload, run: () => setModal('upload') },
                ].filter(Boolean)}
              />
              <button onClick={() => setDrawer((d) => ({ open: !d.open, tab: 'room' }))} className="flex h-11 items-center gap-2 rounded-full bg-[#f4efe7] pl-4 pr-1.5 text-[13px] font-semibold text-black shadow-lg transition hover:bg-white">
                <Icon.bag className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">
                  Shop<span className="hidden sm:inline"> & Build</span>
                </span>
                <span className="rounded-full bg-black px-2.5 py-1 text-[11.5px] tabular-nums text-white">{items.length}</span>
              </button>
            </div>
            <BudgetMeter
              total={total}
              budget={budget}
              setBudget={setBudget}
              onReplan={() => {
                const c = cfgRef.current
                setCfg({ ...c, [c.room]: planRoomFor(c, c.room, budgetRef.current) })
                notify(`Room re-planned for ${fmt(budgetRef.current)}`)
              }}
            />
          </div>
        </div>

        <div className={`absolute bottom-4 left-1/2 w-[calc(100%-2rem)] max-w-[940px] -translate-x-1/2 transition-all duration-700 ${hud ? 'translate-y-0' : 'translate-y-8'} ${drawerOpen ? 'xl:-translate-x-[calc(50%+225px)]' : ''}`}>
          {inStudio && <Dock cfg={cfg} setRoomCfg={setRoomCfg} setRoom={setRoom} accent={accent} onUpload={() => setModal('upload')} onCatalog={() => setDrawer({ open: true, tab: 'catalog' })} onType={enterRoomType} />}
        </div>
      </div>

      <button
        onClick={() => setShowcase(false)}
        className={`${glass} fixed bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-full px-5 py-2.5 text-[12.5px] text-white transition-all duration-500 ${showcase && exitVisible ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}
      >
        Exit cinematic · <span className="text-white/50">Esc</span>
      </button>
      {showcase && (
        <div className="pointer-events-none fixed bottom-8 left-8 z-20 hidden animate-[fade_2s_ease] md:block">
          <div className="font-serif text-[clamp(28px,3vw,44px)] font-light leading-none text-white/90">{style.name}</div>
          <div className="mt-1 text-[12px] tracking-[0.2em] text-white/50">{roomTitle(cfg).toUpperCase()}</div>
        </div>
      )}

      <ShopDrawer
        open={drawerOpen}
        tab={drawer.tab}
        setTab={(t) => setDrawer((d) => ({ ...d, tab: t }))}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
        items={items}
        total={total}
        highlight={highlight}
        cfg={cfg}
        budget={budget}
        onBundle={() => setModal('bundle')}
        onBook={openBooking}
        onTier={setTier}
        onRemoveExtra={removeExtra}
        onAdd={(p) => (replaceTarget?.via === 'catalog' ? replaceWith(replaceTarget.item, p) : addFromCatalog(p))}
        canAdd={inStudio}
        onUpload={() => setModal('upload')}
        onArrange={inStudio ? arrangeWithLouis : null}
      />

      <WhiteGloveModal
        open={modal === 'glove'}
        onClose={() => setModal(null)}
        ctaLabel={inStudio ? 'Book for this room' : 'Design a room first'}
        onCta={() => {
          if (inStudio) openBooking()
          else {
            setModal(null)
            go('style')
          }
        }}
      />
      <DesignBoard open={modal === 'board'} onClose={() => setModal(null)} items={items} cfg={cfg} style={style} budget={budget} total={total} snapshot={snapshot} notify={notify} />
      <BundleModal open={modal === 'bundle'} onClose={() => setModal(null)} items={items} total={total} notify={notify} />
      <ConciergeModal open={modal === 'book'} onClose={() => setModal(null)} cfg={cfg} items={items} placements={placements} snapshot={snapshot} accent={accent} />
      <PaletteModal
        open={modal === 'palette'}
        onClose={() => setModal(null)}
        initial={cfg.palette || STYLE_BY_ID.custom.stops}
        ctaLabel={stage === 'style' ? 'Design with this palette' : 'Apply to my room'}
        onApply={applyPalette}
      />
      {ai && (
        <ShopAssistant
          open={aiOpen}
          onClose={() => {
            setAiOpen(false)
            setReplaceTarget(null)
          }}
          ai={ai}
          cfg={cfg}
          budget={budget}
          items={items}
          total={total}
          onDrop={aiDrop}
          accent={accent}
          replacing={replaceTarget?.via === 'ai' ? replaceTarget : null}
          onReplace={(id) => {
            const p = PRODUCT_INDEX[id]
            if (p && replaceTarget) replaceWith(replaceTarget.item, p)
            setAiOpen(false)
          }}
        />
      )}
      {inStudio && !showcase && (
        <ItemCard
          item={card ? items.find((p) => p.id === card) : null}
          cfg={cfg}
          budget={budget}
          style={style}
          accent={accent}
          ai={ai}
          onClose={() => {
            setCard(null)
            setHighlight(null)
          }}
          onDelete={(p) => deleteItem(p)}
          onReplace={replaceWith}
          onAskAI={(p, why) => {
            setReplaceTarget({ item: p, why, via: 'ai', nonce: Date.now() })
            setAiOpen(true)
          }}
          onBrowse={(p) => {
            setReplaceTarget({ item: p, via: 'catalog' })
            setCard(null)
            setDrawer({ open: true, tab: 'catalog' })
            notify(`Pick any piece to replace the ${p.name}`)
          }}
        />
      )}
      {inStudio && !showcase && !!cfg[cfg.room].hidden?.length && (
        <button onClick={restoreHidden} className={`${glass} fixed left-4 top-[170px] z-30 rounded-full px-3.5 py-2 text-[11.5px] text-white/70 hover:text-white md:left-6 ${card ? 'hidden' : ''}`}>
          Restore {cfg[cfg.room].hidden.length} removed piece{cfg[cfg.room].hidden.length > 1 ? 's' : ''}
        </button>
      )}
      <UploadModal open={modal === 'upload'} onClose={() => setModal(null)} onPlace={placeUpload} accent={accent} z={homeOpen ? 'z-[75]' : undefined} />
      {eco && (
        <Suspense fallback={<div className="fixed inset-0 z-[80] grid place-items-center bg-[#0b0a09] text-[13px] text-white/50">Opening Ecology…</div>}>
          <EcologySection
            key={eco.key}
            initialSlug={eco.slug}
            ecoCount={ecoCount}
            onClose={closeEco}
            onEcoStudio={() => {
              closeEco()
              setCatalogMode('eco')
              setDrawer({ open: true, tab: 'catalog' })
            }}
          />
        </Suspense>
      )}
      <HomeStudio
        open={homeOpen}
        onClose={() => setHomeOpen(false)}
        ai={ai}
        style={style}
        budget={budget}
        uploads={uploads}
        accent={accent}
        notify={notify}
        onUpload={() => setModal('upload')}
        onWallColour={(c) => mutate((x) => ({ ...x, wallColor: c }))}
        studioWall={cfg.wallColor || style.scene.wall}
        pickedWall={cfg.wallColor}
        designed={designedRooms}
        onDesignRoom={(room) => {
          setHomeOpen(false)
          enterStudio(room)
        }}
      />
      <BudgetAlert
        alert={alert}
        budget={budget}
        onRevert={() => {
          if (alert.prev) setCfg(alert.prev)
          setAlert(null)
          notify(alert.roomOpen ? 'Cancelled · back to your previous room' : 'Cancelled · you are back within budget')
        }}
        onContinue={() => {
          setBudget(ceilInr(alert.total))
          setAlert(null)
          if (alert.roomOpen) return enterRoomType(alert.roomOpen) // the room is designed again for the new budget
          notify(`Budget raised to ${fmt(ceilInr(alert.total))}`)
        }}
        onSetBudget={(usd) => {
          setBudget(usd)
          setAlert(null)
          if (alert.roomOpen) return enterRoomType(alert.roomOpen)
          if (usd >= alert.total) notify(`Budget set to ${fmt(usd)} · your room fits`)
          else if (alert.prev) {
            // still too little for this change: it is undone, so the room stays within the new budget
            setCfg(alert.prev)
            notify(`Budget set to ${fmt(usd)} · that change didn't fit, so Louis took it back out`)
          } else notify(`Budget set to ${fmt(usd)}`)
        }}
      />
      <Toast message={toast} />
      <HomeMatch
        open={!!homeMatch}
        start={homeMatch || 'capture'}
        startHex={homeMatch === 'wish' ? cfg.wallColor || style.scene.wall : null}
        onClose={() => setHomeMatch(null)}
        onDesign={(r) => {
          setHomeMatch(null)
          const next = { ...cfgRef.current, wallColor: r.wallColor, led: r.led || undefined }
          if (r.keepStyle) { setCfg(next); notify(r.led ? 'Your lighting is on' : 'Lighting updated'); return }
          go('room', () => setCfg({ ...next, style: r.style || next.style }))
        }}
      />
      <LouisAtelier
        open={louisOpen}
        onClose={() => setLouisOpen(false)}
        onCompose={composeLouis}
        products={FIND_PRODUCTS}
        room={cfg.room}
        roomName={roomTitle(cfg)}
        roomNameOf={louisRoomName}
        style={cfg.style}
        styleName={style.name}
        budget={budget}
        totalFor={louisTotalFor}
        ownedFor={louisOwnedFor}
        siteBrief={siteBrief}
        onFind={(said) => {
          setLouisOpen(false)
          openShopper(said)
        }}
      />
      <LouisConcierge
        open={findOpen}
        onClose={closeFind}
        products={GLOBAL_PRODUCT_CATALOG}
        ai={ai}
        siteAsk={siteFind}
        seed={findSeed}
        profile={shopperProfile}
        onPlace={placeFromLouis}
        canPlace={(p) => !!(p.cat3d || p.template?.cat3d || (p.room && p.room === cfg.room && ACTIVATE[cfg.room]?.[p.slot]))}
      />
      {louisRun && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-[60] w-[min(92vw,460px)] -translate-x-1/2" style={{ animation: 'fade .5s ease' }}>
          <div className="border px-5 py-4 backdrop-blur-xl" style={{ background: 'rgba(11,11,12,.82)', borderColor: 'rgba(239,232,220,.1)', color: '#efe8dc' }}>
            <div className="flex items-baseline justify-between">
              <span className="text-[10.5px] uppercase tracking-[0.3em] text-[#c8a96a]">Louis is arranging</span>
              <span className="font-serif text-[13px] italic text-white/45">{louisRun.i} / {louisRun.n}</span>
            </div>
            <div className="mt-2 font-serif text-[19px] leading-tight">{louisRun.label}</div>
            <div className="mt-0.5 text-[12px] text-white/45">{louisRun.why}</div>
            <div className="mt-3 h-px w-full bg-white/10">
              <div className="h-px bg-[#c8a96a] transition-all duration-700" style={{ width: `${(louisRun.i / louisRun.n) * 100}%` }} />
            </div>
          </div>
        </div>
      )}
      {louisDone && (
        <div className="fixed bottom-[168px] left-4 z-[60] w-[min(92vw,420px)] md:left-6" style={{ animation: 'fade .7s ease' }}>
          <div className="border px-6 py-5 backdrop-blur-xl" style={{ background: 'rgba(11,11,12,.9)', borderColor: 'rgba(239,232,220,.12)', color: '#efe8dc' }}>
            <div className="flex items-center gap-3">
              <span className="grid h-8 w-8 place-items-center rounded-full border border-[#c8a96a]/60 font-serif text-[16px] italic">L</span>
              <span className="text-[10.5px] uppercase tracking-[0.3em] text-[#c8a96a]">Your room is ready</span>
            </div>
            <p className="mt-3 font-serif text-[19px] leading-snug">{louisDone.summary}</p>
            <p className="mt-2 text-[12.5px] text-white/50">{louisDone.count} pieces placed. Every one fits this room's budget.</p>
            {louisDone.notes.length > 0 && (
              <ul className="mt-3 max-h-36 space-y-1.5 overflow-y-auto border-l border-[#c8a96a] pl-3 text-[12px] leading-relaxed text-white/55">
                {louisDone.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button onClick={() => { setDrawer({ open: true, tab: 'room' }); setLouisDone(null) }} className="bg-[#efe8dc] px-5 py-2.5 text-[10.5px] font-medium uppercase tracking-[0.28em] text-black">View the pieces</button>
              <button onClick={() => { setCfg(louisDone.before); setLouisDone(null); notify('Louis put your room back as it was.') }} className="text-[10.5px] uppercase tracking-[0.28em] text-white/55 hover:text-white">Undo</button>
              <button onClick={() => setLouisDone(null)} className="ml-auto text-[10.5px] uppercase tracking-[0.28em] text-white/40 hover:text-white">Close</button>
            </div>
          </div>
        </div>
      )}
      <CurtainWipe wipe={wipe} />
      {gate && (
        <AtelierEntrance
          member={member}
          needsAge={needsAge}
          slide={slide}
          setSlide={setSlide}
          ready={ready}
          onMember={setMember}
          onDone={(m) => {
            setMember(m)
            setEntered(true)
            if (stageRef.current !== 'hero') setStage('hero')
          }}
        />
      )}

      <div className={`pointer-events-none fixed inset-0 z-[80] grid place-items-center bg-[#0a0908] transition-opacity duration-1000 ${ready ? 'opacity-0' : 'opacity-100'}`}>
        <div className="text-center">
          <div className="font-serif text-[30px] tracking-[0.3em] text-white/85">ÉTUDE</div>
          <div className="mx-auto mt-4 h-px w-28 overflow-hidden bg-white/10">
            <div className="h-full w-1/3 animate-[sweep_1.4s_ease-in-out_infinite] bg-white/60" />
          </div>
        </div>
      </div>
    </div>
  )
}


// Pure helpers the regression tests check (tests/*.test.js). Not used by the UI through these names.
export { planRoom as planRoomForBudget, activeSlots, activeProducts, sumPrice, sliderToInr, budgetToSlider, BUDGET_MIN_INR, BUDGET_MAX_INR, FIND_PRODUCTS }
