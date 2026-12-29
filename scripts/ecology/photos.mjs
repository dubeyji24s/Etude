#!/usr/bin/env node
/*
 * Ecology page photos (owner, Dec 20 2026): a few AI product photos for the most-searched Ecology items, made with
 * Pollinations.ai's FREE community FLUX model through gen.pollinations.ai (keyed = no watermark).
 *   POLLINATIONS_TOKEN=... node scripts/ecology/photos.mjs [slug ...] [--force]
 * Spending guard: reads the Pollen balance before starting and after every photo, and STOPS if it ever goes down.
 * Output: src/ecology/photos/<slug>.webp (shrunk to 640 px by scripts/ecology/shrink-photo.py), bundled by Vite.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const OUT = path.join(ROOT, 'src/ecology/photos')
const token = process.env.POLLINATIONS_TOKEN
if (!token) { console.error('Needs POLLINATIONS_TOKEN (keyed = no watermark). Refusing to use the watermarked anonymous tier.'); process.exit(1) }
// The old zero-price community model is gone (Dec 20 2026). Z-Image Turbo costs 0.004 pollen/photo, paid from the FREE daily
// allowance only: the guard stops if PAID credit changes at all, or if more than MAX_FREE_SPEND free pollen is used.
const FREE_MODEL = (process.argv.find((a) => a.startsWith('--model=')) || '').slice(8) || 'tongyi-mai/z-image-turbo'
// the free daily allowance is 0.25 pollen: one run uses at most 0.24 of it (≈ 60 photos), the rest come the next days
const MAX_FREE_SPEND = 0.24
const PRICE = 0.004 // free pollen per photo

// Hand-written, material-accurate descriptions (what the real product looks like), one per item.
export const PHOTOS = {
  // first in line (owner's screenshot, Dec 25 2026)
  'wooden-cutlery': 'a small pile of plain light birch wood disposable spoons, forks and knives, flat smooth unvarnished wood with fine grain',
  'laundry-detergent-sheets': 'a stack of thin flat white rectangular laundry detergent sheets like thin paper strips, a few fanned out, next to a small plain kraft paper box',
  'bamboo-toothbrush': 'two plain natural bamboo toothbrushes with light tan bamboo handles showing fine wood grain and soft white bristles, lying side by side',
  'stainless-steel-straw': 'four brushed stainless steel drinking straws, two straight and two bent, with a small thin straw cleaning brush, lying beside a clear glass of lemon water',
  'copper-bottle': 'a smooth polished pure copper water bottle with a copper screw cap, warm reddish copper metal, standing upright beside a small copper tumbler',
  'clay-water-pot-matka': 'a traditional Indian unglazed red-brown terracotta clay water pot (matka) with a round belly and short neck, covered with a clay lid, standing on a small clay ring stand',
  'jute-rug': 'a round hand-braided natural golden-beige jute rug with a coiled braided pattern, lying flat on a pale wooden floor, seen from above at an angle',
  'beeswax-food-wrap': 'three folded beeswax food wraps made of cotton fabric with simple printed patterns and a slightly waxy sheen, one wrapped around half a lemon, one covering a ceramic bowl',
  'areca-palm-leaf-plates': 'a stack of round natural areca palm leaf plates with light brown and cream wavy natural leaf texture, one plate in front holding a little rice and curry',
  'canvas-tote': 'a plain natural off-white cotton canvas tote bag with two long canvas handles, standing upright and slightly filled, blank fabric with no print',
  'organic-cotton-tshirt': 'a plain crew neck organic cotton t-shirt in natural undyed off-white, neatly folded, soft knit cotton texture, with no print and no label visible',
  'coir-doormat': 'a rectangular brown coconut coir doormat with stiff natural bristly coir fibres, plain with no words, lying on stone tiles in front of a wooden door',
  'bamboo-cutting-board': 'a rectangular laminated bamboo cutting board with visible pale bamboo strips and a juice groove, with a few sliced cucumbers and a knife on it',
  'terracotta-planter': 'an unglazed orange-brown terracotta flower pot with a rim, holding a small green leafy plant, standing on a matching terracotta saucer',
  'loofah-sponge': 'two natural dried loofah luffa sponges, one whole and one cut in half showing the fibrous cream-coloured mesh inside',
  'cast-iron-pan': 'a heavy black seasoned cast iron kadhai wok with two loop handles and a matte black cast iron skillet beside it',
  'wooden-puzzle': 'a natural wooden jigsaw puzzle with plain light wood pieces, partly assembled on a table, loose wooden pieces around it, simple painted animal picture',
  'seed-paper-pencil': 'a few plantable recycled-paper pencils with tiny clear seed capsules on their ends instead of erasers, lying next to a small pot of soil with a green sprout',
}

const prompt = (d) => [
  `Realistic product photograph of ${d}`,
  'warm natural window daylight, soft shadows, clean warm neutral linen backdrop, calm earthy eco lifestyle catalog style',
  'photorealistic, true-to-life materials and colours, sharp focus, 50mm lens',
  'no people, no hands, no text, no words, no letters, no logos, no labels, no brand names, no watermark',
].join(', ')
const seedFor = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 100000

async function balance() {
  const r = await fetch('https://gen.pollinations.ai/account/balance', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`balance check failed (HTTP ${r.status})`)
  // accountBalance.paid = real money (must stay 0); balance = what is left of this key's own budget (not money)
  const j = await r.json(); return { total: Number(j.accountBalance?.total ?? 0), paid: Number(j.accountBalance?.paid ?? 0), key: Number(j.balance ?? 0) }
}
async function image(slug, seed) {
  const url = `https://gen.pollinations.ai/image/${encodeURIComponent(prompt(PHOTOS[slug]))}?${new URLSearchParams({ model: FREE_MODEL, width: '896', height: '768', seed: String(seed) })}`
  for (let a = 1; a <= 3; a++) {
    try {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(180000) })
      if (r.ok && (r.headers.get('content-type') || '').startsWith('image/')) return Buffer.from(await r.arrayBuffer())
      const body = await r.text().catch(() => '')
      // the key's own spending limit is 0: only the owner can raise it (enter.pollinations.ai → the key → budget). Stop now.
      if (r.status === 402 && /KEY_BUDGET_EXHAUSTED/.test(body)) { console.log('STOPPED: the Pollinations key budget is 0 — the owner must raise it (free daily pollen only). Nothing was spent.'); process.exit(3) }
      // today's free allowance is used up: every other photo would be refused too, so stop instead of retrying for an hour
      if (r.status === 402 && /balance/i.test(body)) { console.log("STOPPED: today's free Pollinations allowance is used up. The rest are made on the next days. Nothing was spent."); process.exit(0) }
      console.warn(`  attempt ${a}: HTTP ${r.status} ${body.slice(0, 140)}`)
    } catch (e) { console.warn(`  attempt ${a}: ${e.cause?.code || e.message}`) }
    await new Promise((res) => setTimeout(res, a * 10000))
  }
  return null
}

const args = process.argv.slice(2)
const force = args.includes('--force')
const seedArg = Number((args.find((a) => a.startsWith('--seed=')) || '').slice(7)) || 0
const only = args.filter((a) => !a.startsWith('--'))
// EVERY Ecology item gets a photo (owner, Dec 25 2026): hand-written descriptions first, the rest described from the item's
// own name, materials and parts (what it is made of is what it looks like)
const DATA = path.join(ROOT, 'src/ecology/data/items')
for (const f of fs.readdirSync(DATA).filter((x) => x.endsWith('.json'))) {
  for (const it of JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))) {
    if (PHOTOS[it.slug] || it.verification_status === 'quarantined') continue
    const parts = (it.components || []).map((c) => `${c.name.toLowerCase()} of ${c.material}`).join(', ')
    PHOTOS[it.slug] = `${it.name.toLowerCase()}, made of ${(it.materials || []).join(', ')}${parts ? ` (${parts})` : ''}, a plain unbranded everyday product shown clearly on its own`
  }
}
const todo = Object.keys(PHOTOS).filter((s) => (!only.length || only.includes(s)) && (force || !fs.existsSync(path.join(OUT, `${s}.webp`))))
fs.mkdirSync(OUT, { recursive: true })
const start = await balance()
console.log(`${todo.length} photo(s), model ${FREE_MODEL}. Pollen at start: free+paid ${start.total}, paid ${start.paid}`)
let ok = 0
let left = start.total
for (const s of todo) {
  // today's free pollen is used up: every further photo would only be refused (and retried for a minute each)
  if (left < PRICE) { console.log(`STOPPED: today's free pollen is used up (${left} left, a photo needs ${PRICE}). The rest is made after the daily refill.`); break }
  const t0 = Date.now()
  const img = await image(s, seedFor(s) + seedArg)
  if (img) {
    const raw = path.join(OUT, `${s}.raw`); fs.writeFileSync(raw, img)
    execFileSync('python3', [path.join(ROOT, 'scripts/ecology/shrink-photo.py'), raw, path.join(OUT, `${s}.webp`)])
    fs.unlinkSync(raw); ok++
    console.log(`  ✓ ${s} (${Math.round(fs.statSync(path.join(OUT, `${s}.webp`)).size / 1024)} KB)`)
  } else console.log(`  ✗ ${s}`)
  const now = await balance(); left = now.total
  if (now.paid !== start.paid || start.total - now.total > MAX_FREE_SPEND) { console.log(`STOPPED: paid ${start.paid}→${now.paid}, total ${start.total}→${now.total}. Nothing more will be generated.`); break }
  await new Promise((r) => setTimeout(r, Math.max(0, 9000 - (Date.now() - t0)))) // free model: 8 per minute
}
const end = await balance(); console.log(`Done: ${ok}/${todo.length}. Pollen used ${(start.total - end.total).toFixed(4)} (free); paid ${start.paid}→${end.paid}.`)
