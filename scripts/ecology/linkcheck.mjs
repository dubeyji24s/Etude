// npm run ecology:links — checks every source link. A link is only marked DEAD on a hard "gone"
// (404 / 410 / domain does not exist) twice in a row; 403, 429, 5xx and timeouts never count (sites block bots).
import { join } from 'node:path'
import { readJSON, writeJSON, DATA, today, logRun } from './lib.mjs'

const file = join(DATA, 'sources.json')
const sources = readJSON(file)
const UA = 'EtudeEcologyLinkCheck/1.0 (+https://nexaedits.com/ecology)'
async function probe(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) })
      if (r.ok) return 'ok'
      if (r.status === 404 || r.status === 410) return 'gone'
      if (method === 'GET') return 'unknown'
    } catch (e) {
      const code = e?.cause?.code || ''
      if (code === 'ENOTFOUND') return 'gone'
      if (method === 'GET') return 'unknown'
    }
  }
  return 'unknown'
}
const changes = []
const errors = []
const results = []
for (const s of sources) results.push(await probe(s.url))
// Safety: if most links look "gone" at once, the problem is our network, not the web. Count nothing.
const goneShare = results.filter((r) => r === 'gone').length / Math.max(1, results.length)
if (goneShare > 0.3) {
  logRun({ kind: 'validate', source: 'scripts/ecology/linkcheck.mjs', errors: [`${Math.round(goneShare * 100)}% of links unreachable at once — treated as a network problem; nothing marked`], notes: 'Source link check skipped' })
  console.log(`Links: ${Math.round(goneShare * 100)}% unreachable at once — looks like a network problem, nothing changed.`)
  process.exit(0)
}
for (const [k, s] of sources.entries()) {
  const r = results[k]
  if (r === 'ok') {
    if (s.status !== 'ok' || s.strikes) changes.push(`${s.id}: ok`)
    s.status = 'ok'
    delete s.strikes
  } else if (r === 'gone') {
    s.strikes = (s.strikes || 0) + 1
    if (s.strikes >= 2 && s.status !== 'dead') {
      s.status = 'dead'
      changes.push(`${s.id}: DEAD (${s.url}) — items relying only on it will be quarantined`)
    } else changes.push(`${s.id}: not found (strike ${s.strikes})`)
  } else errors.push(`${s.id}: could not check (blocked or timed out) — left as is`)
  if (changes.length && changes[changes.length - 1].startsWith(s.id)) s.checked = today()
}
if (writeJSON(file, sources)) logRun({ kind: 'validate', source: 'scripts/ecology/linkcheck.mjs', auto_fixes: changes, errors, notes: 'Source link check' })
console.log(`Links: ${sources.length} checked. ${changes.length ? changes.join('; ') : 'no changes'}${errors.length ? `\n${errors.join('\n')}` : ''}`)
