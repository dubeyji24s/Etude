// Film mode: renders the real Étude studio scene with a camera driven frame by frame (dev server only, for 4K ad clips).
// Open /film.html on `npm run dev`; scripts/film/render.cjs drives window.__film.
import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { Penthouse } from './penthouse.jsx'
import { Scene, planRoom } from '../../src/App.jsx'

function Driver({ onReady }) {
  const { camera, invalidate, gl, clock, scene } = useThree()
  useEffect(() => {
    const tgt = new THREE.Vector3()
        // film time is set by hand (frames take seconds to render; animations must move 1/24 s per frame)
    clock.autoStart = false
    clock.running = false
    window.__film.frame = (pos, look, fov = 36, time = 0) => {
      clock.elapsedTime = time
      if (window.__film.noFog) gl && (window.__film.scene.fog = null)
      camera.position.set(...pos)
      tgt.set(...look)
      camera.lookAt(tgt)
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
      invalidate()
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))
    }
    window.__film.warm = async (n = 100) => { for (let i = 0; i < n; i++) { invalidate(); await new Promise((r) => requestAnimationFrame(r)) } return true }
    window.__film.gl = gl
    window.__film.scene = scene
    onReady()
  }, [camera, invalidate, gl, clock, onReady])
  return null
}

function Film() {
  const [shot, setShot] = useState(null)
  const [ready, setReady] = useState(0)
  useEffect(() => {
    window.__film = { set: (s) => { window.__film.ready = false; window.__film.noFog = !!s.penthouse; setShot({ ...s, k: Math.random() }) } }
  }, [])
  const cfg = useMemo(() => {
    if (!shot) return null
    const rc = { ...planRoom(shot.room, shot.style, shot.budget || 15000).rc, extras: [] , ...(shot.rc || {}) }
    return { room: shot.room, style: shot.style, [shot.room]: rc, led: shot.led || null, wallColor: shot.wallColor }
  }, [shot])
  const registry = useMemo(() => ({ anchors: new Map(), els: new Map(), hovered: null }), [])
  if (!cfg) return null
  return (
    <Canvas key={shot.k} shadows="soft" frameloop="demand" dpr={1} camera={{ position: [4, 2, 3], fov: 36, near: 0.05, far: 400 }}
      gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}>
      <Scene cfg={cfg} stage="hero" preset="full" nonce={0} showcase={false} setHovered={() => {}} onPick={() => {}} registry={registry} moveExtra={() => {}} lite={!!shot.lite} film penthouse={!!shot.penthouse} />
      {shot.penthouse && <Penthouse exterior={!!shot.exterior} />}
      <Driver onReady={() => { window.__film.ready = true; setReady((r) => r + 1) }} />
    </Canvas>
  )
}
createRoot(document.getElementById('root')).render(<Film />)
