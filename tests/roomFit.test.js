/**
 * Room fit (owner, Dec 12): a room type opened at any budget keeps its defining piece and its seats (a home cinema always
 * has its screen and at least 3 seats), is within the budget or honestly says it doesn't fit, and from ₹3L up always fits.
 * Same checks as scripts/test-roomfit.mjs, run in CI without a browser.
 */
import { describe, expect, test } from 'vitest'
import '../src/App.jsx'
import { ROOM_TYPES } from '../src/roomTypes.js'
import { toUsd } from '../src/currency.js'

const SEAT = new Set(['sofa', 'chair', 'recliner', 'club', 'wing', 'chaise', 'ottoman', 'bench', 'beanbag', 'bed', 'gaming', 'rocker', 'egg', 'barstool', 'stool', 'pouf', 'banquette', 'wishbone', 'windsor', 'dining', 'slipper', 'barrel', 'swivel', 'lounge', 'papasan', 'shell', 'office', 'cane', 'sling'])
const BUDGETS_INR = [100000, 150000, 300000, 750000, 1500000]
const rooms = [...ROOM_TYPES, ...['bedroom', 'living', 'kitchen', 'office', 'kids', 'patio', 'balcony'].map((b) => ({ id: b, base: b, extras: [] }))]

describe.each(rooms.map((t) => [t.id, t]))('%s', (_, t) => {
  test.each(BUDGETS_INR)('at ₹%i', (inr) => {
    for (const style of ['obsidian', 'organic']) {
      const budget = toUsd(inr)
      const f = t.extras.length ? window.__fitRoomType(t.id, style, budget) : window.__fitBase(t.base, style, budget)
      const names = new Set(f.pieces.map((p) => p.x.name))
      if (t.extras[0]) expect(names, `${style}: keeps ${t.extras[0].name}`).toContain(t.extras[0].name)
      if (t.extras.some((x) => SEAT.has(x.cat3d))) {
        expect(f.minSeats).toBeGreaterThanOrEqual(1)
        expect(f.seats, `${style}: seats`).toBeGreaterThanOrEqual(f.minSeats)
      }
      if (t.id === 'home-cinema') expect(f.seats, `${style}: cinema seats`).toBeGreaterThanOrEqual(3)
      // honest: "fits" means within the budget, and "doesn't fit" means it isn't
      expect(f.fits, `${style}: fits flag matches total`).toBe(f.total <= budget + 0.01)
      if (inr >= 300000) expect(f.fits, `${style}: fits from ₹3L up`).toBe(true)
    }
  })
})
