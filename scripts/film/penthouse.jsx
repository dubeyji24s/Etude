// Film only: our own sky-high penthouse (owner, Dec 16, 2026: "filmed in a high-end luxury skyscraper").
// An original glass tower over a night-time sea-front city: a painted skyline all around (sky, towers with lit windows, a curved
// bay of lights, the sea), neighbouring towers for depth, and, for the outside shot, the tower itself with the studio on top.
import { useMemo } from 'react'
import * as THREE from 'three'

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const CX = 4.4, CZ = 4.4            // middle of the studio floor
const FLOOR_X = [-3.2, 12], FLOOR_Z = [-3, 12]

function skyline() {
  const W = 8192, H = 2048, c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d'), r = rnd(20261216)
  const HZ = H * 0.58                                   // horizon
  let gr = g.createLinearGradient(0, 0, 0, HZ)
  gr.addColorStop(0, '#010208'); gr.addColorStop(0.55, '#06102a'); gr.addColorStop(0.86, '#1d1838'); gr.addColorStop(1, '#5a3a3a')
  g.fillStyle = gr; g.fillRect(0, 0, W, HZ)
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.fillRect(r() * W, r() * HZ * 0.6, 2, 2) }
  // the sea
  gr = g.createLinearGradient(0, HZ, 0, H)
  gr.addColorStop(0, '#0b0f1c'); gr.addColorStop(1, '#010205')
  g.fillStyle = gr; g.fillRect(0, HZ, W, H - HZ)
  // three layers of towers, far (dim, small) to near (big, bright)
  const layer = (n, hMin, hMax, wMin, wMax, base, dim, win) => {
    for (let i = 0; i < n; i++) {
      const w = wMin + r() * (wMax - wMin), h = hMin + r() * r() * (hMax - hMin), x = r() * W, y = base - h
      g.fillStyle = `rgb(${6 * dim},${8 * dim},${14 * dim})`; g.fillRect(x, y, w, h)
      for (let yy = y + win; yy < base - win; yy += win * 1.9)
        for (let xx = x + win * 0.6; xx < x + w - win; xx += win * 1.6) {
          if (r() > 0.42) continue
          const k = r(); const col = k < 0.6 ? [255, 206, 140] : k < 0.85 ? [232, 240, 255] : [160, 200, 255]
          g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.45 + r() * 0.55) * dim})`
          g.fillRect(xx, yy, win, win * 1.1)
        }
      if (h > hMax * 0.55) { g.fillStyle = `rgba(255,40,40,${dim})`; g.beginPath(); g.arc(x + w / 2, y - 4, 4, 0, 7); g.fill() }
    }
  }
  layer(420, 20, 260, 18, 60, HZ + 8, 0.55, 3)
  layer(160, 60, 460, 40, 110, HZ + 26, 0.8, 5)
  layer(60, 120, 640, 70, 160, HZ + 60, 1.0, 7)
  // the curved bay of lights along the shore, with its reflection
  g.shadowColor = '#ffcf7a'; g.shadowBlur = 16
  for (let x = 0; x < W; x += 9) {
    const y = HZ + 70 + 46 * Math.sin((x / W) * Math.PI * 2 + 0.6)
    g.fillStyle = `rgba(255,${200 + r() * 40},${120 + r() * 50},0.95)`
    g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill()
  }
  g.shadowBlur = 0
  for (let i = 0; i < 2600; i++) {
    const x = r() * W, y = HZ + 120 + r() * (H - HZ - 140)
    g.fillStyle = `rgba(255,${190 + r() * 50},${130 + r() * 60},${0.05 + r() * 0.16})`
    g.fillRect(x, y, 1 + r() * 3, 6 + r() * 26)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

function facade(seed, lit = 0.3) {
  // 8 window bays x 16 floors per tile: one tile = 12 m wide, 48 m tall
  const W = 512, H = 1024, c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d'), r = rnd(seed)
  g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H)
  const bw = W / 8, fh = H / 16
  for (let f = 0; f < 16; f++)
    for (let k = 0; k < 8; k++) {
      const x = k * bw + 3, y = f * fh + 6, w = bw - 6, h = fh - 14
      const gr = g.createLinearGradient(x, y, x, y + h)
      if (r() < lit) {
        const warm = r() < 0.75, a = 0.35 + r() * 0.5
        gr.addColorStop(0, warm ? `rgba(255,205,140,${a})` : `rgba(215,228,255,${a})`)
        gr.addColorStop(1, warm ? `rgba(180,120,70,${a * 0.7})` : `rgba(120,140,180,${a * 0.7})`)
      } else { gr.addColorStop(0, '#111a2c'); gr.addColorStop(1, '#070b14') }
      g.fillStyle = gr; g.fillRect(x, y, w, h)
    }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}

export function Penthouse({ exterior = false }) {
  const sky = useMemo(() => new THREE.MeshBasicMaterial({ map: skyline(), side: THREE.BackSide, fog: false, toneMapped: false }), [])
  const towers = useMemo(() => {
    const r = rnd(77), out = []
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI * 2, d = 55 + r() * 70
      const x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d
      
      const w = 9 + r() * 12, top = -48 + r() * 30
      const tex = facade(100 + i, 0.18 + r() * 0.25); tex.repeat.set(w / 12, (top + 90) / 48)
      out.push({ x, z, w, d: 9 + r() * 12, top, m: new THREE.MeshBasicMaterial({ map: tex, fog: false }) })
    }
    return out
  }, [])
  const glass = useMemo(() => new THREE.MeshBasicMaterial({ color: '#a9bfdc', transparent: true, opacity: exterior ? 0.1 : 0.05, depthWrite: false, side: THREE.DoubleSide, fog: false }), [exterior])
  const shell = useMemo(() => {
    const t = facade(5, 0.32); t.repeat.set(1.3, 90 / 48)
    return new THREE.MeshBasicMaterial({ map: t, fog: false })
  }, [])
  const slab = useMemo(() => new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.6, metalness: 0.4 }), [])
  const fw = FLOOR_X[1] - FLOOR_X[0], fd = FLOOR_Z[1] - FLOOR_Z[0]
  return (
    <group>
      {/* the city all around, painted on a far cylinder; the horizon sits well below eye level: we are very high up */}
      <mesh position={[CX, -5, CZ]} material={sky}>
        <cylinderGeometry args={[170, 170, 200, 96, 1, true]} />
      </mesh>
      <mesh position={[CX, -105, CZ]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[171, 64]} />
        <meshBasicMaterial color="#010205" fog={false} />
      </mesh>
      {towers.map((t, i) => (
        <mesh key={i} position={[t.x, (t.top - 90) / 2, t.z]} material={t.m}>
          <boxGeometry args={[t.w, t.top + 90, t.d]} />
        </mesh>
      ))}
      {/* glass on the two open sides of the floor */}
      <mesh position={[FLOOR_X[1], 1.525, CZ + 0.5]} rotation-y={Math.PI / 2} material={glass}>
        <planeGeometry args={[fd, 3.05]} />
      </mesh>
      <mesh position={[CX, 1.525, FLOOR_Z[1]]} material={glass}>
        <planeGeometry args={[fw, 3.05]} />
      </mesh>
      {exterior && (
        <group>
          {/* the tower under the studio, its roof slab and crown */}
          <mesh position={[CX - 0.2, -45.2, CZ + 0.5]} material={shell}>
            <boxGeometry args={[fw + 0.4, 90, fd + 0.4]} />
          </mesh>
          <mesh position={[CX - 0.2, -0.1, CZ + 0.5]} material={slab}>
            <boxGeometry args={[fw + 0.6, 0.2, fd + 0.6]} />
          </mesh>
          <mesh position={[CX - 0.2, 3.2, CZ + 0.5]} material={slab}>
            <boxGeometry args={[fw + 0.8, 0.3, fd + 0.8]} />
          </mesh>
          {/* a warm light line around the roof edge */}
          {[[0, fd / 2 + 0.41, fw + 0.82, 0.04], [0, -fd / 2 - 0.41, fw + 0.82, 0.04], [fw / 2 + 0.41, 0, 0.04, fd + 0.82], [-fw / 2 - 0.41, 0, 0.04, fd + 0.82]].map(([dx, dz, sx, sz], i) => (
            <mesh key={'rim' + i} position={[CX - 0.2 + dx, 3.2, CZ + 0.5 + dz]}>
              <boxGeometry args={[sx, 0.05, sz]} />
              <meshBasicMaterial color="#ffcf8a" toneMapped={false} fog={false} />
            </mesh>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position={[FLOOR_X[1], 1.525, FLOOR_Z[0] + (fd * i) / 11]} material={slab}>
              <boxGeometry args={[0.08, 3.05, 0.08]} />
            </mesh>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={'z' + i} position={[FLOOR_X[0] + (fw * i) / 11, 1.525, FLOOR_Z[1]]} material={slab}>
              <boxGeometry args={[0.08, 3.05, 0.08]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}
