// Daily audit, Jan 1 2027: what a piece is FOR is not the piece, "no beige" is not beige, numbers nobody names are said aloud.
import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { closestByWhat, closestOfKind, exactMatch, learnCatalogue, newChat, prepCatalogue, prepShelf, readMessage, step, understandWords } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(JSON.parse(fs.readFileSync('src/data/louis-shelf.json')))
const ask = (q) => {
  let r = step(newChat({}), q, cat)
  for (let i = 0; i < 12 && !r.turn.picks && r.chat.pending && r.turn.options?.length; i++) {
    const o = r.turn.options.find((x) => x.id === 'any') || r.turn.options.at(-1)
    r = step(r.chat, { key: r.chat.pending, id: r.chat.pending === 'age' ? '35' : o.id }, cat)
  }
  return r.turn
}

describe('the piece named, not where it goes', () => {
  test.each([
    ['bunk bed for 2 kids', /bunk/i], ['folding bed for guests', /folding bed/i], ['air conditioner 1.5 ton inverter', /air conditioner/i], ['split ac 1.5 ton', /air conditioner/i],
    ['night light for baby room', /night light/i], ['plants for low light bedroom', /plant/i], ['coffee machine for espresso', /espresso/i], ['espresso machine', /espresso/i],
    ['full length mirror with stand', /floor mirror|full.?length|standing/i], ['something to sit on in my balcony', /chair|recliner|seat/i], ['hammock for balcony', /^(?!.*(animal|hamster|baby)).*hammock/i],
  ])('%s', (q, re) => {
    const { picks } = ask(q)
    expect(picks.length).toBeGreaterThan(0)
    for (const p of picks) { expect(p.name).toMatch(re); expect(p.name).not.toMatch(/truck|hose|microwave/i) }
  })
  test('a mosquito net is a net or an honest "none", never a bed', () => {
    const t = ask('mosquito net for double bed')
    for (const p of t.picks) expect(p.name).toMatch(/mosquito net/i)
    if (!t.picks.length) expect(t.note).toMatch(/mosquito net/)
  })
})

describe('what they do not want', () => {
  test.each([['rug no beige', 'beige'], ['sofa not leather', 'leather'], ["a vase but I don't like white", 'white'], ['anything but black chair', 'black']])('%s', (q, w) => {
    const r = readMessage(q, null)
    expect(r.avoid).toContain(w)
    expect(r.colours || []).not.toContain(w)
    expect(r.materials || []).not.toContain(w)
  })
})

test('a capacity or colour no listing names is said aloud; near capacities come first', () => {
  const f = ask('fridge double door 300 litre')
  expect(f.note).toMatch(/300 litre/)
  for (const p of f.picks) expect(p.name).not.toMatch(/mini/i)
  expect(ask('white bedsheet king size cotton').note).toMatch(/white/)
})

test('a gift or a whole room gets a question, never a gift card or "not found"', () => {
  for (const q of ['gift for my wife', 'birthday gift for my mom']) { const t = ask(q); expect(JSON.stringify((t.picks || []).map((p) => p.name))).not.toMatch(/gift card/i) }
  const t = step(newChat({}), 'make my living room cozy', cat).turn
  expect(t.text).toMatch(/design this room/)
  expect(t.options.length).toBeGreaterThan(2)
})

test('home words are not "corrected" into others', () => {
  for (const w of ['headrest', 'hostel', 'diwan']) expect(understandWords(w).words).toEqual([w])
})

test('a centre table is a coffee table; mosquito nets and Samsung TVs are found on amazon.in', () => {
  for (const p of ask('center table marble top').picks) expect(p.name).toMatch(/cent(er|re) table|coffee table/i)
  for (const p of ask('mosquito net for double bed').picks) expect(p.name).toMatch(/mosquito net/i)
  for (const p of ask('samsnug 55 inch qled tv').picks) expect(p.name).toMatch(/samsung.*tv/i)
})

test('studio pieces open the same size and material of thing', () => {
  const link = (name) => { const p = GLOBAL_PRODUCT_CATALOG.find((x) => x.name.startsWith(name)); expect(p, name).toBeTruthy(); return (exactMatch(p, cat.shelf) || closestOfKind(p, cat.shelf) || closestByWhat(p, cat.shelf))?.name || '' }
  expect(link('Echo Show 8')).toMatch(/Echo Show 8/)
  expect(link('Samsung 75" Neo QLED')).not.toMatch(/55"/)
  expect(link('Samsung 65" Neo QLED')).toMatch(/^Samsung 65"/)
  expect(link('Arched Floor Mirror')).toMatch(/full length/i)
  expect(link('Wood Pergola Kit')).not.toMatch(/alumin/i)
  expect(link('Sunburst Mirror')).toMatch(/sunburst/i)
})

test('compound names are the thing they name, and every pick can be placed without removing the wrong piece', () => {
  for (const [q, re] of [['dog bed', /dog bed/i], ['table fan', /\bfan\b/i], ['high chair', /high ?chair|high$/i], ['wall calendar', /calendar(?!.*advent)/i], ['mosquito net for double bed', /net/i], ['air cooler', /cooler/i], ['yoga mat', /mat/i]]) {
    const t = ask(q)
    expect(t.picks.length, q).toBeGreaterThan(0)
    for (const p of t.picks) { expect(p.name).toMatch(re); expect(p.cat3d || p.template?.cat3d, p.name).toBeTruthy() }
  }
  for (const p of ask('dog bed').picks) expect(p.template.cat3d).not.toBe('bed')
  for (const q of ['umbrella stand', 'key holder']) for (const p of ask(q).picks || []) expect(p.name).not.toMatch(/tv|candle|globe|egg/i)
})
