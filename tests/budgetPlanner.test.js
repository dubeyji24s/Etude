/**
 * Budget fit: the studio's planner (planRoom in App.jsx) must never hand back a room above the member's budget
 * when it says the room fits, and the total it reports must be what the Budget Guardian meter then shows.
 */
import { describe, expect, test } from 'vitest'
import { BUDGET_TIERS, ROOMS, STYLES, activeProducts, planRoomForBudget, sumPrice } from '../src/App.jsx'
import { toUsd } from '../src/currency.js'

const budgets = [...BUDGET_TIERS.map((t) => t.id), toUsd(100000), toUsd(500000), toUsd(2500000)]
const meterTotal = (room, style, rc) => sumPrice(activeProducts({ room, style, [room]: rc }))

describe.each(ROOMS.map((r) => r.id))('planner: %s', (room) => {
  test.each(STYLES.map((s) => s.id))('style %s stays within every budget it claims to fit', (style) => {
    for (const budget of budgets) {
      const plan = planRoomForBudget(room, style, budget)
      expect(Number.isFinite(plan.total)).toBe(true)
      if (plan.fits) expect(plan.total).toBeLessThanOrEqual(budget + 1e-6)
      // what the meter adds up for the planned room is exactly the planner's total
      expect(meterTotal(room, style, plan.rc)).toBeCloseTo(plan.total, 6)
    }
  })

  test('an unlimited budget always fits', () => {
    for (const s of STYLES) expect(planRoomForBudget(room, s.id, Infinity).fits).toBe(true)
  })

  test('more budget never gives a worse room', () => {
    const sorted = [...budgets].sort((a, b) => a - b)
    let prev = null
    for (const budget of sorted) {
      const plan = planRoomForBudget(room, 'organic', budget)
      if (prev?.fits && plan.fits) expect(plan.score).toBeGreaterThanOrEqual(prev.score - 1e-9)
      if (prev?.fits) expect(plan.fits).toBe(true)
      prev = plan
    }
  })

  test('when nothing fits, the planner offers its cheapest room, never a pricier one', () => {
    const tiny = planRoomForBudget(room, 'organic', 1)
    expect(tiny.fits).toBe(false)
    for (const budget of budgets) expect(planRoomForBudget(room, 'organic', budget).total).toBeGreaterThanOrEqual(tiny.total - 1e-6)
  })

  test('planning twice gives the same room (no state leaks between runs)', () => {
    const a = planRoomForBudget(room, 'milanese', BUDGET_TIERS[1].id)
    planRoomForBudget(room, 'tokyo', BUDGET_TIERS[3].id)
    const b = planRoomForBudget(room, 'milanese', BUDGET_TIERS[1].id)
    expect(b).toEqual(a)
  })
})

// Owner, Dec 16, 2026: "even if you have a bad budget you should get the not-as-big couch, only a normal 3-seater, no recliner,
// lower quality, with a TV and as much decoration as fits your budget" — for every room.
describe('small budgets: everyday main piece, TV kept, decor filled in', () => {
  const MAIN = { living: 'sofa', bedroom: 'bed', kids: 'kidsbed', patio: 'patioseating', balcony: 'balseating', office: 'desk' }
  test.each([100000, 150000])('living at ₹%i: classic 3-seater + TV + decor', (inr) => {
    for (const style of STYLES.map((s) => s.id)) {
      const plan = planRoomForBudget('living', style, toUsd(inr))
      expect(plan.fits).toBe(true)
      const items = activeProducts({ room: 'living', style, living: plan.rc })
      expect(plan.rc.sofa).toBe('classic')
      expect(items.some((p) => p.slot === 'tv')).toBe(true)
      expect(items.filter((p) => ['rug', 'art', 'plant', 'floorlamp', 'sidetable'].includes(p.slot)).length).toBeGreaterThanOrEqual(4)
    }
  })
  test.each(Object.keys(MAIN))('%s at ₹1,50,000: the main piece takes at most 40% and the room fits', (room) => {
    const plan = planRoomForBudget(room, 'organic', toUsd(150000))
    expect(plan.fits).toBe(true)
    const main = activeProducts({ room, style: 'organic', [room]: plan.rc }).filter((p) => p.slot === MAIN[room])
    expect(sumPrice(main)).toBeLessThanOrEqual(toUsd(150000) * 0.4 + 1e-6)
  })
  test('a bigger budget gets the designed sofa back', () => {
    expect(planRoomForBudget('living', 'organic', toUsd(750000)).rc.sofa).not.toBe('classic')
  })
})
