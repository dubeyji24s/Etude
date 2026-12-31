/*
 * LOUIS · CONCIERGE (owner, Dec 11, 2026)
 * "Using Louis they can describe what they are looking for in the products — not only which colour but anything — and Louis has
 * to respond accurately… understanding the way I write. He should ask interactive questions too: if they're looking for a PC or a
 * monitor he might ask what it is for — professional usually means office work, gaming is gaming — then their budget for that
 * item, and then respond like Claude and do whatever he can to help and give accurate answers."
 *
 * Pure rules (no network): understand a message (typos fixed against Louis's own vocabulary), keep what was understood, ask the
 * next question that matters for that kind of piece, then recommend from the Étude catalogue with expert advice. Never a price:
 * the member's own budget filters the picks and Louis only says a piece is "within your budget". On the website the server's
 * Louis AI may write the final reply over the same candidates (hard monthly cap); everything here works without it.
 */
import { toUsd, bareRupees } from './currency.js'
import { ecoMatchFor } from './ecology/ecoMatch.ts'
import { ECO_WORDS } from './louis.js'
import HANDPICKED from './data/handpicked-shelf.json' with { type: 'json' }

// ------------------------------------------------------------------ words

const PURPOSES = {
  gaming: { label: 'Gaming', words: ['gaming', 'gamer', 'game', 'games', 'esports', 'fps', 'ps5', 'playstation', 'xbox', 'steam', 'fortnite', 'valorant', 'minecraft', 'streaming', 'streamer', 'twitch', 'lag', 'latency', 'refresh', 'competitive', 'responsive'] },
  office: { label: 'Work & office', words: ['work', 'working', 'office', 'professional', 'pro', 'business', 'job', 'spreadsheets', 'excel', 'zoom', 'meetings', 'calls', 'coding', 'programming', 'developer', 'wfh', 'remote', 'emails', 'productivity', 'trading', 'finance'] },
  creative: { label: 'Photo, video & design', words: ['editing', 'edit', 'photo', 'photos', 'photography', 'video', 'videos', 'design', 'designer', 'creative', 'drawing', 'illustration', 'art', 'render', 'rendering', '3d', 'animation', 'music', 'production', 'creator', 'youtube'] },
  study: { label: 'School & everyday', words: ['school', 'student', 'college', 'university', 'homework', 'study', 'studying', 'browsing', 'everyday', 'basic', 'simple', 'family', 'kids', 'kid', 'son', 'daughter', 'general', 'casual'] },
  movies: { label: 'Movies & shows', words: ['movie', 'movies', 'film', 'films', 'cinema', 'netflix', 'shows', 'tv shows', 'series', 'sports', 'football', 'theater', 'theatre'] },
  music: { label: 'Music', words: ['music', 'songs', 'vinyl', 'spotify', 'listening', 'audiophile', 'records'] },
  lounging: { label: 'Lounging & movie nights', words: ['lounging', 'lounge', 'relax', 'relaxing', 'nap', 'naps', 'cozy', 'cosy', 'comfy', 'comfortable', 'chill'] },
  hosting: { label: 'Hosting guests', words: ['guests', 'hosting', 'entertaining', 'friends', 'party', 'parties', 'dinner', 'dinners'] },
  reading: { label: 'Reading', words: ['reading', 'read', 'books', 'book', 'novel'] },
  dining: { label: 'Dining', words: ['dining', 'eat', 'eating', 'meals', 'breakfast'] },
  sleep: { label: 'Better sleep', words: ['sleep', 'sleeping', 'rest', 'restful'] },
  smart: { label: 'Smart home', words: ['smart', 'alexa', 'google home', 'siri', 'voice', 'automation'] },
}

const FOR = { gaming: 'gaming', office: 'work', creative: 'photo, video and design', study: 'school and everyday use', movies: 'movies and shows', music: 'music', lounging: 'lounging and movie nights', hosting: 'hosting guests', reading: 'reading', dining: 'dining', sleep: 'better sleep', smart: 'a smart home' }
const forOf = (id, k) => (k?.id === 'console' && id === 'study' ? 'the whole family' : FOR[id] || id)

const COLOURS = ['black', 'white', 'ivory', 'cream', 'beige', 'grey', 'gray', 'charcoal', 'silver', 'gold', 'brass', 'bronze', 'brown', 'walnut', 'oak', 'natural', 'tan', 'camel', 'cognac', 'green', 'sage', 'olive', 'emerald', 'blue', 'navy', 'teal', 'red', 'burgundy', 'pink', 'blush', 'rose', 'purple', 'lavender', 'yellow', 'mustard', 'orange', 'terracotta', 'rust', 'midnight', 'starlight']
const MATERIALS = ['leather', 'velvet', 'boucle', 'linen', 'wool', 'cotton', 'jute', 'rattan', 'cane', 'wood', 'wooden', 'teak', 'marble', 'travertine', 'stone', 'glass', 'metal', 'steel', 'chrome', 'ceramic', 'mesh', 'fabric', 'oled', 'qled', 'ips', 'mini led']

/** Each kind of piece Louis knows: how to recognise it, which catalogue products are it, and what to ask. */
const KINDS = [
  { id: 'monitor', label: 'monitor', words: ['monitor', 'monitors', 'display', 'screen'], is: (p) => /monitor/.test(p.n) && !/arm|mount|stand|light bar/.test(p.n),
    ask: ['purpose', 'size', 'budget'], purposes: ['office', 'gaming', 'creative', 'study'],
    sizes: [['24', '24-inch'], ['27', '27-inch'], ['32', '32-inch'], ['34', 'Ultrawide 34-inch']] },
  { id: 'computer', label: 'computer', words: ['computer', 'computers', 'pc', 'pcs', 'desktop', 'laptop', 'laptops', 'notebook', 'macbook', 'imac', 'mac', 'workstation', 'tower', 'ultrabook', 'chromebook'], is: (p) => /laptop|macbook|desktop|imac|mac mini|mac studio|workstation|gaming pc|thinkpad|\bxps\b/.test(p.n) && !/stand|dock|hub|bag|sleeve|sink|faucet/.test(p.n),
    ask: ['purpose', 'form', 'budget'], purposes: ['office', 'gaming', 'creative', 'study'],
    forms: [['laptop', 'A laptop'], ['desktop', 'A desktop']] },
  { id: 'tv', label: 'TV', words: ['tv', 'tvs', 'television', 'telly', 'oled', 'qled'], is: (p) => /\btv\b|television/.test(p.n) && !/stand|light|easel|mount|console|kitchen|\bunit|cabinet|table/.test(p.n),
    ask: ['purpose', 'size', 'budget'], purposes: ['movies', 'gaming', 'study'],
    sizes: [['43', '43-inch'], ['55', '55-inch'], ['65', '65-inch'], ['75', '75-inch'], ['85', '85-inch or larger']] },
  { id: 'console', label: 'games console', words: ['console', 'consoles', 'playstation', 'ps5', 'xbox', 'switch', 'nintendo', 'steam deck'], is: (p) => /playstation|xbox|nintendo|steam deck|console/.test(p.n) && !/table|media|tv/.test(p.n) && !['table', 'cabinet', 'sidetable'].includes(p.cat3d),
    ask: ['purpose', 'budget'], purposes: ['gaming', 'study'] },
  { id: 'sound', label: 'sound system', words: ['speaker', 'speakers', 'soundbar', 'sound bar', 'sound system', 'audio', 'stereo', 'headphones', 'headset', 'turntable', 'record player'], is: (p) => /speaker|soundbar|headphone|turntable|homepod|sonos|audio player/.test(p.n),
    ask: ['purpose', 'budget'], purposes: ['movies', 'music', 'smart', 'gaming'] },
  { id: 'chair', label: 'chair', words: ['chair', 'chairs', 'armchair', 'seat', 'recliner', 'stool'], is: (p) => (p.cat3d === 'chair' || p.cat3d === 'recliner' || /chair|recliner/.test(p.n)) && !/high chair|kids|bean bag|beanbag|stool|chair mat|chair pad|cushion/.test(p.n),
    ask: ['purpose', 'budget'], purposes: ['office', 'gaming', 'reading', 'dining', 'lounging'] },
  { id: 'desk', label: 'desk', words: ['desk', 'desks', 'workstation desk', 'writing table', 'standing desk', 'study table', 'computer table', 'office table', 'laptop table', 'gaming table'], is: (p) => /\bdesks?\b|(study|writing|computer|office|laptop|gaming) table/.test(p.n) && !/lamp|mat|organizer|organiser|chair|shelf|globe|led|strip|kit\b|mount|riser|dock|fan|tidy|pad\b|clock|calendar|plant|toy/.test(p.n),
    ask: ['purpose', 'form', 'budget'], purposes: ['office', 'gaming', 'study'],
    forms: [['standing', 'Standing (sit-stand)'], ['classic', 'Classic'], ['compact', 'Compact']] },
  { id: 'sofa', label: 'sofa', words: ['sofa', 'sofas', 'couch', 'couches', 'sectional', 'loveseat', 'settee', 'chesterfield', 'sofa cum bed', 'sofa bed', 'sofa beds', 'sleeper sofa', 'futon'], is: (p) => /sofa|sectional|loveseat|couch|settee|chesterfield/.test(p.n) && !/table|cover|pillow|throw/.test(p.n),
    ask: ['purpose', 'size', 'budget'], purposes: ['lounging', 'hosting', 'reading'],
    sizes: [['2', 'Two seats'], ['3', 'Three seats'], ['sectional', 'A sectional']] },
  { id: 'bed', label: 'bed', words: ['bed', 'beds', 'bedframe', 'bed frame', 'headboard', 'platform bed', 'canopy'], is: (p) => p.cat3d === 'bed' || (/\bbed\b|bed frame|headboard/.test(p.n) && !/bedding|bedside|sheet|duvet|throw|bench|tray|lamp|kids|bunk|toddler/.test(p.n)),
    ask: ['size', 'budget'], purposes: ['sleep'],
    sizes: [['twin', 'Twin'], ['full', 'Full'], ['queen', 'Queen'], ['king', 'King']] },
  { id: 'lighting', label: 'light', words: ['lamp', 'lamps', 'light', 'lights', 'lighting', 'chandelier', 'pendant', 'sconce', 'floor lamp', 'table lamp'], is: (p) => /lamp|light|chandelier|pendant|sconce|lantern/.test(p.n) && !/string light|tv light/.test(p.n),
    ask: ['purpose', 'budget'], purposes: ['reading', 'office', 'lounging', 'sleep'] },
  { id: 'rug', label: 'rug', words: ['rug', 'rugs', 'carpet', 'runner'], is: (p) => /\brugs?\b|\brunners?\b|\bcarpets?\b/.test(p.n),
    ask: ['size', 'budget'], purposes: [],
    sizes: [['5x8', '5 × 8 ft'], ['8x10', '8 × 10 ft'], ['9x12', '9 × 12 ft']] },
  { id: 'table', label: 'table', words: ['table', 'tables', 'coffee table', 'dining table', 'side table', 'end table', 'nightstand', 'console table'], is: (p) => /\btables?\b|nightstand/.test(p.n) && !/lamp|runner|tv/.test(p.n),
    ask: ['form', 'budget'], purposes: [],
    forms: [['coffee', 'Coffee table'], ['dining', 'Dining table'], ['side', 'Side / bedside table']] },
  { id: 'storage', label: 'storage', words: ['storage', 'shelf', 'shelves', 'shelving', 'bookcase', 'bookshelf', 'cabinet', 'dresser', 'sideboard', 'credenza', 'wardrobe', 'almirah', 'cupboard', 'console', 'tv stand', 'tv unit', 'tv cabinet', 'media unit', 'media console'], is: (p) => /shelf|bookcase|cabinet|dresser|sideboard|credenza|storage|wardrobe|armoire|almirah|console(?! table)|tv (stand|unit)|media unit/.test(p.n) && !/game|playstation|xbox|nintendo|speaker/.test(p.n),
    ask: ['purpose', 'budget'], purposes: ['reading', 'office', 'movies'] },
  { id: 'kitchen', label: 'kitchen piece', words: ['espresso', 'coffee machine', 'mixer', 'blender', 'fridge', 'refrigerator', 'range', 'oven', 'toaster', 'kettle', 'air fryer', 'appliance', 'coffee maker', 'coffee makers', 'microwave', 'microwaves', 'mixer grinder', 'juicer', 'dishwasher', 'induction cooktop', 'food processor'], is: (p) => p.cat3d === 'appliance' || /espresso (machine|maker)|mixer|fridge|refrigerator|\brange\b|\boven|toaster|kettle|fryer|coffee maker|blender|microwave|juicer|dishwasher|induction|food processor/.test(p.n),
    ask: ['budget'], purposes: [] },
]
// pieces Louis finds by name only (decor, plants, gadgets…): no special questions, just budget and taste
const GENERIC = { id: 'piece', label: 'piece', ask: ['budget'], purposes: [], is: () => false } // found by name (matchByName); `is` keeps budget tiers from crashing (Dec 20 2026)

/*
 * DETAIL QUESTIONS (owner, Dec 20 2026: "ask another question about specific details — a customer could want 4K or 2K or the
 * highest K available, or a curved monitor" — and, by the standing rule, for EVERY kind of piece). Each kind has one or two
 * questions about the spec that changes the pick. Option: [id, chip label, how a typed answer says it, how a listing title says
 * it, what a listing must NOT say, how Louis says it back]. Typed answers are read anywhere in the chat ("a 4k curved monitor"
 * skips both questions); "any"/"no preference" only answers the question just asked.
 */
const ANY = /\b(any|either|both|doesn'?t matter|does not matter|no preference|whatever|not sure|don'?t care|don'?t mind|don'?t know|skip|no idea)\b/
const RES_LEVEL = (n) => (/\b8k\b|7680/.test(n) ? 4 : /\b4k\b|\buhd\b|ultra hd|2160p|3840/.test(n) ? 3 : /1440p|\bqhd\b|\bwqhd\b|\b2k\b|2560|\b5k\b/.test(n) ? 2 : /1080p|\bfhd\b|full hd/.test(n) ? 1 : 0)
const MAX_RES = /\b(highest|sharpest|maximum|max|best|most|top|ultimate)\b[^.]{0,20}\b(k|res|resolution|quality|sharpness|sharp|pixels|clarity|picture)\b|\b(highest|sharpest) (one|available|possible)\b/
const SHARPEST = ['max', 'The sharpest available', MAX_RES, null, null, 'the sharpest resolution available']
export const DETAILS = {
  monitor: [
    { key: 'resolution', q: 'How sharp should it be? 4K is the crispest for text and editing, 2K (1440p) is the sweet spot for gaming, Full HD is the best value.', why: 'Resolution is the biggest difference between two monitors of the same size — and it changes the price a lot.',
      opts: [['1080p', 'Full HD (1080p)', /\b(1080p?|full ?hd|fhd)\b/, /1080p|\bfhd\b|full hd/, null, 'Full HD'], ['1440p', '2K / QHD (1440p)', /\b(2k|1440p?|qhd|wqhd|quad ?hd)\b/, /1440p|\bqhd\b|\bwqhd\b|\b2k\b|2560/, null, '2K (1440p)'], ['4k', '4K (Ultra HD)', /\b(4k|uhd|ultra ?hd|2160p?)\b/, /\b4k\b|\buhd\b|ultra hd|2160p|3840/, null, '4K'], SHARPEST, ['any', 'No preference', ANY]] },
    { key: 'shape', q: 'Curved or flat?', why: 'A curved screen wraps around you — lovely for gaming and wide screens. Flat is better for design work and two-screen setups.',
      opts: [['curved', 'Curved', /(?<!not |no |non[- ]?)\bcurved?\b/, /curved|\b1[0-9]00r\b/, null, 'curved'], ['flat', 'Flat', /\bflat\b|\b(not|no|non[- ]?) ?curved?\b/, null, /curved/, 'flat'], ['any', 'Either is fine', ANY]] },
  ],
  tv: [
    { key: 'resolution', q: 'How sharp a picture? 4K is the standard for big screens; 8K is the very top.', why: 'At 55 inches and up, 4K is what most good TVs are — 8K only pays off on huge screens up close.',
      opts: [['4k', '4K (Ultra HD)', /\b(4k|uhd|ultra ?hd|2160p?)\b/, /\b4k\b|\buhd\b|ultra hd|2160p/, null, '4K'], ['8k', '8K', /\b8k\b/, /\b8k\b/, null, '8K'], SHARPEST, ['any', 'No preference', ANY]] },
    { key: 'panel', q: 'Which picture technology? OLED has perfect blacks for movies in a dark room; QLED and Mini-LED are brighter for sunny rooms; LED is the best value.', why: 'The panel decides how the picture looks in your room more than any other spec.',
      opts: [['oled', 'OLED', /(?<!q)\boled\b/, /(?<!q)\boled\b/, null, 'OLED'], ['qled', 'QLED', /\bqled\b|quantum/, /qled|quantum|\bqd\b/, null, 'QLED'], ['miniled', 'Mini-LED', /\bmini[- ]?led\b/, /mini[- ]?led/, null, 'Mini-LED'], ['led', 'LED — best value', /(?<!mini[- ]?|o|q)\bled\b/, /(?<!mini[- ])\bled\b/, /oled|qled|mini[- ]?led/, 'LED'], ['any', 'No preference', ANY]] },
  ],
  computer: [
    { key: 'spec', q: 'What matters most in it?', why: 'A light laptop, a gaming machine and a workstation are built very differently.',
      opts: [['light', 'Light, long battery', /\b(light ?weight|thin|slim|portable|battery|carry)\b/, /\bair\b|thin|slim|lightweight|ultrabook|zenbook|swift|\bgram\b/, null, 'light with a long battery'], ['graphics', 'Strong graphics', /\b(graphics|gpu|rtx|nvidia|geforce|radeon|powerful)\b/, /rtx|geforce|radeon|nvidia/, null, 'strong graphics'], ['memory', 'Lots of memory & storage', /\b(16 ?gb|32 ?gb|ram|memory|storage|1 ?tb|ssd|multitask\w*)\b/, /\b(16|32|64) ?gb\b|\b[12] ?tb\b/, null, 'lots of memory'], ['screen', 'A big, sharp screen', /\b(big|large|sharp) screen\b|\b(oled|retina)\b/, /oled|retina|16"|17"|2\.[58]k|\b3k\b|\b4k\b|qhd/, null, 'a big, sharp screen'], ['any', 'No preference', ANY]] },
  ],
  console: [
    { key: 'platform', q: 'Which one do you have in mind?', why: 'Each console has its own games — friends who play together usually pick the same one.',
      opts: [['playstation', 'PlayStation', /\b(playstation|ps5|ps4|sony)\b/, /playstation|ps5|ps4/, null, 'PlayStation'], ['xbox', 'Xbox', /\bxbox\b/, /xbox/, null, 'Xbox'], ['switch', 'Nintendo Switch', /\b(nintendo|switch)\b/, /nintendo|switch/, null, 'Nintendo Switch'], ['any', 'Not sure — you choose', ANY]] },
  ],
  sound: [
    { key: 'type', q: 'What kind — a soundbar for the TV, speakers, or headphones?', why: 'They solve different problems: a soundbar fixes TV dialogue, speakers fill a room, headphones are just for you.',
      opts: [['soundbar', 'A soundbar for the TV', /\bsound ?bars?\b/, /soundbar|sound bar/, null, 'a soundbar'], ['speakers', 'Speakers', /\bspeakers?\b/, /speaker/, /headphone|earbud/, 'speakers'], ['headphones', 'Headphones', /\b(head ?phones?|headsets?|ear ?buds?|earphones?)\b/, /headphone|headset|earbud|earphone/, null, 'headphones'], ['any', 'Not sure — you choose', ANY]] },
    { key: 'connect', q: 'Wireless or wired?', why: 'Bluetooth is easy and tidy; wired gives the steadiest sound.',
      opts: [['wireless', 'Wireless (Bluetooth)', /\b(wireless|bluetooth|cordless|no wires?)\b/, /wireless|bluetooth|\btws\b/, null, 'wireless'], ['wired', 'Wired', /(?<!no )\bwired\b|\bcable\b|\baux\b/, /wired|3\.5 ?mm|aux/, /wireless|bluetooth/, 'wired'], ['any', 'Either is fine', ANY]] },
  ],
  chair: [
    { key: 'feature', q: 'Which feature matters most?', why: 'Lumbar support, a recline and armrests are what separate a chair you love from one you put up with.',
      opts: [['lumbar', 'Back & lumbar support', /\b(lumbar|back ?support|back pain|ergonomic|posture)\b/, /ergonomic|lumbar|back support/, null, 'good back support'], ['recline', 'It reclines', /\b(reclines?|reclining|recliner|lean back)\b/, /reclin/, null, 'a recline'], ['arms', 'Armrests', /\barm ?rests?\b|\barms\b/, /arm ?rest|\barms?\b/, /armless/, 'armrests'], ['wheels', 'On wheels, swivels', /\b(wheels?|castors?|casters?|swivel\w*|rolling)\b/, /wheel|caster|castor|swivel|rolling/, null, 'wheels'], ['any', 'No preference', ANY]] },
  ],
  desk: [
    { key: 'feature', q: 'Anything it must have?', why: 'Drawers, an L-shape or a fold-away top change which desk fits your room.',
      opts: [['drawers', 'Drawers / storage', /\b(drawers?|storage|shelf|shelves)\b/, /drawer|storage|shel/, null, 'drawers'], ['lshape', 'L-shaped / corner', /\b(l[- ]?shaped?|corner)\b/, /l-shape|l shape|l shaped|corner/, null, 'an L-shape'], ['foldable', 'Folds away', /\b(fold(able|ing)?|collapsible)\b/, /fold/, null, 'a fold-away top'], ['any', 'No preference', ANY]] },
  ],
  sofa: [
    { key: 'cover', q: 'Which upholstery — fabric, leather, velvet, or one that opens into a bed?', why: 'Fabric is soft and easy to live with; leather wipes clean; a sofa-cum-bed doubles as the guest room.',
      opts: [['fabric', 'Fabric', /\b(fabric|linen|cotton|chenille|cloth)\b/, /fabric|linen|cotton|chenille/, null, 'fabric'], ['leather', 'Leather', /\b(leather|leatherette)\b/, /leather/, null, 'leather'], ['velvet', 'Velvet', /\bvelvet\b/, /velvet/, null, 'velvet'], ['sleeper', 'Opens into a bed', /\b(sofa ?cum ?bed|sleeper|sofa ?bed|futon|pull ?out|convertible|(turns?|opens?|converts?|folds?|changes?) (out )?into a bed)\b/, /cum bed|sleeper|sofa bed|futon|convertible/, null, 'opens into a bed'], ['any', 'No preference', ANY]] },
  ],
  bed: [
    { key: 'bedstore', q: 'Should it have storage underneath?', why: 'A hydraulic or drawer bed hides a whole wardrobe’s worth of things — handy in smaller rooms.',
      opts: [['storage', 'Yes, with storage', /(?<!no |without |not )\b(storage|hydraulic|drawers?|box bed)\b/, /storage|hydraulic|drawer/, null, 'with storage'], ['plain', 'No storage needed', /\b(no|without|don'?t need) storage\b|\bplain\b/, null, /storage|hydraulic|drawer/, 'without storage'], ['any', 'Either is fine', ANY]] },
  ],
  lighting: [
    { key: 'tone', q: 'What kind of light — warm and cosy, bright white, or dimmable / colour-changing?', why: 'Warm light relaxes a room in the evening; bright white is for reading and work.',
      opts: [['warm', 'Warm & cosy', /\b(warm|cosy|cozy|yellow light|soft light)\b/, /warm|2700k|3000k/, null, 'warm light'], ['cool', 'Bright white', /\b(cool white|bright|daylight|white light)\b/, /cool|daylight|bright|6500k|white light/, null, 'bright white light'], ['smart', 'Dimmable / colour-changing', /\b(dimmable|dim|smart|rgb|colou?r[- ]changing|app|alexa)\b/, /dimm|smart|rgb|colou?r chang|wifi|wi-fi|alexa/, null, 'dimmable'], ['any', 'No preference', ANY]] },
  ],
  rug: [
    { key: 'rugmat', q: 'Which feel — wool, cotton or jute, easy to wash, or soft and shaggy?', why: 'Wool lasts for years, cotton and jute are light and natural, washable rugs suit kids and pets.',
      opts: [['wool', 'Wool', /\bwool(len)?\b/, /wool/, null, 'wool'], ['natural', 'Cotton or jute', /\b(cotton|jute|natural)\b/, /cotton|jute/, null, 'cotton or jute'], ['washable', 'Easy to wash', /\b(washable|wash|easy to clean|machine)\b/, /washable/, null, 'easy to wash'], ['shaggy', 'Soft & shaggy', /\b(shaggy|fluffy|plush|fur|furry)\b/, /shag|fluffy|plush|fur/, null, 'soft and shaggy'], ['any', 'No preference', ANY]] },
  ],
  table: [
    { key: 'top', q: 'Which top — wood, glass, marble or metal?', why: 'Wood is warm and forgiving, glass keeps a small room open, marble is the statement.',
      opts: [['wood', 'Wood', /\b(wood|wooden|teak|oak|walnut|sheesham|mango wood)\b/, /wood|teak|oak|walnut|sheesham|mango/, null, 'wood'], ['glass', 'Glass', /\bglass\b/, /glass/, null, 'glass'], ['marble', 'Marble or stone', /\b(marble|stone|travertine|granite)\b/, /marble|stone|travertine|granite/, null, 'marble'], ['metal', 'Metal', /\b(metal|iron|steel)\b/, /metal|iron|steel/, null, 'metal'], ['any', 'No preference', ANY]] },
  ],
  storage: [
    { key: 'unit', q: 'Open shelves, doors, or drawers?', why: 'Open shelves show things off; doors and drawers hide the everyday clutter.',
      opts: [['open', 'Open shelves', /\b(open|display)\b/, /shelf|shelves|bookcase|open/, /door/, 'open shelves'], ['doors', 'With doors', /\b(doors?|closed|cabinet|cupboard)\b/, /door|cabinet|cupboard/, null, 'doors'], ['drawers', 'With drawers', /\b(drawers?|chest)\b/, /drawer|chest/, null, 'drawers'], ['any', 'No preference', ANY]] },
  ],
  kitchen: [
    { key: 'kfeat', q: 'What matters most — compact, large capacity, or automatic / smart?', why: 'A small kitchen and a big family need very different sizes.',
      opts: [['compact', 'Compact', /\b(compact|small|mini|space saving)\b/, /compact|mini|small/, null, 'compact'], ['large', 'Large capacity', /\b(large|big|family|capacity)\b/, /large|family|\bxl\b|\d{2,} ?(l|litre|liter)\b/, null, 'large capacity'], ['auto', 'Automatic / smart', /\b(automatic|smart|app|wifi|programmable|digital)\b/, /automatic|smart|wifi|programmable|digital/, null, 'automatic'], ['any', 'No preference', ANY]] },
  ],
  piece: [
    { key: 'style', q: 'Which style suits your room?', why: 'The same piece looks very different in a modern flat and a traditional home.',
      opts: [['modern', 'Modern', /\b(modern|contemporary|sleek)\b/, /modern|contemporary|sleek/, null, 'modern'], ['classic', 'Classic / traditional', /\b(classic|traditional|vintage|antique|ethnic|royal)\b/, /classic|traditional|vintage|antique|ethnic|royal|brass/, null, 'classic'], ['minimal', 'Minimal', /\b(minimal\w*|simple|scandi\w*|nordic|plain)\b/, /minimal|simple|nordic|scandi/, null, 'minimal'], ['boho', 'Boho / handmade', /\b(boho|bohemian|rustic|handmade|handcrafted|artisan)\b/, /boho|rustic|handmade|handcrafted|artisan|jute|rattan|cane/, null, 'boho'], ['any', 'No preference', ANY]] },
  ],
}
const detailsOf = (k) => DETAILS[k?.id] || []
const detailOpt = (k, key, id) => detailsOf(k).find((d) => d.key === key)?.opts.find((o) => o[0] === id)
/** The asking order: the kind's own questions, then the detail questions, the budget last. */
const CLOTHES_STORAGE = /^(wardrobe|almirah|armoire|dresser|cupboard)s?$/
const askOrder = (k) => [...k.ask.filter((x) => x !== 'budget'), ...detailsOf(k).map((d) => d.key), ...(k.ask.includes('budget') ? ['budget'] : [])]
// "no drawers", "without arms", "not leather": something they do NOT want — never read as wanting it (Dec 31 2026: "no drawers" was
// answered with drawers). [the words as said, the words a listing uses]
const UNWANTED = [['drawers?', /drawer/], ['arms?|arm ?rests?', /\barms?\b|arm ?rest/], ['storage', /storage|hydraulic/], ['wheels?|castors?', /wheel|castor|caster/], ['doors?', /\bdoors?\b/], ['mirrors?', /mirror/], ['headboards?', /headboard/], ['lights?|leds?', /\bled\b|lights?\b/],
  ['leather|leatherette', /leather/], ['velvet', /velvet/], ['glass', /glass/], ['metal|steel', /metal|steel|iron/], ['plastic', /plastic/], ['wood|wooden', /wood/], ['recline|reclining|recliner', /reclin/], ['patterns?|prints?', /print|pattern|floral/], ['shelf|shelves', /shel(f|ves)/]]
const NOT_WANTED = '(?:no|not|without|wihout|withou|w\\/o|non|minus|don\'?t want|dont want|hate)[\\s-]+(?:any |a |the |too much )?'
export function unwantedIn(text) {
  const t = String(text || '').toLowerCase().replace(/[’`]/g, "'")
  return UNWANTED.map(([w, re]) => [new RegExp(`\\b${NOT_WANTED}(?:${w})\\b`), re, w]).filter(([ask]) => ask.test(t))
}
const stripUnwanted = (text) => unwantedIn(text).reduce((t, [ask]) => t.replace(new RegExp(ask.source, 'gi'), ' '), String(text || ''))
/** Spec answers in a message: { resolution: '4k', shape: 'curved' }. "any" only for the question just asked. */
export function detailsIn(text, k, pending) {
  const t = ` ${String(text || '').toLowerCase().replace(/[’`]/g, "'")} `
  const out = {}
  for (const d of detailsOf(k)) {
    for (const o of d.opts) {
      if (o[0] === 'any' && pending !== d.key) continue
      if (o[2] && o[2].test(t)) { out[d.key] = o[0]; break }
    }
  }
  return out
}
// "4k" / "2k" next to a screen is a resolution, not ₹4,000 (unless it is plainly money: "under 4k", "budget 4k", "rs 4k")
const RES_K = /(?<!(?:₹|rs\.?|inr|\$|under|below|upto|up to|budget|budget of|spend|within|max|around|about|for|only)\s*)\b([2458])\s?k\b(?!\s*(?:rupees?|rs\b|inr|budget|max|or less))/gi
export const stripResolution = (raw, k, pending) => (pending !== 'budget' && detailsOf(k).some((d) => d.key === 'resolution') ? String(raw || '').replace(RES_K, ' ') : String(raw || ''))
/** Score for a listing against the spec answers. */
function detailScore(p, a, k) {
  let s = 0
  for (const d of detailsOf(k)) {
    const id = a[d.key]
    if (!id || id === 'any') continue
    if (id === 'max') { s += RES_LEVEL(p.n) * 1.5; continue }
    const o = d.opts.find((x) => x[0] === id)
    if (!o) continue
    if (o[3] && o[3].test(p.n)) s += 4
    else if (o[3] && d.opts.some((x) => x !== o && x[3] && x[3].test(p.n))) s -= 3
    if (o[4] && o[4].test(p.n)) s -= 4
  }
  return s
}
const detailSay = (k, a) => detailsOf(k).map((d) => { const id = a[d.key]; const o = id && id !== 'any' && d.opts.find((x) => x[0] === id); return o ? o[5] || o[1].toLowerCase() : null }).filter(Boolean)

const COMMON = new Set('show showing give other others another different else again option options pick picks choice choices alternative alternatives cheaper bigger larger smaller expensive preference preferences prefer matter care mind idea sure whatever either both skip dad dads mom moms mum account accounts girl boy son daughter wife husband year years old least most lowest fastest minimal lag latency a an the i im i\'m me my we our us you your it its is are was be to of for in on at by with and or but so very really just some any want wants need needs looking look find get buy something thing things good best nice new please help can could would like love lovely that this these those one ones which what who how much many more less than about around under below over above max up within budget dollars dollar bucks usd price cost spend afford cheap cheaper affordable expensive premium luxury mostly mainly usually often also too not no yes ok okay maybe kind sort type size big bigger small smaller large tiny huge room home house bedroom living office kitchen kids patio balcony from have has had will use used using its'.split(' '))

const BRANDS = new Set(['apple', 'dell', 'lg', 'samsung', 'sony', 'asus', 'lenovo', 'hp', 'acer', 'msi', 'corsair', 'microsoft', 'nintendo', 'bose', 'sonos', 'dyson', 'herman miller', 'steelcase', 'secretlab', 'tcl', 'hisense', 'philips', 'logitech', 'razer', 'alienware', 'benq'])
const VOCAB = new Set([...COMMON, ...COLOURS, ...MATERIALS])
for (const k of KINDS) for (const w of k.words) w.split(' ').forEach((x) => VOCAB.add(x))
for (const p of Object.values(PURPOSES)) for (const w of p.words) w.split(' ').forEach((x) => VOCAB.add(x))
for (const w of ['lakh', 'lakhs', 'lac', 'lacs', 'crore', 'crores', 'rupee', 'rupees', 'thousand', 'inch', 'inches', 'seater', 'seats', 'people', 'twin', 'full', 'queen', 'king', 'standing', 'compact', 'classic', 'ultrawide', 'curved', '4k', '1440p', '120hz', '144hz', 'wireless', 'quiet', 'ergonomic', 'adjustable', 'modern', 'vintage', 'minimal', 'minimalist', 'colourful', 'colorful', 'bright', 'dark', 'soft', 'cozy', 'warm', 'cool', 'sleek', 'elegant', 'durable', 'portable', 'light', 'heavy', 'outdoor', 'indoor', 'colour', 'color', 'storage', 'dining', 'coffee', 'side', 'laptop', 'desktop']) VOCAB.add(w)

// what products ARE (the last word of their main name): "vase", "basket", "clock"
const NAME_NOUNS = new Set()
/** Teach the vocabulary the catalogue's brands and name words, so "samsng" and "travertne" are understood too. */
export function learnCatalogue(products) {
  for (const p of products) {
    if (p.brand) {
      const b = p.brand.toLowerCase()
      BRANDS.add(b)
      b.split(/[^a-z0-9]+/).forEach((w) => w.length > 2 && VOCAB.add(w))
    }
    const last = wordsOf(String(p.name || '').toLowerCase().split(/\s[—–-]\s|\(|,|\swith\s|\sfor\s/)[0]).pop()
    if (last && !NOT_NOUN.has(last)) NAME_NOUNS.add(last)
    String(p.name || '').toLowerCase().split(/[^a-z0-9]+/).forEach((w) => w.length > 3 && !/\d/.test(w) && VOCAB.add(w))
  }
}

// Damerau-Levenshtein (adjacent swaps count once): "moniter", "colro", "profesinal", "computr"
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    let best = Infinity
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      best = Math.min(best, d[i][j])
    }
    if (best > max) return max + 1
  }
  return d[a.length][b.length]
}

// vowels swapped in the words people misspell most ("vacume", "cieling") are two letters off, more than the typo reader dares to guess
const SPELLED = { vacume: 'vacuum', vaccum: 'vacuum', vaccume: 'vacuum', vacum: 'vacuum', cieling: 'ceiling', mattres: 'mattress', matress: 'mattress', wardrob: 'wardrobe', almari: 'almirah', almira: 'almirah', cupbord: 'cupboard', cuboard: 'cupboard', cubbord: 'cupboard', chandlier: 'chandelier', jhula: 'jhoola', carpat: 'carpet', stoll: 'stool', geezer: 'geyser', geysar: 'geyser' }
// Indian home words are words, never typos of something else ("charpai" was read as "chapati" and answered with roti makers)
const HOME_WORDS = ['charpai', 'charpoy', 'diwan', 'divan', 'chowki', 'jhoola', 'takht', 'almirah', 'khatiya', 'palang', 'razai', 'dhurrie', 'durrie', 'chatai', 'matka', 'geyser', 'chimney', 'trolley', 'aquarium', 'trampoline']
for (const w of HOME_WORDS) VOCAB.add(w)
const BRITISH = { colour: 'color', colours: 'colors', colourful: 'colorful', grey: 'gray', favourite: 'favorite', centre: 'center', organise: 'organize', telly: 'tv' }

// a typo as close to a piece's name as to another word is the piece ("sofe" is a sofa, not "soft")
const PIECE_WORDS = new Set([...KINDS.flatMap((k) => k.words), 'cupboard', 'curtain', 'curtains', 'mirror', 'mattress', 'vase', 'cushion', 'pillow', 'blanket', 'clock', 'plant', 'stool', 'bench'])
/** The member's words with typos fixed against Louis's vocabulary; `fixed` lists [typed, understood]. */
export function understandWords(text) {
  const raw = String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/(\d)\s*(k)\b/g, (_, d) => `${d}000`)
  const tokens = raw.split(/[^a-z0-9$.'"]+/).filter(Boolean)
  const fixed = []
  const out = tokens.map((w) => {
    const bare = w.replace(/^['"]+|['".]+$/g, '')
    if (!bare || /\d/.test(bare) || bare.length < 4 || VOCAB.has(bare) || BRANDS.has(bare)) return bare
    if (/s$/.test(bare) && (VOCAB.has(bare.slice(0, -1)) || VOCAB.has(bare.replace(/es$/, '')))) return bare
    if (SPELLED[bare]) { fixed.push([bare, SPELLED[bare]]); return SPELLED[bare] }
    const max = bare.length >= 7 ? 2 : 1
    let best = null
    let bd = max + 1
    for (const v of VOCAB) {
      if (v.length < 3 || Math.abs(v.length - bare.length) > max) continue
      // people rarely mistype a word's first letter: "narrow" is not "arrow", "grand" is not "brand", "sharpest" is not "harvest"
      if (v[0] !== bare[0] && !(v[0] === bare[1] && v[1] === bare[0])) continue
      const d = dist(bare, v, max)
      if (d > max) continue
      if (d < bd || (d === bd && best && PIECE_WORDS.has(v) && !PIECE_WORDS.has(best) && v[0] === bare[0]) || (d === bd && best && v[0] === bare[0] && best[0] !== bare[0])) (bd = d), (best = v)
    }
    if (best && bd <= max) {
      fixed.push([bare, best])
      return best
    }
    return bare
  })
  const words = out.map((w) => BRITISH[w] || w)
  return { words, text: ` ${words.join(' ')} `, fixed }
}

// ------------------------------------------------------------------ reading a message

const hasWord = (t, w) => t.includes(` ${w} `)
const wordIn = (t, w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(t)

const FOR_THE_PIECE = /^ (arms?|stands?|mounts?|brackets?|risers?|covers?|slipcovers?|bags?|sleeves?|cases?|cushions?|sheets?|protectors?|pads?|mats?|organi[sz]ers?|toppers?|remotes?|filters?|shades?|skirts?|fans?|cloths?|tablecloths?|tennis|linens?|trays?|napkins?) /
// what the message is about: the words before "with / for / in / near …" ("a shoe rack WITH a seat" is a shoe rack)
const mainPhrase = (t) => { const m = t.trimStart().replace(/^(?:(?:i|we|am|looking|need|want|find|show|get|me|please|a|an|the|some|for) )+/, '').split(/ (?:with|without|having|for|in|under|near|beside|to|that|which|from) /)[0]; return ` ${m.trim()} ` }
/*
 * PIECES SOLD UNDER THEIR OWN NAME (daily audit, Dec 29 2026): "shoe rack with seat" was answered with armchairs, "mattress queen" with
 * bed frames, "outdoor swing chair" with velvet chairs, "4k projector" with a galaxy night light. Each names what the listing must be
 * (is), what it must not be (not), and the 3D shape that stands for it in the room when the collection has none.
 */
const OWN_PIECES = [
  { id: 'air conditioner', ask: /\b(air ?conditioners?|air ?con|(split|window|inverter|portable) acs?|acs?)\b(?! (adapters?|remotes?|covers?|stands?|gas))/, is: /\bair conditioner|\b(split|window|inverter) ac\b/, not: /\b(remotes?|covers?|filters?|stands?|brackets?|cleaner|cleaning|deflectors?|car|hair|toy|hoses?|connectors?|ducts?|fans?|personal|desk|mini|parts?|kit|for (window|portable))\b/ },
  { id: 'dishwasher', ask: /\bdishwashers?\b(?! (salt|tablets?|detergents?|pods?|stands?|covers?|safe))/, is: /dishwasher/, not: /\b(safe|racks?|salt|tablets?|detergents?|pods?|covers?|stands?|magnets?|cleaner|liquid|gel|powder|basket|parts?|hose)\b/, shape: ['washer', [0.6, 0.85, 0.6], '#d9dbdd'] },
  { id: 'espresso machine', ask: /\bespresso (machines?|makers?)\b/, is: /espresso( and cappuccino| coffee)? (coffee )?(machine|maker)|(drip|coffee) .*espresso/, not: /\b(cups?|pods?|capsules?|tamper|cleaner|knock box|beans|descal\w*|filter only|toy|cover)\b/, shape: ['appliance', [0.3, 0.33, 0.3], '#b9bcc0'] },
  { id: 'gas stove', ask: /\b(gas (stoves?|hobs?|cooktops?|chulhas?)|\d burners?( gas)?( stoves?)?)\b(?! (stands?|covers?|lighters?|knobs?))/, is: /gas stove|glass ?top.*burner|burner.*(stove|glass ?top)|cooktop|\bhob\b/, not: /\b(lighters?|rings?|tops|liners?|covers?|stands?|knobs?|protectors?|foil|pipe|regulator|only|camping|camp|cleaner|grate|induction)\b/ },
  { id: 'kitchen trolley', ask: /\b(kitchen|serving|bar|tea|utility) (trolleys?|carts?)\b/, is: /(kitchen|serving|bar|tea|utility|rolling|tier).*(trolley|cart)\b|kitchen island/, not: /\b(luggage|inverter|battery|cylinder|decor|series|pendant|lights?|shopping|garden|wheel ?barrow|toy)\b/ },
  { id: 'bunk bed', ask: /\b(bunk|bunker|loft) ?beds?\b/, is: /bunk.?bed|loft bed/, not: /\b(tray|mattress (only|for)|ladder only|hooks?|curtains?|sheets?|pets?|dogs?|cats?|doll|organi[sz]ers?)\b/ },
  { id: 'floor mirror', ask: /\b(full ?.?(length|body|height|size)|floor|standing|tall|dressing) mirrors?\b|\bmirrors? (full|floor).?(length|body|standing)?\b/, is: /(full.?(length|body|height)|floor|standing|tall).*mirror/, not: /\b(car|bike|makeup|shaving|sheet|sticker|film|decal)\b/ },
  { id: 'vase', ask: /\bvases?\b/, is: /\bvases?\b/, not: /\b(filler|marbles|stickers?|brush|mould|mold)\b/ },
  { id: 'candle holder', ask: /\b(candle|tea ?light|tealight) ?(holders?|stands?)\b|\bcandlesticks?\b/, is: /(candle|tealight|tea light).*(holder|stand|lantern)|candlestick/, not: /\b(birthday|cake|mould|mold|wicks?)\b/ },
  { id: 'door mat', ask: /\bdoor ?mats?\b|\b(welcome|entrance) mats?\b/, is: /door ?mat|welcome mat/, not: /\b(car|yoga|tray|bath ?mat combo)\b/, shape: ['rug', [0.75, 0.02, 0.45], '#a58860'] },
  { id: 'hammock', ask: /\bhammocks?\b(?! chairs?)/, is: /hammock/, not: /\b(hamsters?|animals?|pets?|cats?|dogs?|toy|straps? only|baby|foot|desk)\b/ },
  { id: 'wifi router', ask: /\b((wi-?fi|wireless|mesh|internet) )?routers?\b|\bmesh wi-?fi\b/, is: /router|mesh wi-?fi|(whole home|mesh).*wi-?fi/, not: /\b(wood|trimmer|bits?|stand|holder|shelf|ups|power bank|cable|adapter|table)\b/ },
  { id: 'patio set', ask: /\b(patio|outdoor|garden|balcony|terrace) (sets?|furniture|seating|(sofa|dining|chair|table) sets?)\b/, is: /(patio|outdoor|garden|balcony|terrace).*(sets?|sofa|seating|table and chairs?|chairs)\b/, not: /\b(lights?|lanterns?|planters?|covers?|cushions?|tools?|rugs?|mats?|umbrella|decor|statue|string|camping|hose|gloves|pots?|kids?|hammocks?)\b/ },
  { id: 'fan', ask: /\b(table|pedestal|standing|stand|tower|wall|exhaust|desk|usb|personal) fans?\b/, is: /\bfans?\b/, not: /\b(gearbox|motor|blades?|covers?|regulators?|capacitor|car|cpu|cooling|laptop|cabinet|hand held|folding|chinese|paper|costume|clip only|remote|air conditioner|hologram|projector|neck|exhaust for)\b/ },
  { id: 'steam iron', ask: /\b(iron box(es)?|(steam|dry|electric|clothes) irons?|garment steamers?)\b|^ ?irons? $/, is: /(steam|dry|electric|clothes) iron|iron box|garment steamer/, not: /\b(tawa|board|stand|cover|hair|curling|straighten\w*|solder\w*|grill|kadai|pan|beads|vitamin|tablets?)\b/ },
  { id: 'plant stand', ask: /\b(plant|planter|pot|flower ?pot) (stands?|racks?|shel(f|ves))\b/, is: /(plant|planter|pot).*(stand|rack|shel)/, not: /\b(lights?|seeds?|cooking|kitchen|pan|lid)\b/, shape: ['shelf', [0.6, 0.9, 0.3], '#3a3a3a'] },
  { id: 'toy storage', ask: /\b(toys?|toy) (storage|organi[sz]ers?|box(es)?|chests?|racks?|shel(f|ves)|bins?|baskets?)\b/, is: /\btoys?\b.*\b(storage|organi[sz]ers?|box|chest|racks?|shel(f|ves)|bins?|baskets?)\b|(storage|organi).*\btoys?\b/, not: /\b(pet|dogs?|cats?|car|bath)\b/, shape: ['cabinet', [0.9, 0.8, 0.35], '#e9dfcf'] },
  { id: 'bar cabinet', ask: /\b(bar|wine|liquor|whisky) (cabinets?|units?|racks?)\b/, is: /(bar|wine|liquor|whisky) (cabinet|unit|rack)/, not: /\b(shoe|lights?|glass(es)? only|toy)\b/, shape: ['cabinet', [0.8, 1.2, 0.4], '#5a3b26'] },
  { id: 'folding table', ask: /\b(fold(ing|able|-?up)|collapsible) (\w+ )?tables?\b/, is: /\bfold\w* .*\btables?\b|\btables?\b.*\bfold\w*/, not: /\b(tennis|cloth|covers?|massage|umbrella|chairs? only|recliner)\b/, shape: ['table', [1.0, 0.72, 0.6], '#b58f63'] },
  { id: 'bed table', ask: /\b(laptop|bed|lap|overbed|breakfast) (tables?|trays?|desks?) (for|on|in) (the |my )?bed\b|\b(bed|lap|overbed) (tables?|trays?|desks?)\b/, is: /(laptop|lap|bed|overbed|breakfast) (table|tray|desk)|(table|tray|desk) for bed/, not: /\b(bunk|side|bedside|dog|cat|pet)\b/ },
  { id: 'tablet', ask: /\b(tablets?|ipads?)\b(?! (stands?|holders?|covers?|cases?|chargers?|salt))/, is: /\b(tablet|ipad|galaxy tab|\w+ pad|tab)\b/, not: /\b(tablets|mg|vati|herbal|ayurvedic|strip|chewable|effervescent|dishwasher|cleaning|cleaner|dental|teeth|mint|supplements?|vitamins?|covers?|cases?|stands?|holders?|stylus|pen for|s pen replacement|replacement|screen guard|protector|charger|keyboard|bag|sleeve|toy|kids? learning)\b/ },
  { id: 'shoe rack', ask: /\bshoe (racks?|cabinets?|stands?|storage|organi[sz]ers?)\b/, is: /shoe (rack|cabinet|stand|storage|organi|shel)/, not: /\b(car|bag|travel)\b/, shape: ['cabinet', [0.8, 1.0, 0.32], '#8a6b4d'] },
  { id: 'dressing table', ask: /\b(dressing|vanity|makeup) (tables?|desks?)\b|\bdressers? with mirror\b/, is: /dressing table|(vanity|makeup) (table|desk|dressing)|vanity desk/, not: /\b(toy|basin|pretend|cover|mirror only|chairs?|stools?)\b/, shape: ['cabinet', [1.0, 0.78, 0.45], '#a98a68'] },
  { id: 'swing chair', ask: /\b(swing|hanging|egg|hammock) (chairs?|seats?)\b|\b(jhulas?|jhoolas?)\b|\b(balcony|patio|garden|porch) swings?\b/, is: /(swing|hanging|hammock|egg)( \w+)? (chair|seat)|jhula|chair swing|swing with stand/, not: /\b(bab(y|ies)|infant|toddler|kids?|car|motor|cooler|cushion only|cover)\b/ },
  { id: 'mattress', ask: /\bmattress(es)?\b(?! (protectors?|toppers?|covers?|pads?))/, is: /mattress/, not: /\b(air|inflatable|protectors?|toppers?|covers?|crib|sleeping pad|pump|net|bed frame|cot)\b/, shape: ['ottoman', [1.52, 0.22, 1.98], '#f1eee8'] },
  { id: 'bean bag', ask: /\bbean ?bags?\b/, is: /bean ?bag/, not: /\b(covers? only|without beans|refills?|fillers?|toss|cornhole)\b/ },
  { id: 'bar stool', ask: /\b(bar|counter|breakfast|kitchen) ?(stools?|chairs?)\b/, is: /(bar|counter) ?(stool|chair)|high stool|kitchen stool/, not: /\b(covers?|walking|cane|cushions? for)\b/ },
  { id: 'stool', ask: /\bstools?\b/, is: /\bstools?\b/, not: /\b(bar|counter|walking|cane|step|ladder|potty|toilet|squatty|coffee table|baby|kids?|shower)\b/ },
  { id: 'console table', ask: /\b(console|entryway|hallway|foyer) tables?\b/, is: /(console|entryway|hallway|foyer|entry) table|\bconsole\b(?=.*(brass|marble|wood|glass))/, not: /\b(media|tv|games?|gaming|playstation|xbox|nintendo|car|runner)\b/ },
  { id: 'kitchen sink', name: 'sink', ask: /\bsinks?\b(?! (racks?|mats?|organi[sz]ers?|caddy|strainers?))/, is: /\bsink\b/, not: /\b(racks?|wrench|sockets?|caddy|organi[sz]ers?|strainers?|over|under|mats?|drainer|cleaner|plug|stopper|filter|splash|holder|brush|bathroom)\b/ },
  { id: 'fire pit', ask: /\bfire ?pits?\b|\bbonfire (pit|bowl)s?\b/, is: /fire ?pit/, not: /\b(glass|covers?|poker|tools?|grate|glass beads|logs? only|mats?|toy)\b/ },
  { id: 'monitor arm', ask: /\bmonitor (arms?|mounts?|stands?)\b/, is: /monitor (arm|desk mount|mount|stand)/, not: /\b(tv|baby|camera|screen protector)\b/ },
  { id: 'projector', ask: /\bprojectors?\b(?! (screens?|stands?|mounts?|lights?))/, is: /projector/, not: /\b(galaxy|hologram|screens?|night|star|stars|starry|lights?|clocks?|art|slides?|stands?|mounts?|bags?|toy|kids?|lamp|bulb)\b/ },
  { id: 'water purifier', ask: /\b(water|ro) purifiers?\b/, is: /water purifier|ro purifier/, not: /\b(taps?|filter for|membranes?|cartridges?|spares?|cleaner|covers?|stands?|corporation|kit for|adapter|candles?|filter)\b/, shape: ['cabinet', [0.32, 0.52, 0.28], '#ececec'] },
  { id: 'washing machine', ask: /\bwashing machines?\b(?! (covers?|stands?|cleaners?))|\bwasher dryers?\b/, is: /washing machine|washer dryer/, not: /\b(cloths?|filters?|covers?|stands?|rollers?|pulsator|adapter|match|flower|toy|cleaner|cleaning|motor|shaft|hose|descal\w*|powder|trolley|pipe|car|bike|pressure)\b/, shape: ['washer', [0.6, 0.85, 0.6], '#f2f2f2'] },
  { id: 'baby crib', name: 'crib', ask: /\b(cribs?|cradles?|bassinets?|baby (cots?|beds?))\b(?! (sheets?|mattress|nets?))/, is: /\b(crib|cribs|cradle|bassinet|baby (cot|bed)|infant bed)\b/, not: /\b(sheets?|bedsheets?|nets?|fitted|pegs?|games?|mattress|bumpers?|mobile|toys?|cribbage|blankets?)\b/, shape: ['crib', [1.35, 1.0, 0.75], '#f2efe8'] },
  { id: 'mandir', ask: /\b(mandirs?|(pooja|puja|prayer) (mandirs?|units?|cabinets?|temples?|ghar)|home temples?)\b/, is: /\bmandir\b|pooja (unit|ghar|cabinet|temple|stand)|home temple|(wooden|wood|wall|marble) temple/, not: /\b(namkeen|agarbatti|incense|toran|poster|sticker|cleaning|lights?|cloth|decal|snack)\b/, shape: ['cabinet', [0.6, 0.95, 0.4], '#7a4e2e'] },
  { id: 'treadmill', ask: /\b(treadmills?|walking pads?)\b/, is: /treadmill|walking pad/, not: /\b(mats?|lubricant|oil|belt only|covers?|shoes?|key)\b/, shape: ['treadmill', [0.75, 1.3, 1.7], '#2b2c2f'] },
]
const ownPieceIn = (t) => { const m = mainPhrase(t); if (/ (laptop|lap)? ?(table|desk|tray) for (the |my )?bed /.test(t)) return OWN_PIECES.find((o) => o.id === 'bed table'); return OWN_PIECES.find((o) => o.ask.test(m)) || null }
const isOwn = (p, o) => o.is.test(p.head || p.n) && !o.not.test(p.n)

function kindOf(t) {
  // "a sofa to watch tv" is a sofa: the TV is only what they do there
  t = t.replace(/ (to|for|while|when) (watch|watching) (the |some )?(tv|television) /, ' for films ')
  if (ownPieceIn(t)) return null
  // "a table for my laptop / to study" is a desk
  if (/ tables? (for|to) (my |the |a |our )?(laptop|computer|pc|study|studying|work|working|homework|wfh) /.test(t)) return { k: KINDS.find((k) => k.id === 'desk'), w: 'study table' }
  // the longest matching word wins ("coffee table" is a table, not coffee; "gaming chair" is a chair)
  let best = null
  for (const k of KINDS)
    for (const w of k.words)
      if (hasWord(t, w) && (!best || w.length > best.w.length)) best = { k, w }
  // a "desk lamp" is a light, a "gaming chair" a chair: the noun that comes last wins over an earlier one
  const hits = []
  for (const k of KINDS)
    for (const w of k.words) {
      const at = t.indexOf(` ${w} `)
      if (at >= 0) hits.push({ k, w, at })
    }
  // a "sofa cum bed" / "sofa bed" is a sofa that opens up, not a bed
  if (/ sofa (cum )?beds? | sleeper sofa | futon /.test(t)) return { k: KINDS.find((k) => k.id === 'sofa'), w: 'sofa' }
  // "a monitor ARM", "sofa COVERS", "bed SHEETS", "a laptop BAG": the thing made for the piece, not the piece — found by its own name
  const own = hits.filter((h) => !FOR_THE_PIECE.test(t.slice(h.at + h.w.length + 1)))
  if (own.length < hits.length) hits.splice(0, hits.length, ...own)
  if (!hits.length) return null
  // "a vase for the dining table", "a basket with a shelf": the thing named first is the piece; the table is only where it goes
  const lead = mainPhrase(t)
  if (!hits.some((h) => hasWord(lead, h.w)) && wordsOf(lead).some((w) => (NAME_NOUNS.has(w) || NAME_ALT[w]) && !COLOURS.includes(w) && !MATERIALS.includes(w))) return null
  // "storage 1tb", "512gb storage", "storage for games" beside a laptop or a console is its memory, not furniture
  if (hits.some((h) => ['computer', 'console'].includes(h.k.id) && h.w !== 'console')) for (let i = hits.length - 1; i >= 0; i--) if (hits[i].w === 'storage') hits.splice(i, 1)
  // what comes before "for" is the piece ("a lamp for my desk", "a stand for the tv"); after it is where it goes
  const forAt = t.indexOf(' for ')
  const before = forAt > 0 ? hits.filter((h) => h.at < forAt) : []
  if (before.length) hits.splice(0, hits.length, ...before)
  if (hits.length === 1) return { k: hits[0].k, w: hits[0].w }
  // "a king size bed with hydraulic storage": the piece comes before "with", however many words follow it
  const withAt = t.search(/ (with|without|having) /)
  const beforeWith = withAt > 0 ? hits.filter((h) => h.at < withAt) : []
  if (beforeWith.length && beforeWith.length < hits.length) hits.splice(0, hits.length, ...beforeWith)
  if (hits.length === 1) return { k: hits[0].k, w: hits[0].w }
  // "a bed with storage", "a desk with drawers": what comes after with/without is a feature, not the piece
  const main = hits.filter((h) => !/ (with|without|and|plus|has|having) $/.test(t.slice(0, h.at + 1)))
  if (main.length && main.length < hits.length) { hits.splice(0, hits.length, ...main); if (hits.length === 1) return { k: hits[0].k, w: hits[0].w } }
  if (hits.length > 1) {
    hits.sort((a, b) => b.at + b.w.length - (a.at + a.w.length))
    return { k: hits[0].k, w: hits[0].w }
  }
  return best ? { k: best.k, w: best.w } : null
}

function purposeOf(t, allowed, kindWord) {
  if (kindWord) t = t.replace(` ${kindWord} `, ' ')
  // who it is for: a child or the family means family-friendly, whatever the piece is
  if (allowed?.includes('study') && / (son|daughter|kids|kid|children|child|family|grandkids) /.test(t) && !/ (serious|hardcore|competitive) /.test(t)) return 'study'
  // "a sofa for movie nights", "a chair to watch tv": lounging, for the pieces that have no film purpose of their own (Louis asked it again)
  if (allowed?.includes('lounging') && !allowed.includes('movies') && / (movies?|films?|netflix|tv|binge|watch|watching|cinema) /.test(t)) return 'lounging'
  let best = null
  for (const [id, p] of Object.entries(PURPOSES)) {
    if (allowed && allowed.length && !allowed.includes(id)) continue
    for (const w of p.words) if (hasWord(t, w)) {
      if (!best || w.length > best.w.length) best = { id, w }
    }
  }
  return best?.id || null
}

/** "₹50,000", "under 80k", "1.5 lakh", "rs 20000", "no budget" (rupees, owner Dec 12, 2026; "$500" still understood).
 *  Returns the amount in the studio's internal unit (src/currency.js), Infinity, or null. */
const MULT = { k: 1e3, thousand: 1e3, grand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7 }
const NUM = '(\\d+(?:\\.\\d+)?)\\s*(k|thousand|grand|lakhs?|lacs?|l|crores?|cr)?\\b'
const RUPEE_PATTERNS = [
  new RegExp(`(?:₹|\\brs\\.?|\\binr)\\s*${NUM}`),
  new RegExp(`${NUM}\\s*(?:₹|rupees?|rs\\b|inr\\b)`),
  new RegExp('(\\d+(?:\\.\\d+)?)\\s*(lakhs?|lacs?|crores?|cr)\\b'),
]
const DOLLAR_PATTERNS = [new RegExp(`\\$\\s*${NUM}`), new RegExp(`${NUM}\\s*(?:dollars?|bucks|usd)`)]
const TRIGGER = new RegExp(`(?:under|below|less than|max(?:imum)?|up ?to|within|around|about|budget(?: is| of)?|spend|afford|at most|no more than)\\s+${NUM}`)
const amountOf = (m) => Number(m[1]) * (MULT[m[2]] || 1)
const fromInr = (v) => (v >= 500 ? toUsd(v) : null)
export function budgetOf(raw) {
  const t = ` ${String(raw || '').toLowerCase().replace(/,/g, '')} `
  if (/\b(no (budget|limit)|money is no object|unlimited|any price|whatever it costs|price doesn'?t matter|sky'?s the limit)\b/.test(t)) return Infinity
  for (const re of RUPEE_PATTERNS) { const m = t.match(re); if (m) return fromInr(amountOf(m)) }
  for (const re of DOLLAR_PATTERNS) { const m = t.match(re); if (m) { const v = amountOf(m); return v >= 10 ? v : null } }
  const m = t.match(TRIGGER)
  if (m) return fromInr(amountOf(m))
  const bare = bareRupees(raw)
  return bare ? fromInr(bare) : null
}

const MONEY_RE = /(?:₹|rs\.?|inr|\$|usd)\s*\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|grand|lakhs?|lacs?|l|crores?|cr)?\b|\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b|\b\d+(?:\.\d+)?\s*(?:k|thousand|grand|lakhs?|lacs?|crores?|cr|rupees?|dollars?|bucks|usd|rs|inr)\b|\b\d{4,}\b/gi
// the age part of an answer ("15 year old", "I'm 15") is not a size or a budget
const stripWho = (raw) => String(raw || '').replace(/\b\d{1,2}[\s-]*(?:years?|yrs?)[\s-]*old\b|\b(?:i ?a?m|i'm|im|he'?s|she'?s|aged?)\s+\d{1,2}\b(?!\s*(?:inch|in\b|"))/gi, ' ')
export const stripMoney = (raw) => String(raw || '').replace(MONEY_RE, ' ')
// a size written with its unit ("27 inch", '27"', "3 seater", "8x10", "king") — unitless numbers only answer a size question
const SIZE_UNIT = /\d\s*(?:"|”|in\b|inch|inches|-inch|seat|seats|seater|people|person|x\s*\d|×|by\s*\d|ft|feet|cm)|\b(king|queen|twin|full|double|single|sectional|ultrawide|loveseat)\b/
function sizeOf(t, kind) {
  if (!kind?.sizes) return null
  if (kind.id === 'monitor' || kind.id === 'tv') {
    const m = t.match(/ (\d{2,3})\s*(?:"|”|in|inch|inches|-inch)? /) || t.match(/(\d{2,3})\s*(?:"|”|inch|inches)/)
    if (m) {
      const n = Number(m[1])
      if (kind.id === 'monitor' && n >= 20 && n <= 49) return String(n)
      if (kind.id === 'tv' && n >= 22 && n <= 120) return String(n)
    }
    if (kind.id === 'monitor' && hasWord(t, 'ultrawide')) return '34'
    return null
  }
  if (kind.id === 'bed') return ['king', 'queen', 'full', 'twin'].find((s) => hasWord(t, s)) || (hasWord(t, 'double') ? 'full' : hasWord(t, 'single') ? 'twin' : null)
  if (kind.id === 'sofa') {
    if (/ (sectional|l shaped|l-shaped|corner) /.test(t)) return 'sectional'
    const m = t.match(/ (\d|two|three|four) ?(?:seat|seats|seater|people|person)/)
    if (m) {
      const n = { two: 2, three: 3, four: 4 }[m[1]] || Number(m[1])
      return n <= 2 ? '2' : n === 3 ? '3' : 'sectional'
    }
    if (hasWord(t, 'loveseat')) return '2'
    return null
  }
  if (kind.id === 'rug') {
    const m = t.match(/(\d{1,2})\s*(?:x|×|by)\s*(\d{1,2})/)
    if (m) {
      const a = Math.min(+m[1], +m[2])
      return a <= 6 ? '5x8' : a <= 8 ? '8x10' : '9x12'
    }
    if (/ (small|little) /.test(t)) return '5x8'
    if (/ (large|big|huge) /.test(t)) return '9x12'
  }
  return null
}

function formOf(t, kind) {
  if (!kind?.forms) return null
  if (kind.id === 'computer') return /( laptop| notebook| macbook| ultrabook| chromebook|portable)/.test(t) ? 'laptop' : /( desktop| tower| imac| mac mini| workstation| all in one)/.test(t) ? 'desktop' : null
  if (kind.id === 'desk') return /( standing| sit stand| adjustable)/.test(t) ? 'standing' : /( small| compact| tiny| narrow)/.test(t) ? 'compact' : null
  if (kind.id === 'table') return /( coffee)/.test(t) ? 'coffee' : /( dining| dinner| kitchen table)/.test(t) ? 'dining' : /( side| end table| bedside| nightstand)/.test(t) ? 'side' : null
  return null
}

const NOT_COLOUR_WHEN = { natural: / natural light /, gold: / gold standard /, light: / /, rose: / rose gold / }

// where a lamp stands: a bedside lamp is never a chandelier, a floor lamp never a table lamp
const LAMP_PLACES = [['floor', /\b(floor|standing|arc|arch|tripod) (lamps?|lights?)\b/], ['ceiling', /\b(ceiling|chandeliers?|pendants?|hanging (lamps?|lights?))\b/], ['wall', /\bwall (lamps?|lights?|mounted (lamps?|lights?))\b|\bsconces?\b/], ['table', /\b(bedside|nightstand|table|desk|study|reading) (lamps?|lights?)\b/]]
/** Everything Louis can read from one message (any subset). */
// words that only express the eco wish (handled by chat.eco), never product-name words
const ECO_FILLER = new Set(['eco', 'friendly', 'ecofriendly', 'sustainable', 'sustainably', 'sustainability', 'biodegradable', 'compostable', 'environment', 'environmental', 'environmentally', 'planet', 'earth', 'please', 'plastic', 'zero', 'waste', 'toxic', 'paryavaran', 'versions', 'version'])
// "3 door", "6 seater", "5 tier", "1.5 ton", "4 drawers": a number that says which version they want
const countsOf = (t) => [...t.matchAll(/(?:^|[^\d.])(\d+(?:\.\d+)?)\s*-?\s*(doors?|seaters?|tiers?|tons?|drawers?|burners?|hz|kgs?|lit(?:re|er)s?|ltrs?|l)\b/g)].map((m) => ({ n: Number(m[1]), unit: /^l/.test(m[2]) ? 'litre' : sing(m[2]) }))
/** true = the listing says that number, false = it says another one, null = it doesn't say. */
const hasCount = (p, c) => { const own = countsOf(p.n).filter((x) => x.unit === c.unit); return own.length ? own.some((x) => x.n === c.n) : null }
const feetOf = (p) => { const m = p.n.match(/(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:feet|foot|ft)\b/); return m ? Number(m[1]) : null }
export function readMessage(raw, kindNow, pending) {
  const hit0 = kindOf(understandWords(raw).text)
  // answering one of the current piece's detail questions: read it as that piece's detail ("with storage" for a bed)
  const dk = (pending && detailsOf(kindNow).some((d) => d.key === pending) && kindNow) || hit0?.k || kindNow || (pending && DETAILS.piece.some((d) => d.key === pending) ? { id: 'piece' } : null)
  const noWant = unwantedIn(raw)
  // a question that has its own "no" answer ("no storage needed", "not curved") still hears the whole sentence
  const saysNo = detailsIn(raw, dk, pending)
  const det = noWant.length ? { ...detailsIn(stripUnwanted(raw), dk, pending), ...Object.fromEntries(Object.entries(saysNo).filter(([, v]) => v === 'plain' || v === 'flat')) } : saysNo
  // "4k" beside a screen is the resolution, never ₹4,000 (owner, Dec 20 2026)
  const text = stripResolution(noWant.length ? stripUnwanted(raw) : raw, dk, pending)
  const u = understandWords(text)
  const t = u.text
  const hit = kindOf(t)
  const kind = hit?.k || null
  const k = kind || kindNow
  const out = { fixed: u.fixed, kind: kind?.id || null, kindWord: hit && hit.w !== kind.words[0] && !['pc', 'pcs', 'computer', 'computers', 'screen', 'display', 'laptop', 'laptops', 'desktop', 'notebook', 'seat', 'light', 'lights', 'lighting', 'study table', 'computer table', 'office table', 'laptop table', 'gaming table', 'writing table'].includes(hit.w) ? hit.w : null }
  if (noWant.length) out.without = noWant.map(([, re, w]) => ({ re, w: w.split('|')[0].replace('s?', 's') }))
  const purpose = purposeOf(t, k?.purposes, / table$/.test(hit?.w || '') ? null : hit?.w)
  if (purpose) out.purpose = purpose
  // money is never a size: "20,000", "20k", "₹20000", "1.5 lakh", "$500" are taken out before sizes are read
  // (owner, Dec 20 2026: Louis asked for the budget, got "20,000", and answered "about 20 inches")
  const noMoney = understandWords(stripMoney(text)).text
  const size = sizeOf(noMoney, k)
  if (size) { out.size = size; out.sizeExplicit = SIZE_UNIT.test(stripMoney(text).toLowerCase()) }
  const form = formOf(t, k)
  if (form) out.form = form
  const feet = stripMoney(text).toLowerCase().match(/(?:^|[^x×\d.]\s*)(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:feet|foot|ft)\b/)
  if (feet && !k?.sizes) out.feet = Number(feet[1])
  const counts = countsOf(stripMoney(text).toLowerCase())
  if (counts.length) out.counts = counts
  const budget = budgetOf(text)
  if (budget != null) out.budget = budget
  if (/ (cheap|cheaper|affordable|inexpensive|budget friendly|value) /.test(t)) out.cheap = true
  if (/ (best|premium|high end|top of the line|flagship|luxury|the best) /.test(t)) out.premium = true
  const colours = COLOURS.filter((c) => hasWord(t, c) && !(NOT_COLOUR_WHEN[c] && NOT_COLOUR_WHEN[c].test(t)))
  if (colours.length) out.colours = colours
  const materials = MATERIALS.filter((m) => hasWord(t, m))
  if (materials.length) out.materials = materials
  const brands = [...BRANDS].filter((b) => hasWord(t, b))
  if (brands.length) out.brands = brands
  // describing words the catalogue can match ("quiet", "curved", "4k", "ergonomic", "colourful")
  if (Object.keys(det).length) out.details = det
  const extra = u.words.filter((w) => w.length > 2 && !ECO_FILLER.has(w) && !COMMON.has(w) && !COLOURS.includes(w) && !MATERIALS.includes(w) && !(k && k.words.includes(w)) && !Object.values(PURPOSES).some((p) => p.words.includes(w)) && !/\d|\$/.test(w) && !['inch', 'inches', 'seats', 'seater'].includes(w))
  // the piece is named before "for / with / in": those words come last, where the noun is read ("fire pit for TERRACE")
  if (!k && extra.length > 1) { const m = mainPhrase(t); const head = extra.filter((w) => hasWord(m, w)); if (head.length) extra.splice(0, extra.length, ...extra.filter((w) => !head.includes(w)), ...head) }
  if (extra.length) out.words = extra
  const own = !kind && ownPieceIn(t)
  if (own) out.own = own.id
  // the version they asked for ("bunk", "kids", "outdoor", "folding"): it must be in the listing, or Louis says it isn't
  const version = (UNLESS_ASKED[k?.id] || []).filter((w) => !/^(mattress|headboards?|headboard only|sofa bed|pull out|convertible|sleeper|futon|runner|fan|travel)$/.test(w) && hasWord(t, w))
  if (version.length) out.version = version
  if (k?.id === 'lighting') { const at = LAMP_PLACES.find(([, re]) => re.test(t)); if (at) out.lampAt = at[0] }
  return out
}

// ------------------------------------------------------------------ the conversation

// eco: the member asked for eco-friendly pieces (or chose Eco choices in the Catalogue). It stays for the whole chat, across pieces.
export const newChat = (profile) => ({ kind: null, a: {}, asked: [], pending: null, shown: [], log: [], who: {}, profile: profile || {}, eco: !!profile?.eco })

/*
 * WHO IS SHOPPING (owner, Dec 18, 2026): Louis is the personal shopper, so he asks the gender and age questions the Edit asks.
 * The account's profile is only a hint: what the person says in this chat wins ("I'm a girl, this is my dad's account").
 * Used honestly: listings made for a gender or an age (women's / men's / kids') are preferred or set aside; nothing else is
 * guessed from gender (no pink-for-girls).
 */
export const GENDERS = [['female', 'A woman or girl'], ['male', 'A man or boy'], ['non_binary', 'Non-binary'], ['prefer_not', 'Prefer not to say']]
export const AGES = [['kid', 'Under 13'], ['teen', '13–17'], ['18', '18–24'], ['25', '25–34'], ['35', '35–54'], ['55', '55 or older']]
export const ageBand = (n) => (!(n > 0) ? null : n < 13 ? 'kid' : n < 18 ? 'teen' : n < 25 ? '18' : n < 35 ? '25' : n < 55 ? '35' : '55')
const FEMALE_SELF = /\b(i ?a?m|i'm|im|i am)\s+(an?\s+)?(\d{1,2}[\s-]*(years?|yrs?|y\/?o)?[\s-]*(old)?\s*)?(girl|woman|female|lady|gal)\b/
const MALE_SELF = /\b(i ?a?m|i'm|im|i am)\s+(an?\s+)?(\d{1,2}[\s-]*(years?|yrs?|y\/?o)?[\s-]*(old)?\s*)?(boy|man|male|guy|dude)\b/
const FEMALE_FOR = /\bfor\s+(my\s+|a\s+|an\s+)?(\d{1,2}[\s-]*(years?|yrs?)?[\s-]*(old)?\s*)?(daughter|wife|mom|mum|mother|sister|girlfriend|her|niece|granddaughter|grandma|grandmother|aunt|girl|woman|lady|teenage girl)\b/
const MALE_FOR = /\bfor\s+(my\s+|a\s+|an\s+)?(\d{1,2}[\s-]*(years?|yrs?)?[\s-]*(old)?\s*)?(son|husband|dad|father|brother|boyfriend|him|nephew|grandson|grandpa|grandfather|uncle|boy|man|guy|teenage boy)\b/
/** "I'm a 14 year old girl", "for my son, he's 9", "my dad's account but I'm female" → { gender, age } (what was said, only). */
export function whoOf(text, answering) {
  const t = ` ${String(text || '').toLowerCase().replace(/[’`]/g, "'")} `
  const out = {}
  // answering Louis's own question, a short reply is enough: "boy", "a man", "female", "13", "13 boy" (owner, Dec 20 2026)
  if (answering === 'gender' || answering === 'age') {
    if (/\b(girls?|woman|women|female|lady|ladies|daughter|she|her|wife|mom|mum|mother|sister|gal)\b/.test(t)) out.gender = 'female'
    else if (/\b(boys?|man|men|male|guy|gentleman|son|he|him|husband|dad|father|brother)\b/.test(t)) out.gender = 'male'
    const bare = t.match(/^\s*(?:age\s*)?(\d{1,2})\s*(?:years?|yrs?|y\/?o)?\s*(?:old)?\b/)
    if (bare && +bare[1] > 2) out.age = ageBand(+bare[1])
  }
  if (out.gender) { /* already read from a short answer */ }
  else if (FEMALE_SELF.test(t) || FEMALE_FOR.test(t) || /\b(i'?m|i am) (a )?(she|her)\b/.test(t)) out.gender = 'female'
  else if (MALE_SELF.test(t) || MALE_FOR.test(t)) out.gender = 'male'
  else if (/\b(non.?binary|enby|they\/them)\b/.test(t)) out.gender = 'non_binary'
  const n = t.match(/\b(?:i ?a?m|i'm|im|i am|aged?|he'?s|she'?s|he is|she is|they'?re|they are|who is|who'?s)\s+(\d{1,2})\b(?!\s*(?:inch|in\b|"|k\b|hz|000))/) || t.match(/\b(\d{1,2})[\s-]*(?:years?|yrs?)[\s-]*old\b|\b(\d{1,2})\s*y\/?o\b/)
  const yrs = n && +(n[1] || n[2])
  if (yrs > 2 && yrs < 100) out.age = ageBand(yrs)
  else if (out.age) { /* a bare number answering the age question */ }
  else if (/\b(teen|teenager|teenage)\b/.test(t)) out.age = 'teen'
  else if (/\bfor (my |a )?(kid|kids|child|children|toddler|little one)\b/.test(t)) out.age = 'kid'
  return out
}
const whoLine = (w) => {
  const young = w.age === 'kid' || w.age === 'teen'
  const g = w.gender === 'female' ? (young ? 'a girl' : 'a woman') : w.gender === 'male' ? (young ? 'a boy' : 'a man') : ''
  const age = AGES.find((x) => x[0] === w.age)?.[1]
  if (!g && !age) return ''
  return `${g ? `Shopping for ${g}` : 'Shopping for you'}${age ? `, ${age.toLowerCase()}` : ''} — noted.`
}
/** For Claude's reply: who the shopping is for, in plain words (never stereotypes). */
export function shopperOf(w) {
  if (!w) return ''
  const g = { female: 'female', male: 'male', non_binary: 'non-binary' }[w.gender] || ''
  const age = AGES.find((x) => x[0] === w.age)?.[1]
  return [g, age ? `age ${age}` : ''].filter(Boolean).join(', ')
}

const OPTIONS = {
  budget: [['25000', 'Up to ₹25,000'], ['50000', 'Up to ₹50,000'], ['100000', 'Up to ₹1,00,000'], ['200000', 'Up to ₹2,00,000'], ['inf', 'No set budget']], // rupees
}

const QUESTION_TEXT = {
  purpose: (k) => ({
    monitor: 'What will the monitor mostly be for?',
    computer: 'What will you mostly do on it?',
    tv: 'What will you watch most?',
    console: 'Who will be playing?',
    sound: 'What is the sound mostly for?',
    chair: 'Where will the chair live — what is it for?',
    desk: 'What is the desk for?',
    sofa: 'How will you use the sofa most?',
    lighting: 'Where will the light be, and for what?',
    storage: 'What will it hold?',
  }[k.id] || `What is the ${k.label} for?`),
  size: (k) => ({ monitor: 'Which size suits your desk?', tv: 'How large a screen?', bed: 'Which bed size?', sofa: 'How many people should it seat?', rug: 'Roughly how large a rug?' }[k.id] || 'Which size?'),
  form: (k) => ({ computer: 'A laptop you can carry, or a desktop that stays put?', desk: 'Which kind of desk?', table: 'Which table do you have in mind?' }[k.id] || 'Which kind?'),
  budget: (k, a) => `And what would you like to spend on the ${k.id === 'computer' && a?.form ? a.form : k.label}? Only you see the number; I will keep every pick within it.`,
}
const WHY = {
  purpose: { monitor: 'Gaming wants speed; office work wants sharp text and an easy stand; editing wants true colour. It changes the pick completely.', computer: '“Professional” usually means office work; gaming needs a strong graphics card; editing needs a colour-true screen and memory.', chair: 'A chair for eight hours at a desk and a chair for reading are opposite designs.' },
}

function optionsFor(key, k) {
  if (key === 'purpose') {
    const ids = k.purposes.length ? k.purposes : []
    return ids.map((id) => [id, k.id === 'console' && id === 'study' ? 'The whole family' : k.id === 'console' && id === 'gaming' ? 'A serious gamer' : PURPOSES[id].label])
  }
  if (key === 'size') return k.sizes || []
  if (key === 'form') return k.forms || []
  if (key === 'budget') return OPTIONS.budget
  const d = detailsOf(k).find((x) => x.key === key)
  if (d) return d.opts.map((o) => [o[0], o[1]])
  return []
}

/** Applies what the member said (a typed message or a chip) and returns Louis's next turn. */
export function step(chat, input, catalogue) {
  if (input?.key === '_say') input = input.label
  const c = { ...chat, a: { ...chat.a }, asked: [...chat.asked], log: [...chat.log] }
  Object.defineProperty(c, 'catalogue', { value: catalogue, enumerable: false })
  const said = typeof input === 'string' ? input : input.label
  c.log.push({ role: 'member', text: said })

  c.who = { ...(chat.who || {}) }
  Object.defineProperty(c, 'whoBefore', { value: JSON.stringify(chat.who || {}), enumerable: false })
  // a chip answers the pending question exactly
  if (typeof input === 'object' && (input.key === 'gender' || input.key === 'age')) {
    c.who[input.key] = input.id
    c.pending = null
    c.fixed = []
  } else if (typeof input === 'object' && input.key) {
    c.a[input.key] = input.key === 'budget' ? (input.id === 'inf' ? Infinity : toUsd(Number(input.id))) : input.id
    c.pending = null
    c.fixed = []
  } else {
    const kindNow = KINDS.find((k) => k.id === c.kind) || null
    // who the shopping is for, in their own words: overrides the account's profile
    const w = whoOf(said, c.pending)
    if (w.gender) c.who.gender = w.gender
    if (w.age) c.who.age = w.age
    // everything else said in the same answer counts too ("a 15 year old boy and I want 27 inch" keeps the 27 inch)
    const keepRest = () => { const x = readMessage(stripWho(said), kindNow); for (const key of ['purpose', 'size', 'form', 'budget', 'colours', 'materials', 'brands', 'cheap', 'premium']) if (x[key] != null && (key !== 'size' || x.sizeExplicit)) c.a[key] = x[key]; for (const [key, v] of Object.entries(x.details || {})) c.a[key] = v } // an age answer ("35") is never a size
    if ((c.pending === 'gender' && w.gender) || (c.pending === 'age' && w.age)) {
      c.pending = null
      if (!readMessage(said, kindNow).kind && c.kind) { keepRest(); return ask(c, KINDS.find((x) => x.id === c.kind) || GENERIC) }
    }
    if (c.pending === 'gender' || c.pending === 'age') {
      // a typed answer Louis can't read: don't ask it again
      const key = c.pending
      if (!readMessage(said, kindNow).kind && !budgetOf(said)) {
        c.who[key] = /prefer|rather not|skip|none|no\b/.test(said.toLowerCase()) || key === 'gender' ? c.who[key] || 'prefer_not' : c.who[key] || 'skip'
        c.pending = null
        if (c.kind) { keepRest(); return ask(c, KINDS.find((x) => x.id === c.kind) || GENERIC) }
      }
      c.who[key] = c.who[key] || 'skip'
      c.pending = null
    }
    const r = readMessage(said, kindNow, c.pending)
    if (r.budget == null && (c.pending === 'budget' || c.done || c.a.purpose || c.a.size)) {
      // a bare amount answers the budget question in rupees ("40000", "40k", "1.2 lakh"); "$500" is still dollars
      const m = said.toLowerCase().replace(/,/g, '').match(/^\s*(?:about|around|~|maybe|max|up to)?\s*(₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|grand|lakhs?|lacs?|l|crores?|cr)?\s*(rupees?|rs|inr|dollars?|bucks|usd)?\s*(?:max|tops|or less|or so)?\s*[.!]?\s*$/i)
      // "4k" answering the resolution question (or after picks) is the resolution
      const resOnly = m && /k/i.test(m[3] || '') && r.details?.resolution && c.pending !== 'budget'
      if (m && !resOnly) {
        const v = Number(m[2]) * (MULT[m[3]] || 1)
        const dollars = m[1] === '$' || /dollar|buck|usd/.test(m[4] || '')
        const sizeAnswer = kindNow && (kindNow.id === 'monitor' || kindNow.id === 'tv') && c.pending === 'size' && v < 100
        if (!sizeAnswer) r.budget = dollars ? (v >= 10 ? v : undefined) : fromInr(v) ?? undefined
        // a bare amount answers what Louis just asked: after the budget question it is never a size
        if (!sizeAnswer) delete r.size
      }
    }
    // a size Louis already has ("27 inch") is only replaced by another size said WITH its unit, or by an answer to the size question
    if (r.size != null && !r.sizeExplicit && c.a.size != null && c.pending !== 'size') delete r.size
    // a number without a unit only answers the size question; while another question is open it is never a size
    if (r.size != null && !r.sizeExplicit && c.pending && c.pending !== 'size') delete r.size
    const t = understandWords(said).text
    // ECO (owner, Dec 19, 2026): "eco-friendly", "sustainable", "natural materials"… — and "not eco"/"don't care" turns it off
    if (ECO_WORDS.test(said.toLowerCase())) c.eco = !/\b(not|no|don'?t|dont)\b[^.]{0,20}\b(eco|sustainab|environment)/i.test(said)
    // after a recommendation, short follow-ups refine it
    if (c.done) {
      if (/ (cheaper|less expensive|lower|too expensive|too much|smaller budget) /.test(t) && c.shown.length) {
        const priced = c.shown.find((p) => p.price > 0)
        if (priced) c.a.budget = Math.max(20, Math.floor(priced.price * 0.8))
        c.a.premium = false
        c.a.cheap = true
        // Amazon picks carry no price: show different, more modest ones
        c.exclude = [...(c.exclude || []), ...c.shown.filter((p) => p.amazon).map((p) => p.id)]
      }
      if (/ (another|different|others?|else)(?: (brand|one|ones|option|options|pick|picks))? /.test(t) || /^ (?:show me |give me |any |some )?more(?: (options|picks|choices|please|of these|like these))? $/.test(t)) c.exclude = [...(c.exclude || []), ...c.shown.map((p) => p.id)]
      const wasSize = c.a.size
      if (/ (bigger|larger) /.test(t) && kindNow?.sizes) c.a.size = bump(kindNow, c.a.size, 1)
      if (/ (smaller|compact) /.test(t) && kindNow?.sizes) c.a.size = bump(kindNow, c.a.size, -1)
      // already the largest (or smallest) size: other pieces of that size, never the same three again
      if (/ (bigger|larger|smaller) /.test(t) && kindNow?.sizes && c.a.size === wasSize) c.exclude = [...(c.exclude || []), ...c.shown.map((p) => p.id)]
    }
    // A DETAIL OF THE PIECE BEING CHOSEN refines it, never starts a new search (owner, Dec 22 2026, for every kind): "curved" after
    // monitors, "with storage" after a bed, "oled" after TVs — unless the message plainly asks for another piece ("a vase", "I want storage")
    if (kindNow && c.kind !== 'piece') {
      const mine = detailsIn(said, kindNow, c.pending)
      // the other piece's word sits inside the detail answer itself ("opens into a BED" for a sofa, "a soundbar for the TV") -> a detail
      const other = r.kind && r.kind !== c.kind ? KINDS.find((x) => x.id === r.kind) : null
      const spans = detailsOf(kindNow).flatMap((d) => d.opts).filter((o) => o[2] && o[0] !== 'any').map((o) => (t.match(o[2]) || [''])[0]).filter(Boolean)
      const inside = other && spans.some((sp) => other.words.some((w) => ` ${sp} `.includes(` ${w} `) || sp.includes(w)))
      const asksNew = other && !inside && / (a|an|another|some|new|want|need|find|show me|get me|looking for|instead|also) /.test(t) && !/ (with|without|has|having|plus|into|for the|for my) /.test(t)
      if (Object.keys(mine).length && !asksNew) {
        if (r.kind && r.kind !== c.kind) { r.kind = null; delete r.kindWord }
        r.details = { ...(r.details || {}), ...mine }
        r.refines = true
      }
    }
    // a piece sold under its own name (a shoe rack, a mattress, a projector) starts its own request
    if (r.own && !(c.kind === 'piece' && c.own === r.own)) {
      c.kind = 'piece'
      c.own = r.own
      c.nameWords = r.own.split(' ')
      c.a = {}
      c.asked = []
      c.done = false
      c.exclude = []
    }
    // a different piece Louis finds by name ("a vase under 5,000" after a monitor) is a NEW request, not a refinement
    // (owner, Dec 20 2026) — unless most of what those words find is the piece already being chosen ("with usb-c")
    if (!r.kind && !r.own && c.kind && !c.pending && !r.refines && (r.words || []).length) {
      const hits = matchByName(catalogue, r.words)
      const same = kindNow ? hits.filter((p) => kindNow.is(p)).length : 0
      const newName = c.kind === 'piece' ? r.words.some((w) => !(c.nameWords || []).includes(w)) : true
      if (hits.length && same < hits.length / 2 && newName) {
        c.kind = 'piece'
        c.own = null
        c.nameWords = r.words
        c.a = {}
        c.asked = []
        c.done = false
        c.exclude = []
      }
    }
    // an answer to a detail question ("with storage" for the bed, "with doors") is that answer, never a new piece
    if (r.kind && c.pending && r.details?.[c.pending] && r.kind !== c.kind) { r.kind = null; delete r.kindWord }
    if (r.kind && r.kind !== c.kind) {
      // a new piece: start its own questions, keep only what this message said
      c.kind = r.kind
      c.own = null
      c.a = {}
      c.asked = []
      c.done = false
      c.exclude = []
    }
    // "no preference" / "any" answers the question asked and never replaces what the member is looking for (owner, Dec 25 2026:
    // "no preference" to "what is it for?" turned a floor lamp search into one for the word "preference")
    const anyAnswer = ANY.test(said.toLowerCase())
    for (const key of ['purpose', 'size', 'form', 'budget', 'colours', 'materials', 'brands', 'words', 'cheap', 'premium', 'kindWord', 'feet', 'lampAt', 'counts', 'version', 'without']) {
      if (r[key] == null) continue
      if (key === 'words') {
        if (anyAnswer) continue
        // describing words add to the piece's own words ("floor" + "reading"), within the same piece
        c.a.words = [...new Set([...(c.a.words || []), ...r.words])]
        continue
      }
      c.a[key] = r[key]
    }
    for (const [key, v] of Object.entries(r.details || {})) c.a[key] = v
    // a free-text answer to the pending question that names nothing Louis knows: keep it as describing words, move on
    if (c.pending && c.a[c.pending] == null && !r.kind) {
      if (c.pending === 'budget' && /\b(no|none|not sure|don'?t know|whatever|any)\b/.test(said.toLowerCase())) c.a.budget = Infinity
      else if (c.pending === 'purpose' && said.trim() && !anyAnswer) c.a.purposeText = said.trim()
      c.skipped = [...(c.skipped || []), c.pending]
    }
    c.pending = null
    c.fixed = r.fixed
    // "a gift for my mom" names no piece: ask what they would love instead of guessing (it brought up a game gift card)
    if (!c.kind && / (gifts?|presents?|surprise) /.test(t) && !(r.words || []).some((w) => !/^(gifts?|presents?|surprise|birthday|anniversary|wedding|housewarming|diwali|rakhi|christmas|mom|mum|mother|dad|father|sister|brother|wife|husband|friend|her|him|someone|special|nice|something|good|best|idea|ideas|parents|grandmother|grandfather|boyfriend|girlfriend|teacher|boss)$/.test(w))) {
      return reply(c, {
        text: `${whoLine(c.who) ? `${whoLine(c.who)} ` : ''}A gift — how lovely. What would they enjoy most? Choose one, or tell me in your own words.`,
        options: ['A table lamp', 'A vase', 'A throw blanket', 'A wall clock', 'Headphones', 'A reading chair'].map((label) => ({ key: '_say', id: label, label })),
      })
    }
    if (!c.kind) {
      // no kind word: try the catalogue by name ("a travertine vase", "a hammock")
      // piece nouns the purpose reader takes for itself ("wall art" → creative) are still the piece's name
      const low = ` ${said.toLowerCase()} `
      const nw = [...new Set([...(r.words || []), ...Object.keys(NAME_ALT).filter((k) => new RegExp(`[^a-z]${k}s?[^a-z]`).test(low))])]
      const hits = [...matchByName(catalogue, nw), ...matchByName(catalogue.shelf || [], nw)]
      if (hits.length) {
        c.kind = 'piece'
        c.own = null
        c.nameWords = nw
        if (nw.length > (r.words || []).length) c.a.words = nw
      } else {
        return reply(c, {
          text: r.fixed?.length || said.trim().length > 2
            ? (nw.length && nw.length < 5 && (nw.some((w) => HOME_WORDS.includes(w)) || / (for|under|need|want|find|buy|a|an) |\d/.test(` ${said.toLowerCase()} `)) ? `I don't have “${nw.join(' ')}” in this month's research yet. ` : '') + 'Tell me the piece you are looking for — a monitor, a sofa, a gaming PC, a rug, a reading light — and anything you already know: what it is for, the size, a colour, your budget for it.'
            : 'What are you looking for today?',
          options: [['monitor', 'A monitor'], ['computer', 'A computer'], ['sofa', 'A sofa'], ['chair', 'A desk chair'], ['tv', 'A TV'], ['lighting', 'Lighting']].map(([id, label]) => ({ key: '_kind', id, label })),
        })
      }
    }
  }
  // a piece neither the research nor the collection has is said at once, not after four questions
  if (c.kind === 'piece' && !c.done && !chat.kind && !recommend({ ...c, a: { ...c.a, budget: undefined } }, GENERIC, catalogue).picks.length) {
    const what = (c.own ? [c.own] : c.nameWords || []).join(' ')
    c.kind = null
    c.own = null
    c.a = {}
    return reply(c, {
      picks: [],
      text: 'I would rather be honest with you than show you something else.',
      note: `I couldn't find ${what ? `“${what}”` : 'that kind of piece'} in this month's research. The Edit has the full shop — or tell me another piece you are looking for.`,
      options: [['lighting', 'Lighting'], ['chair', 'A chair'], ['storage', 'Storage'], ['rug', 'A rug']].map(([id, label]) => ({ key: '_kind', id, label })),
    })
  }
  if (typeof input === 'object' && input.key === '_kind') {
    c.kind = input.id
    c.a = {}
    c.asked = []
  }

  return ask(c, KINDS.find((x) => x.id === c.kind) || GENERIC)
}

const PROFILE_G = { female: 'a woman', male: 'a man', non_binary: 'non-binary', prefer_not: '' }
/** The next open question, or the picks. Who the shopping is for comes first, once per conversation. */
function ask(c, k) {
  for (const key of ['gender', 'age']) {
    if (c.who[key] || c.done) continue
    c.pending = key
    c.asked.push(key)
    const heard = heardLine(c, k)
    const prof = key === 'gender' ? PROFILE_G[c.profile?.gender] : AGES.find((x) => x[0] === ageBand(c.profile?.age))?.[1]
    return reply(c, {
      text: `${heard ? `${heard} ` : ''}${key === 'gender'
        ? 'Before I choose — who am I shopping for? Tell me even if this is someone else’s account; I go by what you tell me here.'
        : 'And how old is the person I am choosing for?'}`,
      why: prof
        ? `Your Étude profile says ${key === 'gender' ? prof : prof.toLowerCase()}. If someone else is using this account — a daughter on her dad’s account, say — choose who is really shopping.`
        : key === 'gender' ? 'Some pieces are made differently for men and women — fit, size, the cut of a chair. I only use it for that.' : 'A child, a teen and an adult need different sizes, safety and features.',
      options: (key === 'gender' ? GENDERS : AGES).map(([id, label]) => ({ key, id, label })),
    })
  }
  // the next question that matters and is still open
  const next = askOrder(k).find((key) => c.a[key] == null && !(c.skipped || []).includes(key) && !(key === 'purpose' && (c.a.purposeText || CLOTHES_STORAGE.test(c.a.kindWord || ''))) && optionsFor(key, k).length)
  if (next && !c.done) {
    c.pending = next
    c.asked.push(next)
    const heard = heardLine(c, k)
    return reply(c, {
      text: `${heard ? `${heard} ` : ''}${QUESTION_TEXT[next] ? QUESTION_TEXT[next](k, c.a) : detailsOf(k).find((d) => d.key === next).q}`,
      why: WHY[next]?.[k.id] || detailsOf(k).find((d) => d.key === next)?.why || null,
      options: optionsFor(next, k).map(([id, label]) => ({ key: next, id, label })),
    })
  }
  // everything known: recommend
  c.done = true
  c.a.who = c.who
  const rec = recommend(c, k, c.catalogue)
  c.shown = rec.picks
  return reply(c, { studio: rec.studio, text: rec.text, lead: rec.text.replace(rec.advice || '\u0000', '').trim(), picks: rec.picks, candidates: rec.candidates, advice: rec.advice, note: rec.note, options: rec.follow })
}

function bump(k, cur, dir) {
  const ids = (k.sizes || []).map((s) => s[0])
  const i = Math.max(0, ids.indexOf(cur))
  return ids[Math.max(0, Math.min(ids.length - 1, i + dir))]
}

function reply(c, turn) {
  c.log.push({ role: 'louis', text: turn.text })
  return { chat: c, turn: { ...turn, fixed: c.fixed || [] } }
}

const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

function sizeLabel(k, s) {
  return (k.sizes || []).find((x) => x[0] === s)?.[1] || s
}

/** "A monitor for gaming, about 27 inches, in black" — what Louis understood so far, in plain words. */
// Louis always says back what he just understood: when this message told him who he is shopping for ("I'm a 13 year old
// boy"), that comes first — "Shopping for a boy, 13–17 — noted." — then the piece (owner, Dec 20 2026).
function heardLine(c, k) {
  const who = c.whoBefore != null && JSON.stringify(c.who || {}) !== c.whoBefore ? whoLine(c.who) : ''
  const what = heardWhat(c, k)
  return [who, what].filter(Boolean).join(' ')
}
// "A bed", never "A beds"; headphones, speakers and storage take no "a"
const NO_ARTICLE = /^(headphones|speakers|storage|lighting|audio|shelving|shelves|stereo)$/
const nounOf = (w) => (NO_ARTICLE.test(w) || !/[^s]s$/.test(w) ? w : sing(w))
function heardWhat(c, k) {
  const a = c.a
  if (k.id === 'piece') { const say = detailSay(k, a); return say.length ? `Something ${and(say)} — noted.` : '' }
  let noun = a.kindWord && !['console', 'consoles'].includes(a.kindWord) ? a.kindWord : k.label
  if (a.form && k.forms) {
    const f = k.forms.find((x) => x[0] === a.form)
    noun = k.id === 'computer' ? a.form : k.id === 'table' ? f[1].toLowerCase().replace(' / bedside', '') : `${a.form === 'classic' ? 'classic' : a.form} desk`
  }
  noun = { playstation: 'PlayStation', xbox: 'Xbox', ps5: 'PS5', switch: 'Switch', nintendo: 'Nintendo', tv: 'TV', tvs: 'TV', oled: 'OLED TV', qled: 'QLED TV', imac: 'iMac', macbook: 'MacBook', mac: 'Mac' }[noun] || noun
  noun = nounOf(noun)
  let line = NO_ARTICLE.test(noun) ? cap(noun) : `${/^[aeiou]/i.test(noun) ? 'An' : 'A'} ${noun}`
  if (a.purpose) line += ` for ${forOf(a.purpose, k)}`
  const bits = [line]
  if (a.size) bits.push(k.id === 'monitor' || k.id === 'tv' ? (a.size === '34' && k.id === 'monitor' ? '34-inch ultrawide' : `about ${a.size} inches`) : sizeLabel(k, a.size).toLowerCase())
  if (a.colours?.length) bits.push(`in ${and(a.colours)}`)
  if (a.materials?.length) bits.push(and(a.materials.map(pretty)))
  if (a.brands?.length) bits.push(`from ${and(a.brands.map(brandName))}`)
  // "a soundbar for films, a soundbar" says it twice
  for (const say of detailSay(k, a)) if (!noun.startsWith(say.replace(/^an? /, '')) && !bits.some((b) => b.toLowerCase() === say.toLowerCase())) bits.push(say)
  if (bits.length === 1 && !a.purpose && !a.kindWord && !a.form) return ''
  return `${bits.join(', ')} — noted.`
}
const BRAND_CASE = { lg: 'LG', hp: 'HP', msi: 'MSI', tcl: 'TCL', asus: 'ASUS', benq: 'BenQ' }
const brandName = (b) => BRAND_CASE[b] || b.replace(/(^|\s)([a-z])/g, (m, x, y) => x + y.toUpperCase())
const pretty = (m) => ({ boucle: 'bouclé', oled: 'OLED', qled: 'QLED', ips: 'IPS', 'mini led': 'Mini-LED' }[m] || m)
const cap = (s) => s.replace(/^./, (x) => x.toUpperCase())

// ------------------------------------------------------------------ choosing

const PURPOSE_SCORE = {
  gaming: /gaming|odyssey|oled|\brog\b|rtx|120hz|144hz|playstation|xbox|switch|console|qd|mini.?led|headset|ergonomic|racing|curved|ultrawide/,
  office: /usb-c|ips|4k|qhd|thinkpad|xps|office|productivity|ergonomic|mesh|task|executive|standing|adjustable|ultralight|macbook air|mac mini|imac/,
  creative: /4k|oled|\bpro\b|studio|imac|macbook pro|creator|workstation|colour|color/,
  study: /\bair\b|everyday|value|chromebook|ipad|tablet|compact|kids|family|switch|fhd|mac mini/,
  movies: /oled|mini.?led|qled|bravia|atmos|soundbar|projector|home theater|cinema/,
  music: /turntable|bookshelf|speakers|homepod|sonos|vinyl|hi-?fi/,
  smart: /smart|echo|nest|homepod|alexa|google/,
  lounging: /cloud|deep|plush|modular|sectional|recliner|lounge|boucle|bouclé|velvet/,
  hosting: /sectional|modular|dining|extendable|bench/,
  reading: /lounge|club|wingback|reading|floor lamp|arc|bookcase|armchair/,
  dining: /dining|counter|bistro|stool/,
  sleep: /upholstered|platform|canopy|headboard/,
}

const ADVICE = {
  monitor: {
    gaming: 'For gaming, smoothness matters more than anything: look for a high refresh rate (144 Hz or more) and a fast response time. At 27 inches, 1440p is the sweet spot between sharpness and frame rate; an OLED panel gives you near-instant response and true blacks.',
    office: 'For office work, sharp text and comfort win: a 27-inch 4K or 1440p IPS panel keeps spreadsheets crisp, a stand that adjusts in height saves your neck, and USB-C lets one cable charge your laptop and carry the picture.',
    creative: 'For photo and video work, colour you can trust comes first: an IPS or OLED panel with wide colour coverage, 4K resolution for detail, and a matte finish so reflections never mislead you.',
    study: 'For everyday use and school, a 24- to 27-inch IPS screen with good viewing angles is all you need — comfortable for hours, easy on the eyes and the budget.',
  },
  computer: {
    gaming: 'For gaming, the graphics card does the heavy lifting: an RTX-class GPU, at least 16 GB of memory and a fast SSD. A desktop tower runs cooler and is easy to upgrade; a gaming laptop trades some power for portability.',
    office: 'For professional work — email, documents, calls, spreadsheets — you want a light, reliable machine with a great keyboard, all-day battery and a sharp screen. 16 GB of memory keeps many tabs and apps smooth.',
    creative: 'For photo, video and design, put the money into the processor, 16–32 GB of memory and a colour-accurate screen. Apple’s Pro and Studio machines and creator workstations are made for exactly this.',
    study: 'For school and everyday browsing, a light laptop with a long battery is ideal — nothing heavier is needed, and it will last years.',
  },
  tv: {
    movies: 'For films, contrast is everything: OLED gives perfect blacks for dark rooms, while Mini-LED is brighter for sunny rooms. Pair it with a soundbar — TV speakers never do a film justice.',
    gaming: 'For gaming, look for 120 Hz, HDMI 2.1 and low input lag; OLED and good Mini-LED sets are the favourites of console players.',
    study: 'For everyday viewing in a bright room, a bright QLED or Mini-LED set with a good smart platform is the easy, reliable choice.',
  },
  console: {
    gaming: 'For a serious gamer, the most powerful current console gives the best graphics and the largest library; pair it with a 120 Hz TV to feel the difference.',
    study: 'For the whole family, a console with local multiplayer and kid-friendly games is the joy of the living room — handheld play is a bonus on trips.',
  },
  sound: {
    movies: 'For films, a Dolby Atmos soundbar (with a subwoofer if the room is large) adds height and rumble that TV speakers cannot.',
    music: 'For music, a pair of powered bookshelf speakers or a turntable setup gives warmth and a real stereo image no single speaker matches.',
    smart: 'For a smart home, a speaker with a good voice assistant and multi-room play lets every room share the same music.',
    gaming: 'For gaming, a comfortable headset with clear chat, or an Atmos soundbar for the living room, both pull you into the game.',
  },
  chair: {
    office: 'For long days at a desk, posture comes first: adjustable lumbar support, seat depth and armrests, and a breathable mesh back. Your feet should rest flat and your elbows at the desk’s height.',
    gaming: 'For gaming, comfort over long sessions matters most — good lumbar support, adjustable arms and a recline for breaks. Many players are happier in an ergonomic office chair than a racing-style seat.',
    reading: 'For reading, choose depth and a high back: a lounge or wingback chair with a footrest invites hours with a book.',
    dining: 'For dining, upright comfort and a seat height that fits your table (about 30 cm below the tabletop) matter most.',
    lounging: 'For lounging, a deep seat, soft upholstery and a gentle recline turn a corner into your favourite place.',
  },
  desk: {
    office: 'For working from home, a sit-stand desk is worth it — changing position through the day keeps your back and focus fresh. Leave at least 70 cm of depth for a monitor at arm’s length.',
    gaming: 'For a gaming setup, width and depth come first (room for a large monitor, keyboard and mouse), plus cable management to keep it clean.',
    study: 'For studying, a calm, compact writing desk with good light and a drawer keeps the space clear and focused.',
  },
  sofa: {
    lounging: 'For lounging and movie nights, a deep seat and soft, durable cushions matter most; a modular or chaise sofa lets you stretch out.',
    hosting: 'For hosting, seating count and firmness matter: a sectional or a sofa with an extra chair keeps conversation together.',
    reading: 'For reading, a sofa with a supportive back and wide arms you can lean on works best, with a lamp close by.',
  },
  lighting: {
    reading: 'For reading, a floor or arc lamp with a warm, directed light over your shoulder is ideal — about 2700 K and dimmable.',
    office: 'For a desk, an adjustable task lamp with even, glare-free light protects your eyes on long evenings.',
    lounging: 'For a living room glow, layer light: a floor lamp and a table lamp at different heights, warm white, on dimmers.',
    sleep: 'For a bedroom, warm, low bedside light (2700 K or warmer) helps you wind down; matching pairs look most serene.',
  },
}

/** The maker: a brand named at the start of the product name wins over the brand field (some rows share one). */
function brandOf(p) {
  for (const b of BRANDS) if (p.n.startsWith(` ${b} `)) return b
  return (p.brand || '').toLowerCase()
}

// what members call a piece → the words its listings use ("wall art" is sold as canvas / prints / paintings) (owner, Dec 25 2026)
const NAME_ALT = {
  art: ['wall art', 'canvas', 'painting', 'print', 'poster', 'artwork'], painting: ['painting', 'canvas', 'wall art', 'artwork'], artwork: ['wall art', 'canvas', 'painting', 'artwork'],
  poster: ['poster', 'print'], cushion: ['cushion', 'pillow'], pillow: ['pillow', 'cushion'], wardrobe: ['wardrobe', 'armoire', 'almirah', 'cupboard'],
  almirah: ['almirah', 'wardrobe', 'armoire', 'cupboard'], cupboard: ['cupboard', 'wardrobe', 'armoire', 'almirah'], curtain: ['curtain', 'drape'], drape: ['drape', 'curtain'],
  plant: ['plant', 'tree', 'fig', 'monstera', 'palm', 'fern', 'succulent', 'cactus'], flower: ['flower', 'orchid', 'peony', 'rose', 'bouquet', 'bloom'], planter: ['planter', 'pot'],
  frame: ['frame'], photo: ['photo', 'picture'], throw: ['throw', 'blanket'], blanket: ['blanket', 'throw'], bedsheet: ['bedsheet', 'bed sheet', 'bedding', 'duvet', 'comforter'],
}
const NAME_SHORT = new Set(['art'])
// a piece found by name is something for the home: never clothes, shoes, seeds, a car part or a bathroom scale, unless asked
const NOT_HOME = /\b(women'?s?|men'?s?|girls?|boys?|shoes?|sneakers?|sandals?|slippers?|heels|wedges?|boots?|beanies?|caps?|shirts?|t-shirts?|tops?|pants?|trousers|jeans|leggings|dress(es)?|kurtas?|sarees?|wallets?|purses?|handbags?|jackets?|socks|gloves?|mittens?|scarf|scarves|bras?|earrings|necklaces?|keychains?|phone cases?|seeds?|soil|fertili[sz]ers?|raised (garden )?beds?|blind spot|rear ?view|car|bike|motorcycle|makeup|cosmetic|bathroom scale|weighing|ebook|kindle edition|course|guide|protein|powder|supplements?|capsules?|tablets?|tea|coffee beans|snacks?|masala|sauce|spices?|shampoo|lotion|cream|serum|soap)\b/
// a part or gadget that names the piece ("Wardrobe Sensor", "Desk Essentials Stapler", "Plant Stands") is not the piece, for every kind
const PART_OF = /\b(sensors?|gap seal|seal strips?|staplers?|applicators?|paint pens?|exercisers?|elliptical|pedal|treadmill|plant stands?|greenhouse|pruning|shears|door stoppers?|hinges?|knobs?|handles? only|replacement)\b/
const notHomePiece = (p, words) => NOT_HOME.test(p.n) && !(words || []).some((w) => NOT_HOME.test(` ${w} `))
// the words a listing uses for the same thing: a "PS5" is sold as "PlayStation 5 … Console", a "fridge" as a "Refrigerator"
const SAME_THING = [['playstation', 'ps5'], ['fridge', 'refrigerator'], ['bookshelf', 'bookcase', 'book shelf'], ['tv stand', 'tv unit', 'tv cabinet', 'media unit', 'media console'], ['couch', 'sofa'], ['shelf', 'shelves', 'shelve'], ['television', 'tv'], ['carpet', 'rug'], ['soundbar', 'sound bar'], ['coffee maker', 'coffee machine']]
const sameThing = (word) => { const w = word.replace(/s$/, ''); return SAME_THING.find((g) => g.includes(w)) || NAME_ALT[w] || [w] }
const namesIt = (text, word) => sameThing(word).some((w) => text.includes(w))
// …and that listing IS it, not a lock, a light or a cleaner for it
const isNamed = (p, word) => namesIt(p.head, word) && isWhat(p.head, [...sameThing(word).flatMap(wordsOf), ...(/playstation|ps5|xbox|nintendo|switch|steam/.test(word) ? ['console'] : [])], ` ${sameThing(word).join(' ')} `)

function matchByName(catalogue, words) {
  let ws = (words || []).filter((w) => w.length > 3 || NAME_SHORT.has(w))
  // the piece is a noun, never the size or the way it hangs ("mandir WALL MOUNTED" brought wall-mounted nightstands)
  if (ws.some((w) => !NOT_NOUN.has(w))) { const nouns = ws.filter((w) => !NOT_NOUN.has(w)); ws = [...ws.filter((w) => NOT_NOUN.has(w)), ...nouns] }
  if (!ws.length) return []
  // "wall art": the main noun (the last word) decides; "wall" alone would bring wall clocks, wall cabinets and wall-hugger recliners
  const alt = (w) => NAME_ALT[w] || NAME_ALT[sing(w)] || (sing(w) !== w ? [w, sing(w)] : [w])
  // whole words in what the listing IS (its head): "desk" ≠ desktop, "bean" ≠ beanie, "canvas" in "canvas sneakers" is not art
  const hit = (p, w) => alt(w).some((a) => new RegExp(`(^|[^a-z])${a.replace(/[^a-z ]/g, '')}(e?s)?([^a-z]|$)`).test(p.head || p.n))
  const all = catalogue.filter((p) => ws.every((w) => hit(p, w)))
  // what the piece IS comes first: "cushion" pillows before a papasan chair "with charcoal cushion"
  const mainHit = (p) => { const hd = ` ${p.n.split(/\s(?:—|-|–|\(|with|in|on|for)\s/)[0]} `; return alt(ws[ws.length - 1]).some((a) => hd.includes(a)) }
  if (all.length) { const lead = all.filter(mainHit); return lead.length ? lead : all }
  const main = ws[ws.length - 1]
  // "stand", "holder", "box" say nothing without the word before them ("plant stand" is not an egg chair with a stand)
  if (ws.length > 1 && WEAK_NOUN.has(sing(main))) return []
  const byMain = catalogue.filter((p) => hit(p, main))
  const isIt = (p, w) => { const hw = wordsOf((p.head || headOf(p.n)).replace(/\(.*$/, '')).filter((x) => !TRAIL.has(x) && !/\d/.test(x)); return alt(w).flatMap(wordsOf).includes(hw[hw.length - 1]) }
  if (ws.length < 2 || byMain.some((p) => isIt(p, main))) return byMain
  // else an earlier word, only when it is what the listing IS ("vase peacock" → vases, never a peacock chair)
  for (const w of ws.slice(0, -1).reverse()) {
    if (NOT_NOUN.has(w)) continue
    const named = catalogue.filter((p) => hit(p, w) && isIt(p, w))
    if (named.length) return named
  }
  return byMain
}
const WEAK_NOUN = new Set(['stand', 'holder', 'box', 'rack', 'case', 'kit', 'unit', 'statue', 'machine', 'maker'])
// words that describe the piece asked for, never what it IS ("blackout curtains 7 FEET", "air conditioner 1.5 TON", "wall mirror ROUND")
const NOT_NOUN = new Set(['feet', 'foot', 'ton', 'tons', 'litre', 'litres', 'liter', 'liters', 'star', 'round', 'square', 'oval', 'rectangular', 'narrow', 'wide', 'tall', 'long', 'short', 'slim', 'modern', 'vintage', 'antique', 'electric', 'automatic', 'wireless', 'cordless', 'portable', 'smart', 'quiet', 'silent', 'adjustable', 'minimal', 'minimalist', 'bright', 'dark', 'soft', 'warm', 'cool', 'indoor', 'outdoor', 'door', 'window', 'wall',
  'set', 'sets', 'pair', 'pack', 'size', 'sized', 'xxl', 'xxxl', 'queen', 'king', 'single', 'double', 'triple', 'twin', 'big', 'large', 'small', 'medium', 'mounted', 'floating', 'foldable', 'folding', 'orthopedic', 'orthopaedic', 'ergonomic', 'washable', 'waterproof', 'quality', 'branded', 'original', 'trending', 'stylish', 'beautiful', 'decorative', 'full'])
/**
 * Amazon listings that ARE the piece asked for by name (owner rule: every pick really that kind of piece): the piece's noun is what
 * the listing is, never a part, a cleaner, a food or a hose for it, and "air conditioner" is not a hair conditioner. Listings with
 * every word asked come first; when none has them all, those that share the noun and the word before it.
 */
const NOT_THE_PIECE_FOR = ['car', 'bike', 'motorcycle', 'truck', 'dog', 'cat', 'pet', 'toy', 'miniature', 'dollhouse']
// same noun, another product: a star light or a hologram fan is not a film projector, a label or 3D printer is not the home printer,
// an air bed is not a mattress — unless that is what they asked for (audit, Dec 29 2026)
const LOOKALIKE = {
  projector: /\b(galaxy|hologram|star|starry|night light|alarm|light box(es)?|screens?|slides?)\b/,
  machine: /\b(needles?|thread|bobbins?|covers?|oil|pedal|feet|stand)\b/,
  heater: /\b(water|geyser|instant|thermostat|car|aquarium)\b/,
  mouse: /\b(keyboards?|pads?|combo|trap|cat|toy)\b/,
  bulb: /\b(camera|lens|cctv|spy|\d ?mp)\b/,
  printer: /\b(3d|label|thermal|receipt|sticker|heatbed|filament)\b/,
  mattress: /\b(protectors?|toppers?|covers?|air|inflatable|sleeping pad|crib|pet)\b/,
  wardrobe: /\b(doll|miniature|sensors?|hangers?|seal|shirt|portable|collapsible)\b/,
}
const lookalike = (p, noun, words) => {
  const m = LOOKALIKE[noun]?.exec(p.n)
  return Boolean(m) && !(words || []).some((w) => sing(w) === sing(m[1]))
}
function shelfByName(shelf, words, brands = []) {
  const ws = (words || []).filter((w) => w.length > 2 && !brands.some((b) => b.split(' ').includes(w))).map(sing)
  const named = ws.filter((w) => !NOT_NOUN.has(w))
  const noun = named[named.length - 1]
  if (!noun) return []
  const nouns = noun === 'vacuum' ? [noun, 'cleaner'] : [noun]
  const is = shelf.filter((p) => { const hw = wordsOf(p.head); return hw.includes(noun) && !lookalike(p, noun, ws) && !NOT_THE_PIECE_FOR.some((w) => wordIn(p.n, w) && !ws.includes(w)) && isWhat(p.head, nouns, ` ${ws.join(' ')} `) })
  const has = (p, list) => { const w = new Set(wordsOf(p.n)); return list.every((x) => w.has(x)) }
  const all = is.filter((p) => has(p, ws))
  if (all.length) return all
  return named.length > 1 ? is.filter((p) => has(p, named.slice(-2))) : is
}

// ------------------------------------------------------------------ the Amazon shelf (owner, Dec 11)
// Every live product the monthly Google research found on amazon.in (site: /api/louis/shelf; preview: a build-time copy).
// No prices exist for these (we may not read Amazon's), so the member's budget sets a TIER from what pieces of that kind
// cost in the Étude collection, and Louis never claims a price: Amazon shows today's price.

const GROUP = { monitor: 'elec', computer: 'elec', tv: 'elec', console: 'elec', sound: 'elec', chair: 'furn', desk: 'furn', sofa: 'furn', bed: 'furn', table: 'furn', storage: 'furn', rug: 'furn', lighting: 'light', kitchen: 'kitchen' }
// the main part of a listing's name: what it IS comes before "for / compatible with / fits / with" ("Mount for TV" is a mount)
const headOf = (n) => ` ${n.split(/\s(?:for|compatible|compatibility|fits|fit|works with|with|w\/|replacement|designed for|including|includes|\+)\s|\s[-–—|]\s|,/)[0].trim()} `
// listings that name the kind but are something else, unless the member asked for exactly that
const NOT_PIECE = {
  // a desk calculator, or a theme picture "for computer desks", is not a desk
  desk: /\b(calculators?|theme|scene|fusion of colou?r|wallpapers?|staplers?|fans?|phones?|bells?|flags?|name ?plates?)\b/,
  // a laptop's bag, keyboard, guide book or screen guard is not the computer
  computer: /\b(humidifiers?|purifiers?|vacuums?|fans?|lamps?|organi[sz]ers?|bags?|totes?|backpacks?|sleeves?|keyboards?|guide|book|made simple|manual|protectors?|skins?|stickers?|decals?|stands?|cooling|cooler|chargers?|adapters?|mouse|mice|cases?|covers?|batter(y|ies)|ram only|hinge|screen replacement|lcd panel|noise|clocks?|calendars?)\b/,
  // "coffee" in a frother's or a jar's name is not a coffee TABLE
  table: /\b(frothers?|jars?|mugs?|cups?|makers?|machines?|beans|powder|grinders?|kettles?|book|books|runners?|cloth|cover|covers|mats?|lamps?|clocks?|fans?|tennis|pool|foosball|game)\b/,
  // a microwave's popcorn, bowl, cover or stand is not the appliance
  kitchen: /\b(magnets?|wisdom|stickers?|pans?|lids?|steamers?|popcorn|bowls?|containers?|plates?|cups?|mugs?|mitts?|gloves?|splatter|racks?|stands?|cookbook|recipe|safe|covers?|liners?|cleaner|cleaning|descal\w*|filters?|capsules?|pods?|beans|ground coffee|coffee powder|jars?|toy|kids)\b/,
  tv: /projector|streaming|videos on|watch .* on fire|\bapp\b|remote|\bstick\b|antenna|soundbar|frame tv kit/,
  monitor: /\btv\b|television|projector|blood|pressure|baby|heart rate|glucose/,
  rug: /table runner|placemat|decoration|tablecloth|mouse pad|yoga|bath mat/,
  // a lamp is a lamp: not a necklace "pendant", a cooker's "indicator light", a seasonal pumpkin, a torch or a fairy string
  lighting: /\b(fridge|refrigerator|humidifiers?|diffusers?|speakers?|fans?|lamp ?shades?|necklaces?|earrings?|jewell?e?ry|chains?|cookers?|indicator|pumpkin|halloween|christmas|diwali|festive|seasonal|torch|flashlights?|head ?lamps?|headlights?|bike|car|cycle|fairy|string lights?|strip lights?|rope lights?|bulbs?|tube ?lights?|batten|emergency|mosquito|insect|lava|toy|kids?|projectors?|light boxe?s?|disco|stage|guitar|strings?|ring light|selfie|camera|aquarium|grow light|solar garden|lightweight|light (blue|grey|gray|green|pink|brown|yellow|purple|orange|red|beige|weight)|jackets?|guards?|shoes?|shirts?|t-shirts?|dress|kurtas?|bags?|bottles?|glasses|spectacles|blocking|sunglasses|therapy|signal|traffic)\b|^(?!.*\b(lamps?|lights?|lighting|chandeliers?|sconces?|lanterns?|luminaires?)\b)/,
  // things for a bed ("Under Bed Storage Box", bed sheets, a bedside lamp) are not a bed
  bed: /\b(under ?-?bed|bed ?sheets?|bedsheets?|bedspreads?|bed ?skirts?|bed ?bugs?|bed ?rails?|bedside|bed ?warmers?|warmers?|garden beds?|raised|flower beds?|containers?|storage (box|boxes|bags?|bins?|organi[sz]ers?)|organi[sz]ers?|pillows?|protectors?|toppers?|comforters?|duvets?|blankets?|trays?|tents?|canopy nets?|mosquito|heated|electric|wedge|sofa|sofas|futon|cum)\b/,
  console: /\bfor (xbox|playstation|ps[45]|nintendo|switch)\b|\b(car|seat|organi[sz]ers?|storage|armrest|stands?|skins?|stickers?|cooling|fans?|charging|chargers?|docks?|cases?|covers?|bags?)\b|\bgames?\b|amiibo|gift card|membership|subscription|\bcontroller|headset/,
  // "storage" in a bag's or a gadget's name ("golf bag with storage pockets", "128GB storage") is not furniture
  storage: /\b(bag|bags|backpack|pouch|pockets?|suitcase|luggage|wallet|purse|car|bike|phone|tablet|laptop|\d+ ?gb|\d+ ?tb|ssd|hdd|cloud|vacuum|kitchen container|containers?|jars?|lunch|refrigerators?|fridge|inverter|battery|lights?|lamps?)\b/,
}
// what the WHOLE title says it is, after a "|" or "for" ("Laptop | Tote Bag for Work", "… Stand for Xbox Series X")
const NOT_IN_TITLE = {
  rug: /\b\d+ ?x ?(50|100) (feet|ft)\b/, // a hall-length roll of floor matting is not a rug
  computer: /\b(tote|laptop bags?|bag for|sleeves?|backpacks?|anti.?glare|privacy (screen|filter)|screen protectors?|skins?|keyboard covers?|guide|book|portable monitor|laptop monitor)\b/,
  console: /\bfor (the )?(xbox|playstation|ps[45]|nintendo|switch)\b|\b(stand|skin|sticker|cooling fan|charging (station|dock)|carrying case)\b/,
  kitchen: /\b(microwave (safe|popcorn|bowls?|pans?|steamer|cover|plate)|grill(ing)? pans?|rice cooker steamer|for microwave)\b/,
  tv: /\b(wall mount|tv mount|remote|antenna|stand for|cover for|screen guard|protector)\b/,
  monitor: /\b(monitor arm|monitor stand|monitor mount|riser|privacy filter|screen protector)\b/,
}
const UNLESS_ASKED = {
  table: ['outdoor', 'patio', 'garden', 'balcony', 'kids', 'toddler'],
  lighting: ['outdoor', 'patio', 'garden', 'solar', 'kids', 'camping', 'night light', 'ceiling fan', 'fan', 'rechargeable', 'emergency'],
  monitor: ['portable', 'travel'],
  bed: ['murphy', 'bunk', 'loft', 'daybed', 'trundle', 'sofa bed', 'futon', 'headboard only', 'kids', 'toddler', 'dog', 'cat', 'pet', 'hamster', 'puppy', 'kitten', 'mattress', 'headboard', 'headboards'],
  sofa: ['sleeper', 'futon', 'sofa bed', 'pull out', 'convertible', 'kids', 'toddler', 'dog', 'cat', 'pet', 'outdoor', 'patio', 'garden', 'balcony'],
  chair: ['camping', 'folding', 'foldable', 'beach', 'kids', 'toddler', 'dog', 'cat', 'pet', 'outdoor', 'patio', 'garden', 'balcony'],
  desk: ['kids', 'toddler'],
  computer: ['kids', 'refurbished', 'renewed'],
  tv: ['refurbished', 'renewed'],
  rug: ['prayer', 'janamaz', 'masjid', 'namaz', 'outdoor', 'patio', 'doormat', 'door mat', 'runner', 'bath', 'kids', 'nursery', 'kitchen'],
}
const ACCESSORY = {
  elec: /\b(shell|keyboard cover|screen protector|kvm|switch(?!\s*(2|oled|lite|console))|switcher|splitter|mount|mounts|arm|arms|riser|stand|stands|bracket|cable|cables|adapter|hub|docking|dock|mat|pad|pads|case|cases|cover|covers|sleeve|skin|skins|sticker|decal|protector|filter|cleaner|cleaning|remote|charger|charging|battery|batteries|grip|grips|light ?bar|backlight|backlights|led strip|bag|backpack|strap|parts?|stick|antenna|box|receiver|extender|cart|shelf|holder|hook|game|games|controller|controllers|headset stand|ear ?pads|tips)\b/,
  furn: /\b(remover|stain|broom|brush|squeegee|deodorizer|tape|cleaner|cleaning|vacuum|shampoo|gripper|underlay|cover|covers|slipcover|slipcovers|protector|topper|sheet|sheets|pad|pads|cushions?|shade|shades|leg|legs|caster|casters|glides?|hardware|kit|bulb|bulbs|cord|skirt|risers?|pillows?|throw|blanket|organizer|tray|caddy|mat|anchors?|straps?|lock|locks|handles?|knobs?|decal|stickers?|toy|toys|dollhouse|miniature)\b/,
  light: /\b(bulb|bulbs|shade|shades|cord|switch|dimmer|timer|plug|remote|replacement|parts?|kit|hardware)\b/,
  kitchen: /\b(filter|filters|descal\w*|cleaner|cleaning|pods?|capsules?|replacement|parts?|cover|covers|mat|mats|stand|storage|cookbook|recipe|liners?|paper|accessor\w*|attachments?|blade|blades|gasket|seal)\b/,
}
// the very top models: never an answer to a budget that isn't a top one (a ₹60,000 laptop is not a ThinkPad X1)
const TOP_END = /\b(thinkpad x1|macbook pro|mac studio|m4 (pro|max)|alienware|razer blade|xps 1[67]|rtx ?(4080|4090|5080|5090)|zenbook duo)\b/
const PREMIUM = /\b(pro|max|ultra|oled|flagship|premium|luxury|signature|solid wood|walnut|marble|travertine|leather|4k|8k|rtx ?(4080|4090|5070|5080|5090)|i9|ryzen 9|m4 pro|m4 max|qd-oled|mini.?led|herman miller|steelcase|sonos|bose|bang|olufsen|breville|la marzocco|dyson|apple|sony|lg|samsung)\b/
const VALUE = /\b(budget|affordable|basic|value|essentials?|lite|entry|starter|compact|mini|small|kids?|student)\b/

const titleCase = (s) => s.replace(/(^|\s)([a-z])/g, (m, x, y) => x + y.toUpperCase())
/** The shelf as Louis's products: lower-case name for matching, a brand when the name starts with one, the tagged Amazon link. */
export function prepShelf(data) {
  if (!data?.items?.length) return []
  // hand-checked amazon.in listings for kinds the monthly research is missing (TVs, monitors…), never twice
  data = { ...data, items: data.items.filter((x) => !/#N\/A|\bERROR\b|Alexa Skills/i.test(x[0])) }
  const picked = new Set(HANDPICKED.items.map((x) => x[1])) // found by hand: their popularity number only orders them, it was never measured
  const have = new Set(data.items.map((x) => x[1]))
  data = { ...data, items: [...data.items, ...HANDPICKED.items.filter((x) => !have.has(x[1]))] }
  // owner, Dec 20 2026: "we want only amazon.in" — whatever the server sends, the link is always www.amazon.in
  const host = 'www.amazon.in'
  const tag = data.tag ? `?tag=${encodeURIComponent(data.tag)}` : ''
  const seenWord = new Map()
  for (const [t] of data.items) for (const w of new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z]+/))) if (w.length > 3) seenWord.set(w, (seenWord.get(w) || 0) + 1)
  for (const [w, n] of seenWord) if (n >= 3) VOCAB.add(w)
  return data.items.map(([title, asin, sub, trend]) => {
    const p = { id: `amz-${asin}`, asin, name: title, sub, trend: trend || 0, amazon: true, hand: picked.has(asin) && !have.has(asin), amazonAffiliateUrl: `https://${host}/dp/${asin}${tag}` }
    p.n = ` ${title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[“”]/g, '"').replace(/(\d+(?:\.\d+)?)\s*-?\s*(?:inch|inches|in\.?)(?=\W)/g, '$1"')} `
    p.head = headOf(p.n)
    const b = brandOf(p)
    p.brand = b ? brandName(b) : ''
    return p
  })
}

/** Is this Amazon listing really that kind of piece (not a mount, cover or game for it)? */
function shelfIs(p, k) {
  if (k.id === 'piece') return true
  if (/\blego\b|building blocks|dollhouse/.test(p.n)) return false // a light kit for a Lego set is not a lamp
  const head = { ...p, n: p.head, cat3d: null }
  if (!k.is(head)) return false
  if (NOT_PIECE[k.id]?.test(p.head)) return false
  if (NOT_IN_TITLE[k.id]?.test(p.n)) return false
  // "desktop" alone is only where a thing stands: a desktop belt sander or noise machine is no computer
  if (k.id === 'computer' && /desktop/.test(p.head) && !/computer|\bpc\b|\bcpu\b|\bmac\b|imac|tower|all.in.one|workstation|optiplex|thinkcentre/.test(p.n)) return false
  const acc = ACCESSORY[GROUP[k.id]]
  if (acc && acc.test(p.head)) {
    // the accessory word is part of the piece's own kind ("standing desk", "tv stand" for storage, "switch 2" console)
    const okWord = k.id === 'desk' ? /standing|stand up|sit.?stand/ : k.id === 'storage' ? /tv stand|stand/ : k.id === 'console' ? /nintendo switch/ : k.id === 'lighting' ? /floor lamp|table lamp/ : null
    if (!okWord || !okWord.test(p.head) || /cover|mount|bracket|protector|case/.test(p.head)) return false
  }
  return true
}

/** The tier the member's budget points to, from what this kind of piece costs in the Étude collection. */
function tierFor(k, budget, studio) {
  if (budget == null || budget === Infinity) return null
  const prices = studio.filter((p) => k.is(p) && p.price > 0).map((p) => p.price).sort((x, y) => x - y)
  if (prices.length < 3) return null
  const mid = prices[Math.floor(prices.length / 2)]
  return budget < mid * 0.6 ? 'value' : budget > mid * 1.6 ? 'premium' : 'mid'
}

// the 3D kinds that really draw each piece: a TV is placed as a TV (and replaces the room's TV), never as the wooden unit under it,
// a dining table never as a bistro chair — whatever the budget left in the collection (Dec 24 2026)
const SHAPE_OF = { tv: ['tv'], bed: ['bed'], sofa: ['sofa'], desk: ['desk'], rug: ['rug'], table: ['table', 'sidetable'], chair: ['chair', 'recliner'] }
/** Picks within the member's budget, scored for what they said; honest note when nothing fits. */
export function recommend(c, k, catalogue) {
  const a = c.a
  const budget = a.budget == null ? Infinity : a.budget
  const shelf = catalogue.shelf || []
  const exclude = new Set(c.exclude || [])
  const words = c.nameWords || a.words
  // ---- the Étude collection (priced: kept within the budget, can be placed in 3D)
  const own = k.id === 'piece' && c.own ? OWN_PIECES.find((o) => o.id === c.own) : null
  let pool = own ? catalogue.filter((p) => isOwn(p, own)) : k.id === 'piece' ? matchByName(catalogue, words) : catalogue.filter((p) => k.is(p))
  pool = pool.filter((p) => !exclude.has(p.id))
  // they named the exact thing ("soundbar", "recliner", "playstation"): stay with it when the catalogue has enough
  if (a.kindWord) {
    const named = pool.filter((p) => namesIt(p.n, a.kindWord))
    // a microwave is never answered with an air fryer: when all of them cost more, Louis says so and shows the nearest one
    if (named.length) pool = named
  }
  // same name sold in several style editions: keep one of each
  const seen = new Set()
  pool = pool.filter((p) => !seen.has(p.n) && seen.add(p.n))
  const byForm = (list) => {
    if (a.form && k.id === 'computer') list = list.filter((p) => (a.form === 'laptop' ? /laptop|macbook|notebook|thinkpad|xps|chromebook/.test(p.n) : !/laptop|macbook|notebook|chromebook/.test(p.n)))
    if (a.form && k.id === 'table') list = list.filter((p) => (a.form === 'coffee' ? /coffee/.test(p.n) : a.form === 'dining' ? /dining|bistro|kitchen table/.test(p.n) : /side|nightstand|bedside|end table|accent table/.test(p.n)))
    if (a.form === 'standing' && k.id === 'desk') { const st = list.filter((p) => /standing|sit.?stand|height adjustable/.test(p.n)); if (st.length) list = st }
    return list
  }
  pool = byForm(pool)
  const ecoBoost = (p) => {
    if (!c.eco) return 0
    const m = ecoMatchFor({ name: p.name || p.n })
    return m ? (m.level === 'strong' ? 4 : 2) : 0
  }
  const score = (p) => scoreFor(p, a, k, budget) + ecoBoost(p)
  const fits = pool.filter((p) => (p.price || 0) <= budget)
  const ranked = fits.sort((x, y) => score(y) - score(x))
  const studio = ranked.slice(0, 3).map((p) => ({ ...p }))

  // ---- Amazon: every product the monthly Google research found, strictly that kind of piece
  let amz = (own ? shelf.filter((p) => isOwn(p, own)) : k.id === 'piece' ? (NAME_ALT[(words || []).at(-1)] ? matchByName(shelf, words).filter((p) => !lookalike(p, sing(words.at(-1)), words)) : shelfByName(shelf, words, a.brands)).filter((p) => !notHomePiece(p, words)) : shelf.filter((p) => shelfIs(p, k)))
    .filter((p) => !exclude.has(p.id) && !(!own && PART_OF.test(p.n) && !(words || []).some((w) => PART_OF.test(` ${w} `))))
  let shelfShort = null
  if (a.kindWord) {
    const named = amz.filter((p) => isNamed(p, a.kindWord))
    if (named.length) amz = named
    // the research has (almost) none of exactly that ("soundbar", "playstation") but the collection does: be honest, show the collection
    else if (catalogue.some((p) => k.is(p) && namesIt(p.n, a.kindWord))) { amz = []; shelfShort = a.kindWord }
  }
  if (a.lampAt) {
    const at = (p) => LAMP_PLACES.filter(([, re]) => re.test(p.n)).map((x) => x[0])
    const keep = (list) => { const own = list.filter((p) => at(p).includes(a.lampAt)); return own.length ? own : list.filter((p) => !at(p).length) }
    amz = keep(amz)
    const st = keep(ranked)
    if (st.length) studio.splice(0, studio.length, ...st.slice(0, 3).map((p) => ({ ...p })))
  }
  if (a.size && (k.id === 'tv' || k.id === 'monitor') && amz.length) {
    const near = amz.filter((p) => { const m = p.n.match(/(\d{2,3})"/); return m && Math.abs(Number(m[1]) - Number(a.size)) <= (k.id === 'tv' ? 5 : 3) })
    if (near.length) amz = near
    else if (catalogue.some((p) => k.is(p) && p.n.includes(`${a.size}"`))) { amz = []; shelfShort = `${a.size}-inch ${k.label}` }
  }
  if (a.brands?.length) {
    const own = amz.filter((p) => a.brands.includes(brandOf(p)))
    if (own.length) amz = own
    else if (studio.some((p) => a.brands.includes(brandOf(p)))) { amz = []; shelfShort = `${and(a.brands.map(brandName))} ${a.kindWord ? nounOf(a.kindWord) : k.label}` }
  }
  amz = byForm(amz)
  if (a.version?.length) { const own = amz.filter((p) => a.version.some((w) => wordIn(p.n, w))); if (own.length) amz = own }
  const tier = tierFor(k, a.cheap ? Math.min(budget, 1) : budget, catalogue)
  const amzScored = amz.map((p) => ({ p, s: scoreFor(p, a, k, budget, tier) + ecoBoost(p) })).sort((x, y) => y.s - x.s)
  // only pieces nearly as right as the best one (a 5x8 outdoor rug is not an answer to "8x10 for the living room")
  const amzRanked = amzScored.filter((x) => x.s >= amzScored[0].s - 4).map((x) => x.p)
  const studioSame = a.kindWord && !studio.some((p) => namesIt(p.n || ` ${p.name.toLowerCase()} `, a.kindWord)) ? [] : studio
  const candidates = amzRanked.slice(0, 6).map((p) => ({ ...p }))

  let picks = candidates.slice(0, 3)
  let alsoStudio = studioSame
  // a spec they asked for (curved, 4K, OLED…) that no Amazon pick has but the Étude collection does: show the collection, say so
  const specs = detailsOf(k).map((d) => detailOpt(k, d.key, a[d.key])).filter((o) => o && o[3])
  const specOk = (p) => specs.every((o) => o[3].test(p.n))
  if (specs.length && picks.length && !picks.some(specOk) && studio.some(specOk)) {
    shelfShort = `${and(specs.map((o) => o[5] || o[1]))} ${k.label}`
    picks = [...studio.filter(specOk), ...studio.filter((p) => !specOk(p))].slice(0, 3)
    alsoStudio = []
  }
  if (!picks.length) {
    picks = studio
    alsoStudio = []
  }
  const adviceSrc = ADVICE[k.id]
  const advice = (adviceSrc && (adviceSrc[a.purpose] || Object.values(adviceSrc)[0])) || null
  const heard = heardLine(c, k)
  let note = null
  if (!picks.length) {
    const closest = pool.sort((x, y) => (x.price || 0) - (y.price || 0))[0]
    if (closest) {
      note = `Nothing matches all of that within your budget yet. The nearest is the ${closest.name}, a little above it.`
      picks.push({ ...closest, over: true })
    } else if (exclude.size) note = "Those were all the good ones I have of that kind this month. Tell me a colour, a material or a budget and I will look again — or try The Edit for the full shop."
    else note = `I couldn't find that kind of piece in this month's research. Tell me a little more and I will look again — or try The Edit for the full shop.`
  }
  if (shelfShort && picks.length && !picks[0].amazon) note = `${exclude.size ? `That was every good ${shelfShort} in this month's Amazon research` : `This month's Amazon research doesn't have ${NO_ARTICLE.test(shelfShort.split(' ').at(-1)) ? '' : 'a '}good ${shelfShort} yet`}, so these are from the Étude collection — you can place them in your room.`
  if (a.brands?.length && picks.length && picks[0].amazon && !a.brands.includes(brandOf(picks[0]))) {
    note = `${and(a.brands.map(brandName))} isn't in this month's Amazon research yet, so these are the closest matches.`
  }
  for (const p of [...candidates, ...picks, ...alsoStudio]) {
    p.why = reasonFor(p, a, k)
    const m = ecoMatchFor({ name: p.name || p.n })
    if (m) {
      p.eco = { slug: m.slug, label: m.label, level: m.level }
      if (c.eco) p.why = `${m.label} — ${m.level === 'strong' ? 'a natural material' : 'partly natural'}. ${p.why}`
    }
  }
  if (!note && picks.length && !picks[0].over) {
    const missing = detailsOf(k).map((d) => detailOpt(k, d.key, a[d.key])).filter((o) => o && o[3] && !picks.some((p) => o[3].test(p.n)))
    if (missing.length) note = `None of this month's listings that fit the rest say ${and(missing.map((o) => o[5] || o[1]))} in their name, so these are the closest — check the listing's details on Amazon.in.`
  }
  // a size, count or shape they gave that none of the picks names is said, never passed over ("9 feet" curtains, a "3 door" wardrobe, "round")
  if (!note && picks.length && !picks[0].over) {
    const off = []
    if (a.feet && !picks.some((p) => feetOf(p) === a.feet)) off.push(`${a.feet} feet`)
    for (const x of a.counts || []) if (!picks.some((p) => hasCount(p, x))) off.push(`${x.n} ${x.unit}`)
    for (const w of ['round', 'square', 'oval', 'foldable', 'folding', 'washable', 'orthopedic', 'floating', 'waterproof', 'sliding']) if ((a.words || []).includes(w) && !picks.some((p) => p.n.includes(w.replace(/(able|ing)$/, '')))) off.push(w)
    for (const x of a.without || []) if (picks.some((p) => x.re.test(p.n))) off.push(`no ${x.w}`)
    for (const w of a.version || []) if (!picks.some((p) => wordIn(p.n, w))) off.push(w)
    if (off.length) note = `None of these say ${and(off.map((w) => `“${w}”`))} in their name, so these are the closest — check the sizes and details on Amazon.in before you buy.`
  }
  if (c.eco && picks.length && !note) {
    const n = picks.filter((p) => p.eco).length
    note = n
      ? `${n} of these ${n === 1 ? 'is' : 'are'} made of natural materials (read from the listing's name — check the listing).`
      : `I couldn't find a ${k.label || 'piece'} made of natural materials that fits what you asked, so these are the best matches. Tell me a material — jute, rattan, linen, wool, solid wood — and I'll look again.`
  }
  // an Amazon piece is placed in 3D with the closest Étude model of the same kind
  // a "piece" search (a vase, a mirror…) borrows the 3D shape of the closest studio piece by name, so every pick can be placed
  const ownShape = own?.shape && !pool.some((p) => p.cat3d) ? { ...(catalogue.find((p) => p.cat3d === 'cabinet') || {}), name: own.id, cat3d: own.shape[0], shape: undefined, size: own.shape[1], color: own.shape[2] } : null
  const tpl = ownShape ? ownShape : a.lampAt && studio[0]?.cat3d ? studio[0] : own ? ranked.find((p) => p.cat3d && !p.amazon) || null : k.id === 'piece'
    ? ranked.find((p) => p.cat3d && !p.amazon) || (c.nameWords?.length ? matchByName(catalogue, c.nameWords).find((p) => p.cat3d) : null) || null
    : [...ranked, ...byForm(catalogue.filter((p) => k.is(p))), ...catalogue.filter((p) => k.is(p))].find((p) => p.cat3d && (!SHAPE_OF[k.id] || SHAPE_OF[k.id].includes(p.cat3d))) || catalogue.find((p) => k.is(p) && p.cat3d)
  // a 65" TV stands in the room at 65", never at the size of whichever model came first
  const inchesOf = (n) => Number((String(n).match(/(\d{2,3})(?:\.\d+)?"/) || [])[1] || 0)
  const sameInches = (p) => {
    const want = (k.id === 'tv' || k.id === 'monitor') && inchesOf(p.n || p.name)
    if (!want) return null
    return catalogue.filter((x) => k.is(x) && x.cat3d && (!SHAPE_OF[k.id] || SHAPE_OF[k.id].includes(x.cat3d)) && inchesOf(x.n)).sort((x, y) => Math.abs(inchesOf(x.n) - want) - Math.abs(inchesOf(y.n) - want))[0] || null
  }
  if (tpl) for (const p of [...candidates, ...picks, ...alsoStudio]) if (p.amazon || !p.cat3d) p.template = sameInches(p) || tpl // every pick can be placed in 3D (owner, Dec 22 2026)
  const fromAmazon = picks.length && picks[0].amazon
  const lead = !picks.length || picks[0].over
    ? heard
    : fromAmazon
      ? `${heard ? `${heard} ` : ''}${picks.every((p) => p.hand) ? 'Here is what I would choose on Amazon.in.' : "Here is what I would choose from what's trending on Amazon right now."}${budget !== Infinity ? ' Amazon shows today’s price — I have leaned towards pieces in your range.' : ''}`
      : `${heard ? `${heard} ` : ''}Here is what I would choose${budget !== Infinity ? ', every one within your budget' : ''}.`
  return {
    picks,
    studio: alsoStudio,
    candidates,
    advice,
    note,
    text: [lead, advice].filter(Boolean).join(' '),
    follow: [
      { key: '_more', id: 'cheaper', label: 'Something less expensive' },
      { key: '_more', id: 'other', label: 'Show me others' },
      ...(c.eco ? [] : [{ key: '_more', id: 'eco', label: 'Eco-friendly versions' }]),
      ...(k.sizes ? [{ key: '_more', id: 'bigger', label: 'Bigger' }] : []),
      { key: '_more', id: 'new', label: 'Find something else' },
    ],
  }
}

const FOR_WOMEN = /\b(women|womens|women's|ladies|lady|girls?|girl's|female|her)\b/
const FOR_MEN = /\b(men|mens|men's|gents|boys?|boy's|male|him|his)\b/
const FOR_KIDS = /\b(kids?|kid's|children|children's|child|junior|youth|toddler|baby)\b/
/** Listings made for a gender or an age: the shopper's own are preferred, the others set aside. */
export function whoScore(n, who, asked = '') {
  let s = 0
  const w = who || {}
  if (w.gender === 'female') s += FOR_WOMEN.test(n) ? 3 : FOR_MEN.test(n) ? -6 : 0
  if (w.gender === 'male') s += FOR_MEN.test(n) && !FOR_WOMEN.test(n) ? 3 : FOR_WOMEN.test(n) ? -6 : 0
  if (w.age === 'kid') s += FOR_KIDS.test(n) ? 3 : 0
  else if (w.age === 'teen') s += FOR_KIDS.test(n) && !/kid|child|toddler|baby/.test(asked) ? -2 : /\b(teen|teens|student|youth)\b/.test(n) ? 1.5 : 0
  else if (w.age && w.age !== 'skip') s += FOR_KIDS.test(n) && !/kid|child|toddler|baby/.test(asked) ? -4 : 0
  return s
}
const BED_SIZES = { twin: /\b(twin|single)\b/, full: /\b(full|double)\b/, queen: /\bqueen\b/, king: /\bking\b/ }
function scoreFor(p, a, k, budget, tier) {
  let s = p.amazon ? 0 : (p.rating || 4.5) - 4.5
  s += detailScore(p, a, k)
  s += whoScore(p.n, a.who, ` ${[...(a.words || []), ...(a.version || []), a.purposeText || ''].join(' ')} `)
  const offPurpose = a.purpose && a.purpose !== 'gaming' && /gaming/.test(p.n)
  if (a.purpose && !offPurpose && PURPOSE_SCORE[a.purpose]?.test(p.n)) s += 3
  if (a.purposeText) for (const w of understandWords(a.purposeText).words) if (w.length > 3 && p.n.includes(w)) s += 1
  if (a.size) {
    if (k.id === 'monitor' || k.id === 'tv') {
      const inch = p.n.match(/(\d{2,3})"/)
      if (inch) s += inch[1] === a.size ? 4 : -Math.min(6, Math.abs(Number(inch[1]) - Number(a.size)) / 2)
    }
    if (k.id === 'bed' && p.n.includes(a.size)) s += 3
    // a named bed size is that size: a king bed is never a single / twin / queen one (owner rule: exact products)
    if (k.id === 'bed' && BED_SIZES[a.size] && Object.entries(BED_SIZES).some(([id, re]) => id !== a.size && re.test(p.n)) && !BED_SIZES[a.size].test(p.n)) s -= 8
    if (k.id === 'sofa' && p.amazon && a.size !== 'sectional' && /sectional|\bl.?shaped?\b|\bu.?shaped?\b/.test(p.n)) s -= 4
    if (k.id === 'sofa' && p.amazon && a.size !== '2' && /loveseat|love seat|2.seat|two.seat/.test(p.n)) s -= 3
    if (k.id === 'sofa' && (a.size === 'sectional' ? /sectional|modular|l-shape|chaise/.test(p.n) : a.size === '2' ? /loveseat|2-seat|two seat/.test(p.n) : !/loveseat|sectional/.test(p.n))) s += 2
    if (k.id === 'rug' && p.amazon) { const m = p.n.match(/(\d+)\s*(?:'|ft|feet)?\s*[x×]\s*(\d+)/); if (m && `${m[1]}x${m[2]}` !== a.size) s -= 3 }
    if (k.id === 'rug' && (p.n.includes(a.size) || p.n.includes(a.size.replace('x', '×')) || p.n.includes(a.size.replace('x', ' x ')))) s += 2
  }
  if (a.form === 'standing' && /standing|sit.?stand|adjustable/.test(p.n)) s += 3
  if (a.form === 'compact' && /compact|writing|small|mini/.test(p.n)) s += 2
  if (k.id === 'piece') {
    const said = ` ${(a.words || []).join(' ')} `
    const sizes = Object.values(BED_SIZES)
    const want = sizes.filter((re) => re.test(said))
    if (want.length && sizes.some((re) => re.test(p.n)) && !want.some((re) => re.test(p.n))) s -= 8 // a queen mattress is never a single one
  }
  if (['piece', 'kitchen'].includes(k.id) && a.kfeat !== 'compact') for (const w of ['mini', 'portable', 'handheld', 'car', 'travel', 'camping', 'miniature']) if (wordIn(p.n, w) && !(a.words || []).includes(w)) { s -= 4; break }
  if (a.kindWord && namesIt(p.n, a.kindWord)) s += 4
  for (const col of a.colours || []) if (p.n.includes(col) || String(p.color || '') === col) s += 2.5
  if (a.colours?.length && !a.colours.some((col) => p.n.includes(col)) && COLOURS.some((col) => hasWord(p.n, col))) s -= 1.5
  for (const m of a.materials || []) if (p.n.includes(m)) s += 2
  for (const b of a.brands || []) if (brandOf(p) === b) s += 4
  if (a.brands?.length && !a.brands.includes(brandOf(p))) s -= 2
  for (const w of a.words || []) if (w.length > 2 && p.n.includes(w)) s += 1.5
  if (a.feet && feetOf(p) != null) s += feetOf(p) === a.feet ? 4 : -6 // "7 feet" curtains are never 5 feet
  for (const x of a.without || []) if (x.re.test(p.n)) s -= 7
  for (const c of a.counts || []) { const h = hasCount(p, c); if (h != null) s += h ? 4 : -4 }
  if (p.badge) s += 0.3
  if (!p.amazon) {
    // the Étude collection too: an outdoor / kids' / pet version is another product unless asked (owner rule: exact products)
    const asked = ` ${[...(a.words || []), ...(a.version || []), a.purposeText || '', a.form || ''].join(' ')} `
    for (const w of UNLESS_ASKED[k.id] || []) if (wordIn(p.n, w) && !asked.includes(w)) s -= 8
  }
  if (p.amazon) {
    s += (p.trend || 0) / 60 // Google popularity this month
    const asked = ` ${[...(a.words || []), ...(a.version || []), a.purposeText || '', a.form || ''].join(' ')} `
    for (const w of UNLESS_ASKED[k.id] || []) if (wordIn(p.n, w) && !asked.includes(w)) s -= /^(dog|cat|pet|hamster|puppy|kitten|kids|toddler)$/.test(w) ? 30 : 8 // a pet's or a child's version is another product
    if (['bed', 'sofa', 'chair', 'rug'].includes(k.id) && /\b(pet\w*|dogs?|cats?|pupp\w*|kitten\w*|hamsters?)\b/.test(p.n) && !/\b(pet|dog|cat|pupp|kitten|hamster)/.test(asked)) s -= 30
    if (/gaming/.test(p.n) && a.purpose && a.purpose !== 'gaming' && !asked.includes('gaming')) s -= 2.5
    // an office / work chair is a swivel desk chair, not a café or garden chair that has arms
    if (k.id === 'chair' && /^(office|work|study)$/.test(a.purpose || '') && !/office|desk|ergonomic|mesh|executive|revolving|swivel|task|computer|study|gaming/.test(p.n)) s -= 5
    if (a.purpose === 'gaming' && ['monitor', 'computer', 'chair', 'desk'].includes(k.id) && !/gaming|\d{3}\s?hz|rtx|radeon/.test(p.n)) s -= 1
    // a material the member didn't ask for, when they did name one ("cream boucle" is not leather)
    if (a.materials?.length && !a.materials.some((m) => p.n.includes(m))) for (const m of ['leather', 'velvet', 'mesh', 'metal', 'glass', 'rattan']) if (wordIn(p.n, m)) { s -= 2.5; break }
    if (tier === 'value') s += (VALUE.test(p.n) ? 0.8 : 0) - (PREMIUM.test(p.n) ? 1.2 : 0)
    if (budget < Infinity && tier !== 'premium' && !a.premium && TOP_END.test(p.n) && !(a.brands?.length || a.words?.length && a.words.every((w) => p.n.includes(w)))) s -= 6
    if (tier === 'premium' || a.premium) s += PREMIUM.test(p.n) ? 1.2 : 0
    if (a.cheap) s += (VALUE.test(p.n) ? 1 : 0) - (PREMIUM.test(p.n) ? 1.5 : 0)
    return s
  }
  // within budget, a gaming or professional buyer is usually better served by the more capable piece
  if (budget !== Infinity && (a.premium || ['gaming', 'creative', 'office', 'movies'].includes(a.purpose))) s += Math.min(1.5, ((p.price || 0) / budget) * 1.5)
  if (a.cheap) s -= Math.min(1.5, (p.price || 0) / 1000)
  return s
}

function reasonFor(p, a, k) {
  if (p.over) return 'The closest we have — a little above your budget.'
  const r = []
  if (a.purpose && !(a.purpose !== 'gaming' && /gaming/.test(p.n)) && PURPOSE_SCORE[a.purpose]?.test(p.n)) r.push(`made for ${forOf(a.purpose, k)}`)
  else if (a.kindWord && namesIt(p.n, a.kindWord)) r.push('exactly what you asked for')
  if (a.size && (k.id === 'monitor' || k.id === 'tv') && p.n.includes(`${a.size}"`)) r.push(`${a.size} inches`)
  const cols = (a.colours || []).filter((col) => p.n.includes(col))
  if (cols.length) r.push(`in ${and(cols)}`)
  for (const m of a.materials || []) if (p.n.includes(m)) r.push(pretty(m))
  for (const b of a.brands || []) if (brandOf(p) === b) r.push(`from ${brandName(b)}`)
  for (const d of detailsOf(k)) { const o = detailOpt(k, d.key, a[d.key]); if (o && o[3] && o[3].test(p.n)) r.push(o[5] || o[1]) }
  if (p.amazon && !p.hand && p.trend >= 80) r.push('trending on Google this month')
  if (p.badge === "Editor's Pick") r.push('an editor’s pick')
  else if (p.badge === 'Best Seller') r.push('a best seller')
  if (!r.length) return p.hand ? 'Found and checked by hand on Amazon.in.' : p.amazon ? 'A top Google result on Amazon this month.' : `Rated ${p.rating} by owners.`
  return `${cap(r.filter((x, i) => r.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).join(' · '))}.`
}

/** The follow-up chips after a recommendation. */
export function more(chat, id, catalogue) {
  if (id === 'new') return { chat: newChat(), turn: { text: 'Of course. What else are you looking for?', options: [] } }
  const words = { cheaper: 'cheaper', other: 'show me other options', bigger: 'bigger', eco: 'eco friendly please' }[id]
  return step(chat, words, catalogue)
}

/** Prepares the catalogue once: lower-case names for matching. */
export const prepCatalogue = (products) =>
  products
    .filter((p) => p && p.name && p.tier !== 'upload')
    .map((p) => {
      const q = { ...p, n: ` ${p.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')} `.replace(/[“”]/g, '"') }
      // the maker named in the product's own name is the true brand (a few catalogue rows share one brand field)
      const b = brandOf(q)
      if (b && b !== String(p.brand || '').toLowerCase()) q.brand = brandName(b)
      return q
    })

// ------------------------------------------------------------------ exact Amazon pages for every studio piece (owner, Dec 11)
// "It has to take you to the exact product, not a search on Amazon": each Étude piece opens the closest REAL listing from the
// monthly Google research (amazon.in/dp/ASIN) — same kind of piece, the most words of its name and finish in common.
const sing = (w) => w.replace(/(ies)$/, 'y').replace(/(ches|shes|xes|ses)$/, (m) => m.slice(0, -2)).replace(/([^s])s$/, '$1')
const wordsOf = (t) => (t.match(/[a-z0-9]+/g) || []).filter((w) => w.length > 2 && !COMMON.has(w) && !/^\d+$/.test(w)).map(sing)
let shelfIndex = null
// words that name a type too loosely to decide it alone
const CAT_SUB = {
  chair: [{ id: 'office-chairs', when: /office|desk|task|ergonomic|executive/ }, { id: 'dining-chairs', when: /dining|wishbone|windsor|bistro/ }, { id: 'gaming-chairs', when: /gaming/ }, { id: 'accent-chairs', when: /^(?!.*(office|desk|task|dining|gaming))/ }],
  recliner: [{ id: 'accent-chairs' }],
  sofa: [{ id: 'sofas-and-couches' }],
  bed: [{ id: 'bed-frames' }],
  rug: [{ id: 'rugs' }],
  mirror: [{ id: 'mirrors' }],
  plant: [{ id: 'artificial-plants', when: /faux|artificial/ }, { id: 'indoor-plants', when: /^(?!.*(faux|artificial))/ }],
  vase: [{ id: 'vases' }],
  ottoman: [{ id: 'ottomans' }, { id: 'storage-ottomans' }],
  bench: [{ id: 'benches' }],
  table: [{ id: 'coffee-tables', when: /coffee/ }, { id: 'dining-tables', when: /dining/ }, { id: 'side-tables', when: /side|end|bedside|accent/ }, { id: 'console-tables', when: /console/ }],
  sidetable: [{ id: 'side-tables' }],
  desk: [{ id: 'desks' }, { id: 'computer-desks' }],
  shelf: [{ id: 'cabinets', when: /cabinet/ }],
  cabinet: [{ id: 'dressers', when: /dresser|drawer/ }, { id: 'tv-stands', when: /media|tv|console/ }, { id: 'cabinets', when: /cabinet|sideboard|credenza/ }],
  lamp: [{ id: 'floor-lamps', when: /floor|arc|tripod|standing/ }, { id: 'table-lamps', when: /table|bedside|desk/ }],
  tv: [{ id: 'tvs' }],
  art: [{ id: 'wall-art' }],
}
const LOOSE = new Set(['set', 'pair', 'kit', 'collection', 'piece', 'large', 'small', 'tall', 'outdoor', 'indoor', 'modern', 'kids', 'gaming', 'smart', 'portable', 'electric', 'decor', 'decoration', 'storage', 'top'])
function indexShelf(shelf) {
  const subs = new Map()
  shelf.forEach((x, i) => {
    if (!subs.has(x.sub)) subs.set(x.sub, { id: x.sub, words: wordsOf(x.sub.replace(/^req-/, '').replace(/-/g, ' ')), items: [] })
    subs.get(x.sub).items.push(i)
  })
  return { shelf, subs: [...subs.values()].filter((t) => t.words.length), head: shelf.map((x) => new Set(wordsOf(x.head))), all: shelf.map((x) => new Set(wordsOf(x.n))) }
}
// a plain 3-seater (owner, Dec 16, 2026: "only 3 seater normal, no recliner") is never matched to a sectional, a 3+2+1 set or a recliner
const notPlainSofa = (n, x) => /\b3.?seater\b/.test(n) && !/sectional/.test(n) && /sectional|\d\s*\+\s*\d|\bl.?shaped?\b|corner|recliner/.test(` ${x.n} `)
/** The closest real Amazon listing for a studio piece, or null when the research has nothing of that kind. */
// names that share a word but not the thing (Dec 29 2026): a desk mount for a monitor is not a TV wall mount, a studio display is not an
// Echo Show, a media console is not a pair of replacement TV feet
const OTHER_THING = [
  [/\bgrass (mat|carpet|rug)/, (x) => !/grass|turf/.test(x)],
  [/monitor[^|]*\b(arm|mount)|desk mount/, (x) => !/monitor|desk/.test(x)],
  [/\bdisplay\b/, (x, n) => /smart display|echo show|nest hub/.test(x) && !/smart display|echo|nest/.test(n)],
  [/media console|tv (stand|unit|console)|media unit/, (x) => /\b(2 ?pcs|table tv stands|tv feet|legs)\b/.test(x)],
]
const otherThing = (n, x) => OTHER_THING.some(([mine, not]) => mine.test(n) && not(x.n, n))
/** Screens: the listing nearest in size, then the piece's own maker (a 55" LG TV opens a 55" or an LG one, not a 65" Sony). */
function screenFit(product, x) {
  const name = String(product.name || product.q || '').toLowerCase()
  if (!/\btv\b|television|monitor|display|ultrawide/.test(name) || /arm|mount|stand|backlight/.test(name)) return 0
  const a = inchIn(name)
  const b = inchIn(x.n)
  const maker = brandOf({ n: ` ${name} `, brand: product.brand })
  if (a && b && (b > a * 1.6 || b < a * 0.6)) return -50 // a 7" field monitor is never a 27" one
  return (a && b ? -Math.min(8, Math.abs(a - b) / 2.5) : 0) + (BRANDS.has(maker) && brandOf(x) === maker ? 2.5 : 0)
}
export function exactMatch(product, shelf) {
  if (!shelf?.length) return null
  const n = ` ${String(product.q || product.name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')} `
  const main = String(product.name || product.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s[—–-]\s|,|\(|·|\s\+\s|\swith\s|\sin\s|\s&\s(?=\d)/)[0]
  const mainWords = wordsOf(main)
  const mainSet = new Set(mainWords)
  const noun = mainWords.filter((w) => !LOOSE.has(w)).pop()
  const all = new Set(wordsOf(n))
  if (!noun) return null
  if (!shelfIndex || shelfIndex.shelf !== shelf) shelfIndex = indexShelf(shelf)
  // 1. which researched TYPE this piece is: every word of the type's name in the piece's own name, its last word the piece's noun
  let types = []
  let bestT = 0
  for (const t of shelfIndex.subs) {
    const core = t.words.filter((w) => !LOOSE.has(w))
    if (!core.length || !core.every((w) => mainSet.has(w))) continue
    if (t.words.some((w) => SPECIAL.includes(w) && !all.has(w))) continue // "gaming chairs" are not the twin of a wingback chair
    if (!core.includes(noun)) continue
    const s = core.length + (t.words.length - core.length) * 0.5 * t.words.filter((w) => mainSet.has(w)).length
    if (s > bestT) (bestT = s), (types = [t])
    else if (s === bestT) types.push(t)
  }
  const k = KINDS.find((kk) => kk.is({ ...product, n }))
  // the studio's furniture names its style, not its type ("Wingback Chair"): its 3D kind says which researched type it is
  // a bundle ("3-Piece Bistro Set") is never matched by its 3D kind alone
  if (!types.length && product.cat3d && !/\bset$/.test(main.trim())) {
    const ids = (CAT_SUB[product.cat3d] || []).filter((x) => !x.when || x.when.test(n)).map((x) => x.id)
    types = shelfIndex.subs.filter((t) => ids.includes(t.id))
  }
  if (!types.length) return nearestOfKind(product, shelf, n, mainWords, all, noun, k)
  let best = null
  let bestS = -Infinity
  for (const t of types)
    for (const i of t.items) {
      const x = shelf[i]
      if (k && !shelfIs(x, k)) continue
      const head = shelfIndex.head[i]
      if (!head.has(noun) && !t.words.some((w) => head.has(w))) continue
      if (!isWhat(x.head, [noun, ...t.words.filter((w) => !LOOSE.has(w))], n)) continue
      if (notPlainSofa(n, x) || otherThing(n, x)) continue
      let s = head.has(noun) ? 2 : 0
      for (const w of mainWords) if (head.has(w)) s += 1.5
      for (const w of all) if (shelfIndex.all[i].has(w)) s += 0.6
      s -= offPiece(x, n, k)
      s += (x.trend || 0) / 100
      if (s <= 2.5) continue
      // among good matches, the listing whose real colour is the one the design wants (the room's style) comes first
      s += colorFit(x, product.want) + screenFit(product, x)
      if (s > -20 && s > bestS) (bestS = s), (best = x)
    }
  return best || nearestOfKind(product, shelf, n, mainWords, all, noun, k)
}
// a listing made for someone or somewhere else than the piece ("gaming", "kids", "outdoor", "dog"…) is not its twin
const SPECIAL = ['windproof', 'automatic', 'office', 'executive', 'ergonomic', 'revolving', 'robot', 'shaped', 'gaming', 'gamer', 'kids', 'kid', 'toddler', 'baby', 'nursery', 'outdoor', 'patio', 'camping', 'portable', 'travel', 'loft', 'bunk', 'murphy', 'dog', 'cat', 'pet', 'car', 'personalized', 'custom', 'inflatable', 'doll', 'toy', 'mini', 'christmas', 'halloween', 'neon', 'soccer', 'football', 'ski']
// made for someone or something else anywhere in the listing ("LED strip lights for CAR", "pillows for SLEEPING")
const NOT_FOR = ['men', 'women', 'necklace', 'jewellery', 'jewelry', 'earrings', 'car', 'dog', 'cat', 'pet', 'kids', 'baby', 'toddler', 'christmas', 'sleeping', 'christian', 'islamic', 'jesus', 'motorcycle', 'bike', 'truck']
// a different material is a different product (a leather Chesterfield is not a fabric sofa)
const MATERIAL_GROUPS = [/\bleather|leatherette|faux leather/, /\bvelvet/, /\bboucle/, /\bfabric|linen|cotton|microfiber|jute/, /\bmarble|travertine|stone|concrete/, /\bglass|acrylic/, /\brattan|wicker|cane|bamboo/, /\bmetal|steel|iron|brass|aluminium|aluminum/, /\bplastic/]
function offPiece(x, n, k) {
  let pen = 0
  for (const w of SPECIAL) if (wordIn(x.head, w) && !n.includes(w)) pen += 10
  for (const w of NOT_FOR) if (wordIn(x.n, w) && !n.includes(w)) pen += 10
  for (const w of UNLESS_ASKED[k?.id] || []) if (wordIn(x.n, w) && !n.includes(w)) pen += 4
  // an outdoor piece needs an outdoor listing
  if (/\b(outdoor|patio|garden|balcony|cantilever umbrella|offset umbrella|market umbrella)\b/.test(n) && !/\b(outdoor|patio|garden|balcony|weather|waterproof|uv)\b/.test(x.n)) pen += 4
  // a very different screen / size in inches is a different product (a 27" monitor is not a 7" one)
  const inch = (t) => { const m = t.match(/(\d{2,3}(?:\.\d)?)\s*(?:"|”|inch|in\b)/); return m ? Number(m[1]) : 0 }
  const a = inch(n); const b = inch(x.head)
  if (a && b && Math.abs(a - b) / a > 0.25) pen += 12 // a 22" monitor is never a 7" one, a 24" never a 32"
  const mine = MATERIAL_GROUPS.filter((m) => m.test(n))
  if (mine.length) {
    const theirs = MATERIAL_GROUPS.filter((m) => m.test(x.head))
    if (theirs.length && !theirs.some((m) => mine.includes(m))) pen += 3
  }
  return pen
}
// WHAT A LISTING IS (owner, Dec 12: exact products only): the piece's noun must be one of the last words of the listing's
// main name, and that name must not end in an accessory ("Pizza Oven Ash RAKE", "Under Bed Storage CONTAINERS", "Laptop KEYBOARD").
const END_ACCESSORY = new Set(['tap', 'filter', 'membrane', 'cartridge', 'roller', 'motor', 'cloth', 'storage', 'rake', 'container', 'case', 'cover', 'holder', 'shelf', 'keyboard', 'filament', 'mount', 'bracket', 'part', 'protector', 'organizer', 'lid', 'refill', 'replacement', 'brush', 'cleaner', 'skin', 'sticker', 'decal', 'charger', 'cable', 'adapter', 'remote', 'strap', 'hook', 'hanger', 'liner', 'pad', 'tray', 'bag', 'pouch', 'sleeve', 'stand', 'bottle', 'spray', 'polish', 'oil', 'tool', 'accessory', 'insert', 'leg', 'caster', 'wheel', 'knob', 'handle', 'bulb', 'shade', 'battery', 'clip', 'net', 'mat', 'sheet', 'paper', 'ink', 'toner', 'film', 'spring', 'gear', 'kit', 'screen', 'topper', 'sensor', 'seal'])
const TRAIL = new Set(['set', 'pair', 'pack', 'piece', 'black', 'white', 'grey', 'gray', 'brown', 'beige', 'blue', 'green', 'red', 'pink', 'cream', 'gold', 'silver', 'large', 'small', 'medium', 'size', 'inch', 'feet', 'new', 'premium', 'modern', 'home', 'room', 'living', 'bedroom', 'office', 'decor', 'wooden', 'wood', 'top', 'design', 'minimalist', 'simple', 'style', 'seater', 'mini', 'compact', 'portable', 'long', 'queen', 'king', 'single', 'double', 'twin'])
function isWhat(head, nouns, n) {
  const hw = wordsOf(head.replace(/\(.*$/, ''))
  // trailing model codes ("… Google TV 65C61B", "K-55S25BM2") are not the noun
  while (hw.length > 1 && (TRAIL.has(hw[hw.length - 1]) || /\d/.test(hw[hw.length - 1]))) hw.pop()
  const last = hw[hw.length - 1]
  if (END_ACCESSORY.has(last) && !nouns.includes(last) && !n.includes(` ${last}`)) return false
  return hw.slice(-2).some((w) => nouns.includes(w))
}
// THE LISTING'S REAL COLOUR (owner, Dec 12, 2026: "the product should look exactly like it shows on Amazon — the 3D showed black
// sleek, in real life it is grey"). We may not open Amazon, so the colour comes from the listing's own title: the first colour word
// in its main name, else anywhere in the title. Two-word colours first ("dark grey", "light oak"). Hex = how it looks in the 3D room.
const COLOR_WORDS = [
  ['charcoal grey', '#4a4b4d'], ['dark grey', '#55575a'], ['dark gray', '#55575a'], ['light grey', '#b9babb'], ['light gray', '#b9babb'], ['ash grey', '#9a9b98'],
  ['navy blue', '#24324f'], ['sky blue', '#8db7d6'], ['royal blue', '#2e4fa0'], ['teal blue', '#2f6f73'], ['olive green', '#6b6b3a'], ['sage green', '#9aa98c'],
  ['dark green', '#2f4a36'], ['emerald green', '#1f6b4f'], ['off white', '#efeae0'], ['dark brown', '#4a3426'], ['light brown', '#a07a58'], ['coffee brown', '#5a4030'],
  ['dark walnut', '#4e3626'], ['light oak', '#c9a979'], ['natural wood', '#b88d5f'], ['rose gold', '#c9988a'], ['wine red', '#6a2533'], ['dusty pink', '#c99a9a'],
  ['grey', '#8e8f90'], ['gray', '#8e8f90'], ['charcoal', '#46474a'], ['graphite', '#4c4e52'], ['slate', '#5d6670'], ['silver', '#c4c6c8'], ['black', '#1c1c1d'],
  ['white', '#f1efea'], ['ivory', '#efe8d8'], ['cream', '#ece2cc'], ['beige', '#d6c4a4'], ['khaki', '#bba982'], ['taupe', '#9a8a7a'], ['sand', '#cdb894'],
  ['tan', '#b88c5e'], ['camel', '#b2875a'], ['cognac', '#8a4b26'], ['brown', '#6b4a33'], ['chocolate', '#4b3021'], ['espresso', '#3b2a20'], ['walnut', '#5e4330'],
  ['teak', '#8a5a33'], ['mahogany', '#5a2a1e'], ['wenge', '#3e2e25'], ['oak', '#bf9a6a'], ['sheesham', '#7a4e2e'], ['rosewood', '#5d3127'], ['pine', '#d4b17f'],
  ['bamboo', '#c9ae7a'], ['rattan', '#c09a63'], ['navy', '#24324f'], ['blue', '#3d5f8f'], ['teal', '#2f6f73'], ['turquoise', '#3aa1a0'], ['aqua', '#69c0c0'],
  ['green', '#4d7a52'], ['olive', '#6b6b3a'], ['sage', '#9aa98c'], ['emerald', '#1f6b4f'], ['mint', '#a9d3bd'], ['yellow', '#d9b545'], ['mustard', '#c49a2c'],
  ['gold', '#c7a14a'], ['golden', '#c7a14a'], ['brass', '#b5913f'], ['copper', '#b06c40'], ['bronze', '#8c6239'], ['orange', '#d07a35'], ['rust', '#a04f2a'],
  ['terracotta', '#b5603c'], ['red', '#a8322f'], ['maroon', '#5e1f25'], ['burgundy', '#5f1e2c'], ['wine', '#6a2533'], ['pink', '#d99aa7'], ['blush', '#e2b8b0'],
  ['peach', '#e7b08f'], ['coral', '#e0785f'], ['purple', '#6a4a86'], ['lavender', '#b3a3cf'], ['violet', '#6f4fa0'], ['multicolour', null], ['multicolor', null], ['multi', null],
]
const COLOR_RE = COLOR_WORDS.map(([w, hex]) => [new RegExp(`(^|[^a-z])${w}([^a-z]|$)`), w, hex])
/** The colour a listing title names, or null (none named, or "multicolour"). */
export function colorOfListing(title, brand = '') {
  if (!title) return null
  let t = String(title).toLowerCase().replace(/colou?r\s*[:-]?\s*/g, ' ')
  // a brand is not a colour ("Green Soul", "Blue Star", "Red Tape")
  const b = String(brand || '').toLowerCase().trim()
  if (b && t.includes(b)) t = t.replace(b, ' ')
  t = t.replace(/^\s*(green soul|blue star|red tape|black \+ decker|white feather|golden harvest|blue lagoon)\b/, ' ')
  const main = t.split(/\s[—–|-]\s|,|\(/)[0]
  const at = (txt) => {
    let best = null
    for (const [re, word, hex] of COLOR_RE) {
      const m = re.exec(txt)
      if (m && (!best || m.index < best.i || (m.index === best.i && word.length > best.word.length))) best = { i: m.index, word, hex }
    }
    return best
  }
  const c = at(main) || at(t)
  return c && c.hex ? { word: c.word, hex: c.hex } : null
}
const hexRgb = (h) => {
  const v = parseInt(String(h).replace('#', '').slice(0, 6), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => x / 255)
}
/** 0 = same colour … ~1 = opposite; weighted for how eyes see it. */
export function colorDistance(a, b) {
  const [r1, g1, b1] = hexRgb(a)
  const [r2, g2, b2] = hexRgb(b)
  const rm = (r1 + r2) / 2
  return Math.sqrt((2 + rm) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (3 - rm) * (b1 - b2) ** 2) / 3
}
/** How well a listing's real colour fits the colour the design wants for that piece (+1.6 same … -1.2 clashing; 0 unknown). */
function colorFit(x, want) {
  if (!want) return 0
  if (x.realColor === undefined) x.realColor = colorOfListing(x.name, x.brand)
  if (!x.realColor) return 0
  const d = colorDistance(x.realColor.hex, want)
  return Math.max(-1.2, Math.min(1.6, 1.6 - d * 4.5))
}

/** No researched type named like the piece: the closest listing of the same kind whose own name carries the piece's noun. */
function nearestOfKind(product, shelf, n, mainWords, all, noun, k) {
  let best = null
  let bestS = -Infinity
  for (let i = 0; i < shelf.length; i++) {
    const x = shelf[i]
    const head = shelfIndex.head[i]
    if (!head.has(noun)) continue
    if (k && !shelfIs(x, k)) continue
    if (notPlainSofa(n, x) || otherThing(n, x)) continue
    // and the research filed it as that kind of thing ("tapers" are not jeans, a yoga "mat" is not a play mat)
    const sw = wordsOf(x.sub.replace(/^req-/, '').replace(/-/g, ' '))
    if (sw[sw.length - 1] !== noun) continue
    // a compound type ("toothbrush holders", "solar panels", "office chairs") only when the piece names it too
    if (sw.slice(0, -1).some((w) => !LOOSE.has(w) && !all.has(w))) continue
    if (!isWhat(x.head, [noun], n)) continue
    // the noun must be what the listing IS: among the last words of its main name, not a word in passing ("pendant necklace")
    const hw = wordsOf(x.head)
    if (hw.slice(-3).indexOf(noun) < 0 && !k) continue
    let s = 2
    for (const w of mainWords) if (head.has(w)) s += 1.5
    for (const w of all) if (shelfIndex.all[i].has(w)) s += 0.6
    s -= offPiece(x, n, k)
    s += (x.trend || 0) / 100
    if (s <= 2.5) continue
    s += colorFit(x, product.want) + screenFit(product, x)
    if (s > -20 && s > bestS) (bestS = s), (best = x)
  }
  return best
}

// THE CLOSEST REAL LISTING (owner, Dec 14, 2026: "it shows it is a real match but there isn't even a link to amazon.in"). A studio
// piece the research has no exact twin for (a designer "Noir Low Platform Bed") still gets the closest REAL amazon.in listing of the
// same kind — labelled "Closest on Amazon.in", never called exact. Never a part, cover, sheet, spray or toy of that kind.
const KIND_NOUNS = {
  bed: ['bed'], sofa: ['sofa', 'couch', 'sectional'], recliner: ['recliner', 'chair', 'sofa'], chair: ['chair', 'armchair', 'stool'],
  table: ['table'], sidetable: ['table'], desk: ['desk', 'table'], rug: ['rug', 'carpet', 'runner'], cabinet: ['cabinet', 'dresser', 'sideboard', 'stand', 'drawer', 'chest', 'unit'],
  shelf: ['shelf', 'bookshelf', 'bookcase', 'rack', 'cabinet'], bookcase: ['bookcase', 'bookshelf', 'shelf'], lamp: ['lamp', 'light'], tablelamp: ['lamp', 'light'],
  tv: ['tv', 'television'], plant: ['plant', 'plants'], mirror: ['mirror'], vase: ['vase'], ottoman: ['ottoman', 'pouf', 'stool'], bench: ['bench'],
  art: ['painting', 'art', 'print', 'poster', 'frame'], wallart: ['painting', 'paintings', 'art', 'print', 'prints', 'poster', 'frame', 'canvas', 'decor', 'decoration'], curtain: ['curtain', 'curtains'],
  candle: ['candle', 'candles', 'candlestick', 'candlesticks', 'holder', 'holders', 'stand'], basket: ['basket', 'baskets', 'bin', 'bins', 'organizer', 'organiser'],
  sculpture: ['sculpture', 'sculptures', 'statue', 'figurine', 'showpiece', 'bust', 'decor', 'object', 'idol'], tray: ['tray', 'trays'],
  frame: ['frame', 'frames'], pillow: ['pillow', 'pillows', 'cushion', 'cushions'], throw: ['throw', 'blanket', 'blankets'],
  tech: ['projector', 'frame', 'display', 'speaker'], gadget: ['speaker', 'speakers', 'soundbar', 'projector', 'light', 'lights', 'strip', 'kit'],
  appliance: ['fryer', 'maker', 'machine', 'oven', 'microwave', 'refrigerator', 'fridge', 'purifier', 'humidifier', 'blender', 'kettle'],
  flower: ['flower', 'flowers', 'bouquet', 'arrangement', 'plant', 'plants', 'orchid', 'roses', 'rose'], clock: ['clock', 'clocks'], neon: ['sign', 'light', 'lights'],
}
// More researched types a piece may be pointed to as "the closest real listing" (only the closest-listing search uses these)
const CLOSE_SUB = {
  candle: [{ id: 'candles' }],
  basket: [{ id: 'laundry-baskets', when: /laundry|hamper|blanket/ }, { id: 'storage-bins' }],
  sculpture: [{ id: 'sculptures' }],
  tray: [{ id: 'decorative-trays' }],
  frame: [{ id: 'picture-frames' }],
  wallart: [{ id: 'picture-frames', when: /frame set|gallery|photo frame/ }, { id: 'wall-art' }, { id: 'canvas' }],
  art: [{ id: 'canvas' }],
  pillow: [{ id: 'throw-pillows' }],
  throw: [{ id: 'electric-blankets', when: /heated|electric/ }, { id: 'throw-blankets' }, { id: 'sherpa-blankets' }, { id: 'fleece-blankets' }],
  tech: [{ id: 'projectors', when: /projector/ }, { id: 'digital-photo-frames', when: /digital|art frame|photo frame/ }],
  gadget: [{ id: 'soundbars', when: /soundbar/ }, { id: 'bluetooth-speakers', when: /speaker/ }, { id: 'party-speakers', when: /party speaker/ }, { id: 'projectors', when: /projector/ }, { id: 'led-strip-lights', when: /led|backlight|light strip|strip light/ }],
  appliance: [{ id: 'air-fryers', when: /air fryer/ }, { id: 'coffee-makers', when: /coffee|espresso/ }, { id: 'microwaves', when: /microwave/ }, { id: 'refrigerators', when: /fridge|refrigerator/ }, { id: 'air-purifiers', when: /air purifier/ }, { id: 'humidifiers', when: /humidifier/ }],
  flower: [{ id: 'fake-flowers', when: /faux|artificial|silk|preserved/ }],
  chair: [{ id: 'bar-stools', when: /stool|counter|bar chair/ }],
  cabinet: [{ id: 'nightstands', when: /nightstand|bedside/ }, { id: 'wardrobes', when: /wardrobe|armoire/ }],
  shelf: [{ id: 'floating-shelves', when: /floating|wall shel/ }, { id: 'wall-shelves', when: /floating|wall shel/ }],
  lamp: [{ id: 'desk-lamps', when: /desk lamp|task lamp/ }, { id: 'ceiling-lights', when: /pendant|chandelier|ceiling/ }],
  clock: [{ id: 'clocks' }],
  neon: [{ id: 'neon-signs' }],
}
const NEVER_A_PIECE = /\b(skirt|sheet|sheets|bedsheet|protector|spray|repellent|bug|legs?|cover|covers|slipcover|mattress|toy|miniature|dollhouse|sticker|decal|cushion cover|paint by numbers?|blank|\bcar\b|motorcycle|bike|for (?:dogs?|cats?|pets?|car|kids|baby))\b/
// what the piece IS must be what the listing is: its size (a King bed is not a single frame), its form (a stool, a runner, a bunk,
// a sectional), who and where it is for (kids, outdoor)
const MUST_MATCH = [
  [/\bking\b/, /\bking\b/], [/\bqueen\b/, /\bqueen\b/], [/\b(twin|single)\b/, /\b(twin|single)\b/], [/\bfull\b(?! ?length)/, /\b(full|double)\b/],
  [/runner/, /runner/], [/stool/, /stool/], [/bunk/, /bunk/], [/\bloft\b/, /\bloft\b/], [/canopy/, /canopy/], [/hammock/, /hammock/],
  [/\begg\b/, /\begg\b/], [/swing/, /swing/], [/lounger|chaise/, /lounger|chaise/], [/bean ?bag/, /bean ?bag/], [/recliner/, /recliner/],
  [/sectional|l-shape|l shape/, /sectional|l.?shape/], [/bistro|dining set|\+ ?\d* ?chairs|table \+/, /dining (table )?set|bistro|table (and|&|with) chairs?|seater dining/],
  [/sideboard|credenza|buffet/, /sideboard|credenza|buffet/], [/executive|office|task|ergonomic|desk chair/, /office|executive|ergonomic|desk|task|revolving|computer/],
  [/\bkids?\b|toddler|montessori|children/, /\bkids?\b|toddler|children|montessori|child/], [/media console|tv console|media unit|tv unit/, /tv|media|entertainment/],
  [/outdoor|patio|teak|balcony|garden|olefin|sunbrella|\bipe\b|iroko/, /outdoor|patio|garden|balcony|weather|waterproof|lawn/],
  [/floor (bed|lamp)/, /floor/], [/island/, /island/], [/\bmat\b/, /\bmat\b/], [/drawers?|storage/, /drawer|storage/], [/\btiles?\b/, /\btiles?\b/],
  [/captain/, /captain|drawer|storage/], [/heated|electric/, /heated|electric/], [/digital/, /digital/], [/projector/, /projector/], [/soundbar/, /soundbar|sound bar/],
  [/taper/, /taper|candlestick|holder/], [/candlestick/, /candlestick|holder|stand/], [/\borbs?\b|knot|\bbust\b/, /\borbs?\b|ball|sphere|knot|\bbust\b/],
  [/marble/, /marble/], [/brass/, /brass|gold/], [/travertine/, /travertine|stone/], [/rattan|wicker|peacock/, /rattan|wicker|cane/], [/lacquer/, /lacquer|black/],
  [/macrame|wall hanging/, /macrame|wall hanging|tapestry/], [/plates?\b/, /plates?\b/], [/dried|pampas|bouquet|stems|branches/, /dried|pampas|bouquet|stems?|branch|flower/],
  [/digital (art )?frame/, /digital photo frame|digital frame|display|wi-?fi|screen/], [/topiary|boxwood/, /topiary|boxwood/], [/\broses?\b/, /\broses?\b/], [/tulips?/, /tulips?/], [/peon(y|ies)/, /peon(y|ies)/],
  [/basket/, /basket/], [/\bwire\b/, /\bwire\b|metal/], [/jute|seagrass|rope/, /jute|seagrass|rope|woven|cotton|rattan/],
  [/rock(ing|er)/, /rock(ing|er)/], [/swivel/, /swivel/], [/papasan/, /papasan/], [/butterfly|sling/, /butterfly|sling/], [/moulded|molded/, /moulded|molded|plastic|polypropylene/],
  [/wishbone|windsor|spindle/, /wishbone|windsor|spindle|wooden|wood/], [/ottoman/, /ottoman|footrest|foot stool/],
  [/leather/, /leather/], [/velvet/, /velvet/], [/sleeper|futon|sofa bed|daybed|pull-out/, /sleeper|futon|sofa ?(cum )?bed|daybed|pull/],
  [/cactus|succulent/, /cactus|succulent/], [/bonsai/, /bonsai/], [/blanket basket/, /blanket|throw/],
  [/\b[3-9] ?ft\b|\btree\b|\bpalm\b/, /\btree\b|\bpalm\b|tall|\bft\b|feet/],
]
export function closestOfKind(product, shelf) {
  if (!shelf?.length || !product?.cat3d) return null
  const nouns = KIND_NOUNS[product.cat3d] || [product.cat3d]
  const n = ` ${String(product.q || product.name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')} `
  const mainWords = wordsOf(n)
  if (!shelfIndex || shelfIndex.shelf !== shelf) shelfIndex = indexShelf(shelf)
  const k = KINDS.find((kk) => kk.is({ ...product, n }))
  // only listings the research filed under this piece's own type (bed frames for a bed, accent chairs for a lounge chair)
  const types = [...(CAT_SUB[product.cat3d] || []), ...(CLOSE_SUB[product.cat3d] || [])]
  if (!types.length) return null
  // a piece that names its own type ("executive" chair -> office chairs) uses only that type
  const named = types.filter((x) => x.when && x.when.test(n)).map((x) => x.id)
  let ids = named.length ? named : types.filter((x) => !x.when).map((x) => x.id)
  if (!ids.length) {
    if (types.every((x) => x.when)) return null // a kind of table / cabinet / lamp the research has no type for (a kitchen island)
    ids = types.filter((x) => !x.when).map((x) => x.id)
  }
  const ok = new Set(ids)
  let best = null
  let bestS = -Infinity
  for (let i = 0; i < shelf.length; i++) {
    const x = shelf[i]
    if (!ok.has(x.sub)) continue
    if (notPlainSofa(n, x) || otherThing(n, x)) continue
    if (MUST_MATCH.some(([mine, theirs]) => mine.test(n) && !theirs.test(` ${x.n.toLowerCase()} `))) continue
    if (NEVER_A_PIECE.test(x.head) && !nouns.some((w) => NEVER_A_PIECE.test(w))) continue
    if (!isWhat(x.head, nouns, n)) continue
    if (k && !shelfIs(x, k)) continue
    let s = 0
    for (const w of mainWords) if (shelfIndex.head[i].has(w)) s += 1.5
    for (const w of mainWords) if (shelfIndex.all[i].has(w)) s += 0.6
    s -= offPiece(x, n, k)
    s += (x.trend || 0) / 100
    s += colorFit(x, product.want) + screenFit(product, x)
    if (s > bestS) (bestS = s), (best = x)
  }
  return bestS > -5 ? best : null
}

/**
 * A request for ONE piece ("find me a curved monitor with least lag under $150"), not a room to design — typed into the room
 * consultation, it goes to Louis the personal shopper (owner, Dec 18, 2026).
 */
export function looksLikeShopping(text) {
  const raw = ` ${String(text || '').toLowerCase().replace(/[’`]/g, "'")} `
  if (!readMessage(text, null).kind) return false
  const asks = /^\s*(please\s+)?(find|get|buy|show|search|recommend|suggest|i need|i want|need|want|looking for|i'?m looking for|best|cheapest|which)\b/.test(raw)
  const money = /\b(under|less than|below|budget of|within|max)\s*[₹$]?\s*\d|[₹$]\s*\d|\d+\s*(k\s+)?(dollars?|bucks|rupees?|rs)\b/.test(raw)
  const roomTalk = /\b(room|bedroom|living|kitchen|space|walls?|corner|vibe|feel|mood|moody|layout|arrange|design|decor|pooja|mandir|calm|warm|cozy|cosy)\b/.test(raw)
  if (roomTalk && !asks) return false
  return asks || money || raw.trim().split(/\s+/).length <= 4
}

// THE CLOSEST REAL LISTING BY WHAT THE PIECE IS (owner, Dec 24 2026: "explain why these products don't have a link… everything else
// you have to fix"). Étude's own house designs ("Nordhaus Japandi Low Platform Bed — Solid Oak, King") have no exact twin on amazon.in,
// and the kind rules above gave up whenever the name didn't fit one of their fixed types, so the card showed no Amazon button.
// This last step is a strict list: what the piece is (by its name) → the researched amazon.in categories that are the same kind of
// thing, and the word that must be in the listing's own name. Only listings from those categories, most words in common first.
// Anything not on the list stays honestly "Not on Amazon.in yet" — never a wrong product. Shown as "Closest on Amazon.in".
const CLOSE_BY_WHAT = [
  // piece name                                                       listing categories                          word in the listing's name
  // things with no real counterpart in the researched categories: no button rather than a wrong product
  [/sun lounger|(patio|outdoor) lounger|chaise lounge|^ ?(teak|aluminium) chaise/, ['sun-loungers'], /lounger|chaise/],
  [/echo show 8/, ['smart-display'], /echo show 8/],
  [/smart display|echo show|nest hub/, ['smart-display'], /smart display/],
  [/homepod/, ['smart-speakers', 'req-amazon-echo-smart-speakers-amazon-echo'], /echo (dot|pop|studio|\(|smart|\d)|alexa/, /clock|stand|mount|cover|case|holder/],
  [/airpods max/, ['headphones'], /noise.cancel|quietcomfort|headphones/, /earbuds?|in-ear|case|cover|cushion/],
  [/robot (stem )?kit|coding robot|build-a-robot/, ['coding-robots'], /robot/, /adventures|book/],
  [/hand mixer/, ['hand-mixers'], /mixer/],
  [/fire pit table/, ['fire-pit-tables'], /fire pit table/],
  [/bunting/, ['bunting'], /bunting/],
  [/garland/, ['felt-garlands'], /garland/, /christmas|halloween|easter/],
  [/rocker|rocking chair/, ['rocking-chairs'], /rocking/],
  [/fruit bowl|(ceramic|travertine|decorative) bowl/, ['fruit-bowls'], /fruit bowl|bowl/],
  [/solar lantern/, ['garden-lanterns'], /lantern/],
  [/console (table|— )|glass console/, ['console-tables'], /console table/],
  [/monitor arm|gas-spring arm|desk mount|monitor mount/, ['monitor-arms'], /arm|mount/],
  [/deck tiles/, ['deck-tiles'], /deck tiles/],
  [/turntable/, ['turntables'], /turntable/],
  [/slat (wall )?panel/, ['acoustic-panels'], /panel/],
  [/karaoke/, ['karaoke-machines'], /karaoke/],
  [/teepee/, ['kids-teepee'], /teepee/],
  [/globe/, ['desk-globe'], /globe/],
  [/charcoal fire pit|fire pit bowl/, ['fire-pit-bowls'], /fire pit/],
  [/\bsink\b/, ['kitchen-sinks'], /sink/],
  [/topiary/, ['topiaries'], /topiary/],
  [/railing (flower )?box|railing planter|(geranium|marigold|petunia) box/, ['railing-planters'], /railing/],
  [/steam deck|handheld/, [], null],
  [/swing chair|egg swing|hanging (egg|swing) chair/, ['egg-swing-chairs'], /swing/],
  [/vanity desk(?! chair)|dressing table/, ['dressing-tables'], /dressing table/],
  [/bookcase|bookshelf|étagère|etagere/, ['bookshelves'], /bookcase|bookshelf/],
  [/grass mat|artificial grass/, ['artificial-grass'], /grass/],
  [/anti-fatigue|kitchen mat/, ['kitchen-mats'], /mat/],
  [/quietcomfort|noise.cancel/, ['headphones'], /headphone/, /earbuds?|case|cover|cushion/],
  [/projector/, ['projectors'], /projector/, /screen|light box|galaxy|hologram|stand/],
  [/play mat/, ['play-mats'], /mat/],
  [/mac mini/, ['mac-mini'], /mac mini/],
  [/roomba/, ['robot-vacuums'], /roomba/],
  [/galaxy tab/, ['tablets'], /galaxy tab/],
  [/thinkpad/, ['laptops'], /thinkpad/],
  [/double-door refrigerator/, ['refrigerators'], /double door/],
  [/fire pit|\brange\b|faucet|chaise/, [], null],
  [/dining (table|set)|table \+ \d chairs|pedestal dining|bistro (table|set)|dining set/, ['dining-tables'], /dining|table/],
  [/bunk bed/, ['bunk-beds'], /bunk/, /tray|mattress|ladder hook|curtain/],
  [/floor bed|house bed/, ['toddler-beds'], /bed/],
  [/sleeper|futon|sofa bed|sofa-bed/, ['sleeper-sofas'], /sofa|futon|couch/],
  [/end-of-bed bench|bed bench/, ['benches'], /bench/],
  [/\bbed\b(?!ding|side|sheet|-in)/, ['bed-frames', 'bed-frames-with-storage'], /\bbed\b/, /skirt|sheet|tray|mattress|cover|pillow|rail|riser|bug|table/],
  [/bedding|duvet|bedsheet|bed sheet|comforter|bed-in-a-bag/, ['bed-sheets', 'comforters', 'duvet-covers', 'bedsheet'], /sheet|duvet|comforter|bedding/],
  [/sectional|sofa|loveseat|couch/, ['sofas-and-couches'], /sofa|sectional|couch|loveseat/],
  [/bean bag/, ['bean-bags', 'accent-chairs', 'bean'], /bean ?bag/],
  [/gaming chair/, ['gaming-chairs'], /chair/],
  [/desk chair|office chair|executive chair|task chair|study chair/, ['office-chairs', 'desk-chairs'], /chair/],
  [/dining chair|side chair/, ['dining-chairs'], /chair/],
  [/counter stool|bar stool|swivel stool|stools/, ['bar-stools'], /stool/],
  [/chair|armchair|recliner/, ['accent-chairs'], /chair|recliner/],
  [/pouf|ottoman/, ['ottomans', 'storage-ottomans'], /pouf|ottoman/],
  [/bench/, ['benches'], /bench/],
  [/bedside|nightstand/, ['nightstands'], /bedside|nightstand|night stand/],
  [/side table|end table|garden stool/, ['side-tables'], /table|stool/],
  [/coffee table/, ['coffee-tables'], /table/],
  [/island cart|kitchen cart|rolling kitchen|island trolley/, ['kitchen-islands', 'bar-carts'], /island|cart|trolley/],
  [/kitchen island|butcher-block island/, ['kitchen-islands'], /island/, /\b(carts?|trolley|wheels|rolling)\b/],
  [/bar cart/, ['bar-carts'], /cart|trolley/],
  [/study table|writing desk|\bdesk\b(?! (mat|lamp|chair|organi|globe))/, ['desks', 'computer-desks', 'standing-desks'], /desk|table/],
  [/tv stand|media console|media unit|tv unit|tv floor stand|easel tv/, ['tv-stands'], /tv|stand|unit/],
  [/credenza|sideboard|cabinet|buffet/, ['cabinets'], /cabinet|sideboard|credenza|buffet/],
  [/shelving|libreria|shel(f|ves)|ledge/, ['wall-shelves', 'floating-shelves'], /shel|rack|ledge/],
  [/toy organi|cube organi|cube storage|cube shelf|storage bins|toy cube/, ['storage-bins', 'closet-organizers'], /cube|organi|bin/],
  [/basket/, ['laundry-baskets', 'storage-bins'], /basket/],
  [/canvas|painting|print|poster|artwork|wall art/, ['wall-art', 'posters'], /art|painting|canvas|poster|print/],
  [/wall hanging|macram|wall plates|wall basket/, ['wall-art', 'wall-decor'], /wall|hanging|decor/],
  [/photo frame|picture frame/, ['picture-frames'], /frame/],
  [/mirror/, ['mirrors'], /mirror/],
  [/sconce|wall light|wall lamp/, ['lamps', 'ceiling-lights'], /wall/],
  [/pendant|chandelier|ceiling light/, ['ceiling-lights'], /pendant|chandelier|ceiling/],
  [/led strip|backlight|cove led|light strip/, ['led-strip-lights'], /strip|led/],
  [/floor lamp|arc lamp/, ['floor-lamps'], /lamp/],
  [/table lamp|desk lamp|bedside lamp|mushroom.*lamp|lamps? \(pair\)/, ['table-lamps', 'desk-lamps', 'lamps'], /lamp/],
  [/night light/, ['night-lights'], /night light/, /torch|inspection|work/],
  [/lantern/, ['outdoor-lighting', 'solar-lights'], /lantern/],
  [/candle/, ['candles'], /candle/],
  [/vase|pampas|stems|branches|dried grass/, ['vases', 'fake-flowers'], /vase|pampas|stem|flower/],
  [/orchid|peony|rose|tulip|hydrangea|bouquet|blooms|arrangement|bougainvillea/, ['fake-flowers'], /flower|orchid|peony|rose|bouquet|bloom/],
  [/fig|olive|monstera|palm|bonsai|cactus|succulent|bird of paradise|tree|fern|\bplants?\b/, ['artificial-plants', 'indoor-plants'], /plant|tree|fig|olive|palm|bonsai|cactus|succulent|fern|monstera/, /planter pot|pot for|seeds?\b|stand|soil|fertili|grow light|pruning|shears/],
  [/planter|plant pot/, ['planters'], /planter|pot/],
  [/sculpture|bust|statue|orbs|object|knot/, ['sculptures'], /sculpture|statue|bust|showpiece|decor/],
  [/tray/, ['decorative-trays'], /tray/],
  [/pillows?|cushions?/, ['throw-pillows'], /pillow|cushion/],
  [/throw|blanket/, ['throw-blankets', 'sherpa-blankets', 'fleece-blankets'], /throw|blanket/],
  [/umbrella|parasol/, ['patio-umbrellas'], /umbrella/],
  [/outdoor rug/, ['outdoor-rugs'], /rug|mat/],
  [/runner|\brug\b|carpet/, ['rugs'], /rug|runner|carpet/],
  [/\bbooks?\b|novels|library|atlas|classics|fantasy box set/, ['-books'], /book|novel|edition|set/, null, 1],
  [/bookends/, ['bookends'], /bookend/],
  [/french-door/, ['french-door-refrigerators', 'side-by-side-refrigerators'], /refrigerator/],
  [/refrigerator|fridge/, ['refrigerators'], /refrigerator|fridge/, /mini|portable|compact|magnet|shelf|bottle|organi|stand|cover|handle|gasket|mat\b|light|strip|led\b|sticker/],
  [/stand mixer/, ['stand-mixers'], /mixer/],
  [/blender/, ['blenders'], /blender/],
  [/multicooker|instant pot|pressure cooker/, ['instant-pot', 'pressure-cooker'], /pot|cooker/],
  [/rice cooker/, ['rice-cookers'], /rice cooker/],
  [/microwave/, ['microwaves'], /microwave/],
  [/air fryer/, ['air-fryers'], /fryer/],
  [/robot vacuum/, ['robot-vacuums'], /robot|vacuum/],
  [/vacuum/, ['vacuum-cleaners', 'cordless-vacuums'], /vacuum/],
  [/monitor|display(?! with recipes)|ultrawide/, ['monitors', 'gaming-monitors'], /monitor|display/, /arm|mount|stand|bp|blood|baby/],
  [/oled|smart tv|\btv\b/, ['tvs', 'thomson-tvs', 'iffalcon-tvs'], /tv|television/, /remote|mount|stand|stick|cover|box|antenna/],
  [/gaming laptop/, ['gaming-laptops'], /laptop/],
  [/laptop stand/, ['laptop-stands'], /stand/],
  [/laptop|macbook/, ['laptops', 'macbook'], /laptop|macbook/],
  [/desktop pc|gaming pc|tower/, ['desktop-computers'], /desktop|pc|computer/],
  [/ipad|tablet/, ['tablets', 'ipad'], /ipad|tablet/],
  [/playstation|ps5/, ['playstation-console'], /console/],
  [/nintendo|switch 2/, ['nintendo-switch-console'], /console/],
  [/imac/, ['imac'], /imac/],
  // the research found only game codes and cases for Xbox, no console: no button until a restock finds a real one
  [/xbox/, [], null],
  [/headphones|earbuds/, ['headphones'], /headphone|earbud/],
  [/speaker|soundbar/, ['speakers'], /speaker|soundbar/],
  [/mouse/, ['computer-mouse', 'gaming-mouse', 'mouse'], /mouse/],
  [/piano|\d+-key/, ['digital-pianos', 'keyboards-and-pianos'], /piano|keyboard/],
  [/keyboard(?! piano)/, ['keyboards', 'gaming-keyboards', 'keyboard'], /keyboard/],

  [/router|mesh wi-?fi/, ['routers'], /wi-?fi|mesh|wireless|dual band|tp-link|mbps/],
  [/nest cam|security cam|indoor cam|camera/, ['security-cameras'], /camera|cam\b/],
  [/smart bulb/, ['smart-bulbs'], /bulb/],
  [/smart plug/, ['smart-plugs'], /plug/],
]
const inchIn = (t) => Number((String(t).match(/(\d{2,3})(?:\.\d+)?\s*(?:"|”|inch)/) || [])[1] || 0)
export function closestByWhat(product, shelf) {
  if (!shelf?.length || !product?.name) return null
  const n = ` ${String(product.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/"[^"]*"/g, ' ')} `
  // its main part (before " — finish" or "(…)"), so "Bistro Table + 2 Chairs" is a table set and a colour name doesn't steer it
  const main = n.split(/\s[—·–]\s|\(/)[0]
  const rule = CLOSE_BY_WHAT.find(([re]) => re.test(main))
  if (!rule) return null
  const [, subs, nameRe, notRe, minShared = 0] = rule
  if (!subs.length) return null
  const kidsPiece = /\bkids?\b|children|toddler|montessori|bunk|teepee/.test(n)
  const mine = new Set(wordsOf(n))
  let best = null
  let bestS = -Infinity
  for (const x of shelf) {
    const sub = String(x.sub || '')
    if (!subs.some((w) => (w.startsWith('-') ? sub.endsWith(w) : sub === w || sub.startsWith('req-') && sub.includes(w)))) continue
    if (!nameRe.test(x.head || x.n)) continue
    if (notRe && notRe.test(x.n) && !notRe.test(n)) continue
    // books: no religious, exam, colouring or children's books unless the piece says so
    if (subs[0] === '-books' && /religious|test-prep|workbooks|textbooks|coloring|kindle|childrens|board-books|picture-books|puzzle/.test(sub) && !kidsPiece) continue
    if (NOT_FOR.some((w) => wordIn(x.n, w) && !n.includes(w))) continue
    if (!kidsPiece && /\b(kids?|baby|toddler|children)\b/.test(x.n)) continue
    let s = 0
    for (const w of wordsOf(x.n)) if (mine.has(w)) s += 1
    if (minShared) {
      // books: a shared topic word beyond book / set / collection
      const topic = wordsOf(x.n).filter((w) => mine.has(w) && !/^(book|set|collection|library|edition|bundle|stack)$/.test(w)).length
      if (topic < minShared) continue
    }
    // the size nearest the piece's own, then its own brand: a 55" TV opens a 55" one, an LG TV an LG
    if (otherThing(n, x)) continue
    s += screenFit(product, x)
    if (s < -20) continue
    s += (x.trend || 0) / 100
    if (s > bestS) (bestS = s), (best = x)
  }
  return best
}
