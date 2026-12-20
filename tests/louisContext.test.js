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
describe('Louis says back who he is shopping for', () => {
  test('"I am 13 year old boy" typed as the age answer is acknowledged, for every product', () => {
    for (const opener of ['a monitor for work', 'a gaming chair', 'a desk', 'a bed', 'a vase', 'a tv', 'a sofa']) {
      let r = step(newChat({}), opener, cat)
      if (r.chat.pending === 'gender') r = step(r.chat, 'boy', cat)
      expect(r.turn.text, opener).toMatch(/Shopping for a (boy|man)/)
      if (r.chat.pending === 'age') r = step(r.chat, 'I am 13 year old boy', cat)
      expect(r.turn.text, opener).toMatch(/Shopping for a boy, 13–17 — noted\./)
      expect(r.chat.a.size ?? null, opener).not.toBe('13')
    }
  })
  test('both at once: "I am a 13 year old boy" answering who', () => {
    let r = step(newChat({}), 'a monitor for work', cat)
    r = step(r.chat, 'I am a 13 year old boy', cat)
    expect(r.chat.who).toEqual({ gender: 'male', age: 'teen' })
    expect(r.turn.text).toMatch(/Shopping for a boy, 13–17 — noted\./)
  })
})
describe('short answers to "who" and "how old" are understood', () => {
  test('every way people answer', () => {
    const G = { boy: 'male', 'a man': 'male', male: 'male', guy: 'male', 'my son': 'male', girl: 'female', 'a woman': 'female', female: 'female', lady: 'female', 'my daughter': 'female' }
    for (const [said, g] of Object.entries(G)) {
      let r = step(newChat({}), 'a monitor for work', cat)
      expect(r.chat.pending).toBe('gender')
      r = step(r.chat, said, cat)
      expect(r.chat.who.gender, said).toBe(g)
      expect(r.turn.text, said).toMatch(/Shopping for a (boy|man|girl|woman)/)
    }
    for (const [said, a] of Object.entries({ 13: 'teen', '13 years': 'teen', 'I am 13 year old boy': 'teen', 9: 'kid', 35: '35', '22 yrs': '18', 'age 60': '55' })) {
      let r = step(newChat({}), 'a gaming chair', cat)
      r = step(r.chat, 'boy', cat)
      expect(r.chat.pending, said).toBe('age')
      r = step(r.chat, String(said), cat)
      expect(r.chat.who.age, said).toBe(a)
      expect(r.turn.text, said).toMatch(/— noted\./)
    }
  })
  test('"boy" in a normal request is not mistaken for gender talk elsewhere', () => {
    const r = step(newChat({}), 'a boy band poster', cat)
    expect(r.chat.who.gender).toBeUndefined()
  })
})
describe('a different product in the same chat starts fresh', () => {
  test('monitor, then "a vase under 5,000" → vase picks within ₹5,000; refinements stay on the monitor', () => {
    let r = step(newChat({ gender: 'male', age: 30 }), 'a 27 inch monitor for work under 20,000', cat)
    for (let i = 0; i < 6 && r.chat.pending; i++) r = step(r.chat, r.chat.pending === 'gender' ? 'man' : r.chat.pending === 'age' ? '30' : 'work', cat)
    expect(r.chat.done).toBe(true)
    const refine = step(r.chat, 'something with usb-c', cat)
    expect(refine.chat.kind).toBe('monitor')
    r = step(r.chat, 'a vase under 5,000', cat)
    expect(r.chat.kind).toBe('piece')
    expect(r.turn.text).not.toMatch(/monitor/i)
    expect(Math.round(r.chat.a.budget * 88)).toBe(5000)
    for (const next of ['a sofa', 'a queen bed', 'an air fryer', 'a wall clock', 'a mirror'])
      expect(step(r.chat, next, cat).turn.text, next).not.toMatch(/vase/i)
  })
})
