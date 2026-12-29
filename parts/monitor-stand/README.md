# Monitor stand

V-braced frame for a monitor stand: a wooden board sits on top of the frame.
The open frame carries four corner holes and an internal V-brace. All versions
share the same 35 mm height, 7 mm wall thickness, corner radii, 1 mm edge
chamfers and the same hole pattern (two Ø 14 mm chamfered front holes and two
Ø 4.2 mm countersunk rear holes, 16 mm in from each end).

Formerly named “V-braced frame”; old links such as
`#v-braced-frame-248x80x35` still resolve to the matching version.

## Versions

Files for every version live together in `versions/<version>/` — the STL, 3MF
(where available), STEP, FCStd and `preview.jpg` sit side by side.

| Version | Size (mm) | Volume | 3MF | Notes |
| --- | --- | ---: | --- | --- |
| [`248x80`](versions/248x80/) — default | 248 × 80 × 35 | 195.0 cm³ | yes | 100 mm footprint depth reduced to 80 mm |
| [`260x100`](versions/260x100/) | 260 × 100 × 35 | 215.9 cm³ | no | widest variant |
| [`248x100`](versions/248x100/) | 248 × 100 × 35 | 208.8 cm³ | yes | baseline 248 mm width |

### 3MF settings differences

Settings are extracted from the embedded Bambu Studio projects:

| Setting | 248×80 3MF | 248×100 3MF | 260×100 |
| --- | --- | --- | --- |
| Layer height | 0.18 mm | 0.17 mm | — |
| Walls | 3 | 2 | — |
| Infill | 15 % gyroid | 15 % gyroid | — |
| Supports | off | off | — |
| Material | PLA Basic | PLA Basic | — |
| Profile | 0.20 mm Standard @ BBL X2D | 0.20 mm Standard @ BBL X2D | — |

The 260×100 variant currently has STL, STEP and FCStd only.

## Geometry

- Width (X) is extended symmetrically; the V-brace and side/central openings
  stretch proportionally while physical brace thickness, wall thickness, corner
  radii and hole diameters stay unchanged.
- Footprint depth (Y) changes from 100 to 80 mm on version `248x80`; the
  V-brace follows the inner depth.
- Both X (left/right) and Z (top/bottom) symmetry are exact about the centre
  planes.

## Files

```
versions/
  248x80/   monitor-stand_248x80.stl   .3mf   .step   .FCStd   preview.jpg
  260x100/  monitor-stand_260x100.stl          .step   .FCStd   preview.jpg
  248x100/  monitor-stand_248x100.stl  .3mf   .step   .FCStd   preview.jpg
```
