# V-braced frame 260 × 100 × 35 mm

Open rectangular frame with an internal V-brace and four corner holes, widened
symmetrically from the original 200 mm model to **260 mm** overall width.

- STL: `frame_260x100x35.stl` — watertight print mesh, Z-up, bed at Z = 0
- CAD: `frame_260x100x35.step` — exact B-Rep solid
- FreeCAD: `frame_260x100x35.FCStd`
- Preview: `preview.jpg`

## Dimensions (mm)

| Feature | Value |
| --- | --- |
| Overall width / depth / height | 260 × 100 × 35 |
| Wall thickness | 7 |
| Front holes (Y = 0) | 2 × Ø 14 mm through, 1 mm chamfers both sides |
| Rear holes (Y = 100) | 2 × Ø 4.2 mm through, 90° countersink to Ø 8.8 mm on inner face |
| Hole centres | X = 16 / 244, Z = 17.5 (16 mm from each end) |
| Edge chamfers, top and bottom | 1 mm × 45° |
| Symmetry | exact about X = 130 and Z = 17.5 |

## Geometry notes

- Adapted from the attached `LIveModellNachbearbeitung+v2.f3d` (object size
  200 × 100 × 35 mm in the CAD model).
- The width is extended symmetrically: the internal V-brace and side/central
  openings stretch proportionally in X, while wall thickness, physical brace
  thickness, corner radii and all hole diameters stay unchanged.
- All four corner holes remain in the corners, 16 mm in from each outer end.
- Verified as one closed valid solid (215.9 cm³, 730.7 cm²) and as a watertight
  STL mesh in one shell.
