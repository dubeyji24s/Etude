/*
 * The Amazon shelf, loaded once for the whole app (owner, Dec 11, 2026: "it has to take you to the exact product, not a search").
 * Every live amazon.in listing from the monthly Google research. Site: members' endpoint; preview: a build-time copy.
 * exactFor(piece) = that piece's closest real listing (amazon.in/dp/ASIN) or null — never an Amazon search page.
 */
import { setAffiliateTag } from './affiliate.js'
import { exactMatch, closestOfKind, closestByWhat, prepShelf, colorOfListing } from './louisConcierge.js'

let ready = null
let loading = null
const memo = new Map()
const listeners = new Set()

export const shelfNow = () => ready

/** Loads the shelf (retries next time when the member is not signed in yet). */
export function loadShelf() {
  if (ready) return Promise.resolve(ready)
  if (loading) return loading
  const get = import.meta.env.VITE_ARTIFACT
    ? import('./data/louis-shelf.json').then((m) => m.default || m)
    : fetch('/api/louis/shelf', { credentials: 'same-origin', headers: { 'X-Requested-With': 'Etude' } }).then((r) => (r.ok ? r.json() : null))
  loading = get
    .then((d) => {
      loading = null
      if (!d?.items?.length) return null
      setAffiliateTag(d.tag)
      ready = prepShelf(d)
      memo.clear()
      near.clear()
      for (const f of listeners) f(ready)
      return ready
    })
    .catch(() => {
      loading = null
      return null
    })
  return loading
}

export const onShelf = (f) => {
  listeners.add(f)
  return () => listeners.delete(f)
}

/** The exact Amazon listing for a piece (by its name / search words), or null. */
export function exactFor(p) {
  if (!ready || !p) return null
  const key = `${p.cat3d || ''}|${p.q || p.name || ''}|${p.want || ''}`
  if (memo.has(key)) return memo.get(key)
  const m = exactMatch(p, ready)
  memo.set(key, m)
  return m
}

/** The colour the piece's exact Amazon listing names in its title (hex for the 3D model), or null when it names none. */
export function listingColorOf(p) {
  const m = exactFor(p)
  return m ? colorOfListing(m.name, m.brand)?.hex || null : null
}

const near = new Map()
/**
 * The amazon.in listing a piece's button opens: its exact twin ({ exact: true }), else the closest real listing of the same kind
 * ({ exact: false }, shown as "Closest on Amazon.in"), else null (nothing of that kind on amazon.in yet: no button, said honestly).
 */
export function amazonPick(p) {
  if (!ready || !p) return null
  const m = exactFor(p)
  // "exact" only when it really is that product: the same brand (when the piece names a real one) and the same size in inches;
  // otherwise it is shown honestly as the closest listing (owner, Dec 22 2026 — for every piece, everywhere)
  if (m) return { x: m, url: m.amazonAffiliateUrl, title: m.name, exact: sameProduct(p, m) }
  const key = `${p.cat3d || ''}|${p.q || p.name || ''}|${p.want || ''}`
  if (!near.has(key)) near.set(key, closestOfKind(p, ready) || closestByWhat(p, ready))
  const c = near.get(key)
  return c ? { x: c, url: c.amazonAffiliateUrl, title: c.name, exact: false } : null
}

const HOUSE = /étude|etude|atelier|commons|everyday|lumen|maison|edit\b/i
const inchOf = (t) => Number((String(t || '').match(/(\d{2,3})\s*(?:"|”|inch)/) || [])[1] || 0)
/** Is listing m really this piece (same real brand + model line)? */
export function sameProduct(p, m) {
  // a real amazon.in listing itself (Louis's picks) is that product. (A /dp/ link stored on a catalogue piece proves nothing: the
  // app saves its matched listing there at start — that is what made a mushroom-lamp card say "Amazon" for a wire lamp.)
  if (p.amazon || p.amazonExact) return true
  const a = inchOf(p.name), b = inchOf(m.name)
  if (a && b && Math.abs(a - b) > 2) return false
  // another version of the same product is not that product ("PS5 Pro" is not a "PS5 Slim")
  for (const w of ['pro', 'slim', 'max', 'ultra', 'mini', 'lite', 'plus', 'digital']) if (new RegExp(`\\b${w}\\b`, 'i').test(p.name || '') && !new RegExp(`\\b${w}\\b`, 'i').test(m.name || '')) return false
  // "exact" only when the listing is the same real brand. Étude's own designs (Nordhaus, Lumière Maison, Hearth & Loom…) and
  // unbranded pieces are never sold under that name, so their button always says "Closest" (owner, Dec 25 2026: a mushroom-lamp
  // card said "Amazon" but opened a black wire lamp)
  const brand = String(p.brand || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  if (!brand || HOUSE.test(brand)) return false
  const first = brand.split(/[\s&,]+/).filter((w) => w.length > 1)[0]
  const title = String(m.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const has = (w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, '')}([^a-z0-9]|$)`).test(title)
  if (!first || !has(first)) return false
  // and the same model line: a word of the piece's own name (not its brand, not a generic word) is in the listing ("XPS" ≠ "Inspiron")
  const name = String(p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const model = (name.match(/[a-z0-9]+/g) || []).filter((w) => w.length > 1 && w !== first && !GENERIC.test(w) && !/^\d+$/.test(w))
  return model.some(has)
}
const GENERIC = /^(the|and|with|for|tv|smart|led|oled|qled|4k|8k|uhd|hd|laptop|gaming|inch|in|pro|max|plus|new|set|pair|of|black|white|grey|gray|silver|wireless|bluetooth|speaker|headphones|monitor|display|google|android|series|edition)$/
