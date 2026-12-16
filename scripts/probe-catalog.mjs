import { createRequire } from 'module'
import { createServer } from 'vite'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const server = await createServer({ root: process.cwd(), server: { port: 5197, strictPort: false }, logLevel: 'error' })
await server.listen()
const b = await chromium.launch(); const p = await b.newPage()
await p.goto(server.resolvedUrls.local[0]); await p.waitForFunction(() => window.__catalog, null, { timeout: 120000 })
const re = process.argv[2]
const rows = await p.evaluate((re) => window.__catalog().filter((x) => new RegExp(re).test([x.room, x.slot, x.variant, x.cat3d, x.name].join(' '))).map((x) => [x.room, x.slot, x.variant, x.style, x.tier, x.cat3d, Math.round(x.price * 88), x.name].join(' | ')), re)
console.log(rows.join('\n'))
await b.close(); await server.close()
