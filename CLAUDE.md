# CLAUDE.md

Static lyrics + essays site. Read README.md for the content format.

- Stack: Astro 7 + MDX, Preact 11 islands. No other runtime deps.
- Preact 11 does NOT append `px` to numeric style values: always pass strings (`'12px'`).
- Islands share module state (src/lib/store.js). Persistent stores start at their default and
  only read localStorage in `load()` (called from an effect) so SSR and hydration agree.
- `base` is `/lyrics` (GitHub Pages project site; account custom domain → https://robin.ar/lyrics/).
  Use `import.meta.env.BASE_URL` for internal links.
- After changing CJK text in any lyrics.txt, run `npm run dict` and commit src/data/glyphs.json.
- Don't commit full copyrighted lyrics on the author's behalf; the author pastes them.
