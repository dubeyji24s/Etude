// Daily audit, Dec 30 2026: every word a member says counts — the piece's own name, a capacity, a part, a colour, "without …" — and
// what no listing says is told to them.
import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { amazonPick } from '../src/amazonShelf.js'
import { closestByWhat, closestOfKind, exactMatch, learnCatalogue, newChat, prepCatalogue, prepShelf, readMessage, step } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(JSON.parse(fs.readFileSync('src/data/louis-shelf.json')))
const run = (q, chat = newChat({})) => {
  let r = step(chat, q, cat)
  for (let i = 0; i < 12 && !r.turn.picks && r.turn.options?.length && r.chat.pending; i++) {
    const o = r.turn.options.find((x) => x.id === 'any') || r.turn.options.at(-1)
    r = step(r.chat, { key: r.chat.pending, id: r.chat.pending === 'age' ? '35' : o.id }, cat)
  }
  return r.turn
}
const link = (name) => { const p = GLOBAL_PRODUCT_CATALOG.find((x) => x.name.startsWith(name)); expect(p, name).toBeTruthy(); return (exactMatch(p, cat.shelf) || closestOfKind(p, cat.shelf) || closestByWhat(p, cat.shelf))?.name || '' }

describe('the piece named is the piece shown', () => {
  test.each([
    ['inverter ac 1.5 ton', /1\.5 ton.*air conditioner/i], ['smart lock for main door', /smart.*lock/i], ['night lamp for kids room', /night light/i], ['photo frame set for wall', /frame/i],
    ['pet bed for large dog', /pet|dog/i], ['prayer mat thick', /prayer|namaz/i], ['full length mirror', /full length mirror/i], ['bunk bed for kids with stairs', /bunk/i],
    ['baby high chair', /high chair/i], ['kitchen trolley', /trolley|cart/i], ['chimney for kitchen 60 cm', /chimney/i], ['iron box', /iron/i], ['fairy lights for diwali', /lights/i],
    ['dinner set for 6', /dinnerware|dinner set/i], ['projector screen', /projector screen/i], ['printer for home', /printer/i], ['router wifi 6', /wi-fi|router/i], ['espresso coffee machine', /espresso/i],
    ['macbook for college', /macbook/i], ['robot vacuum with mop', /mop/i], ['wardrobe with mirror sliding', /sliding.*mirror/i], ['microwave with grill', /grill/i], ['jute rug 5x8', /jute/i],
    ['round marble dinning table 4 seater', /round.*marble/i], ['soundbar dolby atmos', /atmos/i], ['4k oled tv 55 inch', /55".*oled/i], ['ergonmic chair with headrest for tall person', /ergonomic|office/i],
    ['washing machine front load 8 kg', /8 kg/i], ['wooden rocking chair', /rocking chair/i],
  ])('%s', (q, re) => {
    const { picks } = run(q)
    expect(picks.length).toBeGreaterThan(0)
    for (const p of picks) {
      expect(p.name).toMatch(re)
      expect(p.name).not.toMatch(/work light|charger|hooks|luggage|hamster|padlock|ups inverter|filter for|seat cushion|cover for/i)
      expect(p.cat3d || p.template?.cat3d || p.amazon, `${p.name} can be placed`).toBeTruthy()
    }
  })
})

describe('what no listing says is said out loud', () => {
  test.each([['geyser 200 litre', /200 litre/], ['office chair without wheels', /without wheels/], ['sofa purple 3 seater', /purple/], ['fridge samsung single door', /single door/], ['foldable dining table', /foldable/]])('%s', (q, re) => {
    expect(run(q).note).toMatch(re)
  })
  test('"without wheels" never asks for wheels', () => {
    expect(readMessage('office chair without wheels', null).details?.feature).toBeUndefined()
    expect(readMessage('office chair with wheels', null).details?.feature).toBe('wheels')
  })
})

test('a present gets ideas, and a budget said first is kept', () => {
  let r = step(newChat({}), 'a gift for my wife, my budget is 5000', cat)
  expect(r.turn.text).toMatch(/present/)
  expect(r.turn.options.length).toBeGreaterThan(3)
  const budget = r.chat.a.budget
  expect(budget).toBeGreaterThan(0)
  r = step(r.chat, r.turn.options.find((o) => /lamp/.test(o.label)), cat)
  expect(r.chat.kind).toBe('lighting')
  expect(r.chat.a.budget).toBe(budget)
  for (const o of step(newChat({}), 'something nice for my mom', cat).turn.options) expect(run(o).picks?.length, o.label).toBeGreaterThan(0)
})

test('studio pieces open their own kind of listing', () => {
  expect(link('Apple Mac mini')).toMatch(/mac mini/i)
  expect(link('AirPods Max')).toMatch(/airpods max/i)
  expect(link('Samsung Galaxy Tab')).toMatch(/galaxy tab/i)
  expect(link('Bentwood Rocker')).toMatch(/rocking chair|^$/i)
  expect(link('iRobot Roomba')).toMatch(/roomba/i)
  expect(link('Foam Play Mat')).toMatch(/tiles|interlocking/i)
  for (const p of GLOBAL_PRODUCT_CATALOG.filter((x) => /printer/i.test(x.name))) expect(link(p.name)).not.toMatch(/thermal|label|paper|ink/i)
  expect(typeof amazonPick).toBe('function')
})
