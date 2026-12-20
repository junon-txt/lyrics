import { useEffect, useState } from 'preact/hooks'

export function createStore(initial) {
  let value = initial
  const subs = new Set()
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next
      subs.forEach((f) => f(value))
    },
    sub(f) { subs.add(f); return () => subs.delete(f) },
  }
}

export function useStore(store) {
  const [v, setV] = useState(store.get())
  useEffect(() => { setV(store.get()); return store.sub(setV) }, [store])
  return v
}

const hasWindow = typeof window !== 'undefined'
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const write = (key, v) => { try { v == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)) } catch {} }

// A store backed by localStorage. Starts at `initial` (so server HTML and first client
// render agree) and loads the saved value once a component calls load().
function persistent(key, initial) {
  const s = createStore(initial)
  let loaded = false
  const set = s.set
  s.set = (next) => { set(next); write(key, s.get() === initial ? null : s.get()) }
  s.load = () => {
    if (loaded || !hasWindow) return
    loaded = true
    const saved = read(key)
    if (saved != null) set(saved)
    window.addEventListener('storage', (e) => { if (e.key === key) set(read(key) ?? initial) })
  }
  return s
}

const memo = (fn) => { const m = new Map(); return (k, ...a) => (m.has(k) ? m.get(k) : (m.set(k, fn(k, ...a)), m.get(k))) }

// User override of a song's view. null = follow the song's defaults.
export const viewOverride = memo((songId) => persistent(`lyrics:view:${songId}`, null))

// User highlights / comments: [{ id, n, lang, start, end, quote, note, color, at }]
export const userNotes = memo((songId) => persistent(`lyrics:notes:${songId}`, []))

// Songs rendered on this page, by id, so page-level overlays can reach their data.
export const songs = new Map()

export const focusLine = createStore(null)   // { song, n, at }
export const tip = createStore(null)         // glyph / word tooltip
export const selMenu = createStore(null)     // "Highlight / Note" menu for a text selection
export const editor = createStore(null)      // note editor / viewer
export const drawer = createStore(false)     // mobile lyrics drawer open?

export function effectiveView(song, override) {
  const codes = song.languages.map((l) => l.code)
  const d = song.view
  const v = { mode: d.mode, show: d.show ?? codes, tab: d.tab ?? codes[0], ruby: d.ruby, ...(override || {}) }
  v.show = codes.filter((c) => v.show.includes(c))
  if (!v.show.length) v.show = [codes[0]]
  if (!codes.includes(v.tab)) v.tab = codes[0]
  return v
}
