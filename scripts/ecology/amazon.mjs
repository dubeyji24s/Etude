#!/usr/bin/env node
/*
 * Builds src/ecology/data/amazon.json: for every Ecology item, up to 3 REAL amazon.in listings (exact /dp/ASIN) from the
 * monthly research shelf (src/data/louis-shelf.json). Never a search link, never an invented ASIN.
 *   node scripts/ecology/amazon.mjs [path/to/shelf.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import { SPECS, AVOID, SEE_ALSO, GLOBAL_NOT, NEAREST } from './amazon-specs.mjs'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const shelfPath = process.argv[2] || path.join(ROOT, 'src/data/louis-shelf.json')
const shelf = JSON.parse(fs.readFileSync(shelfPath, 'utf8'))
const itemsDir = path.join(ROOT, 'src/ecology/data/items')
const items = fs.readdirSync(itemsDir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(itemsDir, f), 'utf8')))

const fold = (s) => ` ${String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `
const term = (t) => {
  t = t.trim().toLowerCase()
  if (!t) return null
  const parts = t.split('+').map((w) => {
    const pre = w.endsWith('*')
    const body = fold(w.replace(/\*$/, '')).trim()
    return pre ? (s) => s.includes(` ${body}`) : (s) => s.includes(` ${body} `)
  })
  return (s) => parts.every((f) => f(s))
}
const group = (g) => (g || '').split(',').map(term).filter(Boolean)
const anyOf = (fs, s) => !fs.length || fs.some((f) => f(s))
const globalNot = group(GLOBAL_NOT)

export function matcher(spec) {
  const [a, b, not, c] = spec.split('|')
  const A = group(a), B = group(b), N = group(not), C = group(c)
  return (title) => {
    const s = fold(title)
    return A.length > 0 && anyOf(A, s) && anyOf(B, s) && anyOf(C, s) && !N.some((f) => f(s)) && !globalNot.some((f) => f(s))
  }
}

const ASIN = /^B0[A-Z0-9]{8}$/
// Hand-checked listings found by researching amazon.in itself (see amazon-research.json). An empty list there means
// "researched, no honest match" and the item shows a plain "not on Amazon.in yet" line.
const research = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/ecology/amazon-research.json'), 'utf8'))
const rows = shelf.items.filter((r) => ASIN.test(r[1]))
const out = {}
const missing = []
for (const [k, v] of Object.entries({ ...AVOID, ...SEE_ALSO })) if (!items.some((i) => i.slug === v)) throw new Error(`${k} points to unknown ${v}`)
for (const it of items) {
  if (AVOID[it.slug] || SEE_ALSO[it.slug]) continue
  const spec = SPECS[it.slug]
  const ok = spec ? matcher(spec) : () => false
  const seen = new Set()
  const asins = new Set()
  const res = (research[it.slug] || []).filter((r) => ASIN.test(r[1]))
  const hits = [...rows
    .filter((r) => ok(r[0]))
    .sort((x, y) => (y[3] || 0) - (x[3] || 0))
    .filter((r) => { const k = fold(r[0]).slice(0, 28); if (seen.has(k)) return false; seen.add(k); return true })
    .slice(0, 3)
    .map((r) => [r[0], r[1]]), ...res]
    .filter((r) => { if (asins.has(r[1])) return false; asins.add(r[1]); return true })
    .slice(0, 3)
  if (hits.length) out[it.slug] = hits
  else missing.push(it.slug)
}
const file = path.join(ROOT, 'src/ecology/data/amazon.json')
fs.writeFileSync(file, JSON.stringify({ at: shelf.at || null, host: 'www.amazon.in', avoid: AVOID, see_also: SEE_ALSO, nearest: Object.fromEntries(missing.filter((s) => NEAREST[s] && out[NEAREST[s]]).map((s) => [s, NEAREST[s]])), items: out }, null, 0) + '\n')
const linked = Object.keys(out).length
console.log(`Amazon links: ${linked} items have real amazon.in listings; ${Object.keys(AVOID).length} 'avoid' items point to the better choice; ${Object.keys(SEE_ALSO).length} point to the everyday product; ${missing.length} with no honest listing found yet.`)
if (process.env.VERBOSE) {
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(34), '→', v.map((r) => r[0].slice(0, 60)).join('  ||  '))
  console.log('\nMISSING:', missing.join(', '))
}
