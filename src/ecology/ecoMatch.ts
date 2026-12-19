/**
 * ECO CHOICES in the 3D studio (owner, Dec 19, 2026: "for the home accessory items … and all of our home items we have
 * to give them the best ones that are for environment, not just luxury, or they can choose").
 *
 * Reads a studio product's NAME (we never invent claims) and, when it names an eco material, links it to the matching
 * Ecology record. Colour words are not materials: "Terracotta Velvet" is a colour, "Terracotta Pot" is clay.
 * Wording stays honest: "Material match — check the listing", never "certified".
 */
import { ITEM_BY_SLUG } from './catalog.ts'
import type { EcologyItem } from './schema.ts'

export type EcoLevel = 'strong' | 'partial'
export interface EcoMatch { slug: string; label: string; level: EcoLevel; note: string; item: EcologyItem }

/** Names that are NOT eco even when they mention a natural word ("Faux-Travertine", "Plastic-Rattan", "Performance Linen"). */
const NOT_ECO = /\b(faux|plastic|polypropylene|performance|resin|velvet|boucl\w*|leather|acrylic|polyester|laminate|vinyl|pvc|polyurethane|microfib\w*|all-weather)\b|-look\b|\blook\b/i
const SKIP_GROUPS = new Set(['Electronics'])

type Rule = [RegExp, string, string, EcoLevel, string, RegExp?]
// [name test, ecology slug, short label, level, note, extra "must not" test]
const RULES: Rule[] = [
  [/\bbeeswax\b/i, 'beeswax-candle', 'Beeswax', 'strong', 'Natural wax, cotton wick.'],
  [/\bsoy\b.*candle|candle.*\bsoy\b/i, 'soy-wax-candle', 'Soy wax', 'partial', 'Plant wax — check it is not a paraffin blend.'],
  [/\bseagrass\b/i, 'seagrass-basket', 'Seagrass', 'strong', 'Woven grass — remove any wire frame at the end.'],
  [/water[- ]hyacinth/i, 'water-hyacinth-basket', 'Water hyacinth', 'strong', 'Made from an invasive water weed.'],
  [/\bjute\b.*\b(rug|runner|dhurrie)\b|\b(rug|runner)\b.*\bjute\b/i, 'jute-rug', 'Jute', 'strong', 'Compostable weave — check for a latex/PVC backing.'],
  [/\bjute\b/i, 'jute-basket-pouf', 'Jute', 'strong', 'Natural fibre — check what a pouf is filled with.'],
  [/\bsisal\b/i, 'sisal-rug', 'Sisal', 'strong', 'Agave fibre — usually latex-backed.'],
  [/\bcoir\b/i, 'coir-doormat', 'Coir', 'strong', 'Coconut fibre — check for PVC backing.'],
  [/\bcork\b/i, 'cork-coasters', 'Cork', 'strong', 'Bark from living trees — binder varies.'],
  // Bare "wicker" is often PE plastic (and Black/White Wicker is painted) — only rattan, cane or NATURAL wicker counts.
  [/\b(rattan|cane|natural wicker)\b/i, 'rattan-cane-furniture', 'Rattan & cane', 'strong', 'Fast-regrowing palm — repairable.', /\b(patio|sectional)\b/i],
  [/\bbamboo\b/i, 'bamboo-serving-tray', 'Bamboo', 'strong', 'Fast-renewing — finish and glue vary.'],
  [/\bterracotta\b.*\b(pots?|planters?|vase|amphora|olla)\b|\b(pots?|planters?|vase)\b.*\bterracotta\b/i, 'terracotta-planter', 'Terracotta', 'strong', 'Unglazed clay — lasts for years.'],
  [/\b(ceramic|stoneware|earthenware)\b/i, 'ceramic-planter', 'Ceramic', 'strong', 'Inert and long-lived — never put it in glass recycling.'],
  [/\b(paper lantern|rice[- ]paper|pleated paper|paper lamp)\b/i, 'paper-lantern-lamp', 'Paper shade', 'strong', 'Paper + bamboo shade; cord and bulb are e-waste.'],
  [/\b(dried|pampas|bunny[- ]tail)\b/i, 'dried-botanicals', 'Dried botanicals', 'strong', 'Lasts months — avoid foam and glitter.'],
  [/\brecycled glass\b/i, 'recycled-glass-vase', 'Recycled glass', 'strong', 'Made from waste glass.'],
  [/\bmacram/i, 'macrame-wall-hanging', 'Cotton macramé', 'strong', 'Natural cord on wood.'],
  [/\bhemp\b/i, 'hemp-sheets', 'Hemp', 'strong', 'Low-input, durable fibre.'],
  [/\bkapok\b/i, 'kapok-pillow', 'Kapok', 'strong', 'Plant-fibre fill.'],
  [/\bcast[- ]iron\b/i, 'cast-iron-pan', 'Cast iron', 'strong', 'Lasts generations, no PFAS coating.'],
  [/\blinen\b.*\b(curtains?|pillows?|cushions?|throw|duvet|bedding|sheets?|towel|napkins?)\b|\b(curtains?|pillows?|cushions?|bedding|duvet)\b.*\blinen\b/i, 'linen-cushion-cover', 'Linen', 'strong', 'Natural flax — check the insert/zip.'],
  [/\b(linen|cotton)\b.*\b(lamp|shade)\b|\b(lamp|shade)\b.*\b(linen|cotton)\b/i, 'linen-lamp-shade', 'Linen shade', 'strong', 'Natural fabric shade — cord and bulb are e-waste.'],
  [/\blinen\b/i, 'linen-upholstered-furniture', 'Linen cover', 'partial', 'Natural cover — the foam inside is usually not.', /\bbooks?\b/i],
  [/\b(hand-knotted|flatweave|hand-loomed)\b.*\bwool\b/i, 'wool-rug', 'Wool', 'strong', 'Natural fibre that lasts decades.'],
  [/\bwool\b.*\b(throw|blanket|plaid)\b/i, 'wool-throw', 'Wool', 'strong', 'Warm, long-lasting natural fibre.'],
  [/\bwool\b.*\b(felt|ball|garland)\b|\bfelt\b.*\bwool\b/i, 'felted-wool-balls', 'Wool felt', 'strong', 'Pure wool felt.'],
  [/\bwool\b/i, 'wool-rug', 'Wool', 'partial', 'Wool pile — tufted rugs have a glued synthetic backing.'],
  [/\borganic\b.*\b(cotton|quilt|sheets?|bedding)\b/i, 'organic-cotton-duvet-cover', 'Organic cotton', 'strong', 'Look for the GOTS licence number.'],
  [/\bcotton\b/i, 'cotton-home-textiles', 'Cotton', 'partial', 'Natural fibre — organic (GOTS) is better.', /\bcotton white\b/i],
  [/\b(solid (wood|oak|walnut|teak|mango|acacia|sheesham)|reclaimed|teak)\b/i, 'fsc-solid-wood-furniture', 'Solid wood', 'partial', 'Repairable for generations — ask the seller for FSC.'],
  [/\bclay\b.*\b(pot|matka|surahi)\b/i, 'clay-water-pot-matka', 'Clay', 'strong', 'Unglazed clay.'],
]

export interface ProductLike { name: string; group?: string; brand?: string }

const cache = new Map<string, EcoMatch | null>()
/** The eco material a product is made of, or null. */
export function ecoMatchFor(p: ProductLike): EcoMatch | null {
  if (!p?.name) return null
  const key = `${p.group || ''}|${p.name}`
  if (cache.has(key)) return cache.get(key)!
  let out: EcoMatch | null = null
  if (!SKIP_GROUPS.has(p.group || '') && !NOT_ECO.test(p.name)) {
    for (const [re, slug, label, level, note, not] of RULES) {
      if (!re.test(p.name) || (not && not.test(p.name))) continue
      const item = ITEM_BY_SLUG[slug]
      if (item) out = { slug, label, level, note, item }
      break
    }
  }
  cache.set(key, out)
  return out
}

/** Luxury reading of a product, for the Eco · Luxury choice. Signature (Atelier) pieces and luxe materials. */
export const LUXE = /\b(marble|calacatta|travertine|brass|velvet|leather|silk|boucl\w*|onyx|champagne|gold|lacquer|nero marquina)\b/i
export const isLuxury = (p: { tier?: string; name: string }): boolean => p.tier === 'signature' || LUXE.test(p.name)
