/**
 * Ecology lint rules. The nightly job and the unit tests both run these; a single ERROR fails the build.
 * Rules encode the owner's accuracy rule: no generic "biodegradable" label on things that need
 * industrial heat or special conditions, and multi-part items must say what each part does.
 */
import type { EcologyItem, RootNode, Source, Synonym } from './schema.ts'
import { CATEGORY_IDS, END_OF_LIFE_TYPES, COMPONENT_END_OF_LIFE_TYPES, VERIFICATION_STATUSES } from './schema.ts'

export interface Issue { level: 'error' | 'warning'; where: string; rule: string; message: string }

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const CONDITION_WORDS = /\b(soil|sea|marine|water|wastewater|days?|weeks?|slow|slowly|months?|years?|conditions?|certif\w*|decades?)\b/i

export function validateItems(items: EcologyItem[], roots: RootNode[], sources: Source[]): Issue[] {
  const out: Issue[] = []
  const err = (where: string, rule: string, message: string) => out.push({ level: 'error', where, rule, message })
  const warn = (where: string, rule: string, message: string) => out.push({ level: 'warning', where, rule, message })
  const rootIds = new Set(roots.map((r) => r.id))
  const standardIds = new Set(roots.filter((r) => r.kind === 'standard').map((r) => r.id))
  const sourceIds = new Set(sources.map((s) => s.id))
  const seen = new Map<string, number>()
  items.forEach((it, idx) => {
    const w = it.slug || `#${idx}`
    if (!it.slug || !KEBAB.test(it.slug)) err(w, 'slug-format', 'slug must be kebab-case')
    seen.set(it.slug, (seen.get(it.slug) || 0) + 1)
    if (!it.name?.trim()) err(w, 'name', 'name is empty')
    if (!it.summary?.trim()) err(w, 'summary', 'summary is empty')
    if (!CATEGORY_IDS.includes(it.category)) err(w, 'category', `unknown category "${it.category}"`)
    if (!END_OF_LIFE_TYPES.includes(it.end_of_life_type)) err(w, 'eol-type', `unknown end_of_life_type "${it.end_of_life_type}"`)
    if (!(typeof it.confidence_score === 'number' && it.confidence_score >= 0 && it.confidence_score <= 1)) err(w, 'confidence-range', 'confidence_score must be 0–1')
    if (!VERIFICATION_STATUSES.includes(it.verification_status)) err(w, 'status', `unknown verification_status "${it.verification_status}"`)
    if (!DATE.test(it.last_reviewed || '')) err(w, 'last-reviewed', 'last_reviewed must be YYYY-MM-DD')
    if (it.confidence_score < 0.6 && it.verification_status !== 'needs_review' && it.verification_status !== 'quarantined') err(w, 'low-confidence-flag', 'confidence below 0.6 must be marked needs_review')
    if (!it.conditions_and_caveats.length) err(w, 'caveats', 'every item needs at least one condition or caveat')
    if (!it.source_ids.length) err(w, 'sources', 'every item needs at least one source')
    for (const s of it.source_ids) if (!sourceIds.has(s)) err(w, 'source-exists', `unknown source "${s}"`)
    for (const r of it.root_ids) if (!rootIds.has(r)) err(w, 'root-exists', `unknown root "${r}"`)
    for (const c of it.certifications) if (!standardIds.has(c)) err(w, 'certification-exists', `"${c}" is not a standard in roots.json`)
    const caveats = it.conditions_and_caveats.join(' ')
    // The owner's rule: industrial-only items must SAY industrial, and never be sold as plain "biodegradable".
    if (it.end_of_life_type === 'industrial_compostable') {
      if (!/industrial/i.test(caveats)) err(w, 'industrial-caveat', 'industrial_compostable items must say "industrial" in their caveats')
      if (/biodegradable/i.test(it.summary) && !/not\b.*biodegradable/i.test(it.summary)) err(w, 'generic-biodegradable', 'an industrial-only item cannot be summarised as "biodegradable"')
    }
    if (it.end_of_life_type === 'biodegradable_marine_or_soil' && !CONDITION_WORDS.test(caveats)) err(w, 'soil-marine-conditions', 'soil/marine items must state the conditions or the time it takes')
    // Components
    const comps = it.components
    comps.forEach((c, ci) => {
      if (!c.name?.trim() || !c.material?.trim()) err(w, 'component-fields', `component ${ci + 1} needs a name and material`)
      if (!COMPONENT_END_OF_LIFE_TYPES.includes(c.end_of_life_type)) err(w, 'component-eol', `component "${c.name}" has unknown end_of_life_type "${c.end_of_life_type}"`)
    })
    if (it.end_of_life_type === 'mixed_check_components' && comps.length < 2) err(w, 'mixed-needs-components', 'mixed_check_components items must list at least 2 components')
    const types = new Set(comps.map((c) => c.end_of_life_type))
    const isMixed = types.size > 1 || types.has('not_recoverable') || types.has('mixed_check_components')
    if (isMixed && !['mixed_check_components', 'reusable'].includes(it.end_of_life_type)) err(w, 'mixed-components', `parts end differently (${[...types].join(', ')}) — item must be mixed_check_components (or reusable)`)
    if (comps.length === 1) warn(w, 'single-component', 'a single component adds nothing — leave components empty')
    if (/^\s*100% biodegradable/i.test(it.summary)) err(w, 'absolute-claim', 'no absolute "100% biodegradable" claims')
  })
  for (const [slug, n] of seen) if (n > 1) err(slug, 'slug-unique', `slug used ${n} times`)
  return out
}

export function validateRoots(roots: RootNode[], sources: Source[]): Issue[] {
  const out: Issue[] = []
  const ids = new Set(roots.map((r) => r.id))
  const sourceIds = new Set(sources.map((s) => s.id))
  const seen = new Set<string>()
  for (const r of roots) {
    if (!KEBAB.test(r.id)) out.push({ level: 'error', where: r.id, rule: 'root-id', message: 'root id must be kebab-case' })
    if (seen.has(r.id)) out.push({ level: 'error', where: r.id, rule: 'root-unique', message: 'duplicate root id' })
    seen.add(r.id)
    for (const x of r.related) if (!ids.has(x)) out.push({ level: 'error', where: r.id, rule: 'root-related', message: `unknown related root "${x}"` })
    for (const s of r.source_ids) if (!sourceIds.has(s)) out.push({ level: 'error', where: r.id, rule: 'root-source', message: `unknown source "${s}"` })
  }
  return out
}

export function validateSources(sources: Source[]): Issue[] {
  const out: Issue[] = []
  const seen = new Set<string>()
  for (const s of sources) {
    if (seen.has(s.id)) out.push({ level: 'error', where: s.id, rule: 'source-unique', message: 'duplicate source id' })
    seen.add(s.id)
    if (!/^https:\/\//.test(s.url)) out.push({ level: 'error', where: s.id, rule: 'source-https', message: 'source url must be https' })
    if (s.status === 'dead') out.push({ level: 'warning', where: s.id, rule: 'source-dead', message: 'link check marked this source dead — items using only this source are quarantined' })
  }
  return out
}

export function validateSynonyms(syn: Synonym[]): Issue[] {
  const out: Issue[] = []
  const owner = new Map<string, number>()
  syn.forEach((g, i) => {
    if (!Array.isArray(g.terms) || g.terms.length < 2) out.push({ level: 'error', where: `synonyms #${i}`, rule: 'synonym-size', message: 'a synonym group needs 2+ terms' })
    for (const t of g.terms || []) {
      const k = t.toLowerCase()
      if (owner.has(k) && owner.get(k) !== i) out.push({ level: 'warning', where: `synonyms #${i}`, rule: 'synonym-dup', message: `"${t}" also in group #${owner.get(k)}` })
      owner.set(k, i)
    }
  })
  return out
}

export function validateAll(d: { items: EcologyItem[]; roots: RootNode[]; sources: Source[]; synonyms: Synonym[] }): Issue[] {
  return [...validateItems(d.items, d.roots, d.sources), ...validateRoots(d.roots, d.sources), ...validateSources(d.sources), ...validateSynonyms(d.synonyms)]
}
