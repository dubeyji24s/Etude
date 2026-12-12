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
