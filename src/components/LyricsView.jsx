import { useEffect, useMemo } from 'preact/hooks'
import { parseLyrics, tokenize, segment, plainText } from '../lib/parse.js'
import { useStore, viewOverride, userNotes, effectiveView, focusLine, tip, editor, songs } from '../lib/store.js'

// The lyrics component. Renders all lines, or the range from..to (an excerpt).
// Every instance of the same song shares view settings, highlights and focus.
export default function LyricsView({ song, from = 1, to = Infinity, variant = 'panel' }) {
  songs.set(song.id, song)
  const lines = useMemo(() => parseLyrics(song.lyrics, song.languages), [song])
  const overrideStore = viewOverride(song.id)
  const notesStore = userNotes(song.id)
  const view = effectiveView(song, useStore(overrideStore))
  const notes = useStore(notesStore)
  const focus = useStore(focusLine)
  useEffect(() => { overrideStore.load(); notesStore.load() }, [])

  const langs = view.mode === 'tabs' ? [view.tab] : view.show
  const byCode = Object.fromEntries(song.languages.map((l) => [l.code, l]))
  const shown = lines.filter((l) => l.n >= from && l.n <= to)

  return (
    <div
      translate="no"
      class={`lyrics notranslate lyrics--${variant} lyrics--${view.mode} ${view.ruby ? 'ruby-on' : 'ruby-off'}`}
      data-song={song.id}
      onPointerOver={onOver}
      onPointerOut={onOut}
      onClick={(e) => onClick(e, song)}
    >
      {shown.map((line, i) => {
        // A line that lacks the selected language (e.g. an untranslated ad-lib) falls back.
        let codes = langs.filter((c) => line.texts[c] != null)
        if (!codes.length) codes = [Object.keys(line.texts)[0]]
        return (
          <>
            {line.section
              ? <div class="lyrics__section">{line.section}</div>
              : line.gap && i > 0 ? <div class="lyrics__gap" /> : null}
            <div
              class={`lyrics__line${focus && focus.song === song.id && focus.n === line.n ? ' is-focus' : ''}`}
              data-n={line.n}
            >
              <button class="lyrics__num" title="Add a note to this line" onClick={() => noteWholeLine(song, line, codes[0])}>
                {line.n}
              </button>
              <div class="lyrics__texts">
                {codes.map((code, k) => (
                  <LineText
                    key={code}
                    song={song}
                    line={line}
                    lang={byCode[code]}
                    primary={k === 0}
                    ranges={rangesFor(song, notes, line, code)}
                  />
                ))}
              </div>
            </div>
          </>
        )
      })}
    </div>
  )
}

function LineText({ line, lang, primary, ranges }) {
  const src = line.texts[lang.code]
  const tokens = useMemo(() => tokenize(src), [src])
  const groups = segment(tokens, ranges)
  return (
    <p class={`lt lt--${lang.script}${primary ? ' lt--primary' : ''}`} lang={langAttr(lang)} data-n={line.n} data-lang={lang.code} data-script={lang.script}>
      {groups.map((g) => {
        const inner = g.pieces.map(renderPiece)
        if (!g.cover) return inner
        return (
          <mark class={`hl hl--${g.cover.color || 'amber'}${g.cover.author ? ' hl--author' : ''}${g.cover.note ? ' has-note' : ''}`} data-hl={g.cover.id}>
            {inner}
          </mark>
        )
      })}
    </p>
  )
}

function renderPiece({ tok }) {
  if (tok.t === 'text') return tok.s
  if (tok.t === 'glyph') return <span class="g" data-ch={tok.s}>{tok.s}</span>
  return (
    <ruby class="w" data-s={tok.s} data-r={tok.reading} data-m={tok.meaning}>
      {tok.s}<rt>{tok.reading}</rt>
    </ruby>
  )
}

const langAttr = (l) => (l.script === 'ja' ? 'ja' : l.script === 'zh' ? 'zh' : l.code.length <= 3 ? l.code : 'en')

// Author notes (from the song's frontmatter) + the reader's own highlights for one line/language.
function rangesFor(song, notes, line, code) {
  const out = []
  const first = Object.keys(line.texts)[0]
  song.notes.forEach((a, i) => {
    if (a.line !== line.n || (a.lang ?? first) !== code) return
    const text = plainText(line.texts[code])
    let start = 0, end = text.length
    if (a.quote) { start = text.indexOf(a.quote); if (start < 0) return; end = start + a.quote.length }
    out.push({ id: `a${i}`, start, end, note: a.text, author: true, color: 'author', quote: a.quote ?? text })
  })
  for (const n of notes) if (n.n === line.n && n.lang === code) out.push(n)
  return out
}

function noteWholeLine(song, line, code) {
  const text = plainText(line.texts[code])
  const el = document.querySelector(`.lyrics--panel [data-n="${line.n}"] .lt[data-lang="${code}"]`) ||
    document.querySelector(`[data-song="${song.id}"] .lt[data-n="${line.n}"][data-lang="${code}"]`)
  editor.set({
    song: song.id,
    rect: el?.getBoundingClientRect(),
    draft: { n: line.n, lang: code, start: 0, end: text.length, quote: text, note: '', color: 'amber' },
  })
}

// --- tooltip events (delegated) -------------------------------------------------------

function tipTarget(e) {
  const t = e.target.closest?.('.g, .w')
  return t && t.closest('.lt[data-script="ja"], .lt[data-script="zh"]') ? t : null
}

function showTip(el, pinned) {
  const song = songs.get(el.closest('[data-song]').dataset.song)
  const script = el.closest('.lt').dataset.script
  tip.set({ el, rect: el.getBoundingClientRect(), pinned, script, glyphs: song.glyphs, ...el.dataset })
}

function onOver(e) {
  if (e.pointerType !== 'mouse') return
  const t = tipTarget(e)
  if (t && tip.get()?.el !== t && !tip.get()?.pinned) showTip(t, false)
}

function onOut(e) {
  if (e.pointerType !== 'mouse') return
  const t = tipTarget(e)
  const cur = tip.get()
  if (t && cur && cur.el === t && !cur.pinned && !t.contains(e.relatedTarget)) tip.set(null)
}

function onClick(e, song) {
  if (e.target.closest('.lyrics__num')) return
  const sel = window.getSelection()
  if (sel && !sel.isCollapsed) return
  const t = tipTarget(e)
  const mark = e.target.closest('mark[data-hl]')
  const mouse = e.pointerType === 'mouse'
  if (mark && (mouse || !t)) { openMark(mark, song); return }
  if (t) {
    const cur = tip.get()
    if (cur && cur.el === t && cur.pinned) tip.set(null)
    else showTip(t, true)
  }
}

function openMark(mark, song) {
  tip.set(null)
  const id = mark.dataset.hl
  const rect = mark.getBoundingClientRect()
  if (id.startsWith('a')) {
    const a = song.notes[+id.slice(1)]
    editor.set({ song: song.id, rect, readOnly: { quote: a.quote, text: a.text } })
  } else {
    const n = userNotes(song.id).get().find((x) => x.id === id)
    if (n) editor.set({ song: song.id, rect, draft: { ...n } })
  }
}
