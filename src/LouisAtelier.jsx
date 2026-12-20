/*
 * LOUIS · ATELIER CONSULTATION (owner, Dec 10, 2026)
 * A quiet, full-screen consultation inside the 3D studio: Louis asks how the room should feel, what the home must honour
 * (pooja facing east, the Qibla, an altar, feng shui, children…), which way the far wall faces, then shows what he understood
 * and sets every piece up in the 3D room. He never says a price — only that it fits the member's budget.
 * Design: ink and ivory, one hairline gold, serif questions, no gradients, no emoji, no glow.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { DIRS, DIR_NAME, QIBLA, TRADITIONS, mergeAi, planRoom, readBrief, roomFromText, sidesOf } from './louis.js'
import { looksLikeShopping } from './louisConcierge.js'
import { getCatalogMode, setCatalogMode } from './ecology/ecoMode.js'

// ECO OR LUXURY (owner, Dec 19, 2026): "give them the best ones for the environment, not just luxury, or they can choose"
const ECO_CHOICES = [
  ['luxury', 'Luxury first'],
  ['eco', 'Eco first — natural materials'],
  ['balance', 'A balance of both'],
]
const ECO_LINE = { eco: 'Natural materials first', luxury: 'Luxury first', balance: 'A balance of both' }

const GOLD = '#c8a96a'
const IVORY = '#efe8dc'
const EXAMPLES = [
  'Calm and warm, walnut and linen, a reading corner by the window',
  'Quiet luxury: ivory, travertine and brass, very little clutter',
  'Japandi, sage green walls, lots of plants, a place to meditate',
  'Our pooja corner must face east; soft gold and cream for the family',
  'Dark and moody, velvet and brass, for movie nights with friends',
]
const ROMAN = ['I', 'II', 'III', 'IV']

function Monogram({ size = 40 }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full border font-serif italic" style={{ width: size, height: size, borderColor: `${GOLD}88`, color: IVORY, fontSize: size * 0.48 }}>
      L
    </span>
  )
}

function Chip({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className="rounded-full border px-4 py-2 text-left text-[12.5px] tracking-[0.01em] transition-colors duration-300"
      style={{ borderColor: on ? GOLD : 'rgba(239,232,220,.16)', color: on ? IVORY : 'rgba(239,232,220,.62)', background: on ? 'rgba(200,169,106,.08)' : 'transparent' }}
    >
      {children}
    </button>
  )
}

/** The studio room from above: the far wall at the top, the left wall on the left; the chosen direction labels every side. */
function RoomCompass({ back, setBack }) {
  const s = back ? sidesOf(back) : null
  return (
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
      <div className="relative h-44 w-44 shrink-0">
        <div className="absolute inset-4 border border-dashed" style={{ borderColor: 'rgba(239,232,220,.18)' }} />
        <div className="absolute left-4 right-4 top-4 h-[2px]" style={{ background: GOLD }} />
        <div className="absolute bottom-4 left-4 top-4 w-[2px]" style={{ background: GOLD }} />
        <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[10px] uppercase tracking-[0.22em]" style={{ color: GOLD }}>{s ? DIR_NAME[s.back] : 'far wall'}</span>
        <span className="absolute left-0 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] uppercase tracking-[0.22em]" style={{ color: GOLD }}>{s ? DIR_NAME[s.left] : 'left wall'}</span>
        {s && <span className="absolute right-0 top-1/2 -translate-y-1/2 rotate-90 text-[10px] uppercase tracking-[0.22em] text-white/40">{DIR_NAME[s.right]}</span>}
        {s && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.22em] text-white/40">{DIR_NAME[s.front]}</span>}
        <span className="absolute bottom-7 left-1/2 -translate-x-1/2 text-[10px] italic text-white/40">you</span>
      </div>
      <div>
        <div className="grid grid-cols-4 gap-2">
          {DIRS.map((d) => (
            <Chip key={d} on={back === d} onClick={() => setBack(d)}>
              {DIR_NAME[d].replace(/^./, (c) => c.toUpperCase())}
            </Chip>
          ))}
        </div>
        <button type="button" onClick={() => setBack(null)} className="mt-3 text-[12px] underline decoration-white/20 underline-offset-4 transition hover:decoration-white/60" style={{ color: back === null ? IVORY : 'rgba(239,232,220,.5)' }}>
          I'm not sure yet. Use my phone's compass later.
        </button>
      </div>
    </div>
  )
}

export default function LouisAtelier({ open, onClose, onCompose, products, room: current, roomName: currentName, roomNameOf, style, styleName, budget, totalFor, ownedFor, siteBrief, onFind }) {
  const [step, setStep] = useState(0)
  const [text, setText] = useState('')
  const [trads, setTrads] = useState([])
  const [back, setBack] = useState(undefined)
  const [country, setCountry] = useState('')
  const [reading, setReading] = useState(false)
  const [brief, setBrief] = useState(null)
  const [ecoPick, setEcoPick] = useState(null) // the member's own choice; null = not chosen yet
  const inputRef = useRef(null)

  // the latest onClose, so a parent re-render (a new arrow function) never restarts the consultation
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    setStep(0)
    setBrief(null)
    setEcoPick(null)
    setTimeout(() => inputRef.current?.focus(), 450)
    const esc = (e) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  const auto = useMemo(() => readBrief(text).traditions, [text])
  // their words choose first ("sustainable", "luxurious"), then the Catalogue choice they already made, then a balance
  const autoEco = useMemo(() => readBrief(text).eco, [text])
  const eco = ecoPick || autoEco || { eco: 'eco', luxury: 'luxury' }[getCatalogMode()] || 'balance'
  const chosen = useMemo(() => [...new Set([...trads, ...auto])], [trads, auto])
  const needCompass = chosen.some((t) => TRADITIONS.find((x) => x.id === t)?.needsCompass)
  const needCountry = chosen.includes('islam')
  const steps = needCompass ? 4 : 3
  // the room the member is describing ("our home office…") — the studio walks there before Louis arranges it
  const room = brief?.room || roomFromText(text) || current
  const roomName = room === current ? currentName : roomNameOf(room)
  const total = useMemo(() => totalFor(room), [totalFor, room])
  const owned = useMemo(() => ownedFor(room), [ownedFor, room])
  const left = budget === Infinity ? Infinity : budget - total

  // A room already planned to the edge of the budget still deserves Louis: he keeps a styling allowance (about an eighth of
  // the budget) and rebalances the room's main pieces around it, so the whole room still fits the budget.
  const allowance = budget === Infinity ? Infinity : Math.round(budget * 0.12)
  const rebalance = left !== Infinity && left < allowance
  const plan = useMemo(() => {
    if (!brief) return null
    // a budget they wrote in the brief caps what Louis chooses now (never above the room budget they already set)
    const said = brief.budget > 0 ? brief.budget : null
    const cap = rebalance ? allowance : left
    const p0 = planRoom({ brief, products, room, style, budgetLeft: said ? Math.min(cap, said) : cap, back: back || null, country, owned })
    const p = said ? { ...p0, notes: ['I kept these within the budget you mentioned.', ...p0.notes] } : p0
    if (!rebalance || !p.pieces.length) return p
    const spent = p.pieces.reduce((s, x) => s + (x.product.price || 0), 0)
    const notes = p.notes.filter((n) => !/uses (most of )?your (whole )?budget/.test(n))
    return { ...p, spent, notes: ['I rebalanced the room’s main pieces to make space for these, so the whole room still fits its room budget.', ...notes] }
  }, [brief, products, room, style, left, back, country, owned, rebalance, allowance])

  const read = async () => {
    setReading(true)
    const started = Date.now()
    let b = readBrief(text, { traditions: chosen })
    if (siteBrief) {
      const ai = await siteBrief({ text, room: roomName, style: styleName }).catch(() => null)
      b = mergeAi(b, ai)
    }
    b = { ...b, eco }
    await new Promise((r) => setTimeout(r, Math.max(0, 1300 - (Date.now() - started))))
    setBrief(b)
    setReading(false)
    setStep(steps - 1)
  }
  const next = () => {
    if (step === 0 && !text.trim()) return inputRef.current?.focus()
    // one piece to buy, not a room to design: that is the personal shopper's job
    if (step === 0 && onFind && looksLikeShopping(text)) return onFind(text.trim())
    if (step === steps - 2) return read()
    setStep((s) => s + 1)
  }
  if (!open) return null

  const question = [
    <>Describe the room <em className="italic">you imagine.</em></>,
    <>What must your home <em className="italic">honour?</em></>,
    ...(needCompass ? [<>Which way does the <em className="italic">far wall</em> face?</>] : []),
    <>Here is what <em className="italic">I understood.</em></>,
  ][step]
  const lede = [
    `How it should feel, the colours and materials you love, how you live in it. I already know your budget and that you chose ${styleName}.`,
    'Faith, tradition, family. Tell me what matters and I will arrange the room around it.',
    'Stand where you see this view of your room. The wall straight ahead is the far wall; the solid wall on your left is the left wall.',
    'Every piece below fits within this room’s budget. Nothing is bought until you choose.',
  ][needCompass ? step : step === 2 ? 3 : step]

  return (
    <div role="dialog" aria-modal="true" aria-label="Louis, atelier consultation" className="fixed inset-0 z-[90] flex flex-col overflow-hidden" style={{ background: '#0b0b0c', color: IVORY, animation: 'fade .5s ease' }}>
      <div className="h-px w-full" style={{ background: 'rgba(239,232,220,.08)' }}>
        <div className="h-px transition-all duration-700" style={{ width: `${((step + 1) / steps) * 100}%`, background: GOLD }} />
      </div>
      <header className="flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-4">
          <Monogram size={36} />
          <div>
            <div className="text-[11px] uppercase tracking-[0.34em]">Louis</div>
            <div className="font-serif text-[13px] italic text-white/45">Atelier consultation · {roomName}</div>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <span className="font-serif text-[14px] italic text-white/40">{ROMAN[step]} / {ROMAN[steps - 1]}</span>
          <button type="button" onClick={onClose} className="text-[11px] uppercase tracking-[0.28em] text-white/55 transition hover:text-white">Close</button>
        </div>
      </header>

      <div key={step + (reading ? 'r' : '')} className="thin-scroll grid min-h-0 flex-1 gap-10 overflow-y-auto px-6 pb-10 pt-4 md:grid-cols-[1fr_1.05fr] md:gap-16 md:px-12 md:pt-10" style={{ animation: 'fade .6s ease' }}>
        <div className="flex flex-col">
          <h2 className="font-serif text-[clamp(36px,4.6vw,68px)] font-light leading-[1.02] tracking-[-0.01em]">{reading ? <>Reading <em className="italic">your brief.</em></> : question}</h2>
          <p className="mt-6 max-w-md text-[14px] leading-relaxed text-white/55">{reading ? 'Matching your words, your style and your budget against every piece in the Étude catalogue.' : lede}</p>
          {!reading && step === steps - 1 && plan && (
            <div className="mt-10 max-w-md border-t pt-6" style={{ borderColor: 'rgba(239,232,220,.1)' }}>
              <div className="text-[10.5px] uppercase tracking-[0.3em]" style={{ color: GOLD }}>The brief</div>
              <p className="mt-3 font-serif text-[21px] leading-snug">{plan.summary}</p>
              <dl className="mt-5 grid grid-cols-2 gap-y-2 text-[12.5px] text-white/55">
                <dt>Style</dt><dd className="text-white/85">{styleName}</dd>
                <dt>Room</dt><dd className="text-white/85">{roomName}</dd>
                <dt>Budget</dt><dd className="text-white/85">Everything fits</dd>
                <dt>Pieces</dt><dd className="text-white/85">{ECO_LINE[brief?.eco || 'balance']}</dd>
                {back && <><dt>Far wall</dt><dd className="text-white/85">Faces {DIR_NAME[back]}</dd></>}
              </dl>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-end md:pb-6">
          {reading && (
            <div className="flex items-center gap-4 text-[13px] text-white/55">
              <span className="h-px w-16 overflow-hidden" style={{ background: 'rgba(239,232,220,.12)' }}>
                <span className="block h-px w-1/2" style={{ background: GOLD, animation: 'louis-line 1.2s ease-in-out infinite' }} />
              </span>
              Louis is considering every piece
            </div>
          )}

          {!reading && step === 0 && (
            <>
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && next()}
                rows={4}
                placeholder="A calm bedroom in walnut and ivory linen, with a corner to read and a small pooja shelf facing east…"
                aria-label="Describe the room you imagine"
                className="lux-field w-full resize-none border-0 border-b bg-transparent pb-4 font-serif text-[22px] leading-snug outline-none placeholder:text-white/25"
                style={{ borderColor: 'rgba(239,232,220,.22)', color: IVORY }}
              />
              <div className="mt-6 text-[10.5px] uppercase tracking-[0.3em] text-white/35">Or begin from</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLES.map((x) => (
                  <Chip key={x} on={false} onClick={() => setText((t) => (t.trim() ? `${t.trim()}. ${x}` : x))}>{x}</Chip>
                ))}
              </div>
              {onFind && (
                <button type="button" onClick={() => onFind()} className="mt-8 self-start border-b pb-1 text-left text-[12.5px] text-white/60 transition-colors duration-300 hover:text-white" style={{ borderColor: `${GOLD}66` }}>
                  Looking for one piece — a monitor, a chair, a TV? <span style={{ color: GOLD }}>Ask Louis to find it</span>
                </button>
              )}
            </>
          )}

          {!reading && step === 1 && (
            <>
              <div className="flex flex-wrap gap-2">
                {TRADITIONS.map((t) => (
                  <Chip key={t.id} on={chosen.includes(t.id)} onClick={() => setTrads((v) => (chosen.includes(t.id) ? v.filter((x) => x !== t.id) : [...v, t.id]))}>
                    {t.label}
                  </Chip>
                ))}
              </div>
              {auto.length > 0 && <p className="mt-5 text-[12.5px] italic text-white/45">From your words I have already noted: {auto.map((a) => TRADITIONS.find((t) => t.id === a)?.short).join(', ')}.</p>}
              {chosen.length === 0 && <p className="mt-5 text-[12.5px] text-white/40">Nothing in particular is fine too. Continue.</p>}
              <div className="mt-10 border-t pt-6" style={{ borderColor: 'rgba(239,232,220,.1)' }} data-louis-eco>
                <div className="font-serif text-[22px] leading-tight">
                  And for <em className="italic">the earth?</em>
                </div>
                <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-white/45">Eco first means natural materials — jute, rattan, linen, wool, terracotta, ceramic, cork, solid wood — wherever our catalogue has them.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {ECO_CHOICES.map(([id, label]) => (
                    <Chip key={id} on={eco === id} onClick={() => setEcoPick(id)}>
                      {label}
                    </Chip>
                  ))}
                </div>
                {!ecoPick && autoEco && <p className="mt-3 text-[12.5px] italic text-white/45">From your words I have chosen: {ECO_LINE[autoEco].toLowerCase()}.</p>}
              </div>
            </>
          )}

          {!reading && needCompass && step === 2 && (
            <>
              <RoomCompass back={back} setBack={setBack} />
              {needCountry && (
                <label className="mt-8 block max-w-xs">
                  <span className="text-[10.5px] uppercase tracking-[0.3em] text-white/40">Where is your home? (for the Qibla)</span>
                  <select value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 w-full border-0 border-b bg-transparent py-2 text-[15px] outline-none" style={{ borderColor: 'rgba(239,232,220,.22)', color: IVORY }}>
                    <option value="" style={{ background: '#0b0b0c' }}>Choose a country</option>
                    {Object.keys(QIBLA).map((c) => (
                      <option key={c} value={c} style={{ background: '#0b0b0c' }}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}

          {!reading && step === steps - 1 && plan && (
            <>
              <ol className="divide-y" style={{ borderColor: 'rgba(239,232,220,.08)' }}>
                {plan.pieces.map((p, i) => (
                  <li key={p.product.id} className="flex items-baseline gap-5 py-3" style={{ borderColor: 'rgba(239,232,220,.08)' }}>
                    <span className="w-6 font-serif text-[13px] italic text-white/35">{String(i + 1).padStart(2, '0')}</span>
                    <span className="flex-1">
                      <span className="block text-[14px] text-white/90">
                        {p.product.name}
                        {p.eco && (
                          <span className="ml-2 whitespace-nowrap align-middle text-[10.5px] tracking-[0.04em]" style={{ color: p.eco.level === 'strong' ? '#bfe6c2' : '#9fd6a4' }} title="Natural material, read from the product name — check the listing" data-louis-leaf>
                            ❦ {p.eco.label}{p.eco.level === 'strong' ? '' : ' · partly'}
                          </span>
                        )}
                      </span>
                      <span className="block text-[12px] text-white/40">{p.why}{p.product.brand ? ` · ${p.product.brand}` : ''}</span>
                    </span>
                  </li>
                ))}
                {plan.pieces.length === 0 && <li className="py-3 text-[13px] text-white/50">Your room already holds everything this brief needs within your budget. Raise the budget or describe something new.</li>}
              </ol>
              {plan.notes.length > 0 && (
                <ul className="mt-6 space-y-2 border-l pl-4 text-[12.5px] leading-relaxed text-white/55" style={{ borderColor: GOLD }}>
                  {plan.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              )}
            </>
          )}

          {!reading && (
            <div className="mt-10 flex flex-wrap items-center gap-4">
              {step > 0 && (
                <button type="button" onClick={() => setStep((s) => s - 1)} className="text-[11px] uppercase tracking-[0.28em] text-white/50 transition hover:text-white">Back</button>
              )}
              {step < steps - 1 ? (
                <button type="button" onClick={next} className="ml-auto px-8 py-4 text-[11px] font-medium uppercase tracking-[0.32em] text-black transition hover:opacity-90" style={{ background: IVORY }}>
                  {step === steps - 2 ? 'Let Louis compose' : 'Continue'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!plan?.pieces.length}
                  onClick={() => {
                    try {
                      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission()
                    } catch {
                      /* notifications blocked: the in-studio card still tells them */
                    }
                    // the Catalogue follows the same choice afterwards, so the member keeps seeing what they chose
                    if (brief?.eco) setCatalogMode(brief.eco === 'balance' ? 'all' : brief.eco)
                    onCompose({ plan, brief, room, back: back || null, rebalance: rebalance ? plan.spent : null })
                  }}
                  className="ml-auto px-8 py-4 text-[11px] font-medium uppercase tracking-[0.32em] text-black transition hover:opacity-90 disabled:opacity-30"
                  style={{ background: IVORY }}
                >
                  Set it up in my room
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
