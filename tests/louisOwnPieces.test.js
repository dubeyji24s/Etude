// Daily audit, Dec 29 2026: pieces sold under their own name, what comes before "with / for", and closest listings that are the same thing.
import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { closestByWhat, closestOfKind, exactMatch, learnCatalogue, newChat, prepCatalogue, prepShelf, readMessage, step } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(JSON.parse(fs.readFileSync('src/data/louis-shelf.json')))
const picksFor = (q) => {
  let r = step(newChat({}), q, cat)
  for (let i = 0; i < 12 && !r.turn.picks && r.turn.options?.length && r.chat.pending; i++) {
    const o = r.turn.options.find((x) => x.id === 'any') || r.turn.options.at(-1)
    r = step(r.chat, { key: r.chat.pending, id: r.chat.pending === 'age' ? '35' : o.id }, cat)
  }
  return r.turn
}

describe('Louis finds the piece named, not a word beside it', () => {
  test.each([
    ['shoe rack with seat', /shoe/i], ['dressing table with mirror', /dressing table/i], ['outdoor swing chair balcony', /swing/i], ['mattress queen orthopedic', /mattress/i],
    ['bean bag xxl', /bean bag/i], ['bar stools set of 2', /stool/i], ['projector 4k', /projector(?! screen| light)/i], ['water purifier', /purifier(?! tap)/i],
    ['LG washing machine', /^LG .*washing machine/i], ['baby crib', /crib|cradle|bassinet|cot/i], ['mandir for home wall mounted', /mandir/i], ['kitchen sink', /kitchen sink/i],
    ['fire pit for terrace', /fire ?pit/i], ['console table for entryway', /console table/i], ['wooden stool', /stool/i], ['bookshelf for my 9 year old daughter', /bookshel|bookcase/i],
    ['vase for dining table', /vase/i], ['vase peacock blue', /vase/i], ['king size bed with hydraulic storage', /\bbed\b/i], ['wall shelf floating', /shel(f|ves)/i],
    ['cushions for sofa', /cushion|pillow/i], ['painting for above sofa', /painting|art|canvas|print/i], ['warm bedside lamp pair', /(table|desk) lamp/i], ['quiet pc for gaming', /pc|desktop|computer/i],
  ])('%s', (q, re) => {
    const { picks } = picksFor(q)
    expect(picks.length).toBeGreaterThan(0)
    for (const p of picks) {
      expect(p.name).toMatch(re)
      expect(p.name).not.toMatch(/lego|hologram|galaxy|humidifier|refrigerator bottle|drying rack|namkeen|chandelier/i)
    }
  })
  test('a size no listing names is said out loud', () => {
    expect(picksFor('blackout curtains 9 feet').note).toMatch(/9 feet/)
  })
  test('ordinary requests keep their kind', () => {
    const kind = (t) => readMessage(t, null).kind
    expect(kind('looking for a desk')).toBe('desk')
    expect(kind('something for my desk')).toBe('desk')
    expect(kind('a table for my laptop')).toBe('desk')
    expect(kind('gaming setup with monitor')).toBe('monitor')
    expect(kind('king size bed with hydraulic storage')).toBe('bed')
  })
})

describe('the closest listing is the same kind of thing', () => {
  const link = (name) => { const p = GLOBAL_PRODUCT_CATALOG.find((x) => x.name.startsWith(name)); expect(p, name).toBeTruthy(); return (exactMatch(p, cat.shelf) || closestOfKind(p, cat.shelf) || closestByWhat(p, cat.shelf))?.name || '' }
  test('never another product that shares a word', () => {
    expect(link('Steam Deck')).toBe('')
    expect(link('27" 5K Studio Display')).not.toMatch(/echo/i)
    expect(link('Dual Monitor Desk Mount')).toMatch(/monitor/i)
    expect(link('30" Electric Range')).toBe('')
    expect(link('Armless Vanity Desk Chair')).toMatch(/chair/i)
    for (const p of GLOBAL_PRODUCT_CATALOG.filter((x) => /End-of-Bed Bench/.test(x.name))) expect(link(p.name)).toMatch(/bench/i)
    for (const p of GLOBAL_PRODUCT_CATALOG.filter((x) => /Media Console|TV Unit/.test(x.name))) expect(link(p.name)).toMatch(/TV Unit/)
  })
  test('a screen opens a listing near its own size', () => {
    const inch = (t) => Number((t.match(/(\d{2,3})(?:"|-inch)/) || [])[1] || 0)
    for (const p of GLOBAL_PRODUCT_CATALOG.filter((x) => /\bTV\b|Monitor/.test(x.name) && inch(x.name) && !/stand|mount|arm|backlight/i.test(x.name))) {
      const l = link(p.name)
      if (l && inch(l)) expect(Math.abs(inch(l) - inch(p.name)) / inch(p.name), `${p.name} -> ${l}`).toBeLessThanOrEqual(0.4)
    }
    expect(link('Samsung 55" QLED')).toMatch(/55"/)
    expect(link('24" FHD IPS Monitor')).toMatch(/24"/)
  })
})
