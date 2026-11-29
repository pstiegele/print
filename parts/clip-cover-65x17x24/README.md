# Clip cover 65 × 17 × 24 mm

Replacement for a red plastic clip cover whose retaining clip broke off on one
end. This part has the identical clip on **both** ends; everything else follows
the original, rebuilt from photographs.

- STL: `cover_65x17x24_both_clips_v5.stl` — print it floor-down, cavity opening up
- Source: `part.mjs` (parametric, [manifold-3d](https://github.com/elalish/manifold);
  all dimensions in the `P` object at the top)
- The STL was checked by an independent ray-cast validation (open ends, wall
  thicknesses, rib layout, clip geometry, dot pattern) — 21 checks, 0 failures.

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

Overall 72.0 × 17.6 × 24.0 mm, ~8.5 cm³, 5 448 triangles.

## Print settings

0.4 mm nozzle, 0.20 mm layers, 3 walls, 4–5 top/bottom layers, 15 % infill.
Tree supports under the two hook lips only. PETG recommended — the original
broke at the clip root, and PLA is brittle exactly there.

## Rebuilding

```bash
npm install manifold-3d
node -e "import('./part.mjs').then(m => console.log(m.buildPart().status()))"
# see part.mjs: stlBuffer() writes a binary STL
```
