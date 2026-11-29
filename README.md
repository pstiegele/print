# print

A small collection of 3D-printable replacement parts, each with an interactive
3D viewer published on GitHub Pages.

- **Parts** live in [`parts/`](parts/) — one folder per part, with the STL,
  a static preview, notes and (where it exists) the parametric source.
- **Logo** lives in [`logo/`](logo/) — the “pstiegele” maker's mark, debossed
  into each part (see [logo/README.md](logo/README.md) to apply it to new parts).
- **Viewer** lives in [`viewer/`](viewer/) — an independent tool. It lists every
  part from [`parts/index.json`](parts/index.json), loads the selected STL in the
  browser and shows dimensions, print settings and an optional “as found” state.

**Published page:** https://pstiegele.github.io/print/

## The viewer

Open the page and pick a part from the selector. Drag to orbit, scroll or pinch
to zoom. Buttons:

- **Fixed / As found** — some parts have a state toggle (this part: both clips vs
  the original with one clip broken off)
- **Show mark** — jump the camera to the maker’s stamp (where a part defines one)
- **Dimensions** — overlay the key measurements
- **Mesh** — show the triangle structure
- **Turntable** — pause/resume the auto-rotation
- **Download STL** — the exact file shown

No WebGL? The page falls back to a static preview of the selected part.

## Adding a part

1. `mkdir parts/<your-part>`
2. Drop the STL (and ideally a `preview.jpg`) into the folder.
3. Add an entry to `parts/index.json`:

```json
{
  "id": "your-part",
  "name": "Your part 10 × 20 × 30 mm",
  "file": "your-part/part.stl",
  "size": [30, 20, 10],
  "frame": [28, 18, 10],
  "description": "One sentence about the part.",
  "info": [["Layer", "0.20 mm"], ["Material", "PETG"]],
  "tip": "Print notes…",
  "preview": "your-part/preview.jpg"
}
```

`size` is the overall bounding box in mm (X length × Y depth × Z height, CAD
frame, Z-up, bed at z = 0). `frame` is the solid body without protrusions —
used to centre the part. Both `asFound` and `dims` are optional; see the clip
cover entry for the full syntax.

Push to `main` — the [Pages workflow](.github/workflows/pages.yml) deploys the
viewer with all parts automatically.

## Layout

```
logo/
  logo.mjs                        the maker's mark (data + layout helpers)
  genlogo.mjs                     regenerates the letterform data
parts/
  index.json                      part catalogue (the viewer reads this)
  clip-cover-65x17x24/
    cover_65x17x24_both_clips_v8.stl
    preview.jpg                    static fallback / card image
    part.mjs                       parametric model (manifold-3d)
    validate.mjs                   independent ray-cast validation (25 checks)
    printability.mjs               layer-by-layer support simulation
    README.md
viewer/
  index.html                       the tool itself
  app.js                           built bundle (committed)
  src/main.js                      viewer source
  README.md
```

The viewer is deliberately standalone: no build step is needed to serve it, the
three.js bundle is committed as `viewer/app.js`. To rebuild it after changing
`src/main.js`, see [viewer/README.md](viewer/README.md).
