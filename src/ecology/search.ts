/**
 * Instant Ecology search: typo tolerance (Damerau-Levenshtein), synonyms (tencel → lyocell, reetha → soapnut),
 * prefix-as-you-type, and component-aware filters ("plastic-free", "every part home compostable").
 * Pure functions — no network, runs in the browser and in Node.
 */
import type { EcologyItem, EndOfLifeType, CategoryId, Synonym } from './schema.ts'
import { CATEGORY_LABELS, EOL_LABELS } from './schema.ts'

export const fold = (s: string): string =>
  String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[™®'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'for', 'with', 'in', 'on', 'to', 'my', 'me', 'is', 'are', 'that', 'some', 'any', 'eco', 'friendly', 'sustainable', 'green', 'best'])
const stem = (t: string): string => (t.length > 4 && t.endsWith('ies') ? t.slice(0, -3) + 'y' : t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t)
export const tokens = (s: string): string[] => fold(s).split(' ').filter((t) => t && !STOP.has(t)).map(stem)

/** Damerau-Levenshtein (optimal string alignment) with an early exit above `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      rowMin = Math.min(rowMin, d[i][j])
    }
    if (rowMin > max) return max + 1
  }
  return d[a.length][b.length]
}

const PLASTIC = /\b(plastic|plastics|polyester|nylon|pvc|vinyl|polyurethane|pu|pul|polycarbonate|pc|pla|pha|pe|hdpe|polyethylene|polypropylene|acrylic|elastane|spandex|silicone|melamine|resin|eva|pbat|pva|pvoh|ptfe|cr 39|synthetic|lacquer|rpet|polyamide)\b/
/** True when any material or part mentions a plastic or synthetic polymer (conservative: "cotton or polyester" counts). */
export const hasPlastic = (it: EcologyItem): boolean =>
  PLASTIC.test(fold([...it.materials, ...it.components.map((c) => c.material)].join(' ')))
/** True when the item AND every part can go in a home compost heap. */
export const allPartsHomeCompostable = (it: EcologyItem): boolean =>
  it.end_of_life_type === 'home_compostable' && it.components.every((c) => c.end_of_life_type === 'home_compostable')

export interface SearchFilters {
  categories?: CategoryId[]
  eol?: EndOfLifeType[]
  plasticFree?: boolean
  allPartsHomeCompostable?: boolean
  hasComponents?: boolean
  homeOnly?: boolean
  hideNeedsReview?: boolean
  hideWarnings?: boolean
}

interface Posting { i: number; w: number }
export interface SearchIndex { items: EcologyItem[]; vocab: Map<string, Posting[]>; words: string[]; single: Map<string, string[][]>; phrases: { tokens: string[]; alts: string[][] }[] }

const FIELD_WEIGHTS = (it: EcologyItem): [string, number][] => [
  [it.name, 3],
  [it.aliases.join(' '), 2.5],
  [it.materials.join(' '), 2],
  [CATEGORY_LABELS[it.category] + ' ' + it.category, 1.5],
  [it.components.map((c) => `${c.name} ${c.material}`).join(' '), 1.5],
  [EOL_LABELS[it.end_of_life_type] + ' ' + it.end_of_life_type.replace(/_/g, ' '), 1.2],
  [it.summary, 0.6],
  [it.conditions_and_caveats.join(' ') + ' ' + (it.better_choice || '') + ' ' + (it.avoid || ''), 0.3],
]

export function buildIndex(items: EcologyItem[], synonyms: Synonym[] = []): SearchIndex {
  const vocab = new Map<string, Posting[]>()
  items.forEach((it, i) => {
    const best = new Map<string, number>()
    for (const [text, w] of FIELD_WEIGHTS(it)) for (const t of tokens(text)) best.set(t, Math.max(best.get(t) || 0, w))
    for (const [t, w] of best) {
      let list = vocab.get(t)
      if (!list) vocab.set(t, (list = []))
      list.push({ i, w })
    }
  })
  const single = new Map<string, string[][]>()
  const phrases: { tokens: string[]; alts: string[][] }[] = []
  for (const g of synonyms) {
    const alts = g.terms.map(tokens).filter((a) => a.length)
    for (const a of alts) {
      if (a.length === 1) single.set(a[0], [...(single.get(a[0]) || []), ...alts])
      else phrases.push({ tokens: a, alts })
    }
  }
  phrases.sort((a, b) => b.tokens.length - a.tokens.length)
  return { items, vocab, words: [...vocab.keys()], single, phrases }
}

/** Best match strength (0–1) of one query word against one index word. */
function wordScore(q: string, v: string, strict = false): number {
  if (q === v) return 1
  if (q.length >= 3 && v.startsWith(q)) return 0.8
  if (strict || q.length < 4) return 0
  const max = q.length >= 7 ? 2 : 1
  const d = editDistance(q, v, max)
  if (d > max) return 0
  return d === 0 ? 1 : d === 1 ? 0.62 : 0.45
}

/** item index → score for one query word (exact, prefix and fuzzy matches). */
const WORD_CACHE = new WeakMap<SearchIndex, Map<string, Map<number, number>>>()
function matchWord(ix: SearchIndex, q: string, strict = false): Map<number, number> {
  let cache = WORD_CACHE.get(ix)
  if (!cache) WORD_CACHE.set(ix, (cache = new Map()))
  const key = (strict ? '=' : '~') + q
  const hit = cache.get(key)
  if (hit) return hit
  const out = new Map<number, number>()
  if (cache.size > 500) cache.clear()
  cache.set(key, out)
  for (const v of ix.words) {
    const s = wordScore(q, v, strict)
    if (!s) continue
    for (const p of ix.vocab.get(v)!) out.set(p.i, Math.max(out.get(p.i) || 0, s * p.w))
  }
  return out
}

function matchAlt(ix: SearchIndex, alt: string[], strict = false): Map<number, number> {
  let acc: Map<number, number> | null = null
  for (const w of alt) {
    const m = matchWord(ix, w, strict)
    if (!acc) acc = m
    else {
      const next = new Map<number, number>()
      for (const [i, s] of acc) if (m.has(i)) next.set(i, s + m.get(i)!)
      acc = next
    }
  }
  return acc || new Map()
}

/** Synonym groups for a word — exact, or one typo away for words of 5+ letters ("glases" → glasses/spectacles). */
function synonymsFor(ix: SearchIndex, t: string): string[][] {
  const exact = ix.single.get(t)
  if (exact) return exact
  if (t.length < 5) return []
  for (const [k, alts] of ix.single) if (k.length >= 5 && editDistance(t, k, 1) <= 1) return alts
  return []
}

export function passesFilters(it: EcologyItem, f: SearchFilters = {}): boolean {
  if (f.categories?.length && !f.categories.includes(it.category)) return false
  if (f.eol?.length && !f.eol.includes(it.end_of_life_type)) return false
  if (f.plasticFree && hasPlastic(it)) return false
  if (f.allPartsHomeCompostable && !allPartsHomeCompostable(it)) return false
  if (f.hasComponents && it.components.length < 2) return false
  if (f.homeOnly && !it.home_item) return false
  if (f.hideNeedsReview && it.verification_status === 'needs_review') return false
  if (f.hideWarnings && it.greenwash_warning) return false
  return true
}

export interface SearchResult { item: EcologyItem; score: number; exact: boolean }
export interface SearchOutput { results: SearchResult[]; partial: boolean; didYouMean: string[] }

export function search(ix: SearchIndex, query: string, filters: SearchFilters = {}): SearchOutput {
  let rest = ' ' + tokens(query).join(' ') + ' '
  const concepts: { alts: string[][]; original: string[] }[] = []
  for (const p of ix.phrases) {
    const ph = ' ' + p.tokens.join(' ') + ' '
    if (rest.includes(ph)) {
      concepts.push({ alts: p.alts, original: p.tokens })
      rest = rest.replace(ph, ' ')
    }
  }
  for (const t of rest.split(' ').filter(Boolean)) concepts.push({ alts: [[t], ...synonymsFor(ix, t)], original: [t] })

  const eligible = ix.items.map((it) => passesFilters(it, filters))
  if (!concepts.length) {
    const results = ix.items.filter((_, i) => eligible[i]).map((item) => ({ item, score: 0, exact: true }))
    return { results, partial: false, didYouMean: [] }
  }
  const perConcept = concepts.map((c) => {
    const m = new Map<number, number>()
    c.alts.forEach((alt, k) => {
      const isOriginal = k === 0 || alt.join(' ') === c.original.join(' ')
      for (const [i, s] of matchAlt(ix, alt, !isOriginal)) {
        const v = (s / alt.length) * (isOriginal ? 1 : 0.85)
        if (v > (m.get(i) || 0)) m.set(i, v)
      }
    })
    return m
  })
  const scored: { i: number; score: number; hits: number }[] = []
  ix.items.forEach((_, i) => {
    if (!eligible[i]) return
    let score = 0
    let hits = 0
    for (const m of perConcept) {
      const s = m.get(i)
      if (s) {
        score += s
        hits++
      }
    }
    if (hits) scored.push({ i, score, hits })
  })
  const full = scored.filter((s) => s.hits === concepts.length)
  const partial = !full.length
  const pool = partial ? scored : full
  pool.sort((a, b) => b.hits - a.hits || b.score - a.score || ix.items[a.i].name.localeCompare(ix.items[b.i].name))
  const didYouMean: string[] = []
  concepts.forEach((c, k) => {
    if (perConcept[k].size || c.original.length !== 1) return
    let best = ''
    let bd = 9
    for (const v of ix.words) {
      const d = editDistance(c.original[0], v, 3)
      if (d < bd) [bd, best] = [d, v]
    }
    if (best && bd <= 3) didYouMean.push(best)
  })
  return { results: pool.map((s) => ({ item: ix.items[s.i], score: s.score, exact: !partial })), partial, didYouMean }
}
