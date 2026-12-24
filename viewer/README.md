# viewer

An independent, standalone 3D part viewer. It reads the part catalogue from
`../parts/index.json` (or `parts/index.json` when deployed at a site root) and
renders any STL listed there.

Nothing here is specific to a part — every dimension line, print setting and
the “as found” cut is data in `parts/index.json`.

## Files

- `index.html` — page + styles
- `app.js` — the application, bundled with three.js (committed, so the site
  needs no build step)
- `src/main.js` — the source of the bundle

## Rebuilding `app.js`

The bundle is built with esbuild from a checkout that has `three` and
`esbuild-wasm` installed (e.g. the original part project's `cad/` folder):

```bash
npx esbuild --bundle src/main.js --format=iife --minify \
  --target=es2020 --outfile=app.js
```

(Or, with the wasm build: `node -e "import('esbuild-wasm').then(async e => {`
`await e.initialize({}); await e.build({ entryPoints:['src/main.js'],`
`bundle:true, format:'iife', minify:true, target:['es2020'],`
`outfile:'app.js', legalComments:'none' }); })"`)

## Part entry reference

| Field | Meaning |
| --- | --- |
| `id` | stable identifier, used in the URL hash (`#id`) |
| `name` | shown in the header and the selector |
| `short` | optional compact label for the visible model switcher |
| `file` | STL path relative to `parts/` |
| `size` | overall bbox `[X, Y, Z]` mm — drives camera framing |
| `frame` | solid body `[X, Y]` mm without protrusions — drives centring |
| `description` | one-liner under the title |
| `info` | `[[label, value], …]` shown in the print panel |
| `tip` | longer print note in the panel |
| `preview` | static image (relative to `parts/`) for the no-WebGL fallback |
| `dims` | dimension lines (CAD coordinates) |
| `asFound` | optional cut + labels for the Fixed/As-found toggle |

`dims` entries: `{ label, a: [x,y,z], b: [x,y,z], tick, off: [dx,dy,dz], at, ext }`
where `a`/`b` are the line ends in CAD space, `tick` the end-mark length,
`off` the label offset, `at` the label position along the line (0..1) and
`ext` a list of `[[x,y,z],[x,y,z]]` extension lines.

`asFound`: `{ cut: { xMin, zMin, yMin, yMax }, badge: [fixed, broken], chip: [fixed, broken] }`.
The cut is a box in CAD coordinates: the material inside
(`x > xMin`, `z > zMin`, `yMin < y < yMax`) is clipped away in the “as found”
state — used to show the broken-off part region.
