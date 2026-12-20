// One place for the Amazon.in Associates tag, shared by the studio (App.jsx) and the Ecology page.
export const AMAZON_AFFILIATE_TAG = 'youraffiliate-21' // Amazon.in tags end in -21 (owner, Dec 12: amazon.in again)
export const AMAZON_DISCLOSURE = 'As an Amazon Associate we earn from qualifying purchases.'
// Exact product page only. Never a search link.
export const amazonProduct = (asin) => `https://www.amazon.in/dp/${encodeURIComponent(asin)}?tag=${AMAZON_AFFILIATE_TAG}`
