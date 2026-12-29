/**
 * RUPEES (owner, Dec 12, 2026: "change the studio budget to rupees" — Étude shops on Amazon.in).
 * Everything the member sees and types is in Indian rupees (₹1,00,000 written the Indian way). The studio's internal piece
 * estimates are still kept in dollars, so a rupee budget is turned into the same internal unit with one fixed rate.
 * Never a product price: those come live from Amazon.in.
 */
export const INR_PER_USD = 88
export const toUsd = (inr) => inr / INR_PER_USD
export const toInr = (usd) => usd * INR_PER_USD
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
/** An internal amount shown in rupees: ₹1,50,000. */
export const fmtInr = (usd) => (usd === Infinity ? 'Unlimited' : inr.format(Math.round(toInr(usd))))
/** Round an internal amount UP to a clean rupee step (₹10,000), returned in the internal unit. */
export const ceilInr = (usd, step = 10000) => toUsd(Math.ceil(toInr(usd) / step) * step)

/**
 * Rupees typed in any box or sentence, the way people write them (owner, Dec 20, 2026: every chat and box on the site must
 * read money the same way Louis does): "20,000", "20000", "20k", "₹2,00,000", "1.5 lakh", "2 lac", "1 crore", "rs 45000",
 * "20 thousand". Returns rupees, or null. A plain box (`box: true`) takes a bare number as rupees; in a sentence a number only
 * counts as money with a money word or sign, or the budget words under/within/budget/spend before it — so "27 inch" or
 * "a 15 year old" is never money.
 */
const MONEY_MULT = { k: 1e3, thousand: 1e3, grand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7, cr: 1e7 }
// "4k tv", "5k display", "2k monitor" is sharpness, not money; "laptop 60k", "mixer grinder 5k" is money (audit, Dec 29 2026)
const SCREEN = /\b(tvs?|television|monitors?|display|screens?|projectors?|laptops?|resolution|uhd|qhd|hdr|oled|qled|video|webcam|camera|ultrawide|sharp\w*)\b/
export const isResolution = (n, unit, text) => /^k$/i.test(unit || '') && [2, 4, 5, 6, 8].includes(Number(n)) && SCREEN.test(text)
/** An amount written on its own inside a sentence ("laptop for study 60k", "standing desk 20000"), or null. Never a size, a year, a model or a battery. */
export function bareRupees(text) {
  const t = ` ${String(text ?? '').toLowerCase().replace(/(\d),(?=\d)/g, '$1')} `
  for (const m of t.matchAll(/(?<![\w.$-])(\d{1,3}(?:\.\d+)?)\s*(k|thousand|grand)\b/g)) if (!isResolution(m[1], m[2], t)) return Math.round(Number(m[1]) * 1000)
  const m = t.match(/(?<![\w.$-])(?<!\b(?:rtx|gtx|rx|model|series|wifi|ax|be|no) )(\d{2,6}00)(?!\s*(?:mah|rpm|btu|lumens?|lm|mm|cm|w|watts?|hz|dpi|ml|l|litres?|pa|sq|gsm|tc|thread|mbps|x)\b)(?![\w.])/)
  return m ? Number(m[1]) : null
}
export function rupeesOf(text, { box = false } = {}) {
  const t = ` ${String(text ?? '').toLowerCase().replace(/(\d),(?=\d)/g, '$1')} `
  const unit = '(k|thousand|grand|lakhs?|lacs?|crores?|cr' + (box ? '|l' : '') + ')'
  const num = '(\\d+(?:\\.\\d+)?)'
  const pats = [
    new RegExp(`(?:₹|rs\\.?|inr)\\s*${num}\\s*${unit}?\\b`),
    new RegExp(`\\b${num}\\s*${unit}\\b`),
    new RegExp(`\\b${num}\\s*(?:rupees?|rs\\.?|inr)\\b`),
    new RegExp(`(?:under|below|less than|within|budget(?: is| of)?|spend|up ?to|max(?:imum)?|around|about)\\s*(?:₹|rs\\.?)?\\s*${num}\\s*${unit}?\\b`),
  ]
  if (box) pats.push(new RegExp(`^\\s*${num}\\s*$`))
  for (const re of pats) {
    const m = t.match(re)
    if (m && !(!box && isResolution(m[1], m[2], t))) {
      const v = Number(m[1]) * (MONEY_MULT[m[2]] || 1)
      if (v >= 1000 || box) return Math.round(v)
    }
  }
  return null
}
