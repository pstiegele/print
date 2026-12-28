# V-braced frame 248 × 80 × 35 mm

Open rectangular frame with an internal V-brace and four corner holes, based on
the 248 × 100 × 35 mm variant with the 10 cm footprint dimension reduced to
**80 mm** (8 cm). Width stays 248 mm and Z height stays 35 mm.

- STL: `frame_248x80x35.stl` — watertight print mesh, Z-up, bed at Z = 0
- CAD: `frame_248x80x35.step` — exact B-Rep solid
- FreeCAD: `frame_248x80x35.FCStd`
- Preview: `preview.jpg`

## Dimensions (mm)

| Feature | Value |
| --- | --- |
| Overall width / depth / height | 248 × 80 × 35 |
| Wall thickness | 7 |
| Front holes (Y = 0) | 2 × Ø 14 mm through, 1 mm chamfers both sides |
| Rear holes (Y = 80) | 2 × Ø 4.2 mm through, 90° countersink to Ø 8.8 mm on inner face |
| Hole centres | X = 16 / 232, Z = 17.5 (16 mm from each end) |
| Edge chamfers, top and bottom | 1 mm × 45° |
| Symmetry | exact about X = 124 and Z = 17.5 |

## Geometry notes

- Based on the 248 mm version of `LIveModellNachbearbeitung+v2.f3d`.
- The 100 mm depth/height direction is reduced symmetrically to 80 mm; the
  V-brace follows the inner depth (66 mm clear) and keeps its proportional
  width relationship, physical wall thickness and fillet radii.
- All four corner holes remain in the corners, 16 mm in from each outer end,
  with unchanged diameters, chamfers and countersink.
- Verified as one closed valid solid (195.0 cm³, 648.1 cm²) and as a watertight
  STL mesh in one shell.
