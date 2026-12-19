/**
 * ÉTUDE ECOLOGY — data schema (owner, Dec 19, 2026).
 *
 * Accuracy rule from the owner: never put a generic "biodegradable" label on something that needs
 * industrial heat, special microbes or special conditions. Every item says HOW it ends its life,
 * under WHICH conditions, and — for anything made of more than one part — what each part does.
 *
 * Plain erasable TypeScript only (no enums), so Node can run these files directly.
 */

/** How an item (or one part of it) ends its life. */
export type EndOfLifeType =
  | 'home_compostable' // breaks down in an ordinary home compost heap / soil pit
  | 'industrial_compostable' // needs an industrial composter (about 58 °C+, managed moisture and microbes)
  | 'biodegradable_marine_or_soil' // certified or well-documented to break down in soil or sea water — slowly, conditions apply
  | 'recyclable' // goes back into a recycling stream (only where that stream exists)
  | 'reusable' // made to be used for years; at the very end it is usually recycled or landfilled
  | 'mixed_check_components' // parts end their lives differently — separate them

export const END_OF_LIFE_TYPES: readonly EndOfLifeType[] = [
  'home_compostable',
  'industrial_compostable',
  'biodegradable_marine_or_soil',
  'recyclable',
  'reusable',
  'mixed_check_components',
]

/** How sure we are, in plain words. */
export type VerificationStatus =
  | 'standard_referenced' // the claim rests on a named public standard / certification scheme
  | 'general_guidance' // well-established public guidance (e.g. government compost advice)
  | 'needs_review' // plausible but not yet confirmed — shown with a warning, never as fact
  | 'quarantined' // a source link went dead or a claim failed a check; hidden until a person reviews it

export const VERIFICATION_STATUSES: readonly VerificationStatus[] = ['standard_referenced', 'general_guidance', 'needs_review', 'quarantined']

export type CategoryId =
  | 'apparel'
  | 'bedding_bath'
  | 'bamboo'
  | 'cotton'
  | 'stationery'
  | 'straws'
  | 'eyewear'
  | 'toys'
  | 'home_decor'
  | 'foodservice_packaging'
  | 'personal_care'
  | 'kitchen'
  | 'cleaning'
  | 'garden'

/**
 * A single PART can also have no eco route at all (nylon bristles, polyester thread, CR-39 lenses).
 * Saying so plainly is more honest than forcing it into one of the six item types.
 */
export type ComponentEndOfLife = EndOfLifeType | 'not_recoverable'
export const COMPONENT_END_OF_LIFE_TYPES: readonly ComponentEndOfLife[] = [...END_OF_LIFE_TYPES, 'not_recoverable']

/** One part of a multi-part item (a zip, a bristle, a lens, a backing…). */
export interface Component {
  name: string
  material: string
  end_of_life_type: ComponentEndOfLife
  note?: string
}

export interface EcologyItem {
  slug: string // kebab-case, unique
  name: string
  category: CategoryId
  aliases: string[] // other names people search for
  materials: string[]
  summary: string // one honest sentence
  end_of_life_type: EndOfLifeType
  conditions_and_caveats: string[] // the conditions it needs + what to watch for
  components: Component[] // empty for single-material items
  certifications: string[] // ids of root nodes of kind "standard"
  better_choice?: string // what to look for when buying
  avoid?: string // the common greenwashed version to avoid
  home_item?: boolean // a home piece the 3D studio also stocks (rug, basket, candle…)
  greenwash_warning?: boolean // listed so members can SPOT and avoid a misleading 'eco' product
  root_ids: string[] // links into the root-ecology concepts
  source_ids: string[] // ids in sources.json
  confidence_score: number // 0–1
  verification_status: VerificationStatus
  last_reviewed: string // YYYY-MM-DD — when a person/agent last checked the wording against the sources
}

export type RootKind = 'concept' | 'standard' | 'process' | 'system'

/** Root ecology concepts: what the items rest on (compost, mycelium, watersheds, standards…). */
export interface RootNode {
  id: string
  name: string
  kind: RootKind
  summary: string
  why_it_matters: string
  related: string[] // other root ids
  source_ids: string[]
  last_reviewed: string
}

/** A search synonym group: any term finds the others. */
export interface Synonym {
  terms: string[]
}

export interface Source {
  id: string
  name: string
  url: string
  publisher: string
  kind: 'standard' | 'government' | 'nonprofit' | 'reference'
  status?: 'ok' | 'dead' // set by the nightly link check
  checked?: string
}

/** One run of the background research / validation job. */
export interface ResearchRun {
  id: string
  started: string // ISO time
  kind: 'research' | 'validate' | 'autofix' | 'seed'
  source: string
  candidates_found: number
  candidates_added_for_review: number
  auto_fixes: string[]
  errors: string[]
  notes: string
}

/** A candidate found by the research job — never shown to members until a person approves it. */
export interface Candidate {
  term: string
  found_in: string
  url: string
  snippet: string
  suggested_category: CategoryId | null
  confidence_score: number
  status: 'pending_review' | 'rejected' | 'accepted'
  found: string
}

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  apparel: 'Apparel & Textiles',
  bedding_bath: 'Towels & Bed Sheets',
  bamboo: 'Bamboo Items',
  cotton: 'Cotton Items',
  stationery: 'Pens & Stationery',
  straws: 'Straws',
  eyewear: 'Glasses & Eyewear',
  toys: 'Wooden Toys',
  home_decor: 'Home Decor Accessories',
  foodservice_packaging: 'Foodservice & Packaging',
  personal_care: 'Personal Care',
  kitchen: 'Kitchen',
  cleaning: 'Cleaning',
  garden: 'Garden & Soil',
}

export const CATEGORY_IDS = Object.keys(CATEGORY_LABELS) as CategoryId[]

export const EOL_LABELS: Record<EndOfLifeType, string> = {
  home_compostable: 'Home compostable',
  industrial_compostable: 'Industrial compost only',
  biodegradable_marine_or_soil: 'Biodegrades in soil/sea (slowly)',
  recyclable: 'Recyclable',
  reusable: 'Reusable for years',
  mixed_check_components: 'Mixed — check each part',
}

export const COMPONENT_EOL_LABELS: Record<ComponentEndOfLife, string> = { ...EOL_LABELS, not_recoverable: 'No eco route — keep using it' }

export const STATUS_LABELS: Record<VerificationStatus, string> = {
  standard_referenced: 'Based on a named standard',
  general_guidance: 'Public guidance',
  needs_review: 'Needs review',
  quarantined: 'Quarantined',
}
