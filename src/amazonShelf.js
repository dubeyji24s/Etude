/*
 * The Amazon shelf, loaded once for the whole app (owner, Dec 11, 2026: "it has to take you to the exact product, not a search").
 * Every live amazon.in listing from the monthly Google research. Site: members' endpoint; preview: a build-time copy.
 * exactFor(piece) = that piece's closest real listing (amazon.in/dp/ASIN) or null — never an Amazon search page.
 */
import { exactMatch, closestOfKind, prepShelf, colorOfListing } from './louisConcierge.js'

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
  if (m) return { x: m, url: m.amazonAffiliateUrl, title: m.name, exact: true }
  const key = `${p.cat3d || ''}|${p.q || p.name || ''}|${p.want || ''}`
  if (!near.has(key)) near.set(key, closestOfKind(p, ready))
  const c = near.get(key)
  return c ? { x: c, url: c.amazonAffiliateUrl, title: c.name, exact: false } : null
}
