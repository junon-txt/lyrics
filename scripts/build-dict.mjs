// Builds src/data/glyphs.json: meaning + readings for every ideogram used in any
// lyrics.txt, from the Unicode Han Database (Unihan). Run after adding CJK lyrics:
//   npm run dict
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const cache = join(root, '.cache')
const readings = join(cache, 'Unihan_Readings.txt')
const CJK = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3007]|[\uD840-\uD87F][\uDC00-\uDFFF]/gu

if (!existsSync(readings)) {
  mkdirSync(cache, { recursive: true })
  console.log('Downloading Unihan.zip from unicode.org…')
  execFileSync('curl', ['-sSfL', '-o', join(cache, 'Unihan.zip'), 'https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip'])
  execFileSync('unzip', ['-o', '-q', join(cache, 'Unihan.zip'), 'Unihan_Readings.txt', '-d', cache])
}

const songsDir = join(root, 'src/content/songs')
const chars = new Set()
for (const d of readdirSync(songsDir)) {
  const f = join(songsDir, d, 'lyrics.txt')
  if (existsSync(f)) for (const ch of readFileSync(f, 'utf8').match(CJK) || []) chars.add(ch)
}

const want = new Map([...chars].map((c) => [`U+${c.codePointAt(0).toString(16).toUpperCase()}`, c]))
const out = {}
for (const line of readFileSync(readings, 'utf8').split('\n')) {
  const [cp, field, value] = line.split('\t')
  const ch = want.get(cp)
  if (!ch) continue
  const e = (out[ch] ??= {})
  if (field === 'kDefinition') e.d = value
  else if (field === 'kJapanese') e.ja = value          // katakana = on'yomi, hiragana = kun'yomi
  else if (field === 'kMandarin') e.py = value
}
// 々 (repetition mark) has no Unihan definition.
if (chars.has('々')) out['々'] = { d: 'repeats the previous kanji' }

const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]))
writeFileSync(join(root, 'src/data/glyphs.json'), JSON.stringify(sorted, null, 0).replace(/},/g, '},\n') + '\n')
const missing = [...chars].filter((c) => !out[c])
console.log(`glyphs.json: ${Object.keys(out).length} characters${missing.length ? `, no data for: ${missing.join(' ')}` : ''}`)
