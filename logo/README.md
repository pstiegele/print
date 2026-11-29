# logo — the "ps." maker's mark

The personal stamp, cut as 0.55 mm deep grooves into a part's inner face.

**Typeface:** Nougat ExtraBlack by Dieter Steffmann
([dafont.com/nougat.font](https://www.dafont.com/nougat.font), licence "100% Free"),
traced to polygons — no font is needed to use the mark.

## Files

- `logo.mjs` — dependency-free: the traced "ps." letterforms (ink span 4.3 mm)
  plus layout helpers. **Use this one.**
- `genlogo.mjs` — regenerates `logo.mjs` data: renders the word with sharp
  (needs the TTF installed for fontconfig + librsvg), traces the glyph contours
  with marching squares, simplifies, auto-fits to a target ink span and writes
  `logo-polys.json`. Parameters via env: `LOGO_FONT`, `LOGO_TEXT`, `LOGO_SPAN`.
  Only needed to change the word, the font or the size.

## Applying the mark to a part

```js
import { stampPolys } from '../../logo/logo.mjs';

const { outer, inner, glyphs } = stampPolys(cx, faceZ, { pad: 0.55, stroke: 0.55, rx: 0.8 });
const stamp = prismXZMulti([outer, inner, ...glyphs],
  faceY - depth, faceY + 0.05, 'EvenOdd');   // faceY = the wall's inner plane
part = part.subtract(stamp);
```

`stampPolys(cx, faceZ)` centres the mark on `(cx, faceZ)` in the CAD frame
(Z-up). The frame ring is the even-odd difference of two rounded rects; the
letter counters (the p's bowl) resolve automatically through the same fill rule.

## Orientation — read this before moving the mark

The glyphs are **mirrored in x on purpose**. The mark is meant for a wall whose
inner face points toward `+y`: a viewer on the `+y` side (looking toward `-y`,
`+z` up) sees `+x` on their left, so the text must progress toward `-x` to read
normally. `stampPolys()` already handles this — do not mirror again.

If you stamp a face with a different normal (e.g. the inner face of the back
wall, normal `-y`), the text would come out mirrored; flip the glyphs in x in
that case (`p.map(([x, z]) => [-x, z])`).

## Print notes

- Groove depth 0.55 mm — two to three layers at 0.20 mm: deep enough to read,
  shallow enough to keep the wall strong (a 2 mm wall keeps 1.45 mm under it).
- On a **vertical** face nothing overhangs: any letter angle prints cleanly.
- The ExtraBlack strokes are about 1 mm wide and the p's counter is 0.9 mm —
  comfortable for a 0.4 mm nozzle (two extrusion lines per stroke).
