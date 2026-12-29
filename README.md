# print

A small library of 3D-printable parts, with versions, print settings and an
interactive 3D viewer published on GitHub Pages.

**Published page:** https://pstiegele.github.io/print/

- **Library** — all models in one overview with previews, categories, search, version chips, dimensions, 3MF availability and settings.
- **Viewer** — pick any model/version to orbit the STL, overlay dimensions, toggle mesh/as-found/mark, compare versions side by side, inspect 3MF print settings and download STL, 3MF, STEP or FreeCAD files.
- **Parts** live in [`parts/`](parts/) — one folder per model family, with one folder per version.
- **Logo** lives in [`logo/`](logo/) — the “ps.” maker's mark, debossed into some parts.
- **Viewer** lives in [`viewer/`](viewer/) — standalone tool, no runtime dependencies.

## File structure

Each model is a family; versions live together in `versions/<version>/`, and the
STL and 3MF (plus STEP/FCStd where present) sit **next to each other** in that
version folder:

```
parts/
  index.json                         catalogue the viewer reads
  monitor-stand/
    README.md
    versions/
      248x80/                        one version = one folder
        monitor-stand_248x80.stl
        monitor-stand_248x80.3mf
        monitor-stand_248x80.step
        monitor-stand_248x80.FCStd
        preview.jpg
      260x100/ ...
      248x100/ ...
  clip-cover/
    README.md  part.mjs  validate.mjs  printability.mjs
    versions/v4/  clip-cover_v4.stl  clip-cover_v4.3mf  preview.jpg
  bambu-x2d-toolbox/
    versions/v2/ ...
  christmas-porsche/
    versions/v1/ ...
tools/catalog.py                      validate files/STL bounds/3MF settings
viewer/                               library + 3D viewer
```

A version’s `files` list can hold any mix of STL, 3MF, STEP and FCStd. The
first/primary STL is shown in the 3D viewer; 3MF projects are parsed for their
Bambu Studio print settings (profile, layer height, nozzle, walls, shells,
infill, supports, material, build plate).

## Adding or changing a version

1. Create `parts/<model>/versions/<version>/` and drop the files there together
   with a `preview.jpg`.
2. Add or edit the version in [`parts/index.json`](parts/index.json):
   - `id`, `version`, `name`, `short`, optional `default`
   - `file` (primary STL) and `files` (`[{type, label, file, primary?}]`)
   - `size`/`frame` `[X, Y, Z]` in mm, CAD Z-up, bed at z = 0
   - `description`, `info`, `tip`, optional `dims`, `asFound`, `focus`
   - `aliases` for old links (for example the former `v-braced-frame-…` IDs)
3. Sync extracted 3MF settings into the catalogue and validate:

```bash
python3 tools/catalog.py sync-settings
python3 tools/catalog.py check
```

`check` verifies the schema, unique IDs/aliases, file and preview paths, STL
bounds against `size`, STL bed at Z = 0, and that the stored 3MF settings match
the 3MF files. The GitHub Pages workflow runs this check before deploying.

## Links and navigation

- Library landing: `#library` (or no hash)
- Model/version deep link: `#monitor-stand/248x80`
- Model id alone opens its default version: `#monitor-stand`
- Old IDs such as `#v-braced-frame-248x80x35` and `#clip-cover-65x17x24` redirect
  to the matching new model/version.

Push to `main` — the [Pages workflow](.github/workflows/pages.yml) verifies and
deploys the viewer with all parts automatically.

## Tools

- `python3 tools/catalog.py check` — validate the library catalogue and assets.
- `python3 tools/catalog.py sync-settings` — extract print settings from 3MF files.
- `node parts/clip-cover/validate.mjs` / `printability.mjs` — clip-cover checks.
