// "YOUR OWN HOME" (owner, Dec 10, 2026): a member photographs their wall or uploads a screenshot, Étude matches the exact
// colour, then they say what they'd change ("make it more colourful with LED lights") and the studio does it.
// Pure functions: reading the wish and finding the closest signature style.

const LED_COLOURS = [
  [/\b(rgb|rainbow|multi ?colou?r(ed)?|colou?rful|vibrant|party|gamer|gaming)\b/, 'rainbow'],
  [/\bwarm ?white|soft white|candle\b/, '#ffc98a'],
  [/\b(amber|golden|gold|honey)\b/, '#ffb347'],
  [/\b(purple|violet|lavender)\b/, '#9b5cff'],
  [/\b(pink|magenta|rose)\b/, '#ff5fb7'],
  [/\b(blue|navy|ice|cool)\b/, '#4f8dff'],
  [/\b(teal|cyan|aqua|turquoise)\b/, '#2fe0d0'],
  [/\b(green|emerald|mint)\b/, '#3ee37a'],
  [/\b(red|crimson|ruby)\b/, '#ff4a4a'],
  [/\b(orange|sunset)\b/, '#ff7a2f'],
  [/\b(white|daylight|bright)\b/, '#f4f6ff'],
]

const MOODS = [
  [/\b(cosy|cozy|warm|warmer|snug|calm|relax(ing)?|soft)\b/, { led: '#ffc98a', power: 0.7, words: 'a soft warm glow' }],
  [/\b(neon|club|party|night ?club|vibe)\b/, { led: 'rainbow', power: 1.25, words: 'a neon party glow' }],
  [/\b(moody|dark|evening|night|cinema|movie)\b/, { led: '#4f8dff', power: 0.8, words: 'a moody evening glow' }],
  [/\b(luxury|luxe|elegant|hotel|gold)\b/, { led: '#ffb347', power: 0.75, words: 'gold hotel-style cove light' }],
]

/** Reads what the member wants changed. Returns { led: {color, power, places} | null, said: [...], rest: text it couldn't act on }. */
export function readWish(text = '') {
  const t = ` ${String(text).toLowerCase()} `
  const wantsLed = /\b(led|leds|strip|strips|neon|rgb|light ?strip|cove|backlight|glow|lights?|lighting)\b/.test(t) || /\bcolou?rful\b/.test(t)
  let color = null
  for (const [re, c] of LED_COLOURS) if (re.test(t)) { color = c; break }
  let mood = null
  for (const [re, m] of MOODS) if (re.test(t)) { mood = m; break }
  if (!wantsLed && !mood) return { led: null, said: [], rest: text.trim() }
  const places = []
  if (/\b(ceiling|cove|top|crown)\b/.test(t)) places.push('ceiling')
  if (/\b(floor|skirting|baseboard|bottom|under)\b/.test(t)) places.push('floor')
  if (/\b(behind|tv|bed|headboard|desk|mirror)\b/.test(t)) places.push('feature')
  const led = { color: color || mood?.led || 'rainbow', power: mood?.power || 1, places: places.length ? places : ['ceiling', 'floor', 'feature'] }
  const name = led.color === 'rainbow' ? 'colour-changing LED strips' : `${colourName(led.color)} LED strips`
  const W = { ceiling: 'along the ceiling', floor: 'along the floor', feature: 'behind the feature wall' }
  const ws = led.places.map((p) => W[p])
  const where = ws.length > 1 ? `${ws.slice(0, -1).join(', ')} and ${ws[ws.length - 1]}` : ws[0]
  return { led, said: [`${name[0].toUpperCase()}${name.slice(1)} ${where}`, mood && !color ? `Tuned for ${mood.words}` : null].filter(Boolean), rest: '' }
}

const NAMES = { '#ffc98a': 'warm white', '#ffb347': 'gold', '#9b5cff': 'violet', '#ff5fb7': 'pink', '#4f8dff': 'blue', '#2fe0d0': 'teal', '#3ee37a': 'green', '#ff4a4a': 'red', '#ff7a2f': 'sunset orange', '#f4f6ff': 'bright white' }
export const colourName = (c) => NAMES[c] || 'custom'

const rgb = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const lab = (h) => {
  const f = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92 }
  const [r, g, b] = rgb(h).map(f)
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883
  const k = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  return [116 * k(y) - 16, 500 * (k(x) - k(y)), 200 * (k(y) - k(z))]
}
/** The signature style that suits this wall colour: light walls -> Warm Organic (earthy, green, warm) or Milanese (neutral, cool);
 *  dark walls -> Neo-Tokyo (blue/cool) or Obsidian (warm/neutral). Falls back to the closest wall colour (CIE Lab). */
export function nearestStyle(hex, styles) {
  const [L, a, b] = lab(hex)
  const by = (id) => styles.find((s) => s.id === id)
  const pick = L >= 48 ? (b > 6 || a < -4 ? by('organic') : by('milanese')) : (b < -3 ? by('tokyo') : by('obsidian'))
  if (pick) return pick
  let best = null
  for (const s of styles) {
    const c = lab(s.scene.wall)
    const d = Math.hypot(L - c[0], a - c[1], b - c[2])
    if (!best || d < best.d) best = { s, d }
  }
  return best?.s || styles[0]
}
