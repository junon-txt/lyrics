import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { useStore, tip, selMenu, editor, userNotes, focusLine, drawer, songs } from '../lib/store.js'

const COLORS = ['amber', 'rose', 'sky', 'sage']

// Page-level layers: ideogram tooltip, selection menu, note editor; plus line-reference
// links (<L n="3">…</L> in the essay) that point at lines in the lyrics panel.
export default function Overlays() {
  const t = useStore(tip)
  const m = useStore(selMenu)
  const ed = useStore(editor)

  useEffect(() => {
    let timer
    const onSel = () => { clearTimeout(timer); timer = setTimeout(readSelection, 180) }
    const onScroll = () => { if (tip.get()) tip.set(null) }
    const onDown = (e) => {
      if (tip.get()?.pinned && !e.target.closest('.g, .w, .tip')) tip.set(null)
    }
    const onKey = (e) => { if (e.key === 'Escape') { tip.set(null); selMenu.set(null); editor.set(null) } }
    const ref = (e) => {
      const a = e.target.closest?.('.lref')
      if (!a) return
      const song = a.dataset.song || [...songs.keys()][0]
      const n = +a.dataset.line
      if (e.type === 'click') {
        e.preventDefault()
        if (matchMedia('(max-width: 999px)').matches) drawer.set(true)
      } else if (e.pointerType !== 'mouse') return
      focusLine.set({ song, n, at: Date.now() })
    }
    const unref = (e) => {
      if (e.pointerType === 'mouse' && e.target.closest?.('.lref')) focusLine.set(null)
    }
    document.addEventListener('selectionchange', onSel)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', ref)
    document.addEventListener('pointerover', ref)
    document.addEventListener('pointerout', unref)
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      document.removeEventListener('selectionchange', onSel)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', ref)
      document.removeEventListener('pointerover', ref)
      document.removeEventListener('pointerout', unref)
      window.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [])

  return (
    <>
      {t && <Tip t={t} />}
      {m && !ed && <SelMenu m={m} />}
      {ed && <Editor ed={ed} />}
    </>
  )
}

// --- selection → { song, n, lang, start, end, quote } --------------------------------

function offsetIn(el, node, off) {
  const r = document.createRange()
  r.setStart(el, 0)
  r.setEnd(node, off)
  const f = r.cloneContents()
  f.querySelectorAll('rt').forEach((x) => x.remove())
  return f.textContent.length
}

function lineText(el) {
  const c = el.cloneNode(true)
  c.querySelectorAll('rt').forEach((x) => x.remove())
  return c.textContent
}

function readSelection() {
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !sel.rangeCount) { selMenu.set(null); return }
  const range = sel.getRangeAt(0)
  const el = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest('.lt')
  if (!el) { selMenu.set(null); return }
  const songId = el.closest('[data-song]').dataset.song
  const text = lineText(el)
  const start = offsetIn(el, range.startContainer, range.startOffset)
  const end = el.contains(range.endContainer) ? offsetIn(el, range.endContainer, range.endOffset) : text.length
  // trim whitespace at the edges
  let s = start, e = end
  while (s < e && /\s/.test(text[s])) s++
  while (e > s && /\s/.test(text[e - 1])) e--
  if (e <= s) { selMenu.set(null); return }
  const rects = range.getClientRects()
  const rect = rects[rects.length - 1] || range.getBoundingClientRect()
  selMenu.set({
    song: songId, rect,
    draft: { n: +el.dataset.n, lang: el.dataset.lang, start: s, end: e, quote: text.slice(s, e), note: '', color: 'amber' },
  })
}

// --- positioning ---------------------------------------------------------------------

function usePlace(rect, gap = 8) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: '-9999px', top: '-9999px' })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !rect) return
    const w = el.offsetWidth, h = el.offsetHeight
    const vw = window.innerWidth, vh = window.innerHeight
    let left = rect.left + rect.width / 2 - w / 2
    left = Math.max(8, Math.min(left, vw - w - 8))
    let top = rect.bottom + gap
    if (top + h > vh - 8) top = Math.max(8, rect.top - h - gap)
    setPos({ left: `${left}px`, top: `${top}px` })
  }, [rect])
  return [ref, pos]
}

// --- tooltip -------------------------------------------------------------------------

function readingsJa(ja = '') {
  const parts = ja.split(' ').filter(Boolean)
  return {
    on: parts.filter((p) => /[\u30A0-\u30FF]/.test(p)).join('、'),
    kun: parts.filter((p) => /[\u3040-\u309F]/.test(p)).join('、'),
  }
}

function Glyph({ ch, info, script }) {
  if (!info) return <div class="tip__row"><span class="tip__ch">{ch}</span><span class="tip__muted">no entry</span></div>
  const { on, kun } = readingsJa(info.ja)
  return (
    <div class="tip__row">
      <span class="tip__ch" lang={script}>{ch}</span>
      <span>
        {script === 'ja' && (on || kun) && (
          <span class="tip__read" lang="ja">
            {on && <span><i>on</i> {on}</span>}
            {kun && <span><i>kun</i> {kun}</span>}
          </span>
        )}
        {script === 'zh' && info.py && <span class="tip__read">{info.py}</span>}
        <span class="tip__def">{info.d || '—'}</span>
      </span>
    </div>
  )
}

function Tip({ t }) {
  const [ref, pos] = usePlace(t.rect, 6)
  const isWord = t.s != null
  const chars = isWord ? [...t.s].filter((c) => t.glyphs[c]) : [t.ch]
  return (
    <div class="tip notranslate" translate="no" ref={ref} style={pos} role="tooltip">
      {isWord && (
        <div class="tip__word">
          <span class="tip__w" lang={t.script}>{t.s}</span>
          {t.r && <span class="tip__wr" lang={t.script}>{t.r}</span>}
          {t.m && <span class="tip__wm">{t.m}</span>}
        </div>
      )}
      {chars.map((c) => <Glyph ch={c} info={t.glyphs[c]} script={t.script} />)}
    </div>
  )
}

// --- selection menu ------------------------------------------------------------------

function newId() { return Math.random().toString(36).slice(2, 10) }

function saveNote(song, draft) {
  const store = userNotes(song)
  const list = store.get()
  if (draft.id) store.set(list.map((n) => (n.id === draft.id ? { ...n, ...draft } : n)))
  else store.set([...list, { ...draft, id: newId(), at: Date.now() }])
}

function SelMenu({ m }) {
  const [ref, pos] = usePlace(m.rect)
  const highlight = (color) => {
    saveNote(m.song, { ...m.draft, color })
    window.getSelection()?.removeAllRanges()
    selMenu.set(null)
  }
  const note = () => {
    editor.set({ song: m.song, rect: m.rect, draft: m.draft })
    window.getSelection()?.removeAllRanges()
    selMenu.set(null)
  }
  return (
    <div class="menu" ref={ref} style={pos} onPointerDown={(e) => e.preventDefault()}>
      {COLORS.map((c) => (
        <button class={`swatch hl--${c}`} title={`Highlight (${c})`} aria-label={`Highlight ${c}`} onClick={() => highlight(c)} />
      ))}
      <span class="menu__sep" />
      <button class="menu__btn" onClick={note}>Note</button>
    </div>
  )
}

// --- note editor / viewer ------------------------------------------------------------

function Editor({ ed }) {
  const [ref, pos] = usePlace(ed.rect)
  const [draft, setDraft] = useState(ed.draft)
  const area = useRef(null)
  useEffect(() => { area.current?.focus() }, [])
  const close = () => editor.set(null)
  const save = () => { saveNote(ed.song, draft); close() }
  const remove = () => {
    const store = userNotes(ed.song)
    store.set(store.get().filter((n) => n.id !== draft.id))
    close()
  }
  return (
    <>
      <div class="scrim" onPointerDown={close} />
      <div class="editor notranslate" translate="no" ref={ref} style={pos} role="dialog" aria-label="Note">
        {ed.readOnly ? (
          <>
            <div class="editor__kicker">Author's note</div>
            {ed.readOnly.quote && <q class="editor__quote">{ed.readOnly.quote}</q>}
            <p class="editor__text">{ed.readOnly.text}</p>
            <div class="editor__actions"><span /><button class="btn" onClick={close}>Close</button></div>
          </>
        ) : (
          <>
            <q class="editor__quote">{draft.quote}</q>
            <textarea
              ref={area}
              rows={3}
              placeholder="Your note (optional)"
              value={draft.note}
              onInput={(e) => setDraft({ ...draft, note: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save() }}
            />
            <div class="editor__actions">
              <div class="editor__colors">
                {COLORS.map((c) => (
                  <button class={`swatch hl--${c}`} aria-pressed={draft.color === c} aria-label={c} onClick={() => setDraft({ ...draft, color: c })} />
                ))}
              </div>
              <div>
                {draft.id && <button class="link link--danger" onClick={remove}>Delete</button>}
                <button class="btn" onClick={save}>Save</button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
