/** Fills the defaults the seed files may leave out, in one stable field order (also used by the auto-fix job). */
import type { EcologyItem } from './schema.ts'

export const DEFAULT_REVIEWED = '2026-12-19'

const ORDER: (keyof EcologyItem)[] = [
  'slug', 'name', 'category', 'aliases', 'materials', 'summary', 'end_of_life_type', 'conditions_and_caveats', 'components',
  'certifications', 'better_choice', 'avoid', 'home_item', 'greenwash_warning', 'root_ids', 'source_ids', 'confidence_score',
  'verification_status', 'last_reviewed',
]

export const slugify = (s: string): string =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’™®]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const uniq = (a: unknown): string[] => [...new Set((Array.isArray(a) ? a : []).map((x) => String(x).trim()).filter(Boolean))]

export function normalizeItem(raw: Record<string, any>): EcologyItem {
  const out: Record<string, any> = {
    ...raw,
    slug: raw.slug ? slugify(String(raw.slug)) : slugify(String(raw.name || '')),
    aliases: uniq(raw.aliases),
    materials: uniq(raw.materials),
    conditions_and_caveats: uniq(raw.conditions_and_caveats),
    components: Array.isArray(raw.components) ? raw.components : [],
    certifications: uniq(raw.certifications),
    root_ids: uniq(raw.root_ids),
    source_ids: uniq(raw.source_ids),
    confidence_score: typeof raw.confidence_score === 'number' ? Math.round(raw.confidence_score * 100) / 100 : 0.5,
    verification_status: raw.verification_status || (typeof raw.confidence_score === 'number' && raw.confidence_score < 0.6 ? 'needs_review' : 'general_guidance'),
    last_reviewed: raw.last_reviewed || DEFAULT_REVIEWED,
  }
  if (typeof out.end_of_life_type === 'string') out.end_of_life_type = out.end_of_life_type.trim().toLowerCase().replace(/[\s-]+/g, '_')
  for (const c of out.components) if (typeof c.end_of_life_type === 'string') c.end_of_life_type = c.end_of_life_type.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const sorted: Record<string, any> = {}
  for (const k of ORDER) if (out[k] !== undefined && out[k] !== false) sorted[k] = out[k]
  for (const k of Object.keys(out)) if (!(k in sorted) && out[k] !== undefined) sorted[k] = out[k]
  return sorted as EcologyItem
}
