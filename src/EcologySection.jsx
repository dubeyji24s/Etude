/**
 * ÉTUDE ECOLOGY (owner, Dec 19, 2026) — nexaedits.com/ecology.
 * A searchable, honest catalog of biodegradable and eco-friendly items: every item says HOW it ends its life,
 * under WHICH conditions, and what each of its parts does. No prices, no shop links we can't stand behind.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ITEMS, ROOTS, ROOT_BY_ID, SOURCE_BY_ID, SYNONYMS, LAST_REVIEWED, RESEARCH_RUNS } from './ecology/catalog.ts'
import { buildIndex, search, hasPlastic, allPartsHomeCompostable } from './ecology/search.ts'
import { CATEGORY_IDS, CATEGORY_LABELS, END_OF_LIFE_TYPES, EOL_LABELS, COMPONENT_EOL_LABELS, STATUS_LABELS } from './ecology/schema.ts'
import { setCatalogMode } from './ecology/ecoMode.js'
import AMAZON from './ecology/data/amazon.json'
import { amazonProduct, AMAZON_DISCLOSURE } from './affiliate.js'
import { loadShelf } from './amazonShelf.js'

const EOL_COLOR = {
  home_compostable: '#9fd6a4',
  industrial_compostable: '#e8c47e',
  biodegradable_marine_or_soil: '#86cfc6',
  recyclable: '#9dbbe8',
  reusable: '#e9dcc3',
  mixed_check_components: '#eaa7a0',
  not_recoverable: '#a3a09b',
}
const EOL_HELP = {
  home_compostable: 'Breaks down in an ordinary home compost heap or soil pit.',
  industrial_compostable: 'Needs an industrial composter (about 58 °C, managed for weeks). Not your garden — and most Indian cities have no such site that accepts it.',
  biodegradable_marine_or_soil: 'Breaks down in open soil or sea — slowly, and only under the stated conditions.',
  recyclable: 'Goes back into a recycling stream — only where that stream exists.',
  reusable: 'Made to be used for years. Long use is where its eco value comes from.',
  mixed_check_components: 'Its parts end their lives differently. Separate them — see the parts list.',
  not_recoverable: 'This part has no eco route (landfill or burning). Keep the item in use as long as possible.',
}
const ix = buildIndex(ITEMS, SYNONYMS)
const ITEM_BY_SLUG = Object.fromEntries(ITEMS.map((i) => [i.slug, i]))
// AI photos for the most-searched items (scripts/ecology/photos.mjs, free Pollinations model, no watermark). Labelled "AI image".
const PHOTO = Object.fromEntries(Object.entries(import.meta.glob('./ecology/photos/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.split('/').pop().replace(/\.webp$/, ''), v]))
function Photo({ it, className = '' }) {
  const src = PHOTO[it.slug]
  if (!src) return null
  return (
    <div data-testid="eco-photo" className={`relative overflow-hidden rounded-xl bg-white/[0.04] ${className}`}>
      <img src={src} alt={it.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-1.5 py-0.5 text-[9.5px] text-white/75 backdrop-blur">AI image</span>
    </div>
  )
}
// What the Amazon box shows for an item: its own exact listings, or (for something we don't recommend / can't buy on
// its own / couldn't find honestly) the listings of the item we point to instead. Never a search link.
export function amazonFor(slug) {
  const own = AMAZON.items[slug]
  if (AMAZON.avoid[slug]) return { kind: 'avoid', to: AMAZON.avoid[slug], links: AMAZON.items[AMAZON.avoid[slug]] || [] }
  if (own?.length) return { kind: 'own', links: own }
  if (AMAZON.see_also[slug]) return { kind: 'see_also', to: AMAZON.see_also[slug], links: AMAZON.items[AMAZON.see_also[slug]] || [] }
  if (AMAZON.nearest?.[slug]) return { kind: 'nearest', to: AMAZON.nearest[slug], links: AMAZON.items[AMAZON.nearest[slug]] || [] }
  return { kind: 'none', links: [] }
}
const AMZ_HEAD = {
  own: 'On Amazon.in',
  avoid: 'We don’t link to this',
  see_also: 'Shop it as part of an everyday product',
  nearest: 'Not on Amazon.in yet — nearest honest pick',
}

function AmazonBox({ it, onItem }) {
  const a = amazonFor(it.slug)
  const to = a.to && ITEM_BY_SLUG[a.to]
  return (
    <div data-testid="eco-amazon" data-kind={a.kind} className="mt-4 rounded-2xl border border-emerald-300/25 bg-emerald-400/[0.05] p-4">
      <div className="text-[10.5px] uppercase tracking-[0.18em] text-emerald-100/75">{AMZ_HEAD[a.kind] || 'Amazon.in'}</div>
      {a.kind === 'avoid' && to && <p className="mt-1.5 text-[12.5px] leading-snug text-white/70">Choose <b className="font-medium text-white">{to.name}</b> instead. Real listings for it:</p>}
      {a.kind === 'see_also' && to && <p className="mt-1.5 text-[12.5px] leading-snug text-white/70">You don’t buy this on its own — it comes in <b className="font-medium text-white">{to.name}</b>:</p>}
      {a.kind === 'nearest' && to && <p className="mt-1.5 text-[12.5px] leading-snug text-white/70">We checked Amazon.in and found no listing we could honestly call this. The nearest everyday swap is <b className="font-medium text-white">{to.name}</b>:</p>}
      {a.links.length > 0 ? (
        <>
          <a
            data-testid="eco-buy"
            href={amazonProduct(a.links[0][1])}
            target="_blank"
            rel="noopener sponsored nofollow"
            className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-green-500 to-lime-400 px-5 py-4 text-center text-[19px] font-semibold tracking-wide text-[#062812] shadow-[0_10px_30px_-8px_rgba(52,211,153,0.7)] ring-1 ring-white/30 transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.99] sm:text-[21px]"
          >
            <span>{a.kind === 'own' ? 'Buy on Amazon' : `Buy ${to ? to.name : 'it'} on Amazon`}</span>
            <span aria-hidden="true" className="text-[22px] leading-none">→</span>
          </a>
          <div className="mt-1.5 truncate text-center text-[11.5px] text-white/50">{a.links[0][0]}</div>
          {a.links.length > 1 && (
            <>
              <div className="mt-3 text-[10.5px] uppercase tracking-[0.16em] text-white/40">More choices</div>
              <div className="mt-1.5 space-y-1.5">
                {a.links.slice(1).map(([title, asin]) => (
                  <a key={asin} data-testid="eco-amazon-link" href={amazonProduct(asin)} target="_blank" rel="noopener sponsored nofollow" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300/25 bg-emerald-400/[0.06] px-3 py-2.5 text-[13px] text-white/85 transition hover:border-emerald-300/60 hover:text-white">
                    <span className="min-w-0 truncate">{title}</span>
                    <span className="shrink-0 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#062812]">Buy →</span>
                  </a>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <p className="mt-1.5 text-[12.5px] text-white/60">Not on Amazon.in in our research yet. We’d rather show nothing than the wrong product.</p>
      )}
      {to && (
        <button data-testid="eco-amazon-goto" onClick={() => onItem(to.slug)} className="mt-2.5 rounded-full border border-white/15 px-3 py-1 text-[11.5px] text-white/75 hover:border-white/35 hover:text-white">
          Open {to.name} →
        </button>
      )}
      {a.links.length > 0 && <p className="mt-2.5 text-[11px] leading-snug text-white/45">Check the listing’s materials before you buy — sellers change them. {AMAZON_DISCLOSURE}</p>}
    </div>
  )
}
const SAMPLE = ['bamboo toothbrsh', 'tencel', 'reetha', 'pla straw', 'jute rug', 'glases', 'matka', 'mushroom packaging']
const pct = (n) => `${Math.round(n * 100)}%`

export function EolBadge({ type, small }) {
  const c = EOL_COLOR[type] || '#ccc'
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border ${small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'}`} style={{ borderColor: `${c}55`, color: c, background: `${c}12` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {COMPONENT_EOL_LABELS[type] || type}
    </span>
  )
}

function Leaf({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19c3-4 6-6.5 10-8.5" strokeLinecap="round" />
    </svg>
  )
}

function Toggle({ on, set, children }) {
  return (
    <button onClick={() => set(!on)} aria-pressed={on} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[11.5px] transition ${on ? 'border-[#9fd6a4] bg-[#9fd6a4]/15 text-[#cfeccf]' : 'border-white/12 text-white/60 hover:text-white'}`}>
      {children}
    </button>
  )
}

function ItemCard({ it, onOpen }) {
  return (
    <button onClick={() => onOpen(it.slug)} className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 text-left transition hover:border-white/20 hover:bg-white/[0.05]">
      <Photo it={it} className="mb-3 aspect-[7/5] w-full" />
      <div className="flex w-full items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-white/40">
        <span className="truncate">{CATEGORY_LABELS[it.category]}</span>
        {it.verification_status === 'needs_review' && <span className="shrink-0 rounded-full border border-amber-200/30 px-1.5 py-0.5 normal-case tracking-normal text-amber-100/70">needs review</span>}
      </div>
      {it.greenwash_warning && <div className="mt-2 inline-flex w-fit rounded-full bg-rose-300/15 px-2 py-0.5 text-[10.5px] font-medium text-rose-200">Greenwash alert — learn to spot it</div>}
      <div className="mt-1.5 font-serif text-[19px] leading-tight text-white">{it.name}</div>
      <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-snug text-white/60">{it.summary}</p>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
        <EolBadge type={it.end_of_life_type} small />
        {it.components.length > 1 && <span className="text-[10.5px] text-white/45">{it.components.length} parts</span>}
        <span className="ml-auto text-[10.5px] tabular-nums text-white/40" title="How sure we are">{pct(it.confidence_score)} sure</span>
      </div>
      <span data-testid="eco-card-buy" className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400/90 px-3 py-2 text-[12.5px] font-semibold text-[#062812] transition group-hover:bg-emerald-300">
        Details &amp; Buy <span aria-hidden="true">→</span>
      </span>
    </button>
  )
}

function Section({ title, children }) {
  return (
    <div className="mt-5">
      <div className="mb-2 text-[10.5px] uppercase tracking-[0.18em] text-white/40">{title}</div>
      {children}
    </div>
  )
}

function Detail({ it, onClose, onRoot, onItem }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
  }, [it.slug])
  const parts = it.components
  const certs = it.certifications.map((c) => ROOT_BY_ID[c]).filter(Boolean)
  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={it.name}>
      <div ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()} className="thin-scroll h-full w-full max-w-[560px] overflow-y-auto border-l border-white/10 bg-[#0f0e0c] p-6 outline-none sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">{CATEGORY_LABELS[it.category]}</div>
          <button onClick={onClose} className="rounded-full border border-white/15 px-3 py-1 text-[12px] text-white/70 hover:text-white" aria-label="Close">
            Close
          </button>
        </div>
        <h2 className="mt-2 font-serif text-[32px] font-light leading-[1.05] text-white">{it.name}</h2>
        {it.aliases.length > 0 && <div className="mt-1 text-[12px] text-white/40">Also called {it.aliases.join(', ')}</div>}
        {it.greenwash_warning && <div className="mt-3 rounded-xl border border-rose-300/30 bg-rose-300/10 px-3 py-2 text-[12.5px] text-rose-100">Listed so you can spot it. This is sold as eco, but it is not what it claims.</div>}
        <Photo it={it} className="mt-4 aspect-[7/5] w-full" />
        <AmazonBox it={it} onItem={onItem} />
        <p className="mt-4 text-[14.5px] leading-relaxed text-white/80">{it.summary}</p>

        <Section title="End of life">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <EolBadge type={it.end_of_life_type} />
            <p className="mt-2 text-[12.5px] leading-snug text-white/60">{EOL_HELP[it.end_of_life_type]}</p>
          </div>
        </Section>

        <Section title="Conditions & caveats">
          <ul className="space-y-1.5">
            {it.conditions_and_caveats.map((c) => (
              <li key={c} className="flex gap-2 text-[13px] leading-snug text-white/75">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/40" />
                {c}
              </li>
            ))}
          </ul>
        </Section>

        {parts.length > 1 && (
          <Section title={`Part by part (${parts.length})`}>
            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/10">
              {parts.map((c) => (
                <div key={c.name} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-[13px] text-white">{c.name}</div>
                    <div className="text-[11.5px] text-white/50">{c.material}</div>
                    {c.note && <div className="mt-0.5 text-[11.5px] text-white/40">{c.note}</div>}
                  </div>
                  <EolBadge type={c.end_of_life_type} small />
                </div>
              ))}
            </div>
            <div className="mt-2 text-[11.5px] text-white/45">{allPartsHomeCompostable(it) ? 'Every part goes in a home compost heap.' : hasPlastic(it) ? 'At least one part is plastic or synthetic.' : 'Separate the parts before disposal.'}</div>
          </Section>
        )}

        {(it.better_choice || it.avoid) && (
          <Section title="Buying well">
            {it.better_choice && <p className="text-[13px] leading-snug text-[#cfeccf]">Look for: {it.better_choice}</p>}
            {it.avoid && <p className="mt-1.5 text-[13px] leading-snug text-rose-200/90">Avoid: {it.avoid}</p>}
          </Section>
        )}

        {certs.length > 0 && (
          <Section title="Standards to look for">
            <div className="flex flex-wrap gap-1.5">
              {certs.map((r) => (
                <button key={r.id} onClick={() => onRoot(r.id)} className="rounded-full border border-white/15 px-3 py-1 text-[11.5px] text-white/75 hover:border-white/35 hover:text-white">
                  {r.name}
                </button>
              ))}
            </div>
          </Section>
        )}

        <Section title="Root ecology">
          <div className="flex flex-wrap gap-1.5">
            {it.root_ids.map((id) => ROOT_BY_ID[id]).filter(Boolean).map((r) => (
              <button key={r.id} onClick={() => onRoot(r.id)} className="rounded-full bg-white/[0.06] px-3 py-1 text-[11.5px] text-white/70 hover:bg-white/[0.12] hover:text-white">
                {r.name}
              </button>
            ))}
          </div>
        </Section>

        <Section title="How sure we are">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[12.5px] text-white/65">
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#9fd6a4]" style={{ width: pct(it.confidence_score) }} />
              </div>
              <span className="tabular-nums text-white">{pct(it.confidence_score)}</span>
            </div>
            <div className="mt-2">
              {STATUS_LABELS[it.verification_status]} · last reviewed <span className="tabular-nums text-white/80">{it.last_reviewed}</span>
            </div>
            <div className="mt-1 text-[11.5px] text-white/40">Checked against the public sources below. Étude does not lab-test products — always read the product's own certificate.</div>
          </div>
        </Section>

        <Section title="Sources">
          <ul className="space-y-1">
            {it.source_ids.map((s) => SOURCE_BY_ID[s]).filter(Boolean).map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-white/70 underline decoration-white/20 underline-offset-2 hover:text-white">
                  {s.name}
                </a>
                <span className="text-[11px] text-white/35"> · {s.publisher}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  )
}

function RootDetail({ root, onClose, onRoot, onItem }) {
  const items = useMemo(() => ITEMS.filter((i) => i.root_ids.includes(root.id) || i.certifications.includes(root.id)), [root.id])
  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={root.name}>
      <div onClick={(e) => e.stopPropagation()} className="thin-scroll h-full w-full max-w-[560px] overflow-y-auto border-l border-white/10 bg-[#0f0e0c] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/40">Root ecology · {root.kind}</div>
          <button onClick={onClose} className="rounded-full border border-white/15 px-3 py-1 text-[12px] text-white/70 hover:text-white">
            Close
          </button>
        </div>
        <h2 className="mt-2 font-serif text-[32px] font-light leading-[1.05] text-white">{root.name}</h2>
        <p className="mt-4 text-[14.5px] leading-relaxed text-white/80">{root.summary}</p>
        <Section title="Why it matters">
          <p className="text-[13.5px] leading-relaxed text-[#cfeccf]">{root.why_it_matters}</p>
        </Section>
        {root.related.length > 0 && (
          <Section title="Connected ideas">
            <div className="flex flex-wrap gap-1.5">
              {root.related.map((id) => ROOT_BY_ID[id]).filter(Boolean).map((r) => (
                <button key={r.id} onClick={() => onRoot(r.id)} className="rounded-full bg-white/[0.06] px-3 py-1 text-[11.5px] text-white/70 hover:bg-white/[0.12] hover:text-white">
                  {r.name}
                </button>
              ))}
            </div>
          </Section>
        )}
        <Section title={`Items (${items.length})`}>
          <div className="space-y-1">
            {items.map((i) => (
              <button key={i.slug} onClick={() => onItem(i.slug)} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/[0.05]">
                <span className="text-[13px] text-white/85">{i.name}</span>
                <EolBadge type={i.end_of_life_type} small />
              </button>
            ))}
          </div>
        </Section>
        <Section title="Sources">
          {root.source_ids.map((s) => SOURCE_BY_ID[s]).filter(Boolean).map((s) => (
            <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className="block text-[12.5px] text-white/70 underline decoration-white/20 underline-offset-2 hover:text-white">
              {s.name}
            </a>
          ))}
        </Section>
      </div>
    </div>
  )
}

export default function EcologySection({ onClose, onEcoStudio, ecoCount = 0, initialSlug }) {
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  // the Associates tag comes with the Amazon shelf (server .env): load it, then draw the buy links again with it
  const [, setTagged] = useState(0)
  useEffect(() => { let gone = false; loadShelf().then(() => !gone && setTagged((t) => t + 1)); return () => { gone = true } }, [])
  const [cat, setCat] = useState(null)
  const [eol, setEol] = useState(null)
  const [plasticFree, setPlasticFree] = useState(false)
  const [allHome, setAllHome] = useState(false)
  const [multi, setMulti] = useState(false)
  const [homeOnly, setHomeOnly] = useState(false)
  const [hideReview, setHideReview] = useState(false)
  const [open, setOpen] = useState(initialSlug || null)
  const [root, setRoot] = useState(null)
  const [limit, setLimit] = useState(48)
  const scroller = useRef(null)
  const filters = { categories: cat ? [cat] : [], eol: eol ? [eol] : [], plasticFree, allPartsHomeCompostable: allHome, hasComponents: multi, homeOnly, hideNeedsReview: hideReview }
  const out = useMemo(() => search(ix, dq, filters), [dq, cat, eol, plasticFree, allHome, multi, homeOnly, hideReview]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setLimit(48), [dq, cat, eol, plasticFree, allHome, multi, homeOnly, hideReview])
  useEffect(() => {
    const k = (e) => {
      if (e.key !== 'Escape') return
      if (open || root) {
        setOpen(null)
        setRoot(null)
      } else onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, root, onClose])
  const item = open ? ITEMS.find((i) => i.slug === open) : null
  const rootNode = root ? ROOT_BY_ID[root] : null
  const lastRun = RESEARCH_RUNS[RESEARCH_RUNS.length - 1]
  const reviewCount = ITEMS.filter((i) => i.verification_status === 'needs_review').length
  const featuredRoots = ['compost-home', 'compost-industrial', 'mycelium', 'biochar', 'watersheds', 'circularity', 'microplastics', 'bio-based-vs-biodegradable', 'pfas', 'lyocell-process', 'soil-health', 'oxo-degradable']
  const clear = () => {
    setQ('')
    setCat(null)
    setEol(null)
    setPlasticFree(false)
    setAllHome(false)
    setMulti(false)
    setHomeOnly(false)
    setHideReview(false)
  }
  return (
    <div className="fixed inset-0 z-[80] bg-[#0b0a09] text-white" data-testid="ecology">
      <div ref={scroller} className="thin-scroll h-full overflow-y-auto">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[#0b0a09]/90 px-4 py-3 backdrop-blur-xl sm:px-8">
          <button onClick={onClose} className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 px-3.5 py-2 text-[12.5px] text-white/80 transition hover:border-white/35 hover:text-white">
            <span aria-hidden="true">←</span> Back<span className="hidden sm:inline"> to the studio</span>
          </button>
          <div className="flex min-w-0 items-center gap-2 whitespace-nowrap font-serif text-[15px] tracking-[0.18em] text-white/90 sm:text-[18px]">
            <Leaf className="h-4 w-4 text-[#9fd6a4]" /> ÉTUDE <span className="text-white/45">ECOLOGY</span>
          </div>
          <span className="hidden text-[11.5px] text-white/40 sm:block">nexaedits.com</span>
        </header>

        <div className="mx-auto max-w-[1200px] px-4 pb-24 sm:px-8">
          <section className="pt-10 sm:pt-14">
            <div className="flex items-center gap-3 text-[12px] text-white/50">
              <span className="h-px w-10 bg-white/40" /> {ITEMS.length} items · {CATEGORY_IDS.length} categories · {ROOTS.length} root ideas · reviewed {LAST_REVIEWED}
            </div>
            <h1 className="mt-4 font-serif text-[clamp(38px,6vw,84px)] font-light leading-[0.95] text-white">
              Live beautifully,
              <br />
              <em className="italic text-white/75">return gently.</em>
            </h1>
            <p className="mt-4 max-w-2xl text-[14.5px] leading-relaxed text-white/60">
              Every item here says exactly how it ends its life — home compost, industrial compost only, soil or sea, recycling, or reuse — and under which conditions. Multi-part items are broken down part by part. We never put a plain “biodegradable” label on something that needs a factory to break down.
            </p>
          </section>

          <section className="mt-8 rounded-3xl border border-[#9fd6a4]/25 bg-gradient-to-br from-[#9fd6a4]/[0.10] to-transparent p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
            <div>
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#cfeccf]">
                <Leaf className="h-3.5 w-3.5" /> For your home
              </div>
              <div className="mt-1.5 font-serif text-[22px] leading-tight text-white">Luxury or eco — you choose, in every room and style.</div>
              <p className="mt-1 max-w-xl text-[12.5px] leading-snug text-white/60">
                In the studio Catalogue, switch to <span className="text-white">Eco choices</span>{ecoCount ? ` — ${ecoCount} pieces` : ''} made of natural materials (jute, rattan, linen, wool, terracotta, ceramic, cork, beeswax, solid wood) carry a leaf with their honest end-of-life note. Works with Milanese Quiet Luxury and every other style.
              </p>
            </div>
            {onEcoStudio && (
              <button
                onClick={() => {
                  setCatalogMode('eco')
                  onEcoStudio()
                }}
                className="mt-4 shrink-0 rounded-full bg-[#f4efe7] px-5 py-2.5 text-[13px] font-semibold text-black transition hover:bg-white sm:mt-0"
              >
                Show eco choices in the studio
              </button>
            )}
          </section>

          <section className="sticky top-[57px] z-10 -mx-4 mt-8 bg-[#0b0a09]/92 px-4 pb-3 pt-3 backdrop-blur-xl sm:-mx-8 sm:px-8">
            <label className="flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3 focus-within:border-white/35">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-white/50" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Search anything — "bamboo toothbrsh", "tencel", "reetha", "pla straw"…' className="w-full bg-transparent text-[14px] text-white placeholder-white/35 outline-none" aria-label="Search the ecology catalog" />
              {q && (
                <button onClick={() => setQ('')} className="text-[12px] text-white/50 hover:text-white" aria-label="Clear search">
                  Clear
                </button>
              )}
            </label>
            <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto">
              <button onClick={() => setCat(null)} className={`whitespace-nowrap rounded-full border px-3 py-1 text-[11.5px] transition ${!cat ? 'border-white bg-white text-black' : 'border-white/12 text-white/60 hover:text-white'}`}>
                All
              </button>
              {CATEGORY_IDS.map((c) => (
                <button key={c} onClick={() => setCat(cat === c ? null : c)} className={`whitespace-nowrap rounded-full border px-3 py-1 text-[11.5px] transition ${cat === c ? 'border-white bg-white text-black' : 'border-white/12 text-white/60 hover:text-white'}`}>
                  {CATEGORY_LABELS[c]}
                </button>
              ))}
            </div>
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
              {END_OF_LIFE_TYPES.map((t) => (
                <button key={t} onClick={() => setEol(eol === t ? null : t)} aria-pressed={eol === t} className="shrink-0 rounded-full transition" style={{ opacity: !eol || eol === t ? 1 : 0.45 }}>
                  <EolBadge type={t} small />
                </button>
              ))}
            </div>
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
              <Toggle on={plasticFree} set={setPlasticFree}>Plastic-free (every part)</Toggle>
              <Toggle on={allHome} set={setAllHome}>Every part home-compostable</Toggle>
              <Toggle on={multi} set={setMulti}>Multi-part items</Toggle>
              <Toggle on={homeOnly} set={setHomeOnly}>Home & décor</Toggle>
              <Toggle on={hideReview} set={setHideReview}>Hide “needs review”</Toggle>
            </div>
          </section>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-white/45">
            <span data-testid="eco-count">
              {out.results.length} {out.results.length === 1 ? 'item' : 'items'}
              {out.partial && out.results.length ? ' · closest matches' : ''}
            </span>
            {out.didYouMean.length > 0 && (
              <button onClick={() => setQ(out.didYouMean.join(' '))} className="text-white/70 underline decoration-white/25 underline-offset-2 hover:text-white">
                Did you mean “{out.didYouMean.join(' ')}”?
              </button>
            )}
            {!q && (
              <span className="flex flex-wrap gap-2">
                Try:
                {SAMPLE.map((s) => (
                  <button key={s} onClick={() => setQ(s)} className="text-white/65 underline decoration-white/20 underline-offset-2 hover:text-white">
                    {s}
                  </button>
                ))}
              </span>
            )}
          </div>

          {out.results.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-white/10 p-8 text-center text-[13.5px] text-white/60">
              Nothing matches yet.{' '}
              <button onClick={clear} className="text-white underline underline-offset-2">
                Clear the filters
              </button>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {out.results.slice(0, limit).map((r) => (
                <ItemCard key={r.item.slug} it={r.item} onOpen={setOpen} />
              ))}
            </div>
          )}
          {out.results.length > limit && (
            <button onClick={() => setLimit((l) => l + 48)} className="mt-4 w-full rounded-2xl border border-white/15 py-3 text-[13px] text-white/80 hover:border-white/35 hover:text-white">
              Show more · {out.results.length - limit} more
            </button>
          )}

          <section className="mt-16">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">Root ecology</div>
            <h2 className="mt-2 font-serif text-[clamp(28px,4vw,48px)] font-light leading-tight text-white">What it all rests on</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {featuredRoots.map((id) => ROOT_BY_ID[id]).filter(Boolean).map((r) => (
                <button key={r.id} onClick={() => setRoot(r.id)} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 text-left transition hover:border-white/20 hover:bg-white/[0.05]">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-white/40">{r.kind}</div>
                  <div className="mt-1 font-serif text-[18px] leading-tight text-white">{r.name}</div>
                  <p className="mt-1.5 line-clamp-3 text-[12px] leading-snug text-white/55">{r.why_it_matters}</p>
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {ROOTS.filter((r) => r.kind === 'standard').map((r) => (
                <button key={r.id} onClick={() => setRoot(r.id)} className="rounded-full border border-white/15 px-3 py-1 text-[11.5px] text-white/70 hover:border-white/35 hover:text-white">
                  {r.name}
                </button>
              ))}
            </div>
          </section>

          <section className="mt-16 rounded-3xl border border-white/10 bg-white/[0.02] p-6 text-[12.5px] leading-relaxed text-white/55">
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40">How we keep this honest</div>
            <ul className="mt-3 space-y-1.5">
              <li>· Every night an automatic check validates every record: industrial-only items must say so, multi-part items must list their parts, low-confidence items must be flagged.</li>
              <li>· A research job looks for new eco materials in free public sources. New finds go to a review queue — they never appear here until a person approves them.</li>
              <li>· Dead source links are quarantined automatically. {reviewCount} items are currently marked “needs review”.</li>
              <li>· Last catalog run: {lastRun ? `${lastRun.kind}, ${lastRun.started.slice(0, 10)}` : '—'}. Étude does not lab-test products; always check the product's own certificate.</li>
            </ul>
          </section>
        </div>
      </div>
      {item && <Detail it={item} onClose={() => setOpen(null)} onItem={setOpen} onRoot={(id) => { setOpen(null); setRoot(id) }} />}
      {rootNode && <RootDetail root={rootNode} onClose={() => setRoot(null)} onRoot={setRoot} onItem={(s) => { setRoot(null); setOpen(s) }} />}
    </div>
  )
}
