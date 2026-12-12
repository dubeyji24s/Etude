# Étude: 3D Interiors & Global Shopping

A single-page, cinematic 3D interior design and global shopping app. It builds to a single self-contained HTML file.
It is built with React 19, three.js, @react-three/fiber, drei, postprocessing and Tailwind 4.
All geometry, textures, art and screens are procedural, so there are no external 3D or image assets and no glTF files.

## Members' entrance (sign in / create account, 18+)
The first screen is the Maison entrance: live 3D room "slides" (Living, Bedroom, Kitchen, Balcony, Study) with masked headline reveals and progress bars, beside the members' panel.
- **Become a member** (name, email, password, date of birth, 18+ confirmation), **Sign in**, **Continue with Google**, **Forgot password**.
- **Age:** under 18 is refused. Google sign-ins, and members on a new device, confirm their date of birth before entering.
- Entering plays a "doors part" transition into the app. The member's initial in the top bar opens a sign-out menu.
- **Auth** lives in `src/auth.js` (Firebase Authentication). Put your Firebase web config in a `.env` file (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`), enable Email/Password and Google in the Firebase console, add your domain to Authorized domains, then build and host `dist/`.
- **Without those keys** the build contains no Firebase code and runs in **preview mode**: a private profile in the browser, no password stored, Google sign-in off. The published Claude artifact cannot reach Firebase, so it always runs in preview mode.

## Firebase: where the keys go
- **Sign-in keys:** paste your Firebase web config into **`src/firebase.config.js`** and your project id into **`.firebaserc`**. Full steps: **`functions/README.md`**.
- **Product finder:** `functions/index.js` is a Firebase Cloud Function, `findProduct`, that searches Google Shopping and Google (via Serper.dev, key kept as a Firebase secret). It is members-only and returns exact listings with brand and size, cheapest first, plus the exact Amazon ASIN when found. Paste its URL into `PRODUCT_FINDER_URL`, and every item card shows **Find this exact product**. Prices are used only for ranking and are never displayed.
- **Builds:** `npm run build` makes your website build (live Firebase). `npm run build:artifact` makes the Claude artifact preview (no Firebase code, preview sign-in).

## Design layer
Ink, ivory and champagne (`--ink`, `--ivory`, `--champagne` in `index.css`), slow eased motion (`--ease-lux`): letter-by-letter wordmark, masked line reveals, slide progress bars, `btn-lux` buttons with a light sweep, underline fields with floating labels, a soft cursor ring on desktop, and champagne seams on the stage curtain. Reduced-motion is respected.

## Amazon rules: no prices, no ratings
Amazon Associates allows product prices and ratings only from its own API, refreshed within 24 hours. The app shows **"Price on Amazon"** instead of any price, price tier or rating. The budget meter still uses internal estimates in aggregate. The AI assistant says whether a piece fits the budget and never quotes a price.
- **Exact products:** add ASINs to `EXACT_ASINS` in `App.jsx` (by product id or name). The Buy button then opens that exact product with your tag (`amazon.com/dp/ASIN?tag=…`) instead of a search.
- **Live prices later:** Amazon's Creators API (it replaced PA-API 5 in 2026) opens after 10 qualifying sales in 30 days. It must be called from a server (e.g. a Firebase Cloud Function), never from the page.

## Flow (4 stages, linked by an architectural curtain wipe)
1. **Budget (first screen):** "What would you like to spend?" A log-scale slider, tiers ($1,500 Essentials / $3,500 Comfortable / $7,500 Elevated / $15,000+ Signature / Unlimited) and a type-your-own field. A live panel shows what that budget loads in each room (piece count and tier mix). The budget drives every later step.
2. **Aesthetic:** Obsidian Minimalist, Warm Organic Modern, Neo-Tokyo Cyber Loft, Milanese Quiet Luxury. Hovering a card restyles the 3D room behind it. **Customize Rainbow** opens a gradient picker (2–5 colours, presets, "Surprise me"); see below.
3. **Room:** Master Bedroom & Lounge Suite, Executive Office & Creative Studio, Luxury Living Room & Lounge, Chef's Kitchen & Breakfast Bar, or Kids' Room & Play Corner. Picking one plans the room for your budget and opens the studio.
4. **Studio:**
   - a live 3D room
   - camera presets (Full Room, Hero Focus, Top-Down Blueprint, Cinematic Auto-Orbit)
   - a swap/toggle dock and a Budget Guardian meter (with "Re-plan this room for my budget")
   - the Global Catalog, the Photo-to-3D uploader, and the Shop & Build drawer
   - "← Budget" returns to the budget screen

## Pricing (no fixed prices shown)
`SHOW_PRICES = false`. A customer pays **Amazon's live price for each exact product + one quote from their setup crew** for delivery, packing, shipping and setup, confirmed before anything is charged. The UI shows a $–$$$$ price tier with "Live price on Amazon", and the Budget Guardian shows % of budget. Internal estimates only steer the budget planner. Set `SHOW_PRICES = true` to show dollar estimates again.

## My Home 3D (floor plan → walkable home)
"Upload floor plan" (room picker), "My Home 3D" (header) or "My Home" (studio) opens `HomeStudio`.
- **Upload** one plan per floor (Floor 1, Floor 2, … up to 4) for an apartment, flat, house or duplex. A sample two-storey plan is built in.
- **Walls** are traced on the device (`detectWalls`): Otsu threshold, stroke-thickness filter (drops text, dimension lines and door arcs), then greedy-meshed boxes.
- **Rooms** (`buildFloor`): door gaps are closed to find enclosed spaces, a wider closing finds the outside even through the front door, and rooms grow back to the walls.
- **Claude reads the plan** in the Claude viewer (`readPlanWithClaude`): room names, floor label and overall width from the dimension labels. Elsewhere rooms are named by size and the width is typed in.
- **Walk through** like Street View: click the floor to walk there, drag to look, W A S D or the on-screen arrows, room chips to jump, "Take the stairs" to change floor. **Dollhouse** orbits a cut-away of each floor.
- **Wall colour** comes from a photo of the customer's interior: auto-suggested, or tap a wall in the photo. "Use my wall colour in the studio rooms" carries it into every studio room (`cfg.wallColor`).
- **Furnish** with any catalog piece or the customer's own uploads, drag pieces to move them, rotate 45° and remove. The total shows as % of the budget. The home is saved in this browser (`localStorage['etude.house']`).
- Accuracy depends on the plan: clean architectural plans with solid dark walls work best. Hand sketches or photos taken at an angle may merge or split rooms.

## Patio & Balcony
Outdoor rooms with a sky, lawn, sliding doors, string lights and their own docks:
- **Patio:** sectional, sun loungers or dining for 6; umbrella; fire pit; pergola; planters; outdoor rug.
- **Balcony:** bistro set, loveseat or egg swing; glass railing; rail planters; oxygen plants; lantern.
- **Catalog:** flowers from luxury (orchids, peonies, hydrangea, roses, topiary) to budget, minimal oxygen plants (snake, areca, peace lily, ZZ), and outdoor pieces (chaise, umbrella, fire pit, lantern, bistro, hammock, outdoor sofas).

## Item card: features, pros, Replace or Delete
Click any piece in the 3D room to open its card: brand, category, size, style, price tier, "Why it works" pros, and Buy / Compare links.
- The **×** on the card offers **Replace it** (above) and **Delete** (trash).
- **Replace** asks why (Too big, Too small, Different colour, Cheaper option, More luxurious, Different style, or free text) and ranks catalog replacements. "Use" swaps it in the same spot. "Ask Étude AI" opens the assistant in replace mode: it asks why, searches, and its cards swap the piece in place. "Browse full catalog" makes the next catalog pick a replacement. "Google Shopping" searches the description.
- **Delete** removes dropped-in pieces. Built-in pieces are hidden (`rc.hidden`) and a "Restore removed pieces" button brings them back.

## Design Board (mood board + proposal)
"Board" in the studio opens a client-ready board: a snapshot of the room, the palette (wall colour first), mood tiles and every selection with its Buy link and % of budget. Print / save as PDF, download as an image, or copy the shopping list.

## Your home colour on the first page
"Match my home colour" on the budget page reads the wall colour from a photo of the customer's room (exact sRGB, no colour-space shift). It tints the first page and paints the walls of every studio room.

## Drag to move
In the studio, grab any dropped-in piece and drag it across the floor (orbit pauses while you hold it). Wall art and hanging pieces stay on their walls. The new position is saved with the room.

## Catalog (≈ 500 drop-in pieces + the in-room sets)
`src/catalogFamilies.js` holds product families: chairs (wingback, barrel, swivel, slipper, club, lounge, rocking, dining, wishbone, shell, Windsor, cane, hanging egg, pedestal egg, papasan, bean bag, sling, office, gaming, bar stools), recliners (power, lift, rocker, glider, wall-hugger, modern, home-theater), sofas (chesterfield, track-arm, loveseat, camelback, reclining, futon, daybed), ottomans and benches, beds, tables and desks, lamps and candles, storage, books (stacks, rows with bookends, display books), decor, wall decor, textiles and rugs, plants, **electronics** (OLED / Mini-LED / art TVs, TV easel, soundbars, PlayStation / Xbox / Switch, monitors, iMac, Mac mini, gaming PC towers, laptops, tablets, printers, mesh Wi-Fi, smart displays, speakers, headphones, cameras, VR, robot vacuums, tower fans), **kitchen appliances** (microwave, air fryer, toaster, kettle, blender, espresso, drip coffee, multicooker, stand mixer, mini / wine fridge) and **kids** (kids tablets, audio players, sound machines, karaoke, keyboards, coding robots, bean bags).
Every family has its own procedural 3D model (`GenericModel` cat + shape). Small pieces are styled on furniture tops (coffee table, media console, nightstands, dresser, desk, credenza). Pillows and throws go on the sofa or bed, wall art, mirrors, clocks and curtains are hung on walls, and tall storage stands against a wall.

## Room options
- **Living:**
  - sofas: low modular, L-sectional, curved crescent, cloud deep-seat
  - coffee tables: travertine block, sculptural glass, marble pedestal, nesting rounds
  - toggles: lounge chair, round pouf, media wall, cove LED, lamp, rug, decor, art
- **Bedroom:**
  - beds: platform, upholstered, canopy, curved wingback
  - extra: end-of-bed bench
- **Office:**
  - three desk options
  - extras: reading lounge chair and a fiddle-leaf fig
- **Kitchen:**
  - cabinets: handleless slab, shaker, fluted; uppers: cabinets with LEDs, open shelves, glass fronts
  - island: waterfall stone, butcher block, or a round dining table with 4 chairs
  - always: French-door fridge, range with plaster hood, sink and faucet
  - toggles: counter stools, pendants, espresso machine + stand mixer, kitchen TV, runner, herb planter, cove LED
- **Kids:**
  - beds: bunk with ladder, Montessori house bed with lights, captain's bed with drawers
  - toggles: cloud night light, bunting, kid desk + chair, toy cubes, book ledges, play teepee, bean bag, round play rug
- Sofas use crowned cushion geometry (`cushionGeometry`), pinched throw pillows (`pillowGeometry`), continuous arc bands for curved pieces (`arcBandGeometry`), and fabric bump maps.

## Custom rainbow palette
- `buildCustomStyle(stops)` turns a gradient into a full style: walls, floor, upholstery, rug, throw, ceramics, lighting and a generated gradient artwork.
- `paletteProduct()` and `paletteFind()` re-issue every non-tech product in a gradient colour, named after the nearest design colour (`paletteColorName`, e.g. "Sage", "Terracotta"). Each Amazon/Google link searches for that exact colour.
- While the palette is active, the catalog shows only those palette pieces.
- Presets are in `PALETTE_PRESETS`.

## Add your own product
- Open it from "Add Your Product" in the header, the upload card in the catalog, or "Upload Photo → 3D Item" in the studio dock.
- Drop, browse or paste (Ctrl/⌘+V) a photo or screenshot.
- **Pick the object:** drag a box around the exact product you want (screenshots often show several), then "Scan selected object", or "Use whole image".
- **Identify it exactly with Claude** (inside the Claude artifact viewer only): Claude looks at the selection and returns the category, a precise name, material, colour and a shopping search phrase. It never guesses a brand it cannot see.
- Segmentation compares each pixel to its row's own background, then keeps the largest central blob, so screenshot text and buttons are ignored.
- You can set your own name, price and product link. The link becomes a "Your link" buy button.

## Budget Guardian
- `planRoom(room, style, budget)` searches every swap/toggle combination. For each slot it picks a tier: Atelier (signature), Trending, or Smart Buy.
- It greedily downgrades the tier that loses the least score per dollar until the room fits the budget.
- Score = pieces + ratings + signature/default-variant bonuses.
- Every edit goes through `mutate()`. If an edit raises the total past the limit, the frosted alert appears:
  - "Stop Here & Revert Last Item" restores the previous room.
  - "Continue Building Above Limit" raises the budget to the new total, rounded up to $100.

## Configuration (all in `src/App.jsx`)
| What | Where |
| --- | --- |
| Amazon Associates tag | `AMAZON_AFFILIATE_TAG` |
| Exact product links | `AFFILIATE_LINKS[productId]`; anything missing falls back to a tagged Amazon search + Google Shopping search |
| In-room products per style (signature tier) | `CATALOG_SOURCE` |
| Trending / Smart Buy alternates per slot | `ALTERNATES` |
| Free-standing catalog finds (drop-in items) | `CATALOG_FINDS` + `src/catalogFamilies.js` (`FAMILIES`) |
| Show / hide dollar prices | `SHOW_PRICES` |
| Combined export | `GLOBAL_PRODUCT_CATALOG` |
| White-glove fee ($349–$699 by piece count) | `WHITE_GLOVE`, `whiteGloveFee()` |
| Budget tiers | `BUDGET_TIERS` |
| Sponsored partner card | `FEATURED_PARTNER` |
| Concierge / bulk order backend | `submitInstallRequest(payload)`: currently stores in localStorage; swap in a `fetch` to your API. The payload includes the full layout blueprint (zones, coordinates, lighting mood). |

Product names are "-inspired" placeholders, and brands are fictional. Prices are realistic estimates. Replace them with your real feeds.

## AI Photo-to-3D
The upload modal runs entirely in the browser:
- It segments the foreground against the photo's border colour.
- It reads the silhouette's aspect, fill and band profile to guess the category.
- It takes the dominant colour hex and infers a material.
- It then spawns a proportional procedural model.

- **Exact look & exact colour** (on by default): the photo itself is cut out (`cutoutPhoto`) and becomes the 3D piece (`PhotoModel`, stacked layers for depth and a real shadow). Its pixels are shown with the tone mapping undone in the shader, so the colour on screen is the colour in the photo. Untick it for a re-modelled version in the room's style.
- Limit: one photo shows one side. The back and sides are the photo's silhouette, not a true 360° scan; full reconstruction needs a paid image-to-3D service.

The multi-step "AI scan" is a staged UI over these heuristics. In the Claude viewer, Claude identifies the piece from the photo.

## Étude AI (shopping assistant)
"Ask Étude AI" (header and studio) opens a chat that runs on the artifact's built-in Claude (`claude.use("sample")`), on the **viewer's own Claude account**, so it costs the app owner nothing. It asks clarifying questions, compares options with trade-offs and shows product cards.
- Grounded with page tools: `get_room_state`, `search_catalog` (the whole catalog) and `show_products` (cards with "Drop into my 3D room", Google Shopping and Amazon buttons).
- Accuracy rules in its brief: no live internet, so it never invents prices, ratings or specs; current prices and newest models come from the live Google Shopping / Amazon links.
- It is hidden where Claude is not available (outside the Claude artifact viewer). Live Google Search inside the page is not possible: Google's Search API is paid and a published artifact cannot call outside servers.

## Run
```bash
npm install
npm run dev
npx vite build   # → dist/index.html (one self-contained file)
```

## Room colour from camera, video or screenshot

The "Match my room colour" chip on the first page and the wall-colour step in My Home 3D open one picker with three choices:

1. **Use my camera**: live camera in the app (computer webcam, phone, or any connected camera). *Take photo* reads one frame; *Scan the room* records about 4 seconds while you pan and averages 16 frames.
2. **Take a photo or video**: on phones this opens the native camera app (photo or video). On computers it picks a photo or video file. Videos are sampled at up to 12 frames.
3. **Buying a home?**: upload a listing screenshot or photo.

The picker finds the colours, picks the most wall-like one (large, upper frame, light, low saturation), and lets the user tap the picture for an exact pixel or fine-tune the colour. Everything is read on the device; nothing is uploaded. A live camera needs HTTPS (Firebase Hosting provides it). Inside the Claude artifact preview the browser may block the camera, so options 2 and 3 still work there.

## Tests and CI
`npm test` runs the regression tests in `tests/` (Vitest):
- **Budget fit** (`budgetPlanner.test.js`): for every room, style and budget tier the planner never returns a room above the budget when it says it fits, its total matches the Budget Guardian meter, more budget never gives a worse room, and an unlimited budget always fits.
- **Room presets** (`roomPresets.test.js`): every room type in `src/roomTypes.js` sits on a real base, switches off only pieces that base has, forces only real switches, and is still planned within budget.
- **Budget input** (`budgetInput.test.js`): rupee conversion and formatting, tier labels, the budget slider's marks and steps, and the budgets Louis reads from a message ("under ₹50,000", "1.5 lakh", "$500").
- **Room fit** (`roomFit.test.js`): every room type at ₹1L to ₹15L keeps its defining piece and its seats (a home cinema always has at least 3), says honestly when it doesn't fit, and always fits from ₹3L up. It runs the same checks as `npm run test:roomfit`, without a browser.
- **Louis** (`louis.test.js`): rooms he composes and pieces he finds stay within the budget.

GitHub Actions (`.github/workflows/ci.yml`) runs the tests and both builds on every push and pull request. Add a new test whenever a bug is fixed, so it cannot come back.
