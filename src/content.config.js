import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const language = z.object({
  code: z.string(),                 // used as the line prefix in lyrics.txt (e.g. "ja:")
  label: z.string(),                // shown in the language switcher
  script: z.enum(['ja', 'zh', 'latin']).default('latin'), // ja/zh → ideogram lookups
})

const songs = defineCollection({
  loader: glob({ pattern: '*/index.mdx', base: './src/content/songs' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    titleOriginal: z.string().optional(),
    artist: z.string(),
    artistOriginal: z.string().optional(),
    album: z.string().optional(),
    year: z.number().optional(),
    accent: z.string().default('#9a3b2a'),
    order: z.number().default(0),
    summary: z.string().optional(),
    placeholder: z.boolean().default(false), // lyrics.txt still holds template text
    languages: z.array(language).min(1),
    view: z.object({
      mode: z.enum(['stack', 'tabs']).default('stack'),
      show: z.array(z.string()).optional(), // languages visible in stack mode
      tab: z.string().optional(),           // language visible in tabs mode
      ruby: z.boolean().default(true),      // furigana / pinyin above glossed words
    }).default({}),
    media: z.object({
      youtube: z.string().optional(),     // video id
      spotify: z.string().optional(),     // track id
      appleMusic: z.string().url().optional(),
      search: z.string().optional(),      // fallback query for Spotify / YT Music links
    }).default({}),
    notes: z.array(z.object({             // the author's annotations, pinned to lyrics
      line: z.number(),
      lang: z.string().optional(),
      quote: z.string().optional(),       // exact text inside the line; omit for whole line
      text: z.string(),
    })).default([]),
  }),
})

export const collections = { songs }
