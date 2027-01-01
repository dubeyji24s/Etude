// Daily audit, Jan 1 2027: the paper round a floor plan is never a room, however narrow the margin; the first view is inside, off the walls.
import { describe, expect, test } from 'vitest'
import { buildFloor, guessWidthM, roomShot } from '../src/App.jsx'
import { layoutRoom } from '../src/homeLayout.js'

/** Two rooms joined by a door, drawn with `m` pixels of empty paper round them. */
function plan(m, tw = 6, W0 = 500, H0 = 360) {
  const W = W0 + m * 2, H = H0 + m * 2
  const walls = new Uint8Array(W * H)
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) walls[(y + m) * W + x + m] = 1 }
  box(0, 0, W0 - 1, tw); box(0, H0 - 1 - tw, W0 - 1, H0 - 1); box(0, 0, tw, H0 - 1); box(W0 - 1 - tw, 0, W0 - 1, H0 - 1)
  box(250, 0, 250 + tw, 140); box(250, 185, 250 + tw, H0 - 1)
  return { W, H, walls, bbox: [m, m, m + W0 - 1, m + H0 - 1], tw }
}

describe('My Home in 3D stays inside the house', () => {
  test.each([0, 2, 8, 20, 35, 60, 120])('a margin of %i px', (m) => {
    const det = plan(m)
    const f = buildFloor(det, null, guessWidthM(det), 'Ground floor')
    expect(f.rooms.length).toBe(2)
    const [x0, y0, x1, y1] = det.bbox
    for (let i = 0; i < f.W * f.H; i++) if (f.labels[i]) { const x = i % f.W, y = (i / f.W) | 0; if (x < x0 || x > x1 || y < y0 || y > y1) throw new Error(`floor outside the house at ${x},${y}`) }
    for (const r of f.rooms) {
      const [x, z, yaw] = roomShot(f, (r.px - f.cx) * f.mpp, (r.py - f.cy) * f.mpp)
      const at = (X, Z) => f.labels[Math.round(Z / f.mpp + f.cy) * f.W + Math.round(X / f.mpp + f.cx)]
      expect(at(x, z)).toBe(r.id)
      // open floor ahead and to both edges of the picture
      for (const d of [-0.5, 0, 0.5]) expect(at(x - Math.sin(yaw + d) * 1, z - Math.cos(yaw + d) * 1)).toBe(r.id)
      // and a rug always finds its floor
      expect(layoutRoom(f, r, [{ cat3d: 'sofa', size: [2.1, 0.8, 0.9] }, { cat3d: 'rug', size: [2, 0.01, 2] }], 'living').length).toBe(2)
    }
  })
})
