// One place for the Amazon.in Associates tag, shared by the studio (App.jsx), Louis and the Ecology page.
// The real tag lives only in the server's .env (AMAZON_ASSOCIATE_TAG, ends in -21) and arrives with the Amazon shelf
// (/api/louis/shelf); setAffiliateTag() takes it. Until then links carry no tag — never a made-up placeholder (owner, Dec 25 2026).
export let AMAZON_AFFILIATE_TAG = ''
export function setAffiliateTag(tag) {
  const t = String(tag || '').trim()
  if (/^[a-z0-9-]{3,40}-21$/i.test(t)) AMAZON_AFFILIATE_TAG = t
}
export const AMAZON_DISCLOSURE = 'As an Amazon Associate we earn from qualifying purchases.'
// Exact product page only. Never a search link.
export const amazonProduct = (asin) => `https://www.amazon.in/dp/${encodeURIComponent(asin)}${AMAZON_AFFILIATE_TAG ? `?tag=${AMAZON_AFFILIATE_TAG}` : ''}`
