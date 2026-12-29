# viewer

An independent, standalone model library and 3D part viewer. It reads the
catalogue from `../parts/index.json` (or `parts/index.json` when deployed at a
site root) and renders any STL listed there.

Nothing here is specific to a part — versions, dimension lines, print settings,
file downloads, version comparisons and the “as found” cut are data in
`parts/index.json`.

## Files

- `index.html` — library + viewer markup and styles
- `app.js` — the application, bundled with three.js (committed, so the site
  needs no build step)
- `src/main.js` — source of the bundle

## Routes

- no hash / `#library` — model library overview
- `#<model>/<version>` — 3D viewer for that version (for example `#monitor-stand/248x80`)
- `#<model>` — default version of a model
- legacy aliases from a version’s `aliases` list resolve to the new route

The viewer supports back/forward navigation and keeps deep links copyable with
the **Copy link** button.

## Rebuilding `app.js`

The bundle is built with esbuild from a checkout that has `three` and `esbuild`
installed:

```bash
npx esbuild --bundle src/main.js --format=iife --minify \
  --target=es2020 --outfile=app.js --legal-comments=none
```

## Catalogue schema (v2)

`parts/index.json` contains `schema: 2` and a `models` array. Each model family
has versions:

```json
{
  "schema": 2,
  "models": [
    {
      "id": "monitor-stand",
      "name": "Monitor stand",
      "short": "Monitor stand",
      "category": "Desk",
      "description": "…",
      "tags": ["monitor", "stand"],
      "credit": "optional source/design credit",
      "versions": [
        {
          "id": "248x80",
          "version": "248×80",
          "name": "Monitor stand 248 × 80 × 35 mm",
          "short": "248×80",
          "default": true,
          "file": "monitor-stand/versions/248x80/monitor-stand_248x80.stl",
          "files": [
            { "type": "stl", "label": "STL", "file": "…/monitor-stand_248x80.stl", "primary": true },
            { "type": "3mf", "label": "3MF project", "file": "…/monitor-stand_248x80.3mf" }
          ],
          "preview": "monitor-stand/versions/248x80/preview.jpg",
          "size": [248, 80, 35],
          "frame": [248, 80, 35],
          "description": "…",
          "info": [["Size", "248 × 80 × 35 mm"], ["Volume", "195.0 cm³"]],
          "settings": {
            "profile": "0.20 mm Standard @ BBL X2D",
            "layer": "0.18 mm",
            "walls": "3",
            "infill": "15% gyroid",
            "supports": "off",
            "material": "PLA Basic"
          },
          "dims": [],
          "aliases": ["v-braced-frame-248x80x35"]
        }
      ]
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `models[].id` | stable model family id |
| `models[].category` | library filter/category |
| `models[].tags` | search keywords |
| `models[].credit` | optional design/source credit shown in library and viewer |
| `versions[].id` | stable version id inside the model |
| `versions[].version` | human version label |
| `versions[].short` | compact label for chips/buttons |
| `versions[].default` | default version of the model (at most one) |
| `versions[].file` | primary STL path relative to `parts/` (legacy convenience) |
| `versions[].files` | downloadable files: `{ type, label, file, primary? }`; types `stl`, `3mf`, `step`, `fcstd` |
| `versions[].preview` | static preview relative to `parts/` for cards/no-WebGL |
| `versions[].size` | overall bbox `[X, Y, Z]` mm (CAD frame, Z-up) |
| `versions[].frame` | kept for compatibility; viewer centres from the actual mesh bounds |
| `versions[].info` | `[[label, value], …]` facts shown in the panel |
| `versions[].settings` | print settings extracted from the 3MF project (synced by `tools/catalog.py`) |
| `versions[].tip` | longer print note in the panel |
| `versions[].dims` | dimension lines in CAD coordinates |
| `versions[].asFound` | optional cut + labels for the Fixed/As-found toggle |
| `versions[].focus` | optional camera target for the Show mark button |
| `versions[].aliases` | old flat IDs that should redirect to this version |

Dimension lines use `{ label, a: [x,y,z], b: [x,y,z], tick, off: [dx,dy,dz], at, ext }`.
The as-found cut is a CAD box (`x > xMin`, `z > zMin`, `yMin < y < yMax`).

## Viewer details

- Centres from the actual mesh bounding box, so source STLs with arbitrary
  origins still work; the bed sits on the ground plane at world Y = 0.
- Version panel shows the current version, all models’ 3MF settings, downloads
  for every file in the version, and automatically computed differences against
  the other versions of the model.
- **Compare all** opens a table of dimensions, volume, file availability and
  3MF settings across versions, highlighting cells that differ.
- The library has search, category filters, version chips per card and preview
  images; the model library is the landing view.
