// Owner's dad, Dec 20 2026: clicking any Ecology item must show Amazon.in links — for every item in every category.
import { describe, it, expect } from 'vitest'
import { ITEMS } from '../src/ecology/catalog.ts'
import AMAZON from '../src/ecology/data/amazon.json'
import { amazonProduct, AMAZON_DISCLOSURE } from '../src/affiliate.js'

const ASIN = /^B0[A-Z0-9]{8}$/
const slugs = new Set(ITEMS.map((i) => i.slug))
const target = (s) => AMAZON.avoid[s] || (AMAZON.items[s]?.length ? s : AMAZON.see_also[s] || AMAZON.nearest[s])

describe('Ecology Amazon links', () => {
  it('every item shows real listings (its own, or the better/everyday/nearest item it points to)', () => {
    const bare = ITEMS.filter((i) => !(AMAZON.items[target(i.slug)] || []).length).map((i) => i.slug)
    expect(bare).toEqual([])
  })
  it('every listing is an exact amazon.in /dp/ ASIN, never a search link, at most 3', () => {
    for (const [slug, rows] of Object.entries(AMAZON.items)) {
      expect(slugs.has(slug)).toBe(true)
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.length).toBeLessThanOrEqual(3)
      for (const [title, asin] of rows) {
        expect(title.length).toBeGreaterThan(3)
        expect(asin).toMatch(ASIN)
        const u = amazonProduct(asin)
        expect(u).toMatch(/^https:\/\/www\.amazon\.in\/dp\/B0[A-Z0-9]{8}(\?tag=[a-z0-9-]+-21)?$/)
        expect(u).not.toMatch(/\/s\?|[?&]k=/)
      }
      expect(new Set(rows.map((r) => r[1])).size).toBe(rows.length)
    }
  })
  it('items we advise against never get their own listing, and pointers name real items', () => {
    for (const s of Object.keys(AMAZON.avoid)) expect(AMAZON.items[s]).toBeUndefined()
    for (const m of [AMAZON.avoid, AMAZON.see_also, AMAZON.nearest]) for (const [k, v] of Object.entries(m)) { expect(slugs.has(k)).toBe(true); expect(slugs.has(v)).toBe(true) }
  })
  it('no prices in the link data, disclosure text present', () => {
    expect(JSON.stringify(AMAZON)).not.toMatch(/₹|Rs\.?\s?\d|INR/)
    expect(AMAZON_DISCLOSURE).toBe('As an Amazon Associate we earn from qualifying purchases.')
  })
})

describe('the Associates tag (owner, Dec 25 2026)', () => {
  it('links carry the real tag from the server, never a placeholder', async () => {
    const { amazonProduct, setAffiliateTag } = await import('../src/affiliate.js')
    expect(amazonProduct('B0ABCDEFGH')).not.toMatch(/youraffiliate|YOUR_/)
    setAffiliateTag('YOUR_ASSOCIATE_ID')
    expect(amazonProduct('B0ABCDEFGH')).toBe('https://www.amazon.in/dp/B0ABCDEFGH')
    setAffiliateTag('nexaedits-21')
    expect(amazonProduct('B0ABCDEFGH')).toBe('https://www.amazon.in/dp/B0ABCDEFGH?tag=nexaedits-21')
  })
})
