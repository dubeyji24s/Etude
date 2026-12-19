// npm run ecology:fix — SAFE, deterministic fixes only (no approval needed):
//   formatting, missing slugs, duplicate slugs, enum spelling, array de-duplication, field order,
//   synonym clean-up, flagging low-confidence items for review, and dead-link quarantine.
// It never rewrites a claim, an end-of-life type, a caveat or a confidence score — those go to review (a PR).
import { join } from 'node:path'
import { loadDisk, writeJSON, logRun, DATA } from './lib.mjs'
import { normalizeItem, slugify } from '../../src/ecology/normalize.ts'

const d = loadDisk()
const fixes = []
const seen = new Set()
const dead = new Set(d.sources.filter((s) => s.status === 'dead').map((s) => s.id))
// Safety: the robot may quarantine at most 10% of the catalog by itself. More than that needs a person.
const allItems = d.files.flatMap((f) => f.items)
const wouldQuarantine = allItems.filter((i) => (i.source_ids || []).length && i.source_ids.every((s) => dead.has(s))).length
const quarantineAllowed = wouldQuarantine <= Math.ceil(allItems.length * 0.1)
if (!quarantineAllowed) {
  console.error(`Auto-fix: ${wouldQuarantine} items would be quarantined (over 10%) — NOT doing it automatically. A person must review sources.json.`)
  process.exitCode = 2
}
let changedFiles = 0

for (const f of d.files) {
  const out = f.items.map((raw) => {
    const before = JSON.stringify(raw)
    const it = normalizeItem(raw)
    if (!raw.slug) fixes.push(`added slug "${it.slug}" from the name`)
    else if (raw.slug !== it.slug) fixes.push(`normalised slug "${raw.slug}" → "${it.slug}"`)
    if (seen.has(it.slug)) {
      let n = 2
      while (seen.has(`${it.slug}-${n}`)) n++
      fixes.push(`duplicate slug "${it.slug}" → "${it.slug}-${n}" (please review)`)
      it.slug = `${it.slug}-${n}`
    }
    seen.add(it.slug)
    if (it.confidence_score < 0.6 && ['standard_referenced', 'general_guidance'].includes(it.verification_status)) {
      it.verification_status = 'needs_review'
      fixes.push(`${it.slug}: confidence ${it.confidence_score} → flagged needs_review`)
    }
    // Dead-link quarantine: every source of this item is dead → hide it until a person reviews it.
    const allDead = it.source_ids.length > 0 && it.source_ids.every((s) => dead.has(s))
    if (allDead && quarantineAllowed && it.verification_status !== 'quarantined') {
      it.quarantined_from = it.verification_status
      it.verification_status = 'quarantined'
      fixes.push(`${it.slug}: all sources dead → quarantined`)
    } else if (!allDead && it.verification_status === 'quarantined' && it.quarantined_from) {
      it.verification_status = it.quarantined_from
      delete it.quarantined_from
      fixes.push(`${it.slug}: a source is back → restored`)
    }
    if (JSON.stringify(it) !== before && !fixes.length) fixes.push('formatting / field order')
    return it
  })
  if (writeJSON(f.file, out)) changedFiles++
}

// Synonyms: trim, lower-case, de-duplicate inside each group, drop empty groups.
const syn = d.synonyms
  .map((g) => ({ terms: [...new Set((g.terms || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))] }))
  .filter((g) => g.terms.length)
if (writeJSON(join(DATA, 'synonyms.json'), syn)) {
  changedFiles++
  fixes.push('synonyms cleaned')
}
// Roots and sources: stable formatting only; ids made kebab-case.
const roots = d.roots.map((r) => ({ ...r, id: slugify(r.id) }))
if (writeJSON(join(DATA, 'roots.json'), roots)) changedFiles++
if (writeJSON(join(DATA, 'sources.json'), d.sources)) changedFiles++

const unique = [...new Set(fixes)]
if (changedFiles && !unique.length) unique.push('formatting only')
if (changedFiles) logRun({ kind: 'autofix', source: 'scripts/ecology/autofix.mjs', auto_fixes: unique.slice(0, 100), notes: `${changedFiles} file(s) rewritten` })
console.log(changedFiles ? `Auto-fix: ${changedFiles} file(s) changed.\n- ${unique.join('\n- ')}` : 'Auto-fix: nothing to fix.')
