// Owner, Dec 20 2026: "tell it to ask another question about specific details — a customer could want 4K or 2K or the
// highest K available, or a curved monitor". Standing rule: for EVERY kind of piece, not only monitors.
import shelfData from '../src/data/louis-shelf.json'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { DETAILS, learnCatalogue, newChat, prepCatalogue, prepShelf, readMessage, step } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(shelfData)
const run = (msgs, profile = { gender: 'male', age: 30 }) => {
  let r = { chat: newChat(profile) }
  const asked = []
  for (const m of msgs) { r = step(r.chat, m, cat); if (r.chat.pending) asked.push(r.chat.pending) }
  return { r, asked }
}
// answer every question Louis asks with a chip, choosing `want[key]` for detail questions
const chat = (opener, want = {}, budget = '50000') => {
  let r = step(newChat({}), opener, cat)
  const asked = []
  for (let i = 0; i < 12 && !r.chat.done; i++) {
    const key = r.chat.pending
    asked.push(key)
    const opts = r.turn.options || []
    const o = key === 'budget' ? opts.find((x) => x.id === budget) || opts[0] : opts.find((x) => x.id === want[key]) || opts[0]
    r = step(r.chat, o, cat)
  }
  return { r, asked }
}

describe('Louis asks the details that change the pick', () => {
  test('monitor: asks resolution and curved/flat before the budget', () => {
    const { asked } = chat('I need a monitor for work')
    expect(asked).toContain('resolution')
    expect(asked).toContain('shape')
    expect(asked.indexOf('shape')).toBeLessThan(asked.indexOf('budget'))
  })
  test('the resolution options include 4K, 2K and the sharpest available', () => {
    let r = step(newChat({ gender: 'male', age: 30 }), 'a 27 inch monitor for gaming', cat)
    for (let i = 0; i < 4 && r.chat.pending !== 'resolution'; i++) r = step(r.chat, r.turn.options[0], cat)
    expect(r.chat.pending).toBe('resolution')
    const labels = r.turn.options.map((o) => o.label).join(' | ')
    expect(labels).toMatch(/4K/)
    expect(labels).toMatch(/2K/)
    expect(labels).toMatch(/sharpest/i)
  })
  for (const [said, res] of [['4k', '4k'], ['4K please', '4k'], ['2k', '1440p'], ['1440p', '1440p'], ['full hd', '1080p'], ['the highest k available', 'max'], ['highest resolution', 'max'], ['doesn\'t matter', 'any']])
    test(`typed answer "${said}" to the resolution question → ${res}, never a budget`, () => {
      let r = step(newChat({ gender: 'male', age: 30 }), 'a 27 inch monitor for gaming', cat)
      for (let i = 0; i < 4 && r.chat.pending !== 'resolution'; i++) r = step(r.chat, r.turn.options[0], cat)
      r = step(r.chat, said, cat)
      expect(r.chat.a.resolution).toBe(res)
      expect(r.chat.a.budget).toBeUndefined()
      expect(r.chat.a.size).toBe('27')
    })
  test('"a 4k curved monitor under 30,000" skips both questions; 4k is not ₹4,000', () => {
    const m = readMessage('a 4k curved monitor under 30,000', null)
    expect(m.details).toEqual({ resolution: '4k', shape: 'curved' })
    expect(m.budget).toBeGreaterThan(300)
    expect(readMessage('monitor under 4k', null).budget).toBeGreaterThan(40)
    const { asked } = chat('a 27 inch 4k curved monitor for gaming')
    expect(asked).not.toContain('resolution')
    expect(asked).not.toContain('shape')
  })
  test('"not curved" is flat', () => expect(readMessage('a flat monitor, not curved', null).details.shape).toBe('flat'))
  test('curved answer → the Amazon picks are curved; 4K answer → 4K picks when the research has them', () => {
    const { r } = chat('a 27 inch monitor for gaming', { shape: 'curved', resolution: 'any' }, 'inf')
    expect(r.turn.picks.length).toBeGreaterThan(0)
    // curved when the research or the collection has one; otherwise Louis says honestly that none is curved
    expect(/curved/i.test(r.turn.picks[0].name) || /None of this month.*curved/.test(r.turn.note || '')).toBe(true)
    expect(r.turn.text).toMatch(/curved/)
    const k4 = chat('a 27 inch monitor for work', { resolution: '4k', shape: 'any' }, 'inf').r
    const any4k = cat.shelf.some((p) => /monitor/.test(p.n) && /\b4k\b|uhd/.test(p.n))
    if (any4k) expect(k4.turn.picks.some((p) => /\b4k\b|uhd|ultra hd/i.test(p.name)) || /None of this month/.test(k4.turn.note || '')).toBe(true)
  })
  test('"the sharpest available" ranks the highest-resolution listing first', () => {
    const { r } = chat('a monitor for work', { resolution: 'max', shape: 'any', size: '27' }, 'inf')
    const lvl = (n) => (/\b4k\b|uhd|ultra hd/i.test(n) ? 3 : /1440p|qhd|\b2k\b/i.test(n) ? 2 : /1080p|fhd|full hd/i.test(n) ? 1 : 0)
    const best = Math.max(...r.turn.candidates.map((p) => lvl(p.name)))
    expect(lvl(r.turn.picks[0].name)).toBe(best)
  })
})

describe('every kind of piece gets its detail question (universal rule)', () => {
  const OPENERS = { monitor: 'I need a monitor', tv: 'a new tv for the living room', computer: 'a laptop', console: 'a games console', sound: 'a sound system', chair: 'a chair', desk: 'a desk', sofa: 'a sofa', bed: 'a bed', lighting: 'a lamp', rug: 'a rug', table: 'a table', storage: 'some storage', kitchen: 'a kitchen appliance', piece: 'a vase' }
  for (const [kind, opener] of Object.entries(OPENERS))
    test(`${kind}: asks ${DETAILS[kind].map((d) => d.key).join(' + ')}, every option works, then recommends`, () => {
      for (const d of DETAILS[kind]) {
        for (const o of d.opts) {
          const { r, asked } = chat(opener, Object.fromEntries(DETAILS[kind].map((x) => [x.key, x === d ? o[0] : 'any'])))
          expect(asked, `${kind} ${d.key}`).toContain(d.key)
          expect(r.chat.done, `${kind} ${d.key}=${o[0]}`).toBe(true)
          expect(r.chat.a[d.key]).toBe(o[0])
          expect(r.turn.text.length).toBeGreaterThan(10)
          if (o[0] !== 'any' && o[0] !== 'max' && kind !== 'piece') expect(r.turn.text.toLowerCase(), `${kind} ${o[0]}`).toContain((o[5] || o[1]).toLowerCase().split(' ')[0])
        }
      }
    })
  test('typed details are read for every kind', () => {
    const cases = [['a curved monitor', 'shape', 'curved'], ['an oled tv', 'panel', 'oled'], ['an 8k tv', 'resolution', '8k'], ['a laptop with rtx graphics', 'spec', 'graphics'], ['a ps5', 'platform', 'playstation'], ['a wireless soundbar', 'connect', 'wireless'], ['a chair with lumbar support', 'feature', 'lumbar'], ['an l shaped desk', 'feature', 'lshape'], ['a sofa cum bed', 'cover', 'sleeper'], ['a bed with storage', 'bedstore', 'storage'], ['a bed without storage', 'bedstore', 'plain'], ['a warm floor lamp', 'tone', 'warm'], ['a washable rug', 'rugmat', 'washable'], ['a glass coffee table', 'top', 'glass'], ['a bookcase with doors', 'unit', 'doors'], ['a compact air fryer', 'kfeat', 'compact']]
    for (const [t, key, id] of cases) expect(readMessage(t, null).details?.[key], t).toBe(id)
  })
})

describe('a typed answer to a detail question never switches to another piece', () => {
  const ASK = { bed: ['a king bed', 'bedstore', 'with storage'], desk: ['a desk for work', 'feature', 'with drawers'], storage: ['a bookcase', 'unit', 'with doors'], sofa: ['a sofa for lounging', 'cover', 'one that turns into a bed'], tv: ['a 65 inch tv', 'panel', 'oled'], chair: ['a desk chair for office', 'feature', 'with arm rests'] }
  for (const [kind, [opener, key, answer]] of Object.entries(ASK))
    test(`${kind}: "${answer}"`, () => {
      let r = step(newChat({ gender: 'female', age: 35 }), opener, cat)
      for (let i = 0; i < 6 && r.chat.pending !== key; i++) r = step(r.chat, r.turn.options[0], cat)
      expect(r.chat.pending).toBe(key)
      r = step(r.chat, answer, cat)
      expect(r.chat.kind).toBe(kind)
      expect(r.chat.a[key]).not.toBe('any')
    })
  test('the Amazon picks for a bed with storage are beds', () => {
    let r = step(newChat({ gender: 'female', age: 35 }), 'a king bed', cat)
    for (let i = 0; i < 8 && !r.chat.done; i++) r = step(r.chat, r.chat.pending === 'bedstore' ? 'with storage' : r.turn.options[0], cat)
    for (const p of r.turn.picks) expect(p.name.toLowerCase(), p.name).toMatch(/bed|headboard/)
  })
})


// Owner, Dec 22 2026 — a detail typed AFTER the picks ("curved" after monitors, "with storage" after a bed) narrows that piece,
// never starts a new search for "anything curved" (wall art, hair clips…). For every kind and every detail option.
describe('a detail after the picks refines the same piece', () => {
  const KIND_OPENER = { monitor: 'a monitor', tv: 'a tv', computer: 'a computer', console: 'a gaming console', sound: 'a speaker', chair: 'a chair', desk: 'a desk', sofa: 'a sofa', bed: 'a bed', lighting: 'a lamp', rug: 'a rug', table: 'a table', storage: 'a bookcase', kitchen: 'a coffee maker' }
  for (const [kid, opener] of Object.entries(KIND_OPENER)) {
    test(`${kid}: every detail answer keeps it a ${kid}`, () => {
      const base = chat(opener)
      expect(base.r.chat.kind).toBe(kid)
      for (const d of DETAILS[kid] || []) for (const o of d.opts) {
        if (o[0] === 'any') continue
        const r = step(structuredClone(base.r.chat), String(o[1]), cat)
        expect(r.chat.kind, `${kid} + "${o[1]}"`).toBe(kid)
      }
    })
  }
  test('"curved" after 27" 4K monitors stays monitors (with the honest note when none is curved)', () => {
    const { r } = chat('a 27 inch monitor for work', { resolution: '4k', shape: 'flat' })
    const r2 = step(r.chat, 'curved', cat)
    expect(r2.chat.kind).toBe('monitor')
    expect(r2.turn.picks.length).toBeGreaterThan(0)
    for (const p of r2.turn.picks) expect(p.name).toMatch(/monitor|display/i)
    if (!r2.turn.picks.some((p) => /curved/i.test(p.name))) expect(r2.turn.note).toMatch(/curved/)
  })
  test('"with storage" after a king bed stays beds — never under-bed boxes, pet beds or sofa-cum-beds', () => {
    const { r } = chat('a king bed')
    for (const t of [r.turn, step(r.chat, 'with storage', cat).turn]) {
      expect(t.picks.length).toBeGreaterThan(0)
      for (const p of t.picks) expect(p.name).not.toMatch(/under.?bed|container|box|pet|dog|cat\b|hamster|sofa|skirt|sheet|garden|warmer/i)
    }
  })
  test('a plain sofa or chair never brings outdoor / patio pieces', () => {
    for (const o of ['a sofa', 'a chair']) for (const p of [...chat(o).r.turn.picks, ...(chat(o).r.turn.studio || [])]) expect(p.name).not.toMatch(/outdoor|patio|garden/i)
  })
})
test('an office chair is a desk / swivel chair, never a café arm chair', () => {
  const { r } = chat('a desk chair for office', { feature: 'arms' })
  for (const p of r.turn.picks.filter((x) => x.amazon)) expect(p.name).toMatch(/office|desk|ergonomic|mesh|executive|revolving|swivel|task|computer|study|gaming/i)
})
test('a lamp is a lamp — never a necklace "pendant", a cooker light, glasses, clothes or a pumpkin', () => {
  for (const o of ['a floor lamp for reading', 'a table lamp', 'a lamp', 'a pendant light']) for (const tone of ['warm', 'cool', 'any']) {
    const { r } = chat(o, { tone })
    for (const p of r.turn.picks) expect(p.name, `${o}/${tone}`).toMatch(/lamp|light|chandelier|sconce|lantern|pendant/i)
    for (const p of r.turn.picks) expect(p.name, `${o}/${tone}`).not.toMatch(/necklace|cooker|glasses|jacket|pumpkin|guard|lampshade/i)
  }
})
test('every kind × every detail: Amazon picks are that kind of piece, never an accessory or something else that shares a word', () => {
  const O = { computer: ['a computer', /laptop|desktop|pc|computer|macbook|chromebook/i, /tote|bag for|laptop bag|guide|made simple|protector|portable monitor/i], console: ['a gaming console', /console|playstation|xbox|switch|ps5/i, /\bcar\b|\bseat\b|organi[sz]er|\bstand\b|\bskins?\b|\bcase\b/i], table: ['a coffee table', /table/i, /frother|jar|mug|maker|machine/i], kitchen: ['a microwave', /microwave|oven/i, /popcorn|bowl|pan|steamer|safe|cover/i], chair: ['a chair', /chair|recliner|stool/i, /camping|beach/i], rug: ['a rug', /rug|carpet|dhurrie/i, /prayer|janamaz|masjid/i], lighting: ['a lamp', /lamp|light|chandelier|sconce|lantern|pendant/i, /necklace|cooker|glasses|jacket|camping|fan/i] }
  for (const [kid, [op, ok, bad]] of Object.entries(O)) for (const d of DETAILS[kid] || []) for (const o of d.opts) {
    const { r } = chat(op, { [d.key]: o[0] })
    for (const p of r.turn.picks.filter((x) => x.amazon)) { expect(p.name, `${op}/${o[0]}`).toMatch(ok); expect(p.name, `${op}/${o[0]}`).not.toMatch(bad) }
  }
})
test('every pick of a named-piece search (vase, mirror, plant…) can be placed in 3D', () => {
  for (const o of ['a vase', 'a mirror', 'a plant', 'a clock', 'a cushion']) {
    const { r } = chat(o)
    const placeable = r.turn.picks.filter((p) => p.cat3d || p.template?.cat3d)
    expect(placeable.length, o).toBe(r.turn.picks.length)
  }
})
