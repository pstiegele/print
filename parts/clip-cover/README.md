# Clip cover 65 × 17 × 24 mm (v4)

Replacement for a red plastic clip cover whose retaining clip broke off on one
end. This part has the identical clip on **both** ends; everything else follows
the original, rebuilt from photographs. The **“ps.” mark** (Nougat ExtraBlack) is debossed
into the cavity floor, between two ribs.

**v4 changes** (v3 still broke at the pole bottom, and the hook was still too
thick at the top):

- **Hook/pole Y width reduced 40 %**: from 5.5 to **3.3 mm** in Y (y 10.0–13.3
  at the top, x 0–3 / 62–65). The pole stays 3.0 mm wide in X and the hook
  keeps its 3.5 mm reach. The back face stays at y = 13.3, so the **0.7 mm
  air gap is unchanged**.
- **Wide flared root pedestal** at each pole bottom (replaces the v3 wedge
  braces): built as a convex hull from a **6.0 × 6.3 mm footprint at the floor**
  (3.0 mm extra reach inward in X and 3.0 mm toward the front in Y) tapering
  to the 3.0 × 3.3 mm pole at **z = 10.0** (7 mm high). It is much stiffer
  about the root for bending in X and prints without support.
- Outer ribs keep the v2 **+2.0 mm outward** shift: centres are
  8.5 / 21.5 / 32.5 / 43.5 / 56.5 mm (was 10.5 / 21.5 / 32.5 / 43.5 / 54.5).
- The **“ps.” floor mark** stays at **2.0×** (~15.9 × 8.3 mm) and **1.0 mm
  deep** (5 layers at 0.20 mm).
- Print in **PETG** rather than PLA; PLA is brittle at the clip root.

- STL: `versions/v4/clip-cover_v4.stl` — print it floor-down, cavity opening up
- 3MF: `versions/v4/clip-cover_v4.3mf` — Bambu Studio project, next to the STL
- Preview: `versions/v4/preview.jpg`
- Source: `part.mjs` (parametric, [manifold-3d](https://github.com/elalish/manifold);
  all dimensions in the `P` object; the stamp comes from [`logo/`](../../logo/README.md))
- `validate.mjs` checks the exported STL by ray-cast, independently of the
  builder — 28 checks, 0 failures (open ends, walls, ribs, clips, root pedestals, dots, mark).
- `printability.mjs` simulates the print layer by layer (0.2 mm) and reports
  every unsupported cell: the mark adds **0 mm²** of overhang; the only
  supports needed are under the two hook lips (20.4 mm² at z = 14.8; 21.5 mm²
  total including tiny dome-flank cells).

## Measured geometry (mm)

| Feature | Value |
| --- | --- |
| Front wall / floor / back plate length | 65.0 |
| Overall depth | 17.0 |
| Front wall height (base bar) | 10.0 |
| Cavity width | 12.0 |
| Front / back wall thickness | 2.0 / 3.0 |
| Arch crown / spring height | 24.0 / 17.6 |
| Ends | open (no end walls) |
| Bottom edges | rounded r 1.0 |
| Ribs (v2) | 5 at 8.5 / 21.5 / 32.5 / 43.5 / 56.5, depths 2.5 / 1.0 alternating |
| Clip poles (v4) | 3.0 × 3.3 at top, x 0–3 / 62–65, y 10.0–13.3, 0.7 mm air gap to the back plate |
| Clip root pedestal (v4) | 6.0 × 6.3 footprint at floor, 3.0 mm reach inward/front, 7 mm high (z 3–10) |
| Hooks | 3.5 mm reach, 3.3 mm width in Y, flat underside at 14.8, top 17.6 |
| Grip dots on the back plate | 38, 11 columns (3,3,3,4,4,4,4,4,3,3,3), Ø 1.9 × 0.6 |
| Maker's mark | “ps.” floor mark, ~15.9 × 8.3 mm (2.0×), 1.0 mm deep (5 layers) |

Overall 72.0 × 17.6 × 24.0 mm, ~8.6 cm³, 5 674 triangles.

## Print settings

0.4 mm nozzle, 0.20 mm layers, 4 walls, 5 top/bottom layers, 25 % gyroid
infill recommended for strength (the included 3MF project is saved with 3 walls
and 15 % gyroid). Tree supports under the two hook lips only. **Print in PETG, not PLA** —
the prototype clips broke at the floor root and PLA is brittle exactly there;
the v4 root pedestals add material at that joint and print support-free. Slow
the outer wall to ~120–150 mm/s and keep seams away from the clip poles. The mark sits
on the floor face and is a pure recess — the layer simulation shows zero
unsupported cells from it. At 2.0× the ExtraBlack strokes are ≈ 2.0 mm and the
p’s counter ≈ 1.8 mm — very comfortable for a 0.4 mm nozzle, and still a pure
floor recess with zero supports.

## Rebuilding

```bash
npm install manifold-3d
node validate.mjs        # checks the exported STL
```
