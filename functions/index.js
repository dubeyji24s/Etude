/* =============================================================================
 * findProduct: finds the exact real product behind a piece in the app.
 *
 * Uses Google Shopping + Google Search results through Serper.dev (your key stays secret on
 * Firebase's servers, never in the page). Returns the matching listings with brand and size
 * read from the titles, sorted cheapest first, plus the exact Amazon product (ASIN) if Google
 * finds one. Only signed-in members can call it, so nobody can burn your search credits.
 *
 * Prices are returned only so the app can rank cheapest first; the app does not display them
 * (Amazon allows its prices only from its own API).
 * ========================================================================== */
import { onRequest } from 'firebase-functions/v2/https'
import { defineSecret } from 'firebase-functions/params'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

initializeApp()
const SERPER_KEY = defineSecret('SERPER_KEY')

const serper = async (endpoint, body) => {
  const r = await fetch(`https://google.serper.dev/${endpoint}`, {
    method: 'POST',
    headers: { 'X-API-KEY': SERPER_KEY.value(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ gl: 'us', hl: 'en', ...body }),
  })
  if (!r.ok) throw new Error(`search ${endpoint} failed: ${r.status}`)
  return r.json()
}
const priceValue = (p) => {
  const n = Number(String(p || '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}
const SIZE_RX = /(\d+(?:\.\d+)?\s?(?:"|in(?:ch(?:es)?)?|cm|mm|ft|feet|qt|l|liters?|oz|gal)\b(?:\s?[x×]\s?\d+(?:\.\d+)?\s?(?:"|in|cm|ft)?){0,2}|\b(?:twin|full|queen|king|cal(?:ifornia)? king)\b)/i
const brandOf = (title, known) => (known && title.toLowerCase().includes(known.toLowerCase()) ? known : title.split(/\s+/).slice(0, 1).join(' '))
const ASIN_RX = /amazon\.[a-z.]+\/(?:[^/]+\/)?(?:dp|gp\/product)\/([A-Z0-9]{10})/

export const findProduct = onRequest({ secrets: [SERPER_KEY], cors: true, region: 'us-central1', maxInstances: 5 }, async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  // members only
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer /, '')
    await getAuth().verifyIdToken(token)
  } catch {
    return res.status(401).json({ error: 'Sign in to search for exact products.' })
  }
  const name = String(req.body?.name || '').slice(0, 140)
  const brand = String(req.body?.brand || '').slice(0, 60)
  const size = String(req.body?.size || '').slice(0, 60)
  if (!name) return res.status(400).json({ error: 'name is required' })
  const q = [brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : '', name, size].filter(Boolean).join(' ')
  try {
    const [shop, web] = await Promise.all([serper('shopping', { q, num: 20 }), serper('search', { q: `${q} site:amazon.com`, num: 10 })])
    const matches = (shop.shopping || [])
      .map((x) => ({
        title: x.title,
        store: x.source,
        link: x.link,
        image: x.imageUrl,
        brand: brandOf(x.title || '', brand),
        size: (String(x.title || '').match(SIZE_RX) || [])[0] || '',
        delivery: x.delivery || '',
        sortPrice: priceValue(x.price),
      }))
      .filter((x) => x.title && x.link)
      .sort((a, b) => (a.sortPrice ?? Infinity) - (b.sortPrice ?? Infinity))
      .slice(0, 12)
    const hit = (web.organic || []).map((o) => ({ ...o, asin: (String(o.link).match(ASIN_RX) || [])[1] })).find((o) => o.asin)
    res.set('Cache-Control', 'private, max-age=3600')
    return res.json({ query: q, matches, amazon: hit ? { asin: hit.asin, title: hit.title } : null })
  } catch (e) {
    console.error(e)
    return res.status(502).json({ error: 'The product search is busy. Please try again in a minute.' })
  }
})
