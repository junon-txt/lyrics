import { defineConfig } from 'astro/config'
import mdx from '@astrojs/mdx'
import preact from '@astrojs/preact'

// Served by GitHub Pages as a project site: https://<user>.github.io/lyrics/
// (or the account's custom domain + /lyrics/). Override with BASE=/ for a root deploy.
export default defineConfig({
  site: process.env.SITE ?? 'https://robin.ar',
  base: process.env.BASE ?? '/lyrics',
  trailingSlash: 'ignore',
  integrations: [mdx(), preact()],
})
