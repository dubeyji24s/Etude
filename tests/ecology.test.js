// ÉTUDE ECOLOGY — catalog accuracy, search and studio eco-choice tests (owner, Dec 19, 2026).
import { describe, expect, it } from 'vitest'
import { ALL_ITEMS, ITEMS, ROOTS, SOURCES, SYNONYMS, ITEM_BY_SLUG } from '../src/ecology/catalog.ts'
import { validateAll, validateItems } from '../src/ecology/validate.ts'
import { buildIndex, search, editDistance, hasPlastic, allPartsHomeCompostable } from '../src/ecology/search.ts'
import { CATEGORY_IDS, END_OF_LIFE_TYPES } from '../src/ecology/schema.ts'
import { ecoMatchFor, isLuxury } from '../src/ecology/ecoMatch.ts'
import { normalizeItem } from '../src/ecology/normalize.ts'

const ix = buildIndex(ITEMS, SYNONYMS)
const top = (q, f) => search(ix, q, f).results.map((r) => r.item.slug)

describe('ecology catalog', () => {
  it('has 100+ records covering every required category', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(100)
    for (const c of CATEGORY_IDS) expect(ITEMS.filter((i) => i.category === c).length, c).toBeGreaterThanOrEqual(5)
    for (const t of END_OF_LIFE_TYPES) expect(ITEMS.some((i) => i.end_of_life_type === t), t).toBe(true)
  })
  it('passes every lint rule (no errors)', () => {
    const errors = validateAll({ items: ALL_ITEMS, roots: ROOTS, sources: SOURCES, synonyms: SYNONYMS }).filter((i) => i.level === 'error')
    expect(errors).toEqual([])
  })
  it('covers the owner’s root ideas', () => {
    for (const id of ['mycelium', 'biochar', 'compost-home', 'compost-industrial', 'watersheds', 'circularity', 'gots', 'fsc', 'oeko-tex', 'en-13432', 'astm-d6400', 'ok-compost-home']) expect(ROOTS.some((r) => r.id === id), id).toBe(true)
  })
  it('never calls an industrial-only item plain "biodegradable"', () => {
    for (const i of ITEMS.filter((x) => x.end_of_life_type === 'industrial_compostable')) {
      expect(i.conditions_and_caveats.join(' ')).toMatch(/industrial/i)
      expect(i.summary).not.toMatch(/^(?!.*not).*\bbiodegradable\b/i)
    }
    expect(ITEM_BY_SLUG['pla-straw'].end_of_life_type).toBe('industrial_compostable')
    expect(ITEM_BY_SLUG['pla-cup'].end_of_life_type).toBe('industrial_compostable')
  })
  it('breaks multi-part items down by component', () => {
    const tb = ITEM_BY_SLUG['bamboo-toothbrush']
    expect(tb.end_of_life_type).toBe('mixed_check_components')
    expect(tb.components.find((c) => /bristle/i.test(c.name)).end_of_life_type).toBe('not_recoverable')
    expect(ITEM_BY_SLUG['bamboo-fibre-melamine-tableware'].greenwash_warning).toBe(true)
    expect(ITEM_BY_SLUG['oxo-degradable-bag'].greenwash_warning).toBe(true)
  })
  it('flags low-confidence records for review', () => {
    for (const i of ITEMS) if (i.confidence_score < 0.6) expect(i.verification_status, i.slug).toBe('needs_review')
  })
})

describe('the validator catches mistakes', () => {
  const base = normalizeItem({ slug: 'test-item', name: 'Test', category: 'straws', summary: 'x', end_of_life_type: 'home_compostable', conditions_and_caveats: ['x'], source_ids: ['emf'], confidence_score: 0.9 })
  const rules = (it) => validateItems([it], ROOTS, SOURCES).filter((i) => i.level === 'error').map((i) => i.rule)
  it('industrial item without the word industrial', () => expect(rules({ ...base, end_of_life_type: 'industrial_compostable' })).toContain('industrial-caveat'))
  it('generic biodegradable label on an industrial item', () => expect(rules({ ...base, end_of_life_type: 'industrial_compostable', conditions_and_caveats: ['industrial only'], summary: 'A biodegradable cup.' })).toContain('generic-biodegradable'))
  it('parts that end differently but item not mixed', () =>
    expect(rules({ ...base, components: [{ name: 'a', material: 'cotton', end_of_life_type: 'home_compostable' }, { name: 'b', material: 'nylon', end_of_life_type: 'not_recoverable' }] })).toContain('mixed-components'))
  it('mixed item with no parts', () => expect(rules({ ...base, end_of_life_type: 'mixed_check_components' })).toContain('mixed-needs-components'))
  it('low confidence not flagged', () => expect(rules({ ...base, confidence_score: 0.4 })).toContain('low-confidence-flag'))
  it('unknown source / bad slug', () => {
    expect(rules({ ...base, source_ids: ['nope'] })).toContain('source-exists')
    expect(rules({ ...base, slug: 'Bad Slug' })).toContain('slug-format')
  })
})

describe('instant search', () => {
  it('tolerates typos', () => {
    expect(top('bamboo toothbrsh')[0]).toBe('bamboo-toothbrush')
    expect(top('jute rugg')[0]).toBe('jute-rug')
    expect(editDistance('toothbrsh', 'toothbrush')).toBe(1)
    expect(editDistance('tencle', 'tencel')).toBe(1)
  })
  it('uses synonyms (incl. Indian names)', () => {
    expect(top('tencel')).toContain('tencel-lyocell-dress')
    expect(top('reetha')[0]).toBe('soapnuts-reetha')
    expect(top('q-tip')[0]).toBe('paper-stem-cotton-swabs')
    expect(top('matka')[0]).toBe('clay-water-pot-matka')
    expect(top('glases').slice(0, 4).every((s) => ITEM_BY_SLUG[s].category === 'eyewear' || /glass/.test(s))).toBe(true)
  })
  it('returns nothing for nonsense instead of everything', () => expect(top('xyzzyq')).toEqual([]))
  it('filters by component: plastic-free and every part home-compostable', () => {
    const pf = top('', { plasticFree: true })
    expect(pf).not.toContain('bamboo-toothbrush')
    expect(pf).not.toContain('pla-straw')
    for (const s of top('', { allPartsHomeCompostable: true })) expect(allPartsHomeCompostable(ITEM_BY_SLUG[s])).toBe(true)
    expect(hasPlastic(ITEM_BY_SLUG['stone-paper'])).toBe(true)
  })
  it('filters by category and end of life', () => {
    expect(top('', { categories: ['straws'], eol: ['industrial_compostable'] }).sort()).toEqual(['bagasse-straw', 'pla-straw'])
  })
  it('is instant on the whole catalog', () => {
    const t = performance.now()
    for (const q of ['bamboo toothbrsh', 'organic cotton towel', 'compostable cup', 'mushroom packaging']) search(ix, q)
    expect(performance.now() - t).toBeLessThan(400)
  })
})

describe('eco choices for home items (universal: every room, every style)', () => {
  it('reads real materials, not colour words', () => {
    expect(ecoMatchFor({ name: 'Round Jute Rug 6 ft' })?.slug).toBe('jute-rug')
    expect(ecoMatchFor({ name: 'Woven Seagrass Basket — Large' })?.label).toBe('Seagrass')
    expect(ecoMatchFor({ name: 'Snake Plant — Tall, Terracotta Pot' })?.slug).toBe('terracotta-planter')
    expect(ecoMatchFor({ name: 'Barrel Chair — Terracotta Velvet' })).toBeNull()
    expect(ecoMatchFor({ name: 'Folding Bistro Set — Cotton White' })).toBeNull()
  })
  it('refuses fakes and plastics', () => {
    expect(ecoMatchFor({ name: 'Faux-Travertine Coffee Table' })).toBeNull()
    expect(ecoMatchFor({ name: 'Plastic-Rattan Outdoor Sofa Set' })).toBeNull()
    expect(ecoMatchFor({ name: 'Track-Arm 3-Seater Sofa — Performance Linen' })).toBeNull()
    expect(ecoMatchFor({ name: 'Hanging Egg Chair — Black Wicker' })).toBeNull()
    expect(ecoMatchFor({ name: 'Ceramic Smart Speaker', group: 'Electronics' })).toBeNull()
  })
  it('marks partly-eco pieces honestly', () => {
    expect(ecoMatchFor({ name: 'Deep-Seat Sofa — Ivory Linen' })?.level).toBe('partial')
    expect(ecoMatchFor({ name: 'Linen Pillows (Set of 2) — Sage' })?.level).toBe('strong')
  })
  it('every eco link points at a real ecology record', () => {
    for (const n of ['Beeswax Pillar Candles', 'Cork Coasters', 'Rattan Peacock Chair', 'Solid Wood Bed — Queen, Walnut', 'Linen Drum Table Lamp — White']) expect(ITEM_BY_SLUG[ecoMatchFor({ name: n }).slug], n).toBeTruthy()
  })
  it('luxury reading', () => {
    expect(isLuxury({ name: 'Calacatta Marble Drum Tables (Pair)' })).toBe(true)
    expect(isLuxury({ name: 'Jute Pouf — Natural' })).toBe(false)
  })
})
