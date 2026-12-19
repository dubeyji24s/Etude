// npm run ecology:research — looks for eco materials and products we don't have yet, in FREE public sources
// (Wikipedia's category API — no key, no cost). New finds go to src/ecology/data/candidates.json as
// "pending_review". They are NEVER shown on the site; a person reviews the pull request and writes the real record.
import { join } from 'node:path'
import { readJSON, writeJSON, DATA, today, logRun, itemFiles } from './lib.mjs'
import { fold } from '../../src/ecology/search.ts'

const API = 'https://en.wikipedia.org/w/api.php'
const UA = 'EtudeEcologyResearch/1.0 (+https://nexaedits.com/ecology)'
const CATEGORIES = [
  'Category:Biodegradable materials',
  'Category:Biodegradable plastics',
  'Category:Bioplastics',
  'Category:Natural fibres',
  'Category:Plant fibres',
  'Category:Sustainable products',
  'Category:Packaging materials',
  'Category:Composting',
  'Category:Soil improvers',
  'Category:Fungi and humans',
]
const GUESS = [
  [/fib(re|er)|cotton|linen|hemp|wool|silk|jute|yarn|cloth|textile|lyocell|viscose|rayon/i, 'apparel'],
  [/plastic|polymer|poly|pla\b|pha\b|starch|packag|film|foam|cellulose/i, 'foodservice_packaging'],
  [/bamboo/i, 'bamboo'],
  [/compost|soil|mulch|biochar|peat|manure|fertili/i, 'garden'],
  [/paper|ink|pencil|pen\b/i, 'stationery'],
  [/wood|timber|cork|rattan|cane|seagrass|clay|ceramic|terracotta/i, 'home_decor'],
]
const MAX_NEW = 25

const known = new Set()
for (const f of itemFiles()) for (const it of readJSON(f)) for (const t of [it.name, ...(it.aliases || []), ...(it.materials || [])]) known.add(fold(t))
const candFile = join(DATA, 'candidates.json')
const candidates = readJSON(candFile)
for (const c of candidates) known.add(fold(c.term))

const errors = []
let found = 0
const added = []
for (const cat of CATEGORIES) {
  if (added.length >= MAX_NEW) break
  const url = `${API}?action=query&list=categorymembers&cmtitle=${encodeURIComponent(cat)}&cmtype=page&cmlimit=100&format=json&origin=*`
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const j = await r.json()
    for (const m of j?.query?.categorymembers || []) {
      found++
      const term = m.title.replace(/\s*\(.*?\)\s*$/, '')
      const k = fold(term)
      if (!k || known.has(k) || /^list of|^outline of|^index of/i.test(term)) continue
      known.add(k)
      const guess = GUESS.find(([re]) => re.test(`${term} ${cat}`))
      added.push({
        term,
        found_in: `Wikipedia — ${cat}`,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(m.title.replace(/ /g, '_'))}`,
        snippet: '',
        suggested_category: guess ? guess[1] : null,
        confidence_score: 0.3,
        status: 'pending_review',
        found: today(),
      })
      if (added.length >= MAX_NEW) break
    }
  } catch (e) {
    errors.push(`${cat}: ${e.message}`)
  }
}
if (added.length) writeJSON(candFile, [...candidates, ...added])
logRun({ kind: 'research', source: 'Wikipedia category API (free, no key)', candidates_found: found, candidates_added_for_review: added.length, errors, notes: added.length ? `New for review: ${added.map((a) => a.term).join(', ')}` : 'Nothing new.' })
console.log(`Research: looked at ${found} pages, ${added.length} new candidate(s) for review.${errors.length ? `\nErrors: ${errors.join('; ')}` : ''}`)
