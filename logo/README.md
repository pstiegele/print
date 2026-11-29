# logo — the "pstiegele" maker's mark

The personal stamp, cut as 0.55 mm deep grooves into a part's inner face.

## Files

- `logo.mjs` — dependency-free: the traced letterforms (DejaVu Sans Mono Bold,
  4.0 mm em) plus layout helpers. **Use this one.**
- `genlogo.mjs` — regenerates `logo.mjs`'s data: renders the word with sharp
  (needs DejaVu fonts + librsvg), traces the glyph contours with marching
  squares, simplifies, and writes `logo-polys.json`. Only needed if you ever
  want to change the word or size.

## Applying the mark to a part

```js
import { stampPolys } from '../../logo/logo.mjs';

const { outer, inner, glyphs } = stampPolys(cx, faceZ, { pad: 0.6, stroke: 0.6 });
const stamp = prismXZMulti([outer, inner, ...glyphs],
  faceY - depth, faceY + 0.05, 'EvenOdd');   // faceY = the wall's inner plane
part = part.subtract(stamp);
```

`stampPolys(cx, faceZ)` centres the mark on `(cx, faceZ)` in the CAD frame
(Z-up). The frame ring is the even-odd difference of two rounded rects; the
letter counters resolve automatically through the same fill rule.

## Orientation — read this before moving the mark

The glyphs are **mirrored in x on purpose**. The mark is meant for a wall whose
inner face points toward `+y`: a viewer on the `+y` side (looking toward `-y`,
`+z` up) sees `+x` on their left, so the text must progress toward `-x` to read
normally. `stampPolys()` already handles this — do not mirror again.

If you stamp a face with a different normal (e.g. the inner face of the back
wall, normal `-y`), the text would come out mirrored; flip the glyphs' x in that
case (`p.map(([x, z]) => [-x, z])`).

## Print notes

- Groove depth 0.55 mm ≈ 2–3 layers at 0.20 mm — deep enough to read, shallow
  enough to keep the wall strong (a 2 mm wall keeps ≥ 1.4 mm under the mark).
- On a **vertical** face nothing overhangs: any letter angle prints cleanly.
- Letterform strokes are ≈ 0.65 mm at the default 4.0 mm em — two extrusion
  lines with a 0.4 mm nozzle. For smaller marks, a 0.25 mm nozzle is the
  cleaner route.
