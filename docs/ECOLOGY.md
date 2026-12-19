# Étude Ecology — how it works

Live at **nexaedits.com/ecology** (top bar → "Ecology", or the studio's ⋯ menu → "Ecology · eco choices").

## What members get
- **166 items in 14 categories** (apparel, towels & sheets, bamboo, cotton, pens & stationery, straws, eyewear, wooden toys,
  home décor, foodservice & packaging, personal care, kitchen, cleaning, garden) and **30 root ideas** (home vs industrial
  compost, mycelium, biochar, watersheds, circularity, microplastics, PFAS, bio-based ≠ biodegradable, GOTS, FSC,
  OEKO-TEX, EN 13432, ASTM D6400, OK compost HOME, OK biodegradable SOIL/MARINE, BPI, Cradle to Cradle…).
- Every item has an **end-of-life type** — `home_compostable`, `industrial_compostable`, `biodegradable_marine_or_soil`,
  `recyclable`, `reusable`, `mixed_check_components` — plus **conditions & caveats**, a **part-by-part breakdown** for
  multi-part items (a part can also be "no eco route"), a **confidence score**, a **verification status** and a
  **last-reviewed date**. "Greenwash alert" items (melamine "bamboo fibre" cups, oxo-degradable bags, stone paper,
  sugarcane-PE toys) are listed so people can spot them.
- **Instant search** with typo tolerance ("bamboo toothbrsh"), synonyms incl. Indian names (tencel→lyocell, reetha→soapnut,
  matka, jhola, gamla), and **part-aware filters**: plastic-free (every part), every part home-compostable, multi-part only.
- **Studio Catalogue: All · Eco choices · Luxury.** The member chooses, in every room and every style (Milanese Quiet
  Luxury included). Pieces whose name states a natural material carry a leaf (Jute, Rattan & cane, Linen, Wool,
  Terracotta, Ceramic, Cork, Beeswax, Paper shade, Solid wood…). "· partly" = only part of it is natural (e.g. a linen
  sofa with foam inside). Colour words are not materials ("Terracotta Velvet" gets no leaf). Tapping a leaf opens the
  full record. No prices; shop links stay the existing exact /dp/ Amazon links.

## Files
| | |
|---|---|
| `src/ecology/schema.ts` | Types: EcologyItem, Component, RootNode, Synonym, Source, ResearchRun, Candidate |
| `src/ecology/data/items/*.json` | The catalog, one file per category |
| `src/ecology/data/roots.json`, `sources.json`, `synonyms.json` | Root ideas, public sources, search synonyms |
| `src/ecology/data/research_runs.json` | Log of every seed / fix / link-check / research run |
| `src/ecology/data/candidates.json` | Research finds waiting for review — **never shown on the site** |
| `src/ecology/validate.ts` | Lint rules (industrial items must say "industrial", parts that end differently ⇒ mixed, low confidence ⇒ needs_review, …) |
| `src/ecology/search.ts` | Search + filters · `src/ecology/ecoMatch.ts` studio leaf badges · `src/EcologySection.jsx` the page |
| `scripts/ecology/*.mjs` | `npm run ecology:validate`, `ecology:fix`, `ecology:links`, `ecology:research` |
| `.github/workflows/ecology-nightly.yml` | The nightly job |

## The nightly job (GitHub Actions — free minutes, runs while every computer is off)
Every night at 20:17 UTC (01:47 IST), before the server's own 22:30 UTC update:
1. **Safe auto-fixes** (no approval): formatting, missing/duplicate slugs, enum spelling, de-duplication, low-confidence ⇒
   needs_review, dead-link quarantine. Never changes a claim. Will not quarantine more than 10% by itself.
2. **Link check**: a source is "dead" only after a hard 404/410/no-domain **two nights in a row**; if most links fail at
   once it is treated as a network problem and nothing changes.
3. **Validate + all tests + TypeScript + build.** Only if all pass are the safe fixes committed to `main`.
4. **Research** (Wikipedia's free category API — no key, no cost) ⇒ new finds go into a **pull request** for a person to
   review. Nothing reaches members until a real record is written.
5. Any failure ⇒ one GitHub issue "Ecology nightly failed" (later failures comment on it). Nothing is published.

## Owner steps (one-time, all free)
1. GitHub → **Etude** repo → Settings → Actions → General → Workflow permissions: choose **Read and write permissions** and
   tick **Allow GitHub Actions to create and approve pull requests**. (Needed for the fix commits, research PRs and issues.)
2. *(Optional, for fully automatic deploys)* Create a fine-grained token (GitHub → Settings → Developer settings →
   Fine-grained tokens) with **Contents: Read and write** on **Alpha-Trend** only. Add it to the **Etude** repo →
   Settings → Secrets and variables → Actions → New secret, name `ALPHA_DEPLOY_TOKEN`. Without it, deploys stay manual.
3. Run it once by hand: Etude repo → Actions → "Ecology nightly" → Run workflow.

Cost: GitHub Actions minutes are free (2,000/month on a free account for private repos; one run ≈ 5–8 min ⇒ ~250 min/month).
If the free minutes ever ran out, GitHub simply pauses the job — it does not charge unless a spending limit is set.

## Honesty notes
- Étude does not lab-test anything. Records are written against the public sources listed and labelled with how sure we are.
- 14 items are marked "needs review" and show that label on the site.
- Leaf badges are read from the product **name** ("Material match — check the listing"), not from a certificate.
