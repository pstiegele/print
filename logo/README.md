# logo — the "ps." maker's mark

The personal mark, cut as recessed grooves into a part. Prefer a horizontal
up-facing face (a floor): grooves there print with zero overhangs — see
`parts/<part>/printability.mjs` for the layer-by-layer proof.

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

**Floor (preferred, what this part uses):**

```js
import { stampPolysFloor } from '../../logo/logo.mjs';

const { glyphs } = stampPolysFloor(cx, cy, 1.5); // optional scale, default 1
const stamp = prismXY(glyphs, floorZ - 0.8, floorZ + 0.05, 'EvenOdd');
part = part.subtract(stamp);   // 0.8 mm = 4 layers at 0.2 mm exactly
```

Reads with +x right and +y up when looking down from above. The traced data
is stored mirrored (wall convention); `stampPolysFloor` un-mirrors it and
scales the whole mark about its centre (`scale` = 1 by default; the clip cover
v3 uses 1.5× and 0.8 mm depth for readability).

**Wall (alternative):** `stampPolys(cx, faceZ, {pad, stroke, rx})` lays the
glyphs out in the XZ plane with a rounded frame, mirrored for a +y-facing
wall. Grooves in a vertical wall leave tiny unsupported ceilings at every
horizontal letter edge — printable, but the floor variant is strictly cleaner.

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

- Groove depth 0.6 mm = exactly 3 layers at 0.20 mm: crisp, quantised onto
  layer lines; a 3 mm floor keeps 2.4 mm under it.
- On an **up-facing horizontal** face (floor) the mark is a pure recess: the
  layer simulation shows zero unsupported cells from it.
- The ExtraBlack strokes are about 1 mm wide and the p's counter is 0.9 mm —
  comfortable for a 0.4 mm nozzle (two extrusion lines per stroke).
