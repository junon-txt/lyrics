# CLAUDE.md

Static lyrics + essays site. Read README.md for the content format.

- Stack: Astro 7 + MDX, Preact 11 islands. Platform icons from simple-icons (import single icons only, e.g. `siSpotify`, so the bundle stays small).
- Preact 11 does NOT append `px` to numeric style values: always pass strings (`'12px'`).
- Islands share module state (src/lib/store.js). Persistent stores start at their default and
  only read localStorage in `load()` (called from an effect) so SSR and hydration agree.
- `base` is `/lyrics` (GitHub Pages project site; account custom domain → https://robin.ar/lyrics/).
  Use `import.meta.env.BASE_URL` for internal links.
- After changing CJK text in any lyrics.txt, run `npm run dict` and commit src/data/glyphs.json.
- Don't commit full copyrighted lyrics on the author's behalf; the author pastes them.
- Lyrics UI is marked `translate="no"` + `notranslate`: browser auto-translate (Chrome/iOS Google
  Translate) otherwise rewrites lyric lines and turns line numbers into words ("twenty one").
  Keep that on anything new that shows lyrics; the essay stays translatable.
