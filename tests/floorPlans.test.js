// Daily audit, Dec 30 2026: plans of known size, drawn the way people upload them (thick walls, one thin line, double lines, blueprint,
// small screenshot). Nobody types the width: every room must still be its own room, at a believable size.
import { describe, expect, test } from 'vitest'
import { buildFloor } from '../src/App.jsx'
import { freeSpot } from '../src/homeLayout.js'
import { guessWidthM, wallsFrom } from '../src/planTrace.js'

// walls in metres: [x0, y0, x1, y1]; gaps between pieces are doorways
const HOMES = {
  'two-bedroom flat, 10 m': { w: 10, h: 8, rooms: 5, walls: [[0, 0, 10, 0], [10, 0, 10, 8], [10, 8, 5.4, 8], [4.4, 8, 0, 8], [0, 8, 0, 0], [4.4, 0, 4.4, 2], [4.4, 2.9, 4.4, 4], [0, 4, 1.9, 4], [2.8, 4, 6.4, 4], [7.3, 4, 10, 4], [6.4, 4, 6.4, 5.4], [6.4, 6.3, 6.4, 8], [7.4, 0, 7.4, 1.4], [7.4, 2.3, 7.4, 4]] },
  'studio, 7 m': { w: 7, h: 5.5, rooms: 3, walls: [[0, 0, 7, 0], [7, 0, 7, 5.5], [7, 5.5, 0, 5.5], [0, 5.5, 0, 0], [4.4, 0, 4.4, 1], [4.4, 1.9, 4.4, 5.5], [4.4, 2.8, 5, 2.8], [5.9, 2.8, 7, 2.8]] },
  'house, 15 m': { w: 15, h: 11, rooms: 7, walls: [[0, 0, 15, 0], [15, 0, 15, 11], [15, 11, 8, 11], [7, 11, 0, 11], [0, 11, 0, 0], [5, 0, 5, 2.2], [5, 3.1, 5, 5], [0, 5, 2.4, 5], [3.3, 5, 11.4, 5], [12.3, 5, 15, 5], [10, 0, 10, 2.6], [10, 3.5, 10, 5], [5, 5, 5, 7], [5, 7.9, 5, 11], [10, 5, 10, 8], [10, 8.9, 10, 11], [0, 8, 2, 8], [2.9, 8, 5, 8]] },
}
const LOOKS = {
  'thick walls': { t: 0.2, bg: 255, ink: 0 },
  'one thin line': { t: 0.03, bg: 255, ink: 0 },
  'double lines': { t: 0.2, bg: 255, ink: 0, hollow: true },
  blueprint: { t: 0.08, bg: 60, ink: 240 },
  'photo of paper on a dark table, tilted': { t: 0.08, bg: 230, ink: 60, tilt: 2 },
  'thin with furniture': { t: 0.035, bg: 250, ink: 40, furniture: true },
}
function draw(home, look) {
  const W = 640
  const margin = 40
  const ppm = (W - margin * 2) / home.w
  const H = Math.round(home.h * ppm + margin * 2)
  const f = 2
  const lum = new Uint8Array(W * f * H * f).fill(look.bg)
  const box = (x0, y0, x1, y1, v) => { for (let y = Math.max(0, Math.round(y0)); y < Math.min(H * f, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(W * f, Math.round(x1)); x++) lum[y * W * f + x] = v }
  const px = (m) => (m * ppm + margin) * f
  const half = Math.max(1, (look.t * ppm * f) / 2)
  const paint = (g, v) => { for (const [a, b, c, d] of home.walls) box(px(Math.min(a, c)) - g, px(Math.min(b, d)) - g, px(Math.max(a, c)) + g, px(Math.max(b, d)) + g, v) }
  paint(half, look.ink)
  if (look.hollow) paint(half - 2, look.bg)
  if (look.furniture) for (const [x, y, w, h] of [[0.4, 0.4, 1.4, 1.9], [home.w - 1.8, home.h - 1.2, 1.3, 0.7]]) { box(px(x), px(y), px(x + w), px(y + h), look.ink); box(px(x) + 2, px(y) + 2, px(x + w) - 2, px(y + h) - 2, look.bg) }
  if (look.tilt) {
    const turned = new Uint8Array(lum.length).fill(100) // the table
    const [cx, cy, a] = [W * f / 2, H * f / 2, (look.tilt * Math.PI) / 180]
    for (let y = 0; y < H * f; y++) for (let x = 0; x < W * f; x++) {
      const X = Math.round((x - cx) * Math.cos(a) + (y - cy) * Math.sin(a) + cx)
      const Y = Math.round((y - cy) * Math.cos(a) - (x - cx) * Math.sin(a) + cy)
      if (X >= 0 && Y >= 0 && X < W * f && Y < H * f) turned[y * W * f + x] = lum[Y * W * f + X]
    }
    return wallsFrom(turned, W, H, f)
  }
  return wallsFrom(lum, W, H, f)
}

describe.each(Object.keys(HOMES))('%s', (h) => {
  test.each(Object.keys(LOOKS))('%s', (l) => {
    const home = HOMES[h]
    const det = draw(home, LOOKS[l])
    const wide = guessWidthM(det)
    const f = buildFloor(det, null, wide, 'Floor 1')
    expect(f.rooms.length).toBe(home.rooms)
    expect(wide / home.w).toBeGreaterThan(0.6)
    expect(wide / home.w).toBeLessThan(1.65)
  })
})

test('pieces added one after another never stand inside each other or in a wall', () => {
  const det = draw(HOMES['two-bedroom flat, 10 m'], LOOKS['thick walls'])
  const f = buildFloor(det, null, 10, 'Floor 1')
  const room = [...f.rooms].sort((a, b) => b.area - a.area)[0]
  const items = []
  for (const size of [[2, 0.8, 0.9], [1.2, 0.4, 0.6], [0.8, 0.9, 0.8], [0.5, 0.6, 0.5], [2.4, 0.02, 1.7]]) {
    const piece = { size, cat3d: size[1] < 0.04 ? 'rug' : 'chair' }
    const spot = freeSpot(f, room, piece, items, room.sx, room.sy)
    expect(spot).toBeTruthy()
    items.push({ ...piece, ...spot })
  }
  const box = (o) => { const t = Math.abs(o.yaw) > 0.1; const w = (t ? o.size[2] : o.size[0]) / 2 / f.mpp; const d = (t ? o.size[0] : o.size[2]) / 2 / f.mpp; return [o.px - w, o.py - d, o.px + w, o.py + d] }
  const solid = items.filter((o) => o.cat3d !== 'rug').map(box)
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) { const [a, b] = [solid[i], solid[j]]; expect(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]).toBe(true) }
  expect(freeSpot(f, room, { size: [9, 1, 9], cat3d: 'sofa' }, items, room.sx, room.sy)).toBeNull()
})
