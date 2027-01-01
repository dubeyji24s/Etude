// MY HOME BLUEPRINT (owner, Dec 11, 2026: "the blueprint of how the home will actually look — the colour, the house structure and
// the furniture they already placed — has to be correct"). Puts the pieces a member designed in the studio into the matching room
// of their real floor plan: the main piece against a wall, companions beside it, rugs under it, nothing through a wall or
// overlapping. Pure functions on the floor's pixel grid (f.labels = room id per pixel, f.mpp = metres per pixel).

const WALL_KINDS = new Set(['bed', 'sofa', 'cabinet', 'shelf', 'desk', 'tv', 'mirror', 'console', 'dresser', 'bookcase', 'sideboard', 'fridge', 'stove', 'counter', 'wardrobe', 'crib', 'bunk'])
const BESIDE_KINDS = new Set(['sidetable', 'lamp', 'nightstand', 'floorlamp'])
const CORNER_KINDS = new Set(['plant', 'vase'])
const ANCHOR = { bedroom: ['bed'], living: ['sofa'], office: ['desk'], kitchen: ['cabinet', 'counter', 'table'], kids: ['bed', 'bunk', 'crib'] }
const HOUSE_TYPES = { bedroom: ['bedroom'], living: ['living', 'dining'], office: ['office', 'bedroom'], kitchen: ['kitchen'], kids: ['kids', 'bedroom'] }

/** Which house room each designed studio room goes into: same type first, largest first, each house room used once. */
export function matchRooms(floors, designed) {
  const used = new Set()
  const out = []
  const all = floors.flatMap((f, level) => f.rooms.map((r) => ({ r, level })))
  for (const d of designed) {
    const want = HOUSE_TYPES[d.room] || [d.room]
    let hit = null
    for (const t of want) {
      hit = all.filter((x) => x.r.type === t && !used.has(`${x.level}:${x.r.id}`)).sort((a, b) => b.r.area - a.r.area)[0]
      if (hit) break
    }
    if (!hit) continue
    used.add(`${hit.level}:${hit.r.id}`)
    out.push({ ...d, level: hit.level, houseRoom: hit.r })
  }
  return out
}

/** Distance (in pixels) from each pixel of the room to the nearest pixel that is NOT the room, on the room's bounding box. */
function roomGrid(f, id) {
  let x0 = f.W, y0 = f.H, x1 = 0, y1 = 0
  for (let i = 0; i < f.W * f.H; i++) if (f.labels[i] === id) {
    const x = i % f.W, y = (i / f.W) | 0
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(f.W - 1, x1 + 1); y1 = Math.min(f.H - 1, y1 + 1)
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const d = new Float32Array(w * h).fill(Infinity)
  const q = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f.labels[(y + y0) * f.W + x + x0] !== id) { d[y * w + x] = 0; q.push(y * w + x) }
  for (let k = 0; k < q.length; k++) {
    const p = q[k], x = p % w, y = (p / w) | 0
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const n = ny * w + nx
      if (d[n] > d[p] + 1) { d[n] = d[p] + 1; q.push(n) }
    }
  }
  return { x0, y0, w, h, d, at: (x, y) => (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h ? 0 : d[(y - y0) * w + (x - x0)]) }
}

const HALF_PI = Math.PI / 2
const snap = (a) => Math.round(a / HALF_PI) * HALF_PI
const rect = (x, y, yaw, hw, hd) => ({ x, y, yaw, hw, hd, fx: Math.sin(yaw), fy: Math.cos(yaw), rx: Math.cos(yaw), ry: -Math.sin(yaw) })
const pts = (R) => {
  const out = [[R.x, R.y]]
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [-0.5, -1], [0.5, -1], [-0.5, 1], [0.5, 1]]) out.push([R.x + R.rx * R.hw * u + R.fx * R.hd * v, R.y + R.ry * R.hw * u + R.fy * R.hd * v])
  return out
}
const inside = (R, [px, py], pad = 0) => {
  const dx = px - R.x, dy = py - R.y
  return Math.abs(dx * R.rx + dy * R.ry) <= R.hw + pad && Math.abs(dx * R.fx + dy * R.fy) <= R.hd + pad
}
const overlaps = (a, b, pad) => pts(b).some((q) => inside(a, q, pad)) || pts(a).some((q) => inside(b, q, pad))

/** Places pieces ({cat3d, size:[w,h,d]}) in room `room` of floor `f`. Returns [{piece, px, py, yaw}] (pixels; yaw faces into the room). */
export function layoutRoom(f, room, pieces, studioRoom, opts = {}) {
  // directions (Louis's room adjustment): north as a pixel vector; pieces may ask for 'headSouth' (bed), 'eastWall' (mandir,
  // north-east first) or a fixed yaw (prayer mat towards the Qibla)
  const N = opts.north || null
  const E = N ? [-N[1], N[0]] : null
  const g = roomGrid(f, room.id)
  const m = f.mpp
  const step = Math.max(1, Math.round(0.1 / m))
  const gap = 0.06 / m
  const cells = []
  for (let y = g.y0; y < g.y0 + g.h; y += step) for (let x = g.x0; x < g.x0 + g.w; x += step) if (f.labels[y * f.W + x] === room.id) cells.push([x, y, g.at(x, y)])
  if (!cells.length) return []
  const inRoom = (R) => pts(R).every(([x, y]) => f.labels[Math.round(y) * f.W + Math.round(x)] === room.id)
  // the direction from the nearest wall into the room, snapped to the plan's axes
  const into = (x, y) => snap(Math.atan2(g.at(x + 3, y) - g.at(x - 3, y), g.at(x, y + 3) - g.at(x, y - 3)))
  const solid = []
  const anchorKinds = ANCHOR[studioRoom] || []
  const rank = (p) => (anchorKinds.includes(p.cat3d) ? 0 : p.prefer === 'eastWall' && p.cat3d !== 'candle' && p.cat3d !== 'flower' ? 0.5 : p.cat3d === 'rug' && p.yaw == null ? 5 : WALL_KINDS.has(p.cat3d) ? 1 : BESIDE_KINDS.has(p.cat3d) ? 2 : ['table', 'ottoman', 'bench'].includes(p.cat3d) ? 3 : 4)
  const order = [...pieces].sort((a, b) => rank(a) - rank(b) || b.size[0] * b.size[2] - a.size[0] * a.size[2])
  let A = null // the anchor's rectangle
  const out = []
  for (const p of order) {
    const hw = p.size[0] / 2 / m, hd = p.size[2] / 2 / m
    const isRug = p.cat3d === 'rug' && p.yaw == null
    let best = null
    for (const [x, y, wd] of cells) {
      let yaw
      if (p.yaw != null) yaw = p.yaw
      else if (p.prefer === 'eastWall' && E) yaw = Math.atan2(-E[0], -E[1]) // its back to the east wall: you face east praying
      else if (isRug || BESIDE_KINDS.has(p.cat3d) || (A && !WALL_KINDS.has(p.cat3d) && ['table', 'ottoman', 'bench'].includes(p.cat3d))) yaw = A ? A.yaw : into(x, y)
      else if (WALL_KINDS.has(p.cat3d) || CORNER_KINDS.has(p.cat3d)) yaw = into(x, y)
      else yaw = A ? Math.atan2(A.x + A.fx * (A.hd + 0.9 / m) - x, A.y + A.fy * (A.hd + 0.9 / m) - y) : into(x, y)
      const R = rect(x, y, yaw, hw, hd)
      if (!inRoom(R)) continue
      if (!isRug && solid.some((S) => overlaps(S, R, gap))) continue
      let s
      const back = g.at(Math.round(x - R.fx * hd), Math.round(y - R.fy * hd)) // 1 when the back touches the wall
      if (isRug) {
        const cx = A ? A.x + A.fx * (A.hd * 0.35) : room.px, cy = A ? A.y + A.fy * (A.hd * 0.35) : room.py
        s = -Math.hypot(cx - x, cy - y)
      } else if (!A && (anchorKinds.includes(p.cat3d) || WALL_KINDS.has(p.cat3d))) {
        // the main piece: back to a wall, centred on that wall, with open floor in front of it
        const front = g.at(Math.round(x + R.fx * (hd + 1.2 / m)), Math.round(y + R.fy * (hd + 1.2 / m)))
        s = -Math.abs(back - 1) * 4 + Math.min(g.at(Math.round(x - R.rx * hw), Math.round(y - R.ry * hw)), g.at(Math.round(x + R.rx * hw), Math.round(y + R.ry * hw))) * 0.3 + (front > 0 ? 6 : -20)
      } else if (BESIDE_KINDS.has(p.cat3d) && A) {
        // beside the anchor, level with its back
        const side = A.hw + hw + gap * 1.5, along = -A.hd + hd + gap
        const t = [1, -1].map((k) => [A.x + A.rx * side * k + A.fx * along, A.y + A.ry * side * k + A.fy * along])
        s = -Math.min(...t.map(([tx, ty]) => Math.hypot(tx - x, ty - y))) * 3
      } else if (WALL_KINDS.has(p.cat3d)) {
        s = -Math.abs(back - 1) * 4 - (A ? Math.abs(Math.hypot(A.x - x, A.y - y) - (A.hd + 1.8 / m)) * 0.15 : 0)
      } else if (CORNER_KINDS.has(p.cat3d)) {
        s = -wd * 3 - (A ? Math.hypot(A.x - x, A.y - y) * 0.05 : 0)
      } else if (A && ['table', 'ottoman', 'bench'].includes(p.cat3d)) {
        // in front of the anchor (coffee table before the sofa, bench at the foot of the bed)
        const d = A.hd + hd + (p.cat3d === 'bench' ? gap : 0.4 / m)
        s = -Math.hypot(A.x + A.fx * d - x, A.y + A.fy * d - y) * 2
      } else if (A) {
        // chairs and the rest: around the front of the anchor, facing it
        const d = A.hd + 1.1 / m
        s = -Math.abs(Math.hypot(A.x + A.fx * d - x, A.y + A.fy * d - y) - (A.hw * 0.9 + hw)) * 2
      } else s = wd
      if (N && p.prefer === 'headSouth') s += 8 * (R.fx * N[0] + R.fy * N[1]) // front to the north = head to the south
      if (E && p.prefer === 'eastWall') {
        // against the east wall, the north-east corner first; candles and flowers beside it
        s = -Math.abs(back - 1) * 4 + ((x - room.px) * E[0] + (y - room.py) * E[1]) * 0.25 + ((x - room.px) * N[0] + (y - room.py) * N[1]) * 0.06
        if (p.cat3d === 'candle' || p.cat3d === 'flower' || p.cat3d === 'pillow' || p.cat3d === 'ottoman') s = -wd * 0.2 + ((x - room.px) * E[0] + (y - room.py) * E[1]) * 0.25
      }
      if (p.yaw != null) s = Math.min(wd, 0.6 / m) // a prayer mat: on open, clean floor
      if (!best || s > best.s) best = { R, s }
    }
    if (!best) continue
    if (!isRug) solid.push(best.R)
    if (!A && (anchorKinds.includes(p.cat3d) || WALL_KINDS.has(p.cat3d))) A = best.R
    out.push({ piece: p, px: best.R.x, py: best.R.y, yaw: best.R.yaw })
  }
  return out
}

/**
 * Where to stand when you enter a room (Jan 1, 2027: the first view of a new home was pressed into a wall, half the screen black).
 * Every spot of the room on a fine grid is tried, each way you could look from it; the winner sees the most of its own room across
 * the whole picture (not just one long line along a wall) and keeps its distance from the walls.
 * inRoom(x, z) -> is this floor of the room you may stand on; spots: [[x, z]] candidates in metres. Returns [x, z, yaw] or null.
 */
export function openView(inRoom, spots, { dirs = 32, fov = 4, reach = 9 } = {}) {
  let best = null
  const dir = Array.from({ length: dirs }, (_, a) => [Math.sin((a / dirs) * Math.PI * 2), Math.cos((a / dirs) * Math.PI * 2)])
  const d = new Float32Array(dirs)
  for (const [x, z] of spots) {
    if (!inRoom(x, z)) continue
    let clear = Infinity
    for (let a = 0; a < dirs; a++) {
      let t = 0
      while (t < reach && inRoom(x - dir[a][0] * (t + 0.15), z - dir[a][1] * (t + 0.15))) t += 0.15
      d[a] = t
      if (t < clear) clear = t
    }
    for (let a = 0; a < dirs; a++) {
      // what the camera sees: the middle counts most, both edges of the picture must be open too
      let sum = 0
      let edge = Infinity
      for (let k = -fov; k <= fov; k++) {
        const v = d[(a + k + dirs) % dirs]
        sum += Math.min(v, 6) * (1 - Math.abs(k) / (fov * 2))
        if (v < edge) edge = v
      }
      const s = sum / (fov * 1.5) + Math.min(edge, 1.5) * 1.2 + Math.min(clear, 0.45) * 2
      if (!best || s > best.s) best = { s, x, z, yaw: (a / dirs) * Math.PI * 2 }
    }
  }
  return best ? [best.x, best.z, best.yaw] : null
}
