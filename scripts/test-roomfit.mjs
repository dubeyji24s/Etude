/*
 * npm run test:roomfit — every room type (and every plain room) opened at ₹1L, ₹1.5L, ₹3L, ₹7.5L and ₹15L, in two styles.
 * Owner, Dec 12: cheaper versions (a sofa for theatre recliners, a 55" TV for a cinema screen, value decor) come before leaving
 * anything out, and bigger budgets get better versions; no stand-in may be a TV stand, futon, outdoor or kids' piece.
 * Owner, Dec 12 (2nd): seats are the last thing to go — never fewer than designed (up to 3; a home cinema at least 3) and never
 * while decor, speakers or artwork are still in the room; cheaper (lounge) seats instead.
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
    const SEAT = new Set(['sofa', 'chair', 'recliner', 'club', 'wing', 'chaise', 'ottoman', 'bench', 'beanbag', 'bed', 'gaming', 'rocker', 'egg', 'barstool', 'stool', 'pouf', 'banquette', 'wishbone', 'windsor', 'dining', 'slipper', 'barrel', 'swivel', 'lounge', 'papasan', 'shell', 'office', 'cane', 'sling'])
    const out = []
    const rooms = [...ROOM_TYPES, ...['bedroom', 'living', 'kitchen', 'office', 'kids', 'patio', 'balcony'].map((b) => ({ id: b, base: b, extras: [] }))]
    for (const t of rooms)
      for (const inr of [100000, 150000, 300000, 750000, 1500000])
        for (const st of ['obsidian', 'organic']) {
          const budget = inr / 88
          const f = t.extras.length ? window.__fitRoomType(t.id, st, budget) : window.__fitBase(t.base, st, budget)
          const names = new Set(f.pieces.map((p) => p.x.name))
          // essentials: the room's first piece, and its seats — never fewer than designed, up to 3 (owner: "at least 3 chairs")
          const missing = [t.extras[0]].filter(Boolean).map((x) => x.name).filter((n) => !names.has(n))
          if (t.extras.some((x) => SEAT.has(x.cat3d)) && !(f.seats >= f.minSeats && f.minSeats >= 1)) missing.push(`seats ${f.seats}/${f.minSeats}`)
          if (t.id === 'home-cinema' && f.seats < 3) missing.push(`cinema seats ${f.seats} < 3`)
          // independent count (not the app's own): each seat kept holds at least 1 person, a pair / set of 2 / loveseat 2
          const people = f.pieces.filter((p) => SEAT.has(p.x.cat3d) || SEAT.has(p.p.shape)).reduce((n, p) => n + (/\(pair\)|row of 2|set of 2|loveseat/i.test(p.sub ? p.p.name : p.x.name) || /^(banquette|bench)$/.test(p.x.cat3d) ? 2 : 1), 0)
          const designed = t.extras.filter((x) => SEAT.has(x.cat3d)).length
          if (people < Math.min(3, designed)) missing.push(`only ${people} people seated (designed ${designed} seats)`)
          // a seat is never left out while an accessory (decor, speakers, artwork) is still in the room
          const ACC = /^(rug|wallart|plant|lantern|tablelamp|minifridge|basket|curtain|speaker|soundbar|lamp|mirror|wallmirror|vase|candle|books|cabinet)$/
          const seatGone = f.dropped.some((n) => t.extras.find((x) => x.name === n && SEAT.has(x.cat3d)))
          const accLeft = f.pieces.filter((p, k) => k > 0 && ACC.test(p.x.cat3d)).map((p) => p.x.name)
          if (seatGone && accLeft.length && !names.has(f.dropped.find((n) => t.extras.find((x) => x.name === n && SEAT.has(x.cat3d))))) missing.push(`seat left out while keeping ${accLeft[0]}`)
          const within = f.total <= budget + 0.01
          const junk = (f.pieces || []).filter((p) => p.sub && /\b(easel|floor stand|mount|futon|daybed|outdoor|nursery|kids?|toddler)\b/i.test(p.p.name)).map((p) => p.p.name)
          out.push({ id: t.id, inr, st, fits: f.fits, within, honest: f.fits === within, missing, junk, total: Math.round(f.total * 88), seats: f.seats, minSeats: f.minSeats, kept: f.pieces.length, of: t.extras.length, cheaper: (f.cheaper || []).length, better: (f.better || []).length })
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
