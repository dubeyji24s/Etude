// Owner, Dec 20 2026: "make sure it doesn't happen with any product in any section".
// Every kind of piece Louis knows (and pieces he finds by name), every common way of writing a budget.
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { learnCatalogue, newChat, prepCatalogue, step } from '../src/louisConcierge.js'
import { toInr } from '../src/currency.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = []
const OPENERS = [
  ['a 27 inch monitor for work', '27'], ['a 32 inch monitor for gaming', '32'], ['a 55 inch tv for movies', '55'], ['a 65 inch tv', '65'],
  ['a gaming laptop', null], ['a desktop computer for office', null], ['a ps5 console', null], ['a soundbar for movies', null],
  ['an office chair', null], ['a standing desk', null], ['a 3 seater sofa', '3'], ['an l shaped sofa', 'sectional'], ['a queen bed', 'queen'],
  ['a king size bed', 'king'], ['a floor lamp for reading', null], ['an 8x10 rug', '8x10'], ['a dining table', null], ['a bookshelf', null],
  ['an air fryer', null], ['a coffee machine', null], ['a vase', null], ['an indoor plant', null], ['a wall clock', null], ['a mirror', null],
]
const BUDGETS = [['20,000', 20000], ['20000', 20000], ['20k', 20000], ['₹20,000', 20000], ['rs 20000', 20000], ['20 thousand', 20000],
  ['1.5 lakh', 150000], ['2 lakh', 200000], ['around 45,000', 45000], ['max 60k', 60000], ['32,000', 32000], ['55000', 55000]]
const filler = (p) => ({ gender: 'a man', age: '35', purpose: 'everyday', size: 'medium', form: 'any' }[p] || 'ok')

describe('Louis reads the budget answer right for every product', () => {
  for (const [opener, size] of OPENERS)
    test(opener, () => {
      for (const [said, inr] of BUDGETS) {
        let r = step(newChat({}), opener, cat)
        for (let i = 0; i < 8 && r.chat.pending && r.chat.pending !== 'budget'; i++) r = step(r.chat, filler(r.chat.pending), cat)
        const sizeBefore = r.chat.a.size
        if (size) expect(sizeBefore, `${opener} size`).toBe(size)
        if (r.chat.pending === 'budget') r = step(r.chat, said, cat)
        else r = step(r.chat, `budget ${said}`, cat)
        expect(r.chat.a.size, `${opener} / "${said}" size`).toBe(sizeBefore)
        expect(Math.round(toInr(r.chat.a.budget) / 100) * 100, `${opener} / "${said}" budget`).toBe(inr)
        const wrong = String(inr).slice(0, 2)
        if (wrong !== sizeBefore) expect(r.turn.text, `${opener} / "${said}" reply`).not.toMatch(new RegExp(`\\b${wrong}[ -]?inch`))
      }
    })
  test('budget in the first message, size later — both kept', () => {
    let r = step(newChat({}), 'a monitor under 20,000', cat)
    for (let i = 0; i < 8 && r.chat.pending && r.chat.pending !== 'size'; i++) r = step(r.chat, filler(r.chat.pending), cat)
    if (r.chat.pending === 'size') r = step(r.chat, '27', cat)
    expect(r.chat.a.size).toBe('27')
    expect(Math.round(toInr(r.chat.a.budget))).toBe(20000)
  })
})
describe('an answer to one question never fills another, for every product', () => {
  for (const [opener, size] of OPENERS)
    test(`${opener}: ages 27 / 35 / 55 stay ages`, () => {
      for (const age of ['27', '35', '55', "I'm 32", '40 years old']) {
        let r = step(newChat({}), opener, cat)
        for (let i = 0; i < 8 && r.chat.pending && r.chat.pending !== 'age'; i++) r = step(r.chat, filler(r.chat.pending), cat)
        if (r.chat.pending !== 'age') continue
        r = step(r.chat, age, cat)
        expect(r.chat.a.size ?? null, `${opener} / age "${age}"`).toBe(size)
        expect(r.chat.a.budget, `${opener} / age "${age}" budget`).toBeUndefined()
      }
    })
})
