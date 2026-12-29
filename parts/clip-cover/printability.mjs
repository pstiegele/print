// Printability check — simulates what a slicer sees, layer by layer.
//
// The part is sliced into 0.20 mm layers (the print orientation: floor on the
// bed). For every 0.2 mm column, the material intervals come from a vertical
// ray cast through the STL. A cell of layer n is "supported" if the layer
// below has material in that cell or any of its 8 neighbours (modelling how
// extrusion anchors to adjacent material and bridges start). Unsupported
// cells are what a slicer would prop up with supports.
//
// Output: per-layer unsupported area, the z of the worst layers, and where
// the unsupported material is (which feature it belongs to).
//
// Usage: node printability.mjs [file.stl]

import fs from 'node:fs';
import path from 'node:path';

const file = process.argv[2] || path.join(import.meta.dirname, 'versions', 'v4', 'clip-cover_v4.stl');
const LAYER = 0.2;
const CELL = 0.2;

const buf = fs.readFileSync(file);
const n = buf.readUInt32LE(80);
const tris = [];
for (let i = 0; i < n; i++) {
  const o = 84 + i * 50;
  const v = [];
  for (let k = 0; k < 3; k++) v.push([buf.readFloatLE(o + 12 + k * 12), buf.readFloatLE(o + 16 + k * 12), buf.readFloatLE(o + 20 + k * 12)]);
  tris.push(v);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---------------------------------------------------------------- columns
let xMin = 1e9, xMax = -1e9, yMin = 1e9, yMax = -1e9, zMax = 0;
for (const t of tris) for (const p of t) {
  if (p[0] < xMin) xMin = p[0]; if (p[0] > xMax) xMax = p[0];
  if (p[1] < yMin) yMin = p[1]; if (p[1] > yMax) yMax = p[1];
  if (p[2] > zMax) zMax = p[2];
}
const NX = Math.ceil((xMax - xMin) / CELL) + 1;
const NY = Math.ceil((yMax - yMin) / CELL) + 1;
const NZ = Math.ceil(zMax / LAYER);
console.log(`grid ${NX}x${NY} cells, ${NZ} layers of ${LAYER} mm (bbox x ${xMin.toFixed(1)}..${xMax.toFixed(1)}, y ${yMin.toFixed(1)}..${yMax.toFixed(1)}, z 0..${zMax.toFixed(1)})`);

function rayHits(o, d, maxT) {
  const hits = [];
  for (const [a, b, c] of tris) {
    const e1 = sub(b, a), e2 = sub(c, a);
    const p = cross(d, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det;
    const tv = sub(o, a);
    const u = dot(tv, p) * inv;
    if (u < 0 || u > 1) continue;
    const q = cross(tv, e1);
    const v = dot(d, q) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = dot(e2, q) * inv;
    if (t > 1e-4 && t < maxT) hits.push(t);
  }
  hits.sort((a, b) => a - b);
  return hits;
}

// material[layer][iy * NX + ix] = 1
const layers = Array.from({ length: NZ }, () => new Uint8Array(NX * NY));
const TOP = zMax + 5;
for (let iy = 0; iy < NY; iy++) {
  const y = yMin + iy * CELL;
  for (let ix = 0; ix < NX; ix++) {
    const x = xMin + ix * CELL;
    const hits = rayHits([x, y, TOP], [0, 0, -1], TOP + 1);
    // material intervals between consecutive hits (enter/exit pairs)
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const z0 = TOP - hits[k + 1];   // bottom of the interval
      const z1 = TOP - hits[k];      // top
      const l0 = Math.max(0, Math.ceil((z0 - LAYER / 2) / LAYER));
      const l1 = Math.min(NZ - 1, Math.floor((z1 - LAYER / 2) / LAYER));
      for (let l = l0; l <= l1; l++) layers[l][iy * NX + ix] = 1;
    }
  }
}

// ---------------------------------------------------------------- support check
function classify(x, y, z) {
  if (y > 17.0) return 'grip dots (45°+ dome flanks)';
  if (z > 14.0 && (x < 5 || x > 60) && y > 9.6 && y < 13.5) return 'clip hook undersides';
  if (z < 3.2 && x > 28 && x < 48) return 'FLOOR MARK region';
  if (z < 3.2) return 'floor';
  return 'body (arch/back wall)';
}

const worst = [];
let totalUnsupported = 0;
for (let l = 1; l < NZ; l++) {
  const cur = layers[l], below = layers[l - 1];
  let count = 0;
  const spots = [];
  for (let iy = 1; iy < NY - 1; iy++) {
    for (let ix = 1; ix < NX - 1; ix++) {
      const i = iy * NX + ix;
      if (!cur[i]) continue;
      let sup = false;
      for (let dy = -1; dy <= 1 && !sup; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (below[(iy + dy) * NX + ix + dx]) { sup = true; break; }
      }
      if (!sup) {
        count++;
        if (spots.length < 6) spots.push([xMin + ix * CELL, yMin + iy * CELL, (l + 0.5) * LAYER]);
      }
    }
  }
  if (count > 0) {
    const area = count * CELL * CELL;
    totalUnsupported += area;
    worst.push({ z: +(l * LAYER).toFixed(1), area, spots });
  }
}
worst.sort((a, b) => b.area - a.area);

const cellArea = CELL * CELL;
console.log(`\nlayers with unsupported cells: ${worst.length} of ${NZ}`);
console.log(`total unsupported area across the print: ${totalUnsupported.toFixed(1)} mm²`);
console.log('\nworst layers (area, first unsupported spots -> feature):');
for (const w of worst.slice(0, 12)) {
  const feat = w.spots.length ? classify(w.spots[0][0], w.spots[0][1], w.spots[0][2]) : '-';
  console.log(`  z=${w.z.toFixed(1).padStart(5)} mm  ${w.area.toFixed(2).padStart(6)} mm²  ${feat}`);
}
const markLayers = worst.filter((w) => w.spots.length && w.spots[0][2] < 3.4 && classify(...w.spots[0]).includes('MARK'));
const markArea = worst.filter((w) => w.spots.some((s) => classify(...s).includes('MARK'))).reduce((a, w) => a + w.area, 0);
console.log(`\nunsupported area at the FLOOR MARK: ${markArea === 0 ? '0 mm² — the mark adds no supports and no overhangs' : markArea.toFixed(2) + ' mm²'}`);
console.log(markLayers.length ? JSON.stringify(markLayers) : 'no unsupported cells found in the mark region (x 28..48, z < 3.2)');
