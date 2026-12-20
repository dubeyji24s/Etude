// Owner, Dec 20 2026: "apply whatever I say to everything" — every box and chat reads money the same way Louis does.
import { describe, expect, test } from 'vitest'
import { rupeesOf, toInr } from '../src/currency.js'
import { readBrief } from '../src/louis.js'
import { readMessage, budgetOf } from '../src/louisConcierge.js'

describe('money is read the same way in every box and chat', () => {
  test('typed budget boxes understand how people write rupees', () => {
    const cases = { '20,000': 20000, '20000': 20000, '20k': 20000, '20 K': 20000, '₹2,00,000': 200000, '1.5 lakh': 150000, '2 lac': 200000, '2.5L': 250000, '1 crore': 10000000, 'rs 45000': 45000, '20 thousand': 20000, '3,00,000': 300000 }
    for (const [typed, inr] of Object.entries(cases)) expect(rupeesOf(typed, { box: true }), typed).toBe(inr)
  })
  test('in a sentence, only real money counts — sizes and ages never do', () => {
    expect(rupeesOf('a 27 inch monitor')).toBeNull()
    expect(rupeesOf("I'm a 15 year old boy")).toBeNull()
    expect(rupeesOf('a 3 seater sofa, 8x10 rug')).toBeNull()
    expect(rupeesOf('a reading corner under 2 lakh')).toBe(200000)
    expect(rupeesOf('budget 80,000 for the room')).toBe(80000)
    expect(rupeesOf('₹50k, walnut and linen')).toBe(50000)
  })
  test('the room consultation keeps a budget written in the brief, and its numbers are not words', () => {
    const b = readBrief('Calm and warm, walnut and linen, a reading corner by the window, under 1.5 lakh')
    expect(Math.round(toInr(b.budget))).toBe(150000)
    expect(b.words.some((w) => /\d/.test(w))).toBe(false)
    expect(readBrief('Japandi, sage green walls, lots of plants').budget).toBeNull()
  })
  test('the personal shopper and the boxes agree on the same amounts', () => {
    for (const s of ['under 20,000', 'under 20k', 'under 1.5 lakh', 'under ₹45,000'])
      expect(Math.round(toInr(budgetOf(s))), s).toBe(rupeesOf(s))
    expect(readMessage('a 24 inch monitor under 20,000', null).size).toBe('24')
  })
})
