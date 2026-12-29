// Audit, Dec 29 2026: a plan with no width typed must become a home of a believable size, however thin or thick its lines are.
import { describe, expect, test } from 'vitest'
import { guessWidthM } from '../src/App.jsx'

/** A 2 x 2 flat (or one open room) drawn with walls `tw` pixels thick, 800 px wide; returns what detectWalls would. */
function flat(tw, split = true) {
  const W = 900, H = 700
  const walls = new Uint8Array(W * H)
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) walls[y * W + x] = 1 }
  box(50, 50, 850, 50 + tw); box(50, 650 - tw, 850, 650); box(50, 50, 50 + tw, 650); box(850 - tw, 50, 850, 650)
  if (split) { box(450, 50, 450 + tw, 650); box(50, 340, 850, 340 + tw) }
  return { W, H, walls, bbox: [50, 50, 850, 650], tw }
}
const area = (det) => { const w = guessWidthM(det); return w * w * (600 / 800) }

describe('home size when nobody typed a width', () => {
  test.each([2, 3, 4, 5, 6, 8, 12, 18])('a 4-room flat drawn with %i px lines is a flat, not a mansion', (tw) => {
    expect(area(flat(tw))).toBeGreaterThan(25)
    expect(area(flat(tw))).toBeLessThan(150)
  })
  test.each([2, 4, 8, 16])('one open room drawn with %i px lines stays one room', (tw) => {
    expect(area(flat(tw, false))).toBeLessThan(75)
  })
})
