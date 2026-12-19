/** The Ecology catalog, loaded from the modular JSON files in ./data (one file per category). */
import type { EcologyItem, RootNode, Source, Synonym, ResearchRun } from './schema.ts'
import { normalizeItem } from './normalize.ts'
import apparel from './data/items/apparel.json' with { type: 'json' }
import bedding from './data/items/bedding_bath.json' with { type: 'json' }
import bamboo from './data/items/bamboo.json' with { type: 'json' }
import cotton from './data/items/cotton.json' with { type: 'json' }
import stationery from './data/items/stationery.json' with { type: 'json' }
import straws from './data/items/straws.json' with { type: 'json' }
import eyewear from './data/items/eyewear.json' with { type: 'json' }
import toys from './data/items/toys.json' with { type: 'json' }
import homeDecor from './data/items/home_decor.json' with { type: 'json' }
import food from './data/items/foodservice_packaging.json' with { type: 'json' }
import care from './data/items/personal_care.json' with { type: 'json' }
import kitchen from './data/items/kitchen.json' with { type: 'json' }
import cleaning from './data/items/cleaning.json' with { type: 'json' }
import garden from './data/items/garden.json' with { type: 'json' }
import rootsRaw from './data/roots.json' with { type: 'json' }
import sourcesRaw from './data/sources.json' with { type: 'json' }
import synonymsRaw from './data/synonyms.json' with { type: 'json' }
import runsRaw from './data/research_runs.json' with { type: 'json' }

const FILES = [apparel, bedding, bamboo, cotton, stationery, straws, eyewear, toys, homeDecor, food, care, kitchen, cleaning, garden] as unknown as Record<string, any>[][]

/** Every item, including quarantined ones (the validator needs them). */
export const ALL_ITEMS: EcologyItem[] = FILES.flat().map(normalizeItem)
/** What members see: quarantined items stay hidden until a person reviews them. */
export const ITEMS: EcologyItem[] = ALL_ITEMS.filter((i) => i.verification_status !== 'quarantined')
export const ROOTS = rootsRaw as RootNode[]
export const SOURCES = sourcesRaw as Source[]
export const SYNONYMS = synonymsRaw as Synonym[]
export const RESEARCH_RUNS = runsRaw as ResearchRun[]

export const ITEM_BY_SLUG: Record<string, EcologyItem> = Object.fromEntries(ITEMS.map((i) => [i.slug, i]))
export const ROOT_BY_ID: Record<string, RootNode> = Object.fromEntries(ROOTS.map((r) => [r.id, r]))
export const SOURCE_BY_ID: Record<string, Source> = Object.fromEntries(SOURCES.map((s) => [s.id, s]))

/** The newest "last reviewed" date across the catalog. */
export const LAST_REVIEWED = ITEMS.reduce((m, i) => (i.last_reviewed > m ? i.last_reviewed : m), '')
