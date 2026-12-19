// Shared helpers for the Ecology background jobs. Node 22+ runs the .ts modules directly (type stripping).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const DATA = join(ROOT, 'src', 'ecology', 'data')
export const ITEMS_DIR = join(DATA, 'items')
export const today = () => new Date().toISOString().slice(0, 10)

export const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'))
/** Stable formatting: 2-space JSON + trailing newline, so diffs stay small and reviewable. */
export function writeJSON(file, data) {
  const next = JSON.stringify(data, null, 2) + '\n'
  const prev = existsSync(file) ? readFileSync(file, 'utf8') : ''
  if (prev === next) return false
  writeFileSync(file, next)
  return true
}
export const itemFiles = () => readdirSync(ITEMS_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => join(ITEMS_DIR, f))

/** Everything on disk right now (not the bundled copy), for validate/fix. */
export function loadDisk() {
  const files = itemFiles().map((f) => ({ file: f, items: readJSON(f) }))
  return {
    files,
    roots: readJSON(join(DATA, 'roots.json')),
    sources: readJSON(join(DATA, 'sources.json')),
    synonyms: readJSON(join(DATA, 'synonyms.json')),
    runs: readJSON(join(DATA, 'research_runs.json')),
    candidates: readJSON(join(DATA, 'candidates.json')),
  }
}

export function logRun(run) {
  const file = join(DATA, 'research_runs.json')
  const runs = readJSON(file)
  runs.push({ id: `${run.kind}-${new Date().toISOString().replace(/[:.]/g, '-')}`, started: new Date().toISOString(), candidates_found: 0, candidates_added_for_review: 0, auto_fixes: [], errors: [], notes: '', ...run })
  writeJSON(file, runs.slice(-200)) // keep the last 200 runs
}
