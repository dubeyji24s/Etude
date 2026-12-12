/*
 * npm run test:roomfit — every room type (and every plain room) opened at ₹1L, ₹1.5L, ₹3L, ₹7.5L and ₹15L, in two styles.
 * Owner, Dec 12: cheaper versions (a sofa for theatre recliners, a 55" TV for a cinema screen, value decor) come before leaving
 * anything out, and bigger budgets get better versions; no stand-in may be a TV stand, futon, outdoor or kids' piece.
 * Passes when, for each: the room's essentials are kept (its first, defining piece and its first seat), and the room is within
 * the budget OR honestly flagged "doesn't fit" (Louis then asks for a new budget). From ₹3L up every room must fit.
 * Runs the real fitRoomType inside the Vite dev server (Playwright's Chromium).
 */
import { createRequire } from 'module'
import { createServer } from 'vite'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()
let failed = 0
try {
  const page = await browser.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.goto(url)
  await page.waitForFunction(() => window.__fitRoomType && window.__fitBase, null, { timeout: 90000 })
  const rows = await page.evaluate(async () => {
    const { ROOM_TYPES } = await import('/src/roomTypes.js')
    const SEAT = new Set(['sofa', 'chair', 'recliner', 'club', 'wing', 'chaise', 'ottoman', 'bench', 'beanbag', 'bed', 'gaming', 'rocker', 'egg', 'barstool', 'stool', 'pouf'])
    const out = []
    const rooms = [...ROOM_TYPES, ...['bedroom', 'living', 'kitchen', 'office', 'kids', 'patio', 'balcony'].map((b) => ({ id: b, base: b, extras: [] }))]
    for (const t of rooms)
      for (const inr of [100000, 150000, 300000, 750000, 1500000])
        for (const st of ['obsidian', 'organic']) {
          const budget = inr / 88
          const f = t.extras.length ? window.__fitRoomType(t.id, st, budget) : window.__fitBase(t.base, st, budget)
          const names = new Set(f.pieces.map((p) => p.x.name))
          const firstSeat = t.extras.find((x) => SEAT.has(x.cat3d))
          const essentials = [t.extras[0], firstSeat].filter(Boolean).map((x) => x.name)
          const missing = essentials.filter((n) => !names.has(n))
          const within = f.total <= budget + 0.01
          const junk = (f.pieces || []).filter((p) => p.sub && /\b(easel|floor stand|mount|futon|daybed|outdoor|nursery|kids?|toddler)\b/i.test(p.p.name)).map((p) => p.p.name)
          out.push({ id: t.id, inr, st, fits: f.fits, within, honest: f.fits === within, missing, junk, total: Math.round(f.total * 88), kept: f.pieces.length, of: t.extras.length, cheaper: (f.cheaper || []).length, better: (f.better || []).length })
        }
    return out
  })
  const bad = rows.filter((r) => r.missing.length || r.junk.length || !r.honest || (r.inr >= 300000 && !r.fits))
  const flagged = rows.filter((r) => !r.fits)
  for (const r of bad) console.log('FAIL', JSON.stringify(r))
  console.log(`room fit: ${rows.length} checks, ${rows.length - bad.length} pass, ${bad.length} fail`)
  console.log(`honestly flagged "needs a bigger budget" (Louis asks): ${flagged.length} — ${[...new Set(flagged.map((r) => `${r.id} @₹${r.inr / 100000}L`))].join(', ') || 'none'}`)
  for (const inr of [100000, 150000, 300000, 750000, 1500000]) {
    const at = rows.filter((r) => r.inr === inr && r.of)
    const k = at.reduce((s, r) => s + r.kept, 0), n = at.reduce((s, r) => s + r.of, 0)
    console.log(`₹${inr / 100000}L: ${k}/${n} signature pieces kept (${Math.round((100 * k) / n)}%), value versions in ${at.filter((r) => r.cheaper).length} rooms, better versions in ${at.filter((r) => r.better).length}`)
  }
  if (errs.length) console.log('page errors', errs.slice(0, 3))
  failed = bad.length + errs.length
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
