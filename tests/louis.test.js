/** Louis composes rooms and finds pieces: both must stay inside the member's budget. */
import { describe, expect, test } from 'vitest'
import { FIND_PRODUCTS, GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { planRoom, readBrief } from '../src/louis.js'
import { learnCatalogue, newChat, prepCatalogue, step } from '../src/louisConcierge.js'
import { toUsd } from '../src/currency.js'

describe('Louis composes a room within the budget left', () => {
  const briefs = ['a calm sage green bedroom with linen and a reading corner', 'a cosy living room for movies, kids and a dog', 'a minimal office for work with a pooja corner']
  test.each(briefs)('%s', (text) => {
    const brief = readBrief(text)
    for (const left of [0, 50, 300, 1500, 5000, Infinity]) {
      const r = planRoom({ brief, products: FIND_PRODUCTS, room: brief.room || 'living', style: 'organic', budgetLeft: left, back: 'N', country: 'IN' })
      const spent = r.pieces.reduce((s, p) => s + (p.product.price || 0), 0)
      expect(spent).toBeLessThanOrEqual(left)
      if (left === Infinity) expect(r.pieces.length).toBeGreaterThan(0)
    }
  })
})

describe('Louis finds pieces within the budget', () => {
  learnCatalogue(GLOBAL_PRODUCT_CATALOG)
  const catalogue = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
  catalogue.shelf = []
  const ask = (...inputs) => inputs.reduce((acc, i) => step(acc.chat, i, catalogue), { chat: newChat() })

  test.each([
    ['a sofa for hosting, 3 seater, under ₹1,00,000', 100000],
    ['a desk chair for office under ₹25,000', 25000],
    ['a 27 inch monitor for gaming, budget ₹50,000', 50000],
  ])('%s', (text, inr) => {
    let r = ask(text)
    // answer any remaining questions with the first offered option, keeping the budget
    for (let i = 0; i < 8 && !r.chat.done; i++) {
      const opt = r.turn.options?.find((o) => o.key !== 'budget') || r.turn.options?.[0]
      if (!opt) break
      r = step(r.chat, opt, catalogue)
    }
    expect(r.chat.done).toBe(true)
    expect(toUsd(inr)).toBeCloseTo(r.chat.a.budget, 6)
    const studio = [...(r.turn.picks || []), ...(r.turn.studio || [])].filter((x) => !x.amazon && !x.over)
    expect(studio.length).toBeGreaterThan(0)
    for (const p of studio) expect(p.price || 0).toBeLessThanOrEqual(r.chat.a.budget)
  })
})
