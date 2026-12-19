// The member's Catalogue choice — All · Eco choices · Luxury — shared by the studio Catalogue and the Ecology page.
import { useSyncExternalStore } from 'react'

const KEY = 'etude-catalog-mode'
const MODES = ['all', 'eco', 'luxury']
let mode = (() => {
  try {
    const m = localStorage.getItem(KEY)
    return MODES.includes(m) ? m : 'all'
  } catch {
    return 'all'
  }
})()
const subs = new Set()
export function setCatalogMode(m) {
  if (!MODES.includes(m) || m === mode) return
  mode = m
  try {
    localStorage.setItem(KEY, m)
  } catch {
    /* private mode: keep it in memory */
  }
  subs.forEach((f) => f())
}
export const getCatalogMode = () => mode
export function useCatalogMode() {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => mode, () => 'all')
}
