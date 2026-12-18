import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { learnCatalogue, looksLikeShopping, newChat, prepCatalogue, step, whoOf, whoScore } from '../src/louisConcierge.js'

describe('Louis the personal shopper (owner, Dec 18 2026)', () => {
  learnCatalogue(GLOBAL_PRODUCT_CATALOG)
  const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
  cat.shelf = []

  test('a one-piece request typed in the room consultation goes to the shopper; room briefs stay', () => {
    for (const t of ['find me a moniter curved with least lag less than 150 dollars', 'gaming chair under ₹20000', 'a 55 inch tv', 'I need a desk lamp'])
      expect(looksLikeShopping(t), t).toBe(true)
    for (const t of ['Calm and warm, walnut and linen, a reading corner by the window', 'Quiet luxury: ivory, travertine and brass, very little clutter',
      'Japandi, sage green walls, lots of plants, a place to meditate', 'Our pooja corner must face east; soft gold and cream for the family',
      'Dark and moody, velvet and brass, for movie nights with friends'])
      expect(looksLikeShopping(t), t).toBe(false)
  })

  test('who is shopping is read from their own words', () => {
    expect(whoOf("it's my dad's account but I'm a 15 year old girl")).toEqual({ gender: 'female', age: 'teen' })
    expect(whoOf('for my son, he is 9')).toEqual({ gender: 'male', age: 'kid' })
    expect(whoOf('a gift for my wife')).toEqual({ gender: 'female' })
    expect(whoOf('a 27 inch monitor')).toEqual({})
    expect(whoOf('it lasts 5 years')).toEqual({})
  })

  test('Louis asks gender then age once, shows the profile as a hint, keeps the first message (budget, purpose)', () => {
    let r = step(newChat({ gender: 'male', age: 41 }), 'find me a moniter curved with least lag less than 150 dollars', cat)
    expect(r.chat.pending).toBe('gender')
    expect(r.turn.why).toMatch(/profile says a man/)
    expect(r.chat.a.budget).toBe(150)
    expect(r.chat.a.purpose).toBe('gaming')
    r = step(r.chat, { key: 'gender', id: 'female', label: 'A woman or girl' }, cat)
    expect(r.chat.pending).toBe('age')
    r = step(r.chat, { key: 'age', id: 'teen', label: '13–17' }, cat)
    expect(r.turn.text).toMatch(/Shopping for a girl, 13–17/)
    expect(r.chat.who).toEqual({ gender: 'female', age: 'teen' })
    // a new piece in the same chat: not asked again
    r = step(r.chat, 'a desk chair', cat)
    expect(['gender', 'age']).not.toContain(r.chat.pending)
  })

  test('said in the message = not asked', () => {
    const r = step(newChat({ gender: 'male' }), "my dad's account, I'm a 15 year old girl, I want a desk lamp", cat)
    expect(r.chat.who).toEqual({ gender: 'female', age: 'teen' })
    expect(['gender', 'age']).not.toContain(r.chat.pending)
  })

  test("listings made for the other gender or for kids are set aside; no other guessing", () => {
    expect(whoScore("women's running shoes", { gender: 'female' })).toBeGreaterThan(0)
    expect(whoScore("men's running shoes", { gender: 'female' })).toBeLessThan(0)
    expect(whoScore("women's running shoes", { gender: 'male' })).toBeLessThan(0)
    expect(whoScore('kids desk chair', { age: 'kid' })).toBeGreaterThan(0)
    expect(whoScore('kids desk chair', { age: '25' })).toBeLessThan(0)
    expect(whoScore('pink desk chair', { gender: 'female' })).toBe(0)
  })
})
