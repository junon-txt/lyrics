import { getCollection } from 'astro:content'
import glyphDict from '../data/glyphs.json'
import { cjkChars } from './parse.js'

const lyricsFiles = import.meta.glob('../content/songs/*/lyrics.txt', { query: '?raw', import: 'default', eager: true })

export async function allSongs() {
  const entries = await getCollection('songs')
  return entries.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title))
}

// Everything the client components need for one song (serialised into islands).
export function songData(entry) {
  const folder = entry.filePath.split('/').slice(-2, -1)[0]
  const lyrics = lyricsFiles[`../content/songs/${folder}/lyrics.txt`] ?? ''
  const glyphs = {}
  if (entry.data.languages.some((l) => l.script !== 'latin')) {
    for (const ch of cjkChars(lyrics)) if (glyphDict[ch]) glyphs[ch] = glyphDict[ch]
  }
  const { slug, title, artist, languages, view, notes, accent } = entry.data
  return { id: slug, title, artist, accent, languages, view, notes, lyrics, glyphs }
}

export async function songBySlug(slug) {
  const entry = (await allSongs()).find((e) => e.data.slug === slug)
  return entry && songData(entry)
}
