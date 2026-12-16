// node scripts/film/render.cjs <outDir> <W> <H> [preview]  — renders every shot of shots.json as JPEG frames (FPS env, default 24)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path')
const [out, W, H, preview] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5] === 'preview']
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const shots = JSON.parse(fs.readFileSync(path.join(__dirname, 'shots.json'))).filter((s) => !only || only.includes(s.id))
const vertical = H > W
const FPS = +(process.env.FPS || 24)
const ease = (t) => t * t * (3 - 2 * t) // smoothstep: slow in, slow out
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.goto('http://localhost:' + (process.env.FILM_PORT || 5179) + '/film.html'); await p.waitForFunction(() => window.__film)
  for (const s of shots) {
    await p.evaluate((s) => window.__film.set(s), { ...s.setup, lite: !!process.env.LITE })
    await p.waitForFunction(() => window.__film.ready, null, { timeout: 300000 })
    await p.evaluate(() => window.__film.warm(3))
    // the first frames after a room loads can show the old camera: render the opening pose a few times first
    for (let k = 0; k < 3; k++) await p.evaluate(([pos, tgt, fov]) => window.__film.frame(pos, tgt, fov), [s.a.pos, s.a.tgt, vertical ? s.vfov : s.fov, 10])
    const n = Math.round(s.sec * FPS); const idx = preview ? [0, Math.floor(n / 2), n - 1] : [...Array(n).keys()]
    const t0 = Date.now()
    for (const i of idx) {
      const f = `${out}/${s.id}_${String(i).padStart(3, '0')}.jpg`
      if (!preview && fs.existsSync(f)) continue
      const t = ease(i / (n - 1))
      await p.evaluate(([pos, tgt, fov, time]) => window.__film.frame(pos, tgt, fov, time), [lerp(s.a.pos, s.b.pos, t), lerp(s.a.tgt, s.b.tgt, t), vertical ? s.vfov : s.fov, 10 + i / FPS])
      await p.screenshot({ path: f, type: 'jpeg', quality: 95 })
    }
    console.log(s.id, idx.length, 'frames', Math.round((Date.now() - t0) / 1000), 's')
  }
  await b.close()
})()
