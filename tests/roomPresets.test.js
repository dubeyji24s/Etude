/**
 * Room presets: every room type of the world (src/roomTypes.js) must point at a real 3D base, switch off only pieces that
 * base has, force only switches that base's dock has, and still be planned inside the member's budget.
 */
import { describe, expect, test } from 'vitest'
import { BUDGET_TIERS, DEFAULT_ROOM_CONFIG, DOCKS, ROOMS, activeSlots, planRoomForBudget } from '../src/App.jsx'
import { ROOM_TYPES, guessRoom, searchRooms } from '../src/roomTypes.js'

const BASES = new Set(ROOMS.map((r) => r.id))
const togglesOf = (base) => DOCKS[base].flatMap((t) => t.toggles || []).map((t) => t.key)
const swapsOf = (base) => DOCKS[base].flatMap((t) => t.swaps || [])
/** Every slot a base room can show: all switches on, each swap option tried. */
function slotsOf(base) {
  const all = { ...DEFAULT_ROOM_CONFIG[base], ...Object.fromEntries(togglesOf(base).map((k) => [k, true])) }
  const names = new Set(activeSlots(base, all).map(([s]) => s))
  for (const sw of swapsOf(base)) for (const o of sw.options) activeSlots(base, { ...all, [sw.key]: o.id }).forEach(([s]) => names.add(s))
  return names
}

test('room type ids are unique', () => {
  const ids = ROOM_TYPES.map((t) => t.id)
  expect(new Set(ids).size).toBe(ids.length)
})

describe.each(ROOM_TYPES.map((t) => [t.id, t]))('preset %s', (_, t) => {
  test('is built on a real 3D base', () => {
    expect(BASES.has(t.base)).toBe(true)
    expect(t.name).toBeTruthy()
    expect(Array.isArray(t.extras)).toBe(true)
  })

  test('switches off only pieces its base has, and forces only real switches', () => {
    const slots = slotsOf(t.base)
    for (const s of t.off || []) expect(slots, `"${s}" is not a ${t.base} piece`).toContain(s)
    const toggles = togglesOf(t.base)
    for (const k of Object.keys(t.on || {})) expect(toggles, `"${k}" is not a ${t.base} switch`).toContain(k)
  })

  test('every signature piece has a name, a 3D kind and a size', () => {
    for (const x of t.extras) {
      expect(x.name).toBeTruthy()
      expect(x.cat3d).toBeTruthy()
      expect(x.size).toHaveLength(3)
      for (const v of x.size) expect(v).toBeGreaterThan(0)
    }
  })

  test('is planned within budget with its pieces off and its switches held', () => {
    const off = t.off || []
    const on = t.on || {}
    for (const tier of BUDGET_TIERS) {
      const plan = planRoomForBudget(t.base, 'organic', tier.id, off, on)
      if (plan.fits) expect(plan.total).toBeLessThanOrEqual(tier.id + 1e-6)
      for (const [k, v] of Object.entries(on)) expect(plan.rc[k]).toBe(v)
      const shown = activeSlots(t.base, plan.rc).map(([s]) => s)
      for (const s of off) expect(shown).not.toContain(s)
    }
  })
})

test('search finds presets by their other names, and anything else still gets a room', () => {
  expect(searchRooms('home theater')[0].id).toBe('home-cinema')
  expect(searchRooms('drawing room')[0].id).toBe('formal-living')
  const r = guessRoom('zzqx wibble')
  expect(BASES.has(r.base)).toBe(true)
  expect(r.custom).toBe(true)
  expect(searchRooms('')).toEqual([])
})
