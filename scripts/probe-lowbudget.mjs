import { createRequire } from 'module'
import { createServer } from 'vite'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
process.chdir('/home/user/etude-global')
const server = await createServer({ root: '/home/user/etude-global', server: { port: 5198, strictPort: false }, logLevel: 'error' })
await server.listen()
const b = await chromium.launch(); const p = await b.newPage()
await p.goto(server.resolvedUrls.local[0]); await p.waitForFunction(() => window.__fitRoomType && window.__fitBase, null, { timeout: 120000 })
const plans = await p.evaluate((rooms) => rooms.filter((r) => !r.includes('-')).map((r) => [10000, 30000, 60000, 88000, 150000, 300000].map((inr) => { const x = window.__planRoom(r, 'organic', inr / 88); return { r, inr, total: Math.round(x.total * 88), fits: x.fits, rc: x.rc } })), process.argv.slice(2))
for (const row of plans.flat()) console.log(row.r, '₹' + row.inr, 'fits', row.fits, '₹' + row.total, JSON.stringify(row.rc))
const rows = await p.evaluate(async (rooms) => {
  const { ROOM_TYPES } = await import('/src/roomTypes.js')
  const out = []
  for (const id of rooms) for (const inr of [88000, 150000, 300000]) {
    const t = ROOM_TYPES.find((x) => x.id === id)
    const f = t ? window.__fitRoomType(id, 'organic', inr / 88) : window.__fitBase(id, 'organic', inr / 88)
    out.push({ id, inr, fits: f.fits, total: Math.round(f.total * 88), pieces: f.pieces.map((q) => (q.sub ? q.p.name : q.x.name) + ' [' + q.x.cat3d + ']'), dropped: f.dropped })
  }
  return { out, types: ROOM_TYPES.map((t) => t.id) }
}, process.argv.slice(2))
console.log(rows.types.join(' '))
for (const r of rows.out) console.log('\n##', r.id, '₹' + r.inr, 'fits', r.fits, 'total ₹' + r.total, '\n  ' + r.pieces.join('\n  '), '\n  DROPPED:', r.dropped.join(' | '))
await b.close(); await server.close()
