/** Budget input: rupee conversion, the budget tiers, the budget slider and the budgets Louis reads from a message. */
import { describe, expect, test } from 'vitest'
import { BUDGET_MAX_INR, BUDGET_MIN_INR, BUDGET_TIERS, budgetToSlider, sliderToInr } from '../src/App.jsx'
import { INR_PER_USD, ceilInr, fmtInr, toInr, toUsd } from '../src/currency.js'
import { budgetOf } from '../src/louisConcierge.js'

describe('currency', () => {
  test('rupees and the internal unit round-trip', () => {
    for (const v of [1, 25000, 150000, 1234567]) expect(toInr(toUsd(v))).toBeCloseTo(v, 6)
    expect(toUsd(INR_PER_USD)).toBe(1)
  })
  test('amounts are written the Indian way', () => {
    expect(fmtInr(toUsd(150000))).toBe('₹1,50,000')
    expect(fmtInr(toUsd(1500000))).toBe('₹15,00,000')
    expect(fmtInr(Infinity)).toBe('Unlimited')
  })
  test('ceilInr rounds up to a clean rupee step', () => {
    expect(toInr(ceilInr(toUsd(141000)))).toBeCloseTo(150000, 6)
    expect(toInr(ceilInr(toUsd(150000)))).toBeCloseTo(150000, 6)
  })
})

describe('budget tiers', () => {
  test('go up in order and end with Unlimited', () => {
    const ids = BUDGET_TIERS.map((t) => t.id)
    for (let i = 1; i < ids.length; i++) expect(ids[i]).toBeGreaterThan(ids[i - 1])
    expect(ids.at(-1)).toBe(Infinity)
  })
  test('each label says the amount the tier really holds', () => {
    for (const t of BUDGET_TIERS.filter((x) => x.id !== Infinity)) {
      const shown = Number(t.label.replace(/[^\d]/g, ''))
      expect(toInr(t.id)).toBeCloseTo(shown, 6)
    }
  })
})

describe('budget slider', () => {
  test('ends at the limits and Unlimited', () => {
    expect(sliderToInr(0)).toBe(BUDGET_MIN_INR)
    expect(sliderToInr(999)).toBe(BUDGET_MAX_INR)
    expect(sliderToInr(1000)).toBe(Infinity)
    expect(budgetToSlider(Infinity)).toBe(1000)
  })
  test('the knob sits exactly on each mark', () => {
    expect(sliderToInr(1000 / 3)).toBe(500000)
    expect(sliderToInr(2000 / 3)).toBe(1500000)
    expect(budgetToSlider(toUsd(500000))).toBeCloseTo(1000 / 3, 6)
    expect(budgetToSlider(toUsd(1500000))).toBeCloseTo(2000 / 3, 6)
  })
  test('always lands on a clean rupee step, rising with the knob, and maps back to itself', () => {
    let prev = 0
    for (let v = 0; v < 999; v += 7) {
      const inr = sliderToInr(v)
      const step = inr < 500000 ? 10000 : inr < 1500000 ? 25000 : 50000
      expect(inr % step === 0 || inr === BUDGET_MAX_INR).toBe(true)
      expect(inr).toBeGreaterThanOrEqual(prev)
      expect(sliderToInr(budgetToSlider(toUsd(inr)))).toBe(inr)
      prev = inr
    }
  })
})

describe('budgets Louis reads from a message (rupees first)', () => {
  test.each([
    ['under ₹50,000', 50000],
    ['rs 20000 for a chair', 20000],
    ['around 1.5 lakh', 150000],
    ['up to 80k', 80000],
    ['budget is 2 crore', 20000000],
    ['30000 rupees', 30000],
  ])('%s', (text, inr) => expect(toInr(budgetOf(text))).toBeCloseTo(inr, 6))
  test('dollars are still understood', () => expect(budgetOf('$500 monitor')).toBe(500))
  test('no budget means unlimited', () => {
    expect(budgetOf('no budget')).toBe(Infinity)
    expect(budgetOf("money is no object")).toBe(Infinity)
  })
  test('a size or a stray number is not a budget', () => {
    expect(budgetOf('a 27 inch monitor')).toBe(null)
    expect(budgetOf('a sofa')).toBe(null)
  })
})
