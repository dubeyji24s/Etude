/*
 * FLOOR-PLAN WALL TRACER (on device, no network)
 *
 * Owner, Dec 10, 2026: "I uploaded a blueprint just for fun to test but it failed. Correct it and make sure it doesn't happen
 * again." The first tracer only understood plans whose walls are thick, solid black bands. Real plans also come as:
 *   - architectural line drawings: walls drawn as two thin parallel lines (the stock-photo plan that failed),
 *   - single thin lines, scans and phone photos of paper (grey, uneven light), watermarked previews,
 *   - true blueprints: white lines on blue.
 * So two tracers run and the better one wins:
 *   A. "solid walls": the thickest strokes (the original method),
 *   B. "line walls": long straight horizontal / vertical strokes, with double lines closed into one solid wall.
 * Short strokes (text, furniture, door arcs, trees), the drawing's frame, dimension lines and stray marks outside the
 * building are dropped. Only a picture with no plan in it at all is refused.
 *
 * Pure functions over canvas pixels; `traceMask` works on a plain luminance array so it can be tested anywhere.
 */

/** Square min/max filter (erode / dilate) on a 0/1 mask, separable, via prefix sums. Out of bounds never blocks erosion. */
export function morph(src, W, H, r, dilate) {
  if (r <= 0) return src.slice()
  const pass = (inp, len, count, idx) => {
    const out = new Uint8Array(W * H)
    const pre = new Int32Array(len + 1)
    for (let line = 0; line < count; line++) {
      for (let i = 0; i < len; i++) pre[i + 1] = pre[i] + inp[idx(line, i)]
      for (let i = 0; i < len; i++) {
        const a = Math.max(0, i - r)
        const b = Math.min(len - 1, i + r)
        const n = pre[b + 1] - pre[a]
        out[idx(line, i)] = dilate ? (n > 0 ? 1 : 0) : n === b - a + 1 ? 1 : 0
      }
    }
    return out
  }
  const h = pass(src, W, H, (y, x) => y * W + x)
  return pass(h, H, W, (x, y) => y * W + x)
}

/** 4-connected components over mask; returns { lab, comps:[{id, n, sx, sy, minX..}] }. */
export function components(mask, W, H) {
  const lab = new Int32Array(W * H)
  const comps = []
  const st = []
  for (let s0 = 0; s0 < W * H; s0++) {
    if (!mask[s0] || lab[s0]) continue
    const id = comps.length + 1
    const c = { id, n: 0, sx: 0, sy: 0, minX: W, minY: H, maxX: 0, maxY: 0 }
    lab[s0] = id
    st.push(s0)
    while (st.length) {
      const q = st.pop()
      const x = q % W
      const y = (q / W) | 0
      c.n++
      c.sx += x
      c.sy += y
      if (x < c.minX) c.minX = x
      if (x > c.maxX) c.maxX = x
      if (y < c.minY) c.minY = y
      if (y > c.maxY) c.maxY = y
      if (x > 0 && mask[q - 1] && !lab[q - 1]) (lab[q - 1] = id), st.push(q - 1)
      if (x < W - 1 && mask[q + 1] && !lab[q + 1]) (lab[q + 1] = id), st.push(q + 1)
      if (y > 0 && mask[q - W] && !lab[q - W]) (lab[q - W] = id), st.push(q - W)
      if (y < H - 1 && mask[q + W] && !lab[q + W]) (lab[q + W] = id), st.push(q + W)
    }
    comps.push(c)
  }
  return { lab, comps }
}

/** Run lengths of ink along rows (hr) and columns (vr): a pixel's local stroke thickness is min(hr, vr). */
function runs(ink, W, H) {
  const hr = new Uint16Array(W * H)
  const vr = new Uint16Array(W * H)
  for (let y = 0; y < H; y++) {
    let x = 0
    while (x < W) {
      if (!ink[y * W + x]) {
        x++
        continue
      }
      let e = x
      while (e < W && ink[y * W + e]) e++
      for (let i = x; i < e; i++) hr[y * W + i] = e - x
      x = e
    }
  }
  for (let x = 0; x < W; x++) {
    let y = 0
    while (y < H) {
      if (!ink[y * W + x]) {
        y++
        continue
      }
      let e = y
      while (e < H && ink[e * W + x]) e++
      for (let i = y; i < e; i++) vr[i * W + x] = e - y
      y = e
    }
  }
  return { hr, vr }
}

const count = (m) => {
  let n = 0
  for (let i = 0; i < m.length; i++) n += m[i]
  return n
}

function bboxOf(m, W, H) {
  let minX = W, minY = H, maxX = -1, maxY = -1
  for (let i = 0; i < W * H; i++)
    if (m[i]) {
      const x = i % W
      const y = (i / W) | 0
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  return maxX < 0 ? null : [minX, minY, maxX, maxY]
}

/**
 * Drops what is not the building: the drawing's frame (a thin rectangle hugging the picture's edge), solid blobs (logos,
 * buttons in a screenshot, a filled title block) and marks that sit apart from the structure (dimension lines, north arrows,
 * landscaping, notes). Wall pieces separated only by door and window openings are joined before choosing, so the whole house
 * is kept, plus any separate wing at least a sixth the size of the main one.
 */
function keepBuilding(mask, W, H, minExtent) {
  const S = Math.max(W, H)
  const { lab, comps } = components(mask, W, H)
  const drop = new Set()
  for (const c of comps) {
    const bw = c.maxX - c.minX + 1
    const bh = c.maxY - c.minY + 1
    if (Math.max(bw, bh) < minExtent) drop.add(c.id)
    else if (c.n > bw * bh * 0.55 && Math.min(bw, bh) > S * 0.035) drop.add(c.id) // a filled blob, not a wall
    else if (bw > W * 0.9 && bh > H * 0.9) {
      // a frame is hollow: almost none of its pixels are away from its own border
      const m = Math.max(4, Math.round(Math.min(W, H) * 0.04))
      let inner = 0
      for (let y = c.minY + m; y <= c.maxY - m; y += 2) for (let x = c.minX + m; x <= c.maxX - m; x += 2) if (lab[y * W + x] === c.id) inner++
      if (inner * 4 < c.n * 0.02) drop.add(c.id)
    }
  }
  const kept = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) kept[i] = mask[i] && !drop.has(lab[i]) ? 1 : 0
  // join across openings, then keep the biggest structure (by real wall pixels)
  const joined = morph(kept, W, H, Math.max(2, Math.round(S * 0.016)), true)
  const { lab: jl, comps: jc } = components(joined, W, H)
  if (!jc.length) return kept
  const real = new Float64Array(jc.length + 1)
  for (let i = 0; i < W * H; i++) if (kept[i]) real[jl[i]]++
  let best = 1
  for (let k = 2; k <= jc.length; k++) if (real[k] > real[best]) best = k
  const keep = new Set([best])
  for (let k = 1; k <= jc.length; k++) if (k !== best && real[k] >= real[best] / 6) keep.add(k)
  const out = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) out[i] = kept[i] && keep.has(jl[i]) ? 1 : 0
  return out
}

/** Local-contrast ink: darker than the paper around it, so uneven light, grey paper and pale watermarks do not matter. */
function inkOf(lum, W, H) {
  // a blueprint (light lines on a dark ground) is read inverted
  const hist = new Uint32Array(256)
  for (let i = 0; i < lum.length; i++) hist[lum[i]]++
  let acc = 0, median = 0
  for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= lum.length / 2) {
    median = v
    break
  }
  const L = median < 110 ? lum.map((v) => 255 - v) : lum
  const R = Math.max(6, Math.round(Math.max(W, H) / 45))
  const I = new Float64Array((W + 1) * (H + 1))
  for (let y = 0; y < H; y++) {
    let row = 0
    for (let x = 0; x < W; x++) {
      row += L[y * W + x]
      I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row
    }
  }
  // Otsu for the darkest marks (big solid walls darker than any window around them)
  const h2 = new Uint32Array(256)
  for (let i = 0; i < L.length; i++) h2[L[i]]++
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * h2[i]
  let sB = 0, wB = 0, best = 0, T = 110
  for (let t = 0; t < 256; t++) {
    wB += h2[t]
    if (!wB) continue
    const wF = L.length - wB
    if (!wF) break
    sB += t * h2[t]
    const mB = sB / wB
    const mF = (sum - sB) / wF
    const between = wB * wF * (mB - mF) * (mB - mF)
    if (between > best) (best = between), (T = t)
  }
  const dark = Math.min(T, 100)
  // how dark this picture's ink gets compared with its paper: faint, shrunken drawings get a gentler threshold
  let acc2 = 0, D = 0, P = 255
  for (let v = 0; v < 256; v++) if ((acc2 += h2[v]) >= L.length * 0.01) {
    D = v
    break
  }
  acc2 = 0
  for (let v = 0; v < 256; v++) if ((acc2 += h2[v]) >= L.length * 0.5) {
    P = v
    break
  }
  const delta = Math.max(9, Math.min(60, (P - D) * 0.3))
  const ink = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1)
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1)
      const s = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]
      const mean = s / ((x1 - x0) * (y1 - y0))
      const v = L[y * W + x]
      ink[y * W + x] = v <= dark || (v < P - delta * 0.8 && v < mean - delta) ? 1 : 0
    }
  }
  return ink
}

/** A. Solid walls: keep the thickest strokes (the original method). */
function solidWalls(ink, W, H) {
  const { hr, vr } = runs(ink, W, H)
  const th = []
  const cap = Math.max(4, Math.round(Math.max(W, H) * 0.03)) // thicker than this is a blob (a logo, a button), not a wall
  for (let i = 0; i < W * H; i++) if (ink[i]) {
    const t = Math.min(hr[i], vr[i])
    if (t <= cap) th.push(t)
  }
  th.sort((a, b) => a - b)
  const tw = Math.max(2, th.length ? th[Math.floor(th.length * 0.8)] : 3)
  // the outer walls are often drawn thicker than the inner ones: try the gentler opening too and keep whichever finds more house
  const at = (r, t) => {
    const walls = morph(morph(ink, W, H, r, false), W, H, r, true)
    const { lab, comps } = components(walls, W, H)
    const keep = new Set(comps.filter((c) => c.n > t * t * 10 || Math.max(c.maxX - c.minX, c.maxY - c.minY) > t * 8).map((c) => c.id))
    for (let i = 0; i < W * H; i++) walls[i] = keep.has(lab[i]) ? 1 : 0
    return keepBuilding(walls, W, H, t * 8)
  }
  const r = Math.max(1, Math.floor(tw * 0.34))
  let walls = at(r, tw)
  if (r > 1) {
    const tw2 = Math.max(2, Math.round(tw * 0.6))
    const w2 = at(1, tw2)
    const n1 = count(walls), n2 = count(w2)
    const b1 = bboxOf(walls, W, H), b2 = bboxOf(w2, W, H)
    const area = (b) => (b ? (b[2] - b[0]) * (b[3] - b[1]) : 0)
    // more of the building, without turning into a page of text and furniture
    if (n2 > n1 * 1.6 && area(b2) >= area(b1) && n2 < W * H * 0.12) return { walls: w2, tw: tw2 }
  }
  return { walls, tw }
}

/** B. Line walls: long straight strokes; double lines closed into one solid wall. */
function lineWalls(ink, W, H, loose = false) {
  const S = Math.max(W, H)
  const { hr, vr } = runs(ink, W, H)
  // thin strokes only: a filled area (a watermark band, a dark title block) is not a line
  const maxT = Math.max(3, Math.round(S * 0.012))
  const thin = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) thin[i] = ink[i] && Math.min(hr[i], vr[i]) <= maxT ? 1 : 0
  const Lmin = Math.max(12, Math.round(S * 0.045))
  const gap = Math.max(1, Math.round(S * 0.0015))
  const hLines = new Uint8Array(W * H)
  const vLines = new Uint8Array(W * H)
  const scan = (out, len, count, idx) => {
    for (let a = 0; a < count; a++) {
      let i = 0
      while (i < len) {
        if (!thin[idx(a, i)]) {
          i++
          continue
        }
        // a run that may hop tiny breaks (anti-aliasing, a dashed scan)
        let e = i, last = i
        while (e < len && e - last <= gap + 1) {
          if (thin[idx(a, e)]) last = e
          e++
        }
        if (last - i + 1 >= Lmin) for (let k = i; k <= last; k++) out[idx(a, k)] = 1
        i = last + 1
      }
    }
  }
  scan(hLines, W, H, (y, x) => y * W + x)
  scan(vLines, H, W, (x, y) => y * W + x)
  // a double-line wall: two parallel long lines a wall's thickness apart become one solid band
  const maxGap = Math.max(4, Math.round(S * 0.02))
  const fill = new Uint8Array(W * H)
  const pair = (src, len, count, idx) => {
    for (let a = 0; a < count; a++) {
      let prev = -1
      for (let i = 0; i < len; i++) {
        if (!src[idx(a, i)]) continue
        if (prev >= 0 && i - prev > 2 && i - prev <= maxGap) for (let k = prev + 1; k < i; k++) fill[idx(a, k)] = 1
        // skip the rest of this line's own thickness
        while (i + 1 < len && src[idx(a, i + 1)]) i++
        prev = i
      }
    }
  }
  pair(hLines, H, W, (x, y) => y * W + x) // horizontal lines pair up and down a column
  pair(vLines, W, H, (y, x) => y * W + x) // vertical lines pair across a row
  const lines = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) lines[i] = hLines[i] || vLines[i] || fill[i] ? 1 : 0
  let walls = morph(morph(lines, W, H, 1, true), W, H, 1, false)
  // a drawing of double-line walls: outlines that never pair (a bed, a table, a rug) are furniture, not walls
  if (!loose && count(fill) > count(hLines) + count(vLines)) {
    const { lab, comps } = components(walls, W, H)
    const paired = new Uint8Array(comps.length + 1)
    for (let i = 0; i < W * H; i++) if (fill[i] && lab[i]) paired[lab[i]] = 1
    for (let i = 0; i < W * H; i++) if (lab[i] && !paired[lab[i]]) walls[i] = 0
  }
  walls = keepBuilding(walls, W, H, Lmin * 1.5)
  // thickness: typical solid band across the walls
  const { hr: h2, vr: v2 } = runs(walls, W, H)
  const th = []
  for (let i = 0; i < W * H; i += 3) if (walls[i]) th.push(Math.min(h2[i], v2[i]))
  th.sort((a, b) => a - b)
  const tw = Math.max(2, th.length ? th[Math.floor(th.length * 0.6)] : 3)
  return { walls, tw }
}

/** Picks the tracer that found the building. Works on luminance (0-255) at any size. */
export function traceMask(lum, W, H) {
  const ink = inkOf(lum, W, H)
  const A = solidWalls(ink, W, H)
  const B = lineWalls(ink, W, H)
  const area = W * H
  const nA = count(A.walls)
  const nB = count(B.walls)
  const bA = bboxOf(A.walls, W, H)
  const bB = bboxOf(B.walls, W, H)
  const span = (b) => (b ? Math.min((b[2] - b[0]) / W, (b[3] - b[1]) / H) : 0)
  // solid walls win when they outline the same building the lines do (they are the cleaner trace)
  const solidWallsAreThick = A.tw >= Math.max(4, Math.max(W, H) * 0.005)
  const aGood = solidWallsAreThick && nA >= area * 0.004 && bA && (!bB || ((bA[2] - bA[0]) >= (bB[2] - bB[0]) * 0.7 && (bA[3] - bA[1]) >= (bB[3] - bB[1]) * 0.7))
  let pick = aGood ? { ...A, mode: 'solid' } : nB >= area * 0.003 && span(bB) > 0.12 ? { ...B, mode: 'lines' } : nA >= area * 0.004 ? { ...A, mode: 'solid' } : null
  // busy drawings (planting, paving, furniture drawn in the same thin line as the walls): when the strict readings only found a
  // corner of the house, every long straight line counts
  const pb = pick ? bboxOf(pick.walls, W, H) : null
  if (!pick || span(pb) < 0.35 || count(pick.walls) < area * 0.012) {
    const C = lineWalls(ink, W, H, true)
    const bC = bboxOf(C.walls, W, H)
    const nC = count(C.walls)
    if (nC >= area * 0.003 && span(bC) > Math.max(0.12, span(pb) * 1.4)) pick = { ...C, mode: 'lines' }
  }
  return pick
}

/** Last resort: a rectangle around where the drawing is (its ink, ignoring stray marks at the edges). */
function outlineWalls(lum, W, H) {
  const ink = inkOf(lum, W, H)
  const xs = new Uint32Array(W), ys = new Uint32Array(H)
  let n = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink[y * W + x]) (xs[x]++, ys[y]++, n++)
  if (n < W * H * 0.002) return null
  const edge = (arr) => {
    const tot = arr.reduce((a, b) => a + b, 0)
    let a = 0, lo = 0, hi = arr.length - 1
    for (let i = 0; i < arr.length; i++) if ((a += arr[i]) > tot * 0.02) { lo = i; break }
    a = 0
    for (let i = arr.length - 1; i >= 0; i--) if ((a += arr[i]) > tot * 0.02) { hi = i; break }
    return [lo, hi]
  }
  const [x0, x1] = edge(xs), [y0, y1] = edge(ys)
  if (x1 - x0 < W * 0.15 || y1 - y0 < H * 0.15) return null
  const tw = Math.max(3, Math.round(Math.max(W, H) * 0.008))
  const walls = new Uint8Array(W * H)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x - x0 < tw || x1 - x < tw || y - y0 < tw || y1 - y < tw) walls[y * W + x] = 1
  return { walls, tw, mode: 'outline' }
}

/** The image -> wall mask on a grid ~640 px across, as the 3D builder expects. */
export function detectWalls(img) {
  const NW = img.naturalWidth || img.videoWidth || img.width
  const NH = img.naturalHeight || img.videoHeight || img.height
  const k = 640 / Math.max(NW, NH)
  const W = Math.max(64, Math.round(NW * k))
  const H = Math.max(64, Math.round(NH * k))
  // trace at up to twice that, so the 1-2 px lines of an architectural drawing survive the downscale
  const f = Math.max(1, Math.min(2, Math.floor(Math.max(NW, NH) / 640)))
  const WW = W * f
  const HH = H * f
  const cv = document.createElement('canvas')
  cv.width = WW
  cv.height = HH
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WW, HH)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, WW, HH)
  const d = ctx.getImageData(0, 0, WW, HH).data
  const lum = new Uint8Array(WW * HH)
  for (let i = 0; i < WW * HH; i++) lum[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])
  let got = traceMask(lum, WW, HH)
  // never a dead end: when no walls can be read, the drawing's own outline becomes the outer walls
  if (!got || !bboxOf(got.walls, WW, HH)) got = outlineWalls(lum, WW, HH)
  if (!got) throw new Error('We could not find a floor plan in this picture. Try a straight-on photo or screenshot of the whole plan, or load the sample duplex.')
  // back to the builder's grid: a cell is wall if any of its pixels is
  const walls = new Uint8Array(W * H)
  for (let y = 0; y < HH; y++) for (let x = 0; x < WW; x++) if (got.walls[y * WW + x]) walls[((y / f) | 0) * W + ((x / f) | 0)] = 1
  const bbox = bboxOf(walls, W, H)
  return { W, H, walls, tw: Math.max(2, Math.round(got.tw / f)), bbox, mode: got.mode }
}
