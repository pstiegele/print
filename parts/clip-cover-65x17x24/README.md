# Clip cover 65 × 17 × 24 mm

Replacement for a red plastic clip cover whose retaining clip broke off on one
end. This part has the identical clip on **both** ends; everything else follows
the original, rebuilt from photographs. The **“ps.” mark** (Nougat ExtraBlack) is debossed
into the cavity floor, between two ribs.

- STL: `cover_65x17x24_both_clips_v8.stl` — print it floor-down, cavity opening up
- Source: `part.mjs` (parametric, [manifold-3d](https://github.com/elalish/manifold);
  all dimensions in the `P` object; the stamp comes from [`logo/`](../../logo/README.md))
- `validate.mjs` checks the exported STL by ray-cast, independently of the
  builder — 25 checks, 0 failures (open ends, walls, ribs, clips, dots, mark).
- `printability.mjs` simulates the print layer by layer (0.2 mm) and reports
  every unsupported cell: the mark adds **0 mm²** of overhang; the only
  supports needed are under the two hook lips (20.4 mm² at z = 14.8).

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
| Ribs | 5 at 10.5 / 21.5 / 32.5 / 43.5 / 54.5, depths 2.5 / 1.0 alternating |
| Clip poles | 3.0 × 3.5 at y 9.8–13.3, 0.7 mm air gap to the back plate |
| Hooks | 3.5 mm reach, flat underside at 14.8, top 17.6 |
| Grip dots on the back plate | 38, 11 columns (3,3,3,4,4,4,4,4,3,3,3), Ø 1.9 × 0.6 |
| Maker's mark | “pstiegele” stamp, 24 × 6.5 mm, 0.55 mm deep, front wall inside |

Overall 72.0 × 17.6 × 24.0 mm, ~8.5 cm³, 5 646 triangles.

## Print settings

0.4 mm nozzle, 0.20 mm layers, 3 walls, 4–5 top/bottom layers, 15 % infill.
Tree supports under the two hook lips only. PETG recommended — the original
broke at the clip root, and PLA is brittle exactly there. The mark sits on the floor face and is a pure recess — the layer simulation
shows zero unsupported cells from it. The ExtraBlack strokes (≈ 1 mm) and
the p’s counter (0.9 mm) are comfortable for a 0.4 mm nozzle.

## Rebuilding

```bash
npm install manifold-3d
node validate.mjs        # checks the exported STL
```
