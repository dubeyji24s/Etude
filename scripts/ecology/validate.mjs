// npm run ecology:validate — schema + lint rules on the files on disk. Exit 1 on any error (fails CI).
import { writeFileSync } from 'node:fs'
import { loadDisk } from './lib.mjs'
import { normalizeItem } from '../../src/ecology/normalize.ts'
import { validateAll } from '../../src/ecology/validate.ts'

const d = loadDisk()
const items = d.files.flatMap((f) => f.items.map(normalizeItem))
const issues = validateAll({ items, roots: d.roots, sources: d.sources, synonyms: d.synonyms })
const errors = issues.filter((i) => i.level === 'error')
const warnings = issues.filter((i) => i.level === 'warning')
for (const i of issues) console.log(`${i.level === 'error' ? '✗' : '!'} ${i.where} [${i.rule}] ${i.message}`)
const review = items.filter((i) => i.verification_status === 'needs_review').length
const quarantined = items.filter((i) => i.verification_status === 'quarantined').length
console.log(`\nEcology: ${items.length} items, ${d.roots.length} roots, ${d.sources.length} sources — ${errors.length} errors, ${warnings.length} warnings, ${review} need review, ${quarantined} quarantined, ${d.candidates.filter((c) => c.status === 'pending_review').length} research candidates waiting.`)
if (process.env.ECOLOGY_REPORT) writeFileSync(process.env.ECOLOGY_REPORT, JSON.stringify({ items: items.length, errors, warnings, review, quarantined }, null, 2))
process.exit(errors.length ? 1 : 0)
