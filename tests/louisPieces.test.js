import shelfData from '../src/data/louis-shelf.json'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG } from '../src/App.jsx'
import { DETAILS, learnCatalogue, newChat, prepCatalogue, prepShelf, readMessage, step } from '../src/louisConcierge.js'

learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(shelfData)
// Owner, Dec 25 2026: what a member names is what Louis shows — however they answer the questions.
const chat = (opener) => {
  let r = step(newChat({}), opener, cat)
  for (let i = 0; i < 9 && !(r.turn.picks || []).length; i++) { const t = r.turn.text || ''; r = step(r.chat, /who am I/i.test(t) ? 'a woman' : /how old/i.test(t) ? '35' : /spend/i.test(t) ? '1 lakh' : 'no preference', cat) }
  return r.turn.picks || []
}
const CASES = [
  ['I want a floor lamp', /floor/i, /table lamp|strip|refrigerator|chandelier|ceiling/i],
  ['a wall art', /art|painting|canvas|print|poster/i, /wallet|nightstand|cabinet|recliner|sneaker/i],
  ['a painting', /painting|canvas|art/i, /sneaker|shoe|pen|applicator/i],
  ['a desk', /desk/i, /stapler|humidifier|elliptical|pedal|globe|strip|cooler/i],
  ['a wardrobe', /wardrobe|armoire|almirah|cupboard/i, /sensor|seal|shirt|hanger/i],
  ['cushions', /cushion|pillow/i, /shoe|sneaker|chair —|papasan/i],
  ['a bean bag', /bean ?bag/i, /beanie|cap/i],
  ['a plant', /plant|tree|fig|palm|fern|succulent|cactus|monstera/i, /pant|protein|powder|seed|stand|greenhouse/i],
  ['a mirror', /mirror/i, /blind spot|car|makeup/i],
  ['a tv', /tv|television/i, /videos on|app|remote|stick/i],
]
for (const [o, ok, bad] of CASES) test(`"${o}" shows that piece, never something that only shares a word`, () => {
  const picks = chat(o)
  expect(picks.length, o).toBeGreaterThan(0)
  for (const p of picks) { expect(p.name, o).toMatch(ok); expect(p.name, o).not.toMatch(bad) }
})
