// Lyrics text format — see README.md.
//
//   [Chorus]                 section label (also starts a new stanza)
//   ja: 言葉{光|ひかり|light}   one line, one language; consecutive prefixed lines
//   romaji: kotoba hikari    belong to the same lyric line until a blank line
//   en: words, light
//
//   A line without a known prefix is a whole lyric line in the first language.
//   For prefixed files, "---" starts a new stanza; for plain files a blank line does.
//   "// ..." lines are comments.

export const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3007]|[\uD840-\uD87F][\uDC00-\uDFFF]/
export const CJK_RE_G = new RegExp(CJK_RE.source, 'g')
const GLOSS_RE = /\{([^{}|]+)\|([^{}|]*)(?:\|([^{}]*))?\}/g

export function parseLyrics(text, languages) {
  const codes = new Set(languages.map((l) => l.code))
  const first = languages[0].code
  const lines = []
  let group = null
  let section = null
  let gap = false
  let blankRun = 0

  const flush = () => {
    if (!group) return
    group.n = lines.length + 1
    if (section) { group.section = section; section = null }
    if (gap && lines.length) group.gap = true
    gap = false
    lines.push(group)
    group = null
  }

  for (const raw of text.split(/\r?\n/)) {
    const s = raw.trim()
    if (!s) { if (group && !group.plain) flush(); blankRun++; continue }
    const afterBlank = blankRun > 0
    blankRun = 0
    if (s.startsWith('//')) continue
    if (s === '---') { flush(); gap = true; continue }
    const sec = s.match(/^\[(.+)\]$/)
    if (sec) { flush(); section = sec[1]; gap = true; continue }
    const m = s.match(/^([A-Za-z][\w-]*):\s?(.*)$/)
    if (m && codes.has(m[1])) {
      if (!group || group.plain || group.texts[m[1]] !== undefined) { flush(); group = { texts: {} } }
      group.texts[m[1]] = m[2]
    } else {
      flush()
      if (afterBlank && lines.length) gap = true
      group = { texts: { [first]: s }, plain: true }
      flush()
    }
  }
  flush()
  return lines
}

// Split a line into tokens: plain text, single ideograms, and {word|reading|meaning} glosses.
export function tokenize(str) {
  const out = []
  let pos = 0
  const pushText = (s) => {
    for (const ch of s) {
      if (CJK_RE.test(ch)) out.push({ t: 'glyph', s: ch, start: pos })
      else if (out.length && out[out.length - 1].t === 'text') out[out.length - 1].s += ch
      else out.push({ t: 'text', s: ch, start: pos })
      pos += ch.length
    }
  }
  let last = 0
  for (const m of str.matchAll(GLOSS_RE)) {
    pushText(str.slice(last, m.index))
    out.push({ t: 'gloss', s: m[1], reading: m[2], meaning: m[3] || '', start: pos })
    pos += m[1].length
    last = m.index + m[0].length
  }
  pushText(str.slice(last))
  return out
}

export const plainText = (str) => str.replace(GLOSS_RE, '$1')

export function cjkChars(str) {
  return [...new Set(plainText(str).match(CJK_RE_G) || [])]
}

// Cut tokens at highlight boundaries and group the pieces by the range covering them.
// Glyphs and glosses are atomic: a range covers them if it overlaps at all.
export function segment(tokens, ranges) {
  const pieces = []
  for (const tok of tokens) {
    const end = tok.start + tok.s.length
    if (tok.t !== 'text') { pieces.push({ tok, start: tok.start, end }); continue }
    const cuts = new Set([tok.start, end])
    for (const r of ranges) for (const p of [r.start, r.end]) if (p > tok.start && p < end) cuts.add(p)
    const sorted = [...cuts].sort((a, b) => a - b)
    for (let i = 0; i < sorted.length - 1; i++) {
      pieces.push({
        tok: { t: 'text', s: tok.s.slice(sorted[i] - tok.start, sorted[i + 1] - tok.start) },
        start: sorted[i], end: sorted[i + 1],
      })
    }
  }
  const groups = []
  for (const p of pieces) {
    const cover = ranges.find((r) => r.start < p.end && r.end > p.start) || null
    const prev = groups[groups.length - 1]
    if (prev && prev.cover === cover) prev.pieces.push(p)
    else groups.push({ cover, pieces: [p] })
  }
  return groups
}
