import { useEffect, useRef, useState } from 'preact/hooks'
import LyricsView from './LyricsView.jsx'
import { useStore, viewOverride, userNotes, effectiveView, focusLine, drawer } from '../lib/store.js'

// The full-lyrics column: view switcher, the lyrics, and the reader's notes.
// On narrow screens it becomes a bottom drawer.
export default function LyricsPanel({ song }) {
  const overrideStore = viewOverride(song.id)
  const override = useStore(overrideStore)
  const view = effectiveView(song, override)
  const notes = useStore(userNotes(song.id))
  const open = useStore(drawer)
  const scroller = useRef(null)
  const focus = useStore(focusLine)

  useEffect(() => {
    if (!focus || focus.song !== song.id || !scroller.current) return
    const el = scroller.current.querySelector(`.lyrics--panel .lyrics__line[data-n="${focus.n}"]`)
    if (!el) return
    const box = scroller.current
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    box.scrollTo({ top: top - box.clientHeight / 3, behavior: 'smooth' })
  }, [focus])

  // Store only what differs from the song's defaults; null when nothing does.
  const set = (patch) => {
    const base = effectiveView(song, null)
    const next = { ...(override || {}), ...patch }
    for (const k of Object.keys(next)) if (JSON.stringify(next[k]) === JSON.stringify(base[k])) delete next[k]
    overrideStore.set(Object.keys(next).length ? next : null)
  }
  const toggleShow = (code) => {
    const next = view.show.includes(code) ? view.show.filter((c) => c !== code) : [...view.show, code]
    if (next.length) set({ show: next })
  }
  const hasRuby = /\{[^}|]+\|[^}|]+/.test(song.lyrics)
  const multi = song.languages.length > 1

  return (
    <aside class={`panel notranslate${open ? ' is-open' : ''}`} translate="no" aria-label="Lyrics">
      <button class="panel__handle" onClick={() => drawer.set(!open)} aria-expanded={open}>
        <span>Lyrics</span><span class="panel__chev" aria-hidden="true">{open ? '↓' : '↑'}</span>
      </button>

      {(multi || hasRuby || override) && <div class="panel__bar">
        {multi && (
          <div class="seg" role="group" aria-label="Layout">
            <button aria-pressed={view.mode === 'tabs'} onClick={() => set({ mode: 'tabs' })} title="One language at a time">Tabs</button>
            <button aria-pressed={view.mode === 'stack'} onClick={() => set({ mode: 'stack' })} title="Every selected language under each line">Stacked</button>
          </div>
        )}
        {multi && (
          <div class="chips" role="group" aria-label="Languages">
            {song.languages.map((l) => view.mode === 'tabs'
              ? <button class="chip" aria-pressed={view.tab === l.code} onClick={() => set({ tab: l.code })}>{l.label}</button>
              : <button class="chip" aria-pressed={view.show.includes(l.code)} onClick={() => toggleShow(l.code)}>{l.label}</button>)}
          </div>
        )}
        {hasRuby && (
          <button class="chip chip--ruby" aria-pressed={view.ruby} onClick={() => set({ ruby: !view.ruby })} title="Readings above glossed words">
            <ruby>読<rt>よ</rt></ruby>
          </button>
        )}
        {override && <button class="link panel__reset" onClick={() => overrideStore.set(null)} title="Back to this song's default view">Reset</button>}
      </div>}

      <div class="panel__scroll" ref={scroller}>
        <LyricsView song={song} variant="panel" />
        <NotesList song={song} notes={notes} />
        <p class="panel__hint">
          Hover or tap an ideogram for its meaning. Select words to highlight them or leave a note.
          Notes stay in this browser.
        </p>
      </div>
    </aside>
  )
}

function NotesList({ song, notes }) {
  const store = userNotes(song.id)
  const [msg, setMsg] = useState('')
  const sorted = [...notes].sort((a, b) => a.n - b.n || a.start - b.start)

  const exportNotes = () => {
    const blob = new Blob([JSON.stringify({ song: song.id, notes }, null, 2)], { type: 'application/json' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${song.id}-notes.json` })
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const importNotes = (e) => {
    const file = e.target.files[0]
    if (!file) return
    file.text().then((t) => {
      const data = JSON.parse(t)
      const incoming = Array.isArray(data) ? data : data.notes
      const have = new Set(notes.map((n) => n.id))
      store.set([...notes, ...incoming.filter((n) => !have.has(n.id))])
      setMsg(`Imported ${incoming.length}`)
    }).catch(() => setMsg('Could not read that file'))
    e.target.value = ''
  }

  return (
    <section class="notes">
      <h3 class="notes__title">Your notes{notes.length ? ` · ${notes.length}` : ''}</h3>
      {sorted.length === 0 && <p class="notes__empty">Nothing yet.</p>}
      <ol class="notes__list">
        {sorted.map((n) => (
          <li>
            <button class="notes__item" onClick={() => focusLine.set({ song: song.id, n: n.n, at: Date.now() })}>
              <span class={`notes__dot hl--${n.color}`} />
              <span class="notes__body">
                <q>{n.quote}</q>
                {n.note && <span class="notes__note">{n.note}</span>}
              </span>
              <span class="notes__ln">L{n.n}</span>
            </button>
          </li>
        ))}
      </ol>
      <div class="notes__tools">
        {notes.length > 0 && <button class="link" onClick={exportNotes}>Export</button>}
        <label class="link">Import<input type="file" accept="application/json" onChange={importNotes} hidden /></label>
        {notes.length > 0 && <button class="link" onClick={() => confirm('Delete all your notes for this song?') && store.set([])}>Clear</button>}
        {msg && <span class="notes__msg">{msg}</span>}
      </div>
    </section>
  )
}
