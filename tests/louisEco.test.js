// Louis + eco (owner, Dec 19, 2026): "give them the best ones for the environment, not just luxury, or they can choose".
import { describe, expect, test } from 'vitest'
import { FIND_PRODUCTS, GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { planRoom, readBrief } from '../src/louis.js'
import { learnCatalogue, more, newChat, prepCatalogue, step } from '../src/louisConcierge.js'

const plan = (text, eco, room = 'living') => planRoom({ brief: { ...readBrief(text), ...(eco ? { eco } : {}) }, products: FIND_PRODUCTS, room, style: 'organic', budgetLeft: Infinity, back: 'N', country: 'IN' })
const ecoShare = (r) => r.pieces.filter((p) => p.eco).length / r.pieces.length

describe('room consultation: Eco first · Luxury first · A balance', () => {
  test('the member’s words choose', () => {
    expect(readBrief('a sustainable calm bedroom, natural materials please').eco).toBe('eco')
    expect(readBrief('plastic-free eco friendly living room').eco).toBe('eco')
    expect(readBrief('a luxurious bedroom in velvet').eco).toBe('luxury')
    expect(readBrief('a calm reading corner').eco).toBe('')
  })
  test.each(['a calm reading corner with plants', 'a cosy living room for movies', 'a minimal bedroom'])('eco first picks more natural-material pieces than luxury first: %s', (text) => {
    const eco = plan(text, 'eco')
    const lux = plan(text, 'luxury')
    expect(ecoShare(eco)).toBeGreaterThan(ecoShare(lux))
    expect(ecoShare(eco)).toBeGreaterThanOrEqual(0.5)
    expect(eco.notes[0]).toMatch(/made of natural materials/)
    expect(eco.summary).toMatch(/Natural materials first/)
  })
  test('eco first works in every room (universal rule)', () => {
    for (const room of ['living', 'bedroom', 'office', 'dining', 'kids', 'kitchen']) {
      const r = plan('a calm room', 'eco', room)
      expect(r.pieces.length, room).toBeGreaterThan(0)
      expect(r.pieces.some((p) => p.eco), room).toBe(true)
    }
  })
  test('eco never breaks the budget', () => {
    for (const left of [0, 50, 300, 1500]) {
      const r = planRoom({ brief: { ...readBrief('a calm living room'), eco: 'eco' }, products: FIND_PRODUCTS, room: 'living', style: 'organic', budgetLeft: left, back: 'N', country: 'IN' })
      expect(r.pieces.reduce((s, p) => s + (p.product.price || 0), 0)).toBeLessThanOrEqual(left)
    }
  })
  test('honest when a kind has no eco option', () => {
    const r = plan('candles for a calm mood', 'eco')
    const note = r.notes.join(' ')
    if (r.pieces.some((p) => p.product.cat3d === 'candle' && !p.eco)) expect(note).toMatch(/no natural-material/)
  })
})

describe('personal shopper understands eco', () => {
  learnCatalogue(GLOBAL_PRODUCT_CATALOG)
  const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
  cat.shelf = []
  const go = (chat, ...inputs) => inputs.reduce((acc, i) => step(acc.chat, i, cat), { chat })
  const who = [{ key: 'gender', id: 'prefer_not', label: 'Prefer not to say' }, { key: 'age', id: '35', label: '35–54' }]
  const finish = (r) => {
    for (let i = 0; i < 6 && !r.chat.done; i++) {
      const o = r.turn.options?.[0]
      if (!o) break
      r = step(r.chat, o, cat)
    }
    return r
  }

  test('"eco friendly rug" → natural-material rugs first, with a leaf and an honest note', () => {
    let r = go(newChat(), 'an eco friendly rug for the living room, no budget', ...who)
    r = finish(r)
    expect(r.chat.eco).toBe(true)
    expect(r.turn.picks?.[0]?.eco).toBeTruthy()
    expect(r.turn.note || '').toMatch(/natural materials/)
  })
  test('the eco wish stays when the member moves to another piece, and is not a product word', () => {
    let r = go(newChat(), 'sustainable pieces please, a lamp for reading', ...who)
    expect(r.chat.eco).toBe(true)
    expect(r.chat.a.words || []).not.toContain('sustainable')
    r = go(r.chat, 'now a basket for blankets')
    expect(r.chat.eco).toBe(true)
  })
  test('Eco choices in the Catalogue start the chat eco-first; "Eco-friendly versions" button turns it on', () => {
    expect(newChat({ eco: true }).eco).toBe(true)
    let r = finish(go(newChat(), 'a rug for the bedroom, no budget', ...who))
    expect(r.chat.eco).toBe(false)
    const btn = r.turn.follow?.find((f) => f.id === 'eco') || r.turn.options?.find((f) => f.id === 'eco')
    expect(btn?.label).toBe('Eco-friendly versions')
    r = more(r.chat, 'eco', cat)
    expect(r.chat.eco).toBe(true)
  })
})
