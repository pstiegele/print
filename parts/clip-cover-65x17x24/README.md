# Clip cover 65 × 17 × 24 mm (v3)

Replacement for a red plastic clip cover whose retaining clip broke off on one
end. This part has the identical clip on **both** ends; everything else follows
the original, rebuilt from photographs. The **“ps.” mark** (Nougat ExtraBlack) is debossed
into the cavity floor, between two ribs.

**v3 changes** (the v2 clips still snapped easily at the floor root, and the
5.0 mm clip width did not clear the mating part):

- Clip/pole **top width back to the original 3.0 mm** (x 0–3 and 62–65); the
  hook stays 3.5 mm out. The pole keeps the v2 thickness toward the front
  (5.5 mm deep in Y, y 7.8–13.3), so it is still 3.0 × 5.5 mm at the top.
- New **flared root brace** at each pole bottom: a wedge on the **inner side
  (X)** and on the **front side (Y)**, reaching **1.5 mm at the cavity floor**
  and tapering back to the pole at **z = 9.0** (6 mm high). This widens the
  bonded footprint at the floor without changing the clip width at the top.
  The back face stays at y = 13.3, so the **0.7 mm air gap is unchanged**.
- Outer ribs keep the v2 **+2.0 mm outward** shift: centres are
  8.5 / 21.5 / 32.5 / 43.5 / 56.5 mm (was 10.5 / 21.5 / 32.5 / 43.5 / 54.5).
- **“ps.” floor mark enlarged 2.0×** (~15.9 × 8.3 mm, was ~8.0 × 4.15 mm) and
  deepened from 0.6 to **1.0 mm** (5 layers at 0.20 mm) for readability. It
  fills almost the full clear floor band (y 2.6–10.9, between the front wall
  at y = 2 and the rib fronts at y = 11.5).
- Print in **PETG** rather than PLA; PLA is brittle at the clip root.

- STL: `cover_65x17x24_both_clips_v3.stl` — print it floor-down, cavity opening up
- Source: `part.mjs` (parametric, [manifold-3d](https://github.com/elalish/manifold);
  all dimensions in the `P` object; the stamp comes from [`logo/`](../../logo/README.md))
- `validate.mjs` checks the exported STL by ray-cast, independently of the
  builder — 27 checks, 0 failures (open ends, walls, ribs, clips, root braces, dots, mark).
- `printability.mjs` simulates the print layer by layer (0.2 mm) and reports
  every unsupported cell: the mark adds **0 mm²** of overhang; the only
  supports needed are under the two hook lips (32.4 mm² at z = 14.8; 33.5 mm²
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
| Clip poles (v3) | 3.0 × 5.5 at top, x 0–3 / 62–65, y 7.8–13.3, 0.7 mm air gap to the back plate |
| Clip root brace (v3) | 1.5 mm reach at the floor (inner + front sides), 6 mm high (z 3–9) |
| Hooks | 3.5 mm reach, flat underside at 14.8, top 17.6 |
| Grip dots on the back plate | 38, 11 columns (3,3,3,4,4,4,4,4,3,3,3), Ø 1.9 × 0.6 |
| Maker's mark | “ps.” floor mark, ~15.9 × 8.3 mm (2.0×), 1.0 mm deep (5 layers) |

Overall 72.0 × 17.6 × 24.0 mm, ~8.7 cm³, 5 686 triangles.

## Print settings

0.4 mm nozzle, 0.20 mm layers, 3 walls, 4–5 top/bottom layers, 15 % infill.
Tree supports under the two hook lips only. **Print in PETG, not PLA** — the
prototype clips broke at the floor root and PLA is brittle exactly there; the
v3 root braces add material at that joint and print support-free. The mark sits
on the floor face and is a pure recess — the layer simulation shows zero
unsupported cells from it. At 2.0× the ExtraBlack strokes are ≈ 2.0 mm and the
p’s counter ≈ 1.8 mm — very comfortable for a 0.4 mm nozzle, and still a pure
floor recess with zero supports.

## Rebuilding

```bash
npm install manifold-3d
node validate.mjs        # checks the exported STL
```
