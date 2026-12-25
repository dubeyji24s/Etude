/*
 * LOUIS · FIND A PIECE (owner, Dec 11, 2026)
 * A quiet conversation for one piece: the member describes it in their own words (typos and all), Louis asks what matters
 * for that kind of piece — what it is for, the size, then their budget for it — and answers like a knowledgeable friend:
 * expert advice, three picks with the reason for each, never a price. Rules first (louisConcierge.js); when Claude is
 * available (in Claude, or the site's capped Louis AI) Claude writes the final reply over the same in-budget candidates.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { learnCatalogue, more, newChat, prepCatalogue, shopperOf, step } from './louisConcierge.js'
import { getCatalogMode } from './ecology/ecoMode.js'
import { amazonPick, loadShelf, shelfNow, sameProduct } from './amazonShelf.js'

const EXACT_IN = /^https:\/\/www\.amazon\.in\/dp\/[A-Z0-9]{10}/
/** The amazon.in page a pick's button opens: its own exact link, else its exact twin / closest listing from the research, else null. */
export function buyLink(p) {
  // a real listing is that product; a link the app saved on a studio piece is only its closest listing unless it is the same
  // brand and model line (owner, Dec 25 2026)
  if (EXACT_IN.test(p?.amazonAffiliateUrl || '')) {
    const exact = !!(p.amazon || p.amazonExact || (p.amazonTitle && sameProduct(p, { name: p.amazonTitle })))
    return { url: p.amazonAffiliateUrl, exact, title: p.amazon ? p.name : p.amazonTitle || p.name }
  }
  if (p?.amazon) return null
  const m = amazonPick(p)
  if (!m || !EXACT_IN.test(m.url || '')) return null
  return { url: m.url, exact: m.exact, title: m.title }
}

const GOLD = '#c8a96a'
const IVORY = '#efe8dc'
const STARTERS = ['A monitor for work', 'A gaming PC', 'A comfortable desk chair', 'A sofa for movie nights', 'A TV for the living room', 'A reading light']

const PROMPT = (said, understood, list) => `You are Louis, the personal shopper of Étude, a luxury interior-design studio. Speak like a warm, knowledgeable friend: plain words, short, specific, honest. Never mention a price, a number of dollars or any currency; say "within your budget" instead. If "shopper" says who you are shopping for (gender, age), suit the advice and picks to that person — fit, size, age-appropriate features — without stereotypes; it may differ from the account holder.

Conversation so far:
${said}

What Louis understood: ${understood}

Candidates (real Amazon listings that Google shows trending this month; Amazon shows today's price, so never guess one — they were chosen to suit the member's budget):
${list}

Write Louis's reply: 2–4 sentences of genuinely useful advice for this member's need (what matters for their use, what to look for), then say which candidates you recommend and why, in a sentence. Reply with JSON only: {"reply": "...", "order": [candidate numbers, best first, up to 3]}`

function Monogram({ size = 36 }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full border font-serif italic" style={{ width: size, height: size, borderColor: `${GOLD}88`, color: IVORY, fontSize: size * 0.48 }}>
      L
    </span>
  )
}

export default function LouisConcierge({ open, onClose, products, ai, siteAsk, onPlace, canPlace, seed, profile }) {
  // every live amazon.in product from the monthly Google research (loaded once for the whole app)
  const [shelf, setShelf] = useState(shelfNow)
  useEffect(() => {
    if (!open || shelf) return
    let gone = false
    loadShelf().then((d) => !gone && d && setShelf(d))
    return () => {
      gone = true
    }
  }, [open, shelf])
  const catalogue = useMemo(() => {
    learnCatalogue(products)
    const c = prepCatalogue(products)
    c.shelf = shelf || []
    return c
  }, [products, shelf])
  const [chat, setChat] = useState(newChat)
  const [turns, setTurns] = useState([])
  const [text, setText] = useState('')
  const [thinking, setThinking] = useState(false)
  const [placed, setPlaced] = useState({})
  const endRef = useRef(null)
  const inputRef = useRef(null)
  const live = useRef(0)
  // the latest onClose, so a parent re-render (a new arrow function) never wipes the conversation
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    setChat(newChat({ ...(profile || {}), eco: getCatalogMode() === 'eco' })) // Eco choices in the Catalogue = eco-first shopping
    setTurns([{ role: 'louis', text: 'I am Louis, your personal shopper. Tell me what you are looking for, in your own words — what it is for, a colour, a size, a budget, anything you already know. I will ask what matters, including who I am shopping for, and find it for you.', options: [] }])
    setText('')
    setPlaced({})
    setThinking(false)
    const t = setTimeout(() => inputRef.current?.focus(), 400)
    const esc = (e) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', esc)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', esc)
      live.current++
    }
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // the member's Edit profile (gender, age) can arrive after Louis opens: it is only a hint for his question
  useEffect(() => {
    if (profile) setChat((c) => ({ ...c, profile: { ...profile, eco: c.eco } }))
  }, [profile])
  const seeded = useRef('')
  useEffect(() => {
    if (!open) {
      seeded.current = ''
      return
    }
    if (seed && seeded.current !== seed && turns.length === 1 && turns[0].role === 'louis') {
      seeded.current = seed
      send(seed)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed, turns])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turns, thinking])

  /** Claude writes the final answer over the rule engine's candidates (preview: the Claude bridge; site: the capped Louis AI). */
  const polish = async (c, turn) => {
    const cands = turn.candidates || []
    if (cands.length < 2 || (!ai?.fn && !siteAsk)) return null
    const said = c.log.slice(-8).map((m) => `${m.role === 'louis' ? 'Louis' : 'Member'}: ${m.text}`).join('\n')
    const a = c.a
    const understood = { shopper: shopperOf(c.who), budget: a.budget != null && a.budget !== Infinity ? 'the member set a budget for this piece (never mention numbers)' : '', kind: c.kind, purpose: a.purpose || a.purposeText, size: a.size, form: a.form, colours: (a.colours || []).join(' '), materials: (a.materials || []).join(' '), brands: (a.brands || []).join(' '), details: (a.words || []).join(' ') }
    try {
      if (ai?.fn) {
        const list = cands.map((p, i) => `${i + 1}. ${p.name}${p.brand ? ` — ${p.brand}` : ''}${p.rating ? ` (rated ${p.rating})` : ''}`).join('\n')
        const what = Object.entries(understood).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('; ')
        const res = await Promise.race([
          ai.fn([{ role: 'user', content: PROMPT(said, what, list) }], { modelTier: 'default', cache: false }),
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000)),
        ])
        const raw = String(res?.text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
        const out = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
        const reply = String(out.reply || '').replace(/[$₹€£]\s?\d[\d,.]*\s*(k\b)?/gi, 'within your budget').trim()
        const order = (Array.isArray(out.order) ? out.order : []).map((x) => Number(x) - 1).filter((x, i, arr) => Number.isInteger(x) && x >= 0 && x < cands.length && arr.indexOf(x) === i)
        return reply ? { reply, order } : null
      }
      const out = await siteAsk({ chat: c.log.slice(-8), understood, candidates: cands.map((p) => ({ name: p.name, brand: p.brand })) })
      return out?.reply ? { ...out, whole: true } : null
    } catch {
      return null
    }
  }

  const send = async (input) => {
    if (thinking) return
    const said = typeof input === 'string' ? input.trim() : input.label
    if (!said) return
    setText('')
    setTurns((t) => [...t.map((x) => ({ ...x, options: [] })), { role: 'member', text: said }])
    let r
    if (typeof input === 'object' && input.key === '_more') r = more(chat, input.id, catalogue)
    else r = step(chat, input, catalogue)
    const turn = r.turn
    setChat(r.chat)
    const id = ++live.current
    if (turn.picks?.length && turn.candidates?.length >= 2 && (ai?.fn || siteAsk)) {
      setThinking(true)
      const out = await polish(r.chat, turn)
      if (id !== live.current) return
      setThinking(false)
      if (out?.reply) {
        const order = out.order?.length ? out.order : [0, 1, 2]
        const picks = [...order.map((i) => turn.candidates[i]), ...turn.candidates].filter((p, i, arr) => p && arr.indexOf(p) === i).slice(0, 3)
        setTurns((t) => [...t, { ...turn, text: out.whole ? out.reply : `${turn.lead ? `${turn.lead.replace(/ Here is what I would choose.*$/, '')} ` : ''}${out.reply}`, picks, byClaude: true }])
        return
      }
    } else {
      setThinking(true)
      await new Promise((ok) => setTimeout(ok, 450))
      if (id !== live.current) return
      setThinking(false)
    }
    setTurns((t) => [...t, turn])
  }

  const Cards = ({ list, numbered }) => (
    <div className="mt-7 grid gap-px overflow-hidden border sm:grid-cols-3" style={{ borderColor: 'rgba(239,232,220,.1)', background: 'rgba(239,232,220,.1)' }}>
      {list.map((p, n) => (
        <article key={p.id} className="flex flex-col p-5" style={{ background: '#0e0e0f' }} data-louis-pick={numbered ? 'pick' : 'studio'}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-serif text-[13px] italic" style={{ color: GOLD }}>{numbered ? ['I', 'II', 'III'][n] : ''}</span>
            <span className="truncate text-[10px] uppercase tracking-[0.26em] text-white/40">{p.amazon ? p.brand || 'On Amazon' : p.brand}</span>
          </div>
          <h3 className="mt-3 font-serif text-[17px] leading-snug">{p.name}</h3>
          {p.eco && (
            <span className="mt-1.5 text-[10.5px] tracking-[0.04em]" style={{ color: p.eco.level === 'strong' ? '#bfe6c2' : '#9fd6a4' }} title="Natural material, read from the listing's name — check the listing" data-louis-leaf>
              ❦ {p.eco.label}{p.eco.level === 'strong' ? '' : ' · partly'}
            </span>
          )}
          <p className="mt-2 flex-1 text-[12px] leading-relaxed text-white/50">{p.why}</p>
          <div className="mt-3 text-[10.5px] uppercase tracking-[0.22em] text-white/35">{p.over ? 'Above your budget' : p.amazon ? 'Price on Amazon' : 'Within your budget'}</div>
          <div className="mt-4 flex flex-col gap-2">
            {(() => {
              // owner, Dec 22 2026: "View on Amazon is not clicking" — collection pieces had no link. Every button is a real
              // amazon.in /dp/ page: the piece's exact twin, else the closest real listing of that kind; else no button, said honestly.
              const link = buyLink(p)
              return link ? (
                <a href={link.url} target="_blank" rel="noopener noreferrer sponsored" title={link.exact ? 'Opens this product on Amazon.in' : `Closest on Amazon.in: ${link.title}`} className="border py-2 text-center text-[11px] uppercase tracking-[0.2em] transition-colors duration-300 hover:bg-[#efe8dc] hover:text-black" style={{ borderColor: 'rgba(239,232,220,.3)' }} data-louis-buy>
                  {link.exact ? 'View on Amazon.in' : 'Closest on Amazon.in'}
                </a>
              ) : (
                <span className="py-2 text-center text-[10.5px] uppercase tracking-[0.2em] text-white/35" data-louis-nobuy>Not on Amazon.in yet</span>
              )
            })()}
            {canPlace(p) && (
              <button
                type="button"
                onClick={() => {
                  onPlace(p)
                  setPlaced((x) => ({ ...x, [p.id]: true }))
                }}
                className="py-1.5 text-[11px] uppercase tracking-[0.2em] transition-colors duration-300"
                style={{ color: placed[p.id] ? GOLD : 'rgba(239,232,220,.55)' }}
              >
                {placed[p.id] ? 'In your room' : 'Place in my room'}
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  )

  if (!open) return null
  const last = turns[turns.length - 1]
  return (
    <div role="dialog" aria-modal="true" aria-label="Louis, your personal shopper" className="fixed inset-0 z-[92] flex flex-col overflow-hidden" style={{ background: '#0b0b0c', color: IVORY, animation: 'fade .5s ease' }}>
      <header className="flex items-center justify-between border-b px-6 py-5 md:px-12" style={{ borderColor: 'rgba(239,232,220,.08)' }}>
        <div className="flex items-center gap-4">
          <Monogram />
          <div>
            <div className="text-[11px] uppercase tracking-[0.34em]">Louis</div>
            <div className="font-serif text-[13px] italic text-white/45">Your personal shopper</div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="text-[11px] uppercase tracking-[0.28em] text-white/55 transition hover:text-white">Close</button>
      </header>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[760px] px-6 pb-10 pt-10 md:px-0">
          {turns.map((t, i) =>
            t.role === 'member' ? (
              <div key={i} className="mb-8 flex justify-end" style={{ animation: 'fade .4s ease' }}>
                <p className="max-w-[80%] border-r pr-4 text-right text-[14.5px] leading-relaxed text-white/70" style={{ borderColor: `${GOLD}66` }}>{t.text}</p>
              </div>
            ) : (
              <div key={i} className="mb-10" style={{ animation: 'fade .6s ease' }} data-louis-turn>
                <p className="font-serif text-[clamp(19px,2.1vw,24px)] font-light leading-[1.45]">{t.text}</p>
                {t.why && <p className="mt-3 max-w-xl text-[12.5px] leading-relaxed text-white/45">{t.why}</p>}
                {t.fixed?.length > 0 && i === turns.length - 1 && (
                  <p className="mt-3 text-[11.5px] italic text-white/35">Understood {t.fixed.map(([a, b]) => `“${a}” as ${b}`).join(', ')}.</p>
                )}
                {t.note && <p className="mt-4 text-[13px] leading-relaxed text-white/60">{t.note}</p>}
                {t.picks?.length > 0 && Cards({ list: t.picks, numbered: true })}
                {t.studio?.length > 0 && (
                  <div className="mt-8">
                    <div className="mb-3 text-[10.5px] uppercase tracking-[0.3em] text-white/40">Also in the Étude collection — place it in 3D</div>
                    {Cards({ list: t.studio })}
                  </div>
                )}
              </div>
            )
          )}
          {thinking && (
            <div className="mb-10 flex items-center gap-4 text-[13px] text-white/45" aria-live="polite">
              <span className="h-px w-14 overflow-hidden" style={{ background: 'rgba(239,232,220,.12)' }}>
                <span className="block h-px w-1/2" style={{ background: GOLD, animation: 'louis-line 1.2s ease-in-out infinite' }} />
              </span>
              Louis is thinking
            </div>
          )}
          {!thinking && last?.options?.length > 0 && (
            <div className="-mt-4 mb-6 flex flex-wrap gap-2" style={{ animation: 'fade .5s ease' }}>
              {last.options.map((o) => (
                <button key={o.key + o.id} type="button" onClick={() => send(o)} className="rounded-full border px-4 py-2 text-[12.5px] text-white/70 transition-colors duration-300 hover:text-white" style={{ borderColor: 'rgba(239,232,220,.18)' }} data-louis-chip>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {turns.length === 1 && (
            <div className="-mt-4 flex flex-wrap gap-2">
              {STARTERS.map((x) => (
                <button key={x} type="button" onClick={() => send(x)} className="rounded-full border px-4 py-2 text-[12.5px] text-white/60 transition-colors duration-300 hover:text-white" style={{ borderColor: 'rgba(239,232,220,.14)' }}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(text)
        }}
        className="border-t px-6 py-5 md:px-12"
        style={{ borderColor: 'rgba(239,232,220,.08)' }}
      >
        <div className="mx-auto flex w-full max-w-[760px] items-end gap-5">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="A quiet gaming monitor, about 27 inches, in black…"
            aria-label="Tell Louis what you are looking for"
            className="lux-field w-full border-0 border-b bg-transparent pb-2 font-serif text-[19px] outline-none placeholder:text-white/25"
            style={{ borderColor: 'rgba(239,232,220,.22)', color: IVORY }}
          />
          <button type="submit" disabled={!text.trim() || thinking} className="shrink-0 pb-2 text-[11px] uppercase tracking-[0.28em] transition-opacity disabled:opacity-30" style={{ color: GOLD }}>
            Send
          </button>
        </div>
      </form>
    </div>
  )
}
