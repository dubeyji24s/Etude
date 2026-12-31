// Daily audit, Dec 24 2026: every pick must really be the kind of piece asked for.
import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GLOBAL_PRODUCT_CATALOG, withCompanions } from '../src/App.jsx'
import { amazonProduct } from '../src/affiliate.js'
import { closestByWhat, exactMatch, learnCatalogue, more, newChat, prepCatalogue, prepShelf, readMessage, step, understandWords } from '../src/louisConcierge.js'

const read = (f) => JSON.parse(fs.readFileSync(`src/data/${f}`))
learnCatalogue(GLOBAL_PRODUCT_CATALOG)
const cat = prepCatalogue(GLOBAL_PRODUCT_CATALOG)
cat.shelf = prepShelf(read('louis-shelf.json'))
const picksFor = (q) => {
  let r = step(newChat({}), q, cat)
  for (let i = 0; i < 12 && !r.turn.picks && r.turn.options?.length; i++) r = step(r.chat, r.chat.pending === 'age' ? { key: 'age', id: '35' } : { key: r.chat.pending, id: r.turn.options.at(-1).id }, cat)
  return r
}

describe('Louis picks really are the piece asked for', () => {
  test('real words are never "corrected" into other words', () => {
    for (const w of ['narrow', 'grand', 'sharpest']) expect(understandWords(w).words).toEqual([w])
    expect(understandWords('moniter curtians samsng').words).toEqual(['monitor', 'curtains', 'samsung'])
  })
  test('the piece is what comes before "for"; memory is not furniture; an accessory is not the piece', () => {
    const kind = (t) => readMessage(t, null).kind
    expect(kind('laptop for college under 60k storage 1tb')).toBe('computer')
    expect(kind('a lamp for my desk')).toBe('lighting')
    expect(kind('study table')).toBe('desk')
    expect(kind('tv stand for 65 inch tv')).toBe('storage')
    expect(kind('a bed with storage')).toBe('bed')
    for (const t of ['dual monitor arm', 'sofa covers', 'bed sheets', 'laptop bag']) expect(kind(t), t).toBe(null)
  })
  test.each([
    ['air conditioner 1.5 ton', /air conditioner/i], ['dyson vacuum', /vacuum/i], ['ceiling fan', /ceiling fan/i], ['washing machine', /washing machine/i],
    ['samsung fridge', /fridge|refrigerator/i], ['ps5', /playstation/i], ['nintendo switch', /nintendo switch/i], ['xbox series x', /xbox/i],
    ['microwave under 10k', /microwave/i], ['dual monitor arm', /monitor.*(arm|mount)/i], ['tv stand for 65 inch tv', /stand|unit|console|media|cabinet/i],
    ['blackout curtains 7 feet', /curtain.*7 feet/i], ['bookshelf narrow', /shel(f|ves)|bookcase/i], ['study table', /desk|table/i],
  ])('%s', (q, re) => {
    const { turn } = picksFor(q)
    expect(turn.picks.length).toBeGreaterThan(0)
    for (const p of turn.picks) {
      expect(p.name).toMatch(re)
      expect(p.name).not.toMatch(/lock|adapter|hose|speakers?\b|bottle|cleaning|car washing/i)
      if (p.amazon) expect(p.amazonAffiliateUrl).toMatch(/^https:\/\/www\.amazon\.in\/dp\/B0[A-Z0-9]{8}/)
    }
  })
  test.each([['65 inch oled tv', ['tv']], ['75 inch tv', ['tv']], ['king size bed', ['bed']], ['3 seater sofa', ['sofa']], ['standing desk', ['desk']], ['8x10 rug', ['rug']],
    ['coffee table', ['table', 'sidetable']], ['dining table', ['table', 'sidetable']]])('%s is placed as that piece, so it replaces the one in the room — at any budget', (q, cats) => {
    for (const budget of ['', ' under 10k', ' under 50k', ' under 5 lakh']) for (const p of picksFor(q + budget).turn.picks) {
      expect(cats, `${q}${budget}: ${p.name}`).toContain(p.cat3d && !p.amazon ? p.cat3d : p.template?.cat3d)
      expect(p.name).not.toMatch(/hood|jacket|table ?cloth|turntable/i)
    }
  })
  test('a TV is shown in 3D at its own size', () => {
    for (const q of ['65 inch oled tv', '75 inch tv', '55 inch tv under 50k']) for (const p of picksFor(q).turn.picks.filter((x) => x.amazon)) {
      const inch = (t) => Number(t.match(/(\d{2,3})"/)[1])
      expect(Math.abs(inch(p.template.name) - inch(p.name)), `${p.name} -> ${p.template.name}`).toBeLessThanOrEqual(2)
    }
  })
  test('nothing of that kind = an honest note, never another product', () => {
    const { turn } = picksFor('aquarium')
    expect(turn.picks).toEqual([])
    expect(turn.note).toMatch(/couldn't find/)
  })
})

test('hand-checked listings: exact ASINs, no doubles, no prices', () => {
  const { items } = read('handpicked-shelf.json')
  expect(new Set(items.map((x) => x[1])).size).toBe(items.length)
  for (const [title, asin, type] of items) {
    expect(asin).toMatch(/^(B0[A-Z0-9]{8}|\d{9}[\dX])$/)
    expect(amazonProduct(asin)).toContain(`www.amazon.in/dp/${asin}`)
    expect(title).not.toMatch(/₹|\brs\b|price/i)
    expect(type).toBeTruthy()
  }
})
test('studio pieces open their new real listings; a console is never a games case', () => {
  const link = (name) => { const p = GLOBAL_PRODUCT_CATALOG.find((x) => x.name.startsWith(name)); return (exactMatch(p, cat.shelf) || closestByWhat(p, cat.shelf))?.name }
  expect(link('PlayStation 5 Slim')).toBe('Sony PlayStation 5 Slim Console')
  expect(link('Nintendo Switch 2')).toMatch(/Nintendo Switch 2/)
  expect(link('Apple iMac')).toMatch(/iMac/)
  expect(link('Turntable —')).toMatch(/Turntable/)
  expect(link('Dual Monitor Gas-Spring Arm')).toMatch(/Monitor Arm/)
  expect(link('Xbox Series X')).toBeUndefined()
})
test('removing a built-in TV or bed takes its backlight / bedding with it, so the old one is not left standing', () => {
  expect(withCompanions(['tv'])).toEqual(['tv', 'tvlight'])
  expect(withCompanions(['art', 'bed', 'bedding'])).toEqual(['art', 'bed', 'bedding'])
  expect(withCompanions(['rug'])).toEqual(['rug'])
})

describe('audit Dec 29 2026', () => {
  test.each([
    ['projector for home theatre', /projector/i, /galaxy|hologram|screen|light box/i],
    ['printer', /printer/i, /paper|label|thermal|3d/i],
    ['mattress queen', /mattress/i, /protector|topper|cover|\bair\b|inflatable/i],
    ['table lamp for study under 2k', /lamp|light/i, /fridge|humidifier|speaker/i],
    ['pooja mandir', /mandir/i, /namkeen/i],
    ['3 door wardrobe', /3.door/i, /sensor|hanger|doll/i],
  ])('%s: the thing itself, never a look-alike or a part for it', (q, re, not) => {
    const { turn } = picksFor(q)
    expect(turn.picks.length).toBeGreaterThan(0)
    expect(turn.picks.some((x) => x.amazon)).toBe(true)
    for (const p of turn.picks.filter((x) => x.amazon)) { expect(p.name).toMatch(re); expect(p.name).not.toMatch(not) }
  })
  test.each(['vase', 'wall clock', 'pooja mandir', 'bar stools', 'indoor plants', 'air purifier', 'blackout curtains', 'chandelier', 'wardrobe', 'king size bed', '65 inch tv', 'office chair', 'coffee table', 'rug', 'printer'])('%s: "Show me others", "less expensive", "eco" and "bigger" stay with that piece', (q) => {
    const first = picksFor(q)
    for (const id of ['other', 'cheaper', 'eco', 'bigger']) {
      const r = more(first.chat, id, cat)
      expect(r.chat.kind, id).toBe(first.chat.kind)
      expect(r.chat.nameWords || [], id).toEqual(first.chat.nameWords || [])
      for (const p of r.turn.picks || []) expect(p.name, `${q} / ${id}`).not.toMatch(/echo show/i)
      if (id === 'other') for (const p of (r.turn.picks || []).filter((x) => x.amazon)) expect(first.turn.picks.map((x) => x.id)).not.toContain(p.id)
      if (!(r.turn.picks || []).length) expect(r.turn.note || r.turn.text).toBeTruthy()
    }
  })
  test('a modest budget is not answered with the top model', () => {
    for (const p of picksFor('laptop for study 60k').turn.picks) expect(p.name).not.toMatch(/thinkpad x1|macbook pro/i)
  })
  test('a size or count no listing has is said out loud', () => {
    expect(picksFor('blackout curtains 9 feet').turn.note).toMatch(/9 feet/)
    expect(picksFor('blackout curtains 7 feet').turn.note || '').not.toMatch(/7 feet/)
  })
})

// Daily audit, Dec 31 2026
describe('Dec 31 audit: the exact piece, what is not wanted, others', () => {
  const names = (q) => picksFor(q).turn.picks || []
  test.each([
    ['tablet for drawing', /ipad|galaxy tab|tablet with/i], ['bunk beds for kids', /bunk/i], ['ac for my bedroom', /\bAC\b|air conditioner/i], ['dishwasher', /dishwasher/i],
    ['espresso machine', /espresso/i], ['gas stove 4 burner', /4 burner/i], ['plant stand', /plant stand/i], ['big mirror full length', /full length/i], ['L shaped office desk', /L-shaped/i],
    ['foldable table', /fold/i], ['jhoola', /swing/i], ['led tv 32 inch', /32"/], ['vacume cleanr', /vacuum/i], ['kitchen trolley', /trolley|cart/i], ['flower vase', /vase/i], ['table fan', /fan/i],
  ])('%s', (q, re) => {
    const picks = names(q)
    expect(picks.length).toBeGreaterThan(0)
    for (const p of picks) {
      expect(p.name, q).toMatch(re)
      expect(p.name, q).not.toMatch(/vati|herbal|luggage|calculator|hose|hologram|recliner|repair conditioner|juicer|rack\b.*dish|hamster/i)
    }
  })
  test('what they do NOT want is never read as wanted', () => {
    expect(readMessage('study table no drawers', null).details?.feature).toBeUndefined()
    expect(readMessage('chair without arms', null).details?.feature).toBeUndefined()
    for (const p of names('study table no drawers')) expect(p.name).not.toMatch(/drawer/i)
    expect(readMessage('king bed without storage', null).details?.bedstore).toBe('plain')
    expect(readMessage('king bed with storage', null).details?.bedstore).toBe('storage')
  })
  test('"others", "something else", "bigger" at the largest size: never the same three again', () => {
    for (const say of ['show me others', 'something else', 'more options', 'others']) {
      const a = picksFor('sofa under 30k')
      const b = step(a.chat, say, cat)
      const seen = new Set(a.turn.picks.map((p) => p.id))
      expect(b.turn.picks.length, say).toBeGreaterThan(0)
      for (const p of b.turn.picks) expect(seen.has(p.id), `${say}: ${p.name}`).toBe(false)
    }
  })
  test('a gift with no piece named asks what they would enjoy; the chip starts that piece', () => {
    const r = step(newChat({}), 'birthday gift for my mom', cat)
    expect(r.turn.picks).toBeUndefined()
    expect(r.turn.options.length).toBeGreaterThan(3)
    expect(step(r.chat, r.turn.options[0], cat).chat.kind).toBe('lighting')
  })
  test('something nobody stocks is said at once, without questions', () => {
    const { turn } = step(newChat({}), 'trampoline', cat)
    expect(turn.note).toMatch(/couldn't find/)
    expect(turn.picks).toEqual([])
  })
})

test('a sofa or chair for movie nights is for lounging: Louis does not ask it again', () => {
  for (const q of ['a sofa for movie nights', 'sofa to watch tv', 'recliner for watching movies']) expect(readMessage(q, null).purpose, q).toBe('lounging')
  expect(readMessage('tv for movies', null).purpose).toBe('movies')
})
