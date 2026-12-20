// Owner, Dec 20 2026: Louis asked "what would you like to spend?", got "20,000", and said "about 20 inches".
// Answers must follow what Louis just asked — for every kind of piece, not only monitors.
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { learnCatalogue, newChat, prepCatalogue, readMessage, step } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = []
const say = (chat, ...msgs) => msgs.reduce((r, m) => step(r.chat, m, cat), { chat })
const untilBudget = (r, filler) => { for (let i = 0; i < 6 && r.chat.pending !== 'budget'; i++) r = step(r.chat, filler(r.chat.pending), cat); return r }

describe('Louis follows the question he just asked', () => {
  test('the screenshot: 27-inch work monitor, then "20,000" is the budget, not 20 inches', () => {
    let r = say(newChat({}), 'I need a monitor for work', "I'm a 15 year old boy and I want 27 inch")
    r = untilBudget(r, (p) => (p === 'gender' ? 'boy' : p === 'age' ? '15' : p === 'purpose' ? 'work' : '27 inch'))
    expect(r.chat.pending).toBe('budget')
    expect(r.chat.a.size).toBe('27')
    r = step(r.chat, '20,000', cat)
    expect(r.chat.a.size).toBe('27')
    expect(r.chat.a.budget).toBeGreaterThan(150)
    expect(r.turn.text).not.toMatch(/20 inches/)
    expect(r.turn.text).toMatch(/27 inches/)
  })
  for (const ans of ['20000', '20k', '₹20,000', 'rs 20000', '20 thousand', '1.5 lakh', 'around 20,000', '$300'])
    test(`monitor budget answer "${ans}" never changes the size`, () => {
      let r = say(newChat({ gender: 'male', age: 30 }), 'a 27 inch monitor for gaming', 'male', '30')
      r = untilBudget(r, (p) => (p === 'gender' ? 'male' : p === 'age' ? '30' : 'gaming'))
      r = step(r.chat, ans, cat)
      expect(r.chat.a.size, ans).toBe('27')
      expect(r.chat.a.budget, ans).toBeGreaterThan(0)
    })
  test('TV: "50,000" after the budget question keeps 55 inches', () => {
    let r = say(newChat({}), 'a 55 inch tv for movies')
    r = untilBudget(r, (p) => (p === 'gender' ? 'male' : p === 'age' ? '35' : 'movies'))
    r = step(r.chat, '50,000', cat)
    expect(r.chat.a.size).toBe('55')
    expect(r.chat.a.budget).toBeGreaterThan(300)
  })
  test('sofa / bed / anything: a bare amount after the budget question is the budget', () => {
    for (const [first, filler] of [['a 3 seater sofa for lounging', 'lounging'], ['a queen bed', 'queen'], ['a desk lamp', 'reading'], ['a rug 8x10', '8x10']]) {
      let r = say(newChat({}), first)
      r = untilBudget(r, (p) => (p === 'gender' ? 'female' : p === 'age' ? '40' : filler))
      const sizeBefore = r.chat.a.size
      r = step(r.chat, '30,000', cat)
      expect(r.chat.a.budget, first).toBeGreaterThan(150)
      expect(r.chat.a.size, first).toBe(sizeBefore)
    }
  })
  test('money is never read as a size; real sizes still are', () => {
    expect(readMessage('monitor 20,000', null).size).toBeUndefined()
    expect(readMessage('monitor under 25k', null).size).toBeUndefined()
    expect(readMessage('monitor ₹24000', null).size).toBeUndefined()
    expect(readMessage('a 24 inch monitor under 20,000', null).size).toBe('24')
    expect(readMessage('a 32" monitor', null).size).toBe('32')
    expect(readMessage('65 inch tv under 1 lakh', null).size).toBe('65')
  })
  test('a size answer to the size question still works without "inch"', () => {
    let r = say(newChat({ gender: 'male', age: 30 }), 'a monitor for gaming')
    for (let i = 0; i < 6 && r.chat.pending !== 'size'; i++) r = step(r.chat, r.chat.pending === 'gender' ? 'male' : r.chat.pending === 'age' ? '30' : 'gaming', cat)
    if (r.chat.pending === 'size') { r = step(r.chat, '32', cat); expect(r.chat.a.size).toBe('32') }
  })
})
describe('nothing said in an answer is lost', () => {
  test('"a 15 year old boy and I want 27 inch" answers who AND keeps the size; Louis does not ask the size again', () => {
    let r = say(newChat({}), 'I need a monitor for work')
    expect(['gender', 'age']).toContain(r.chat.pending)
    r = step(r.chat, "I'm a 15 year old boy and I want 27 inch", cat)
    expect(r.chat.who).toEqual({ gender: 'male', age: 'teen' })
    expect(r.chat.a.size).toBe('27')
    expect(r.chat.pending).not.toBe('size')
    expect(r.chat.a.budget).toBeUndefined() // "15" is an age, not a budget
    r = untilBudget(r, (p) => (p === 'purpose' ? 'work' : 'boy'))
    r = step(r.chat, '20,000', cat)
    expect(r.turn.text).toMatch(/27 inches/)
    expect(r.turn.text).not.toMatch(/20 inches/)
  })
  test('a girl, budget and colour in one answer are all kept', () => {
    let r = say(newChat({}), 'a gaming chair')
    r = step(r.chat, 'for my daughter, she is 12, under 15k, in pink', cat)
    expect(r.chat.who.gender).toBe('female')
    expect(r.chat.a.budget).toBeGreaterThan(100)
    expect(r.chat.a.colours).toContain('pink')
  })
})
