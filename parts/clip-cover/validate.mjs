// Independent validation: reads only the exported STL and checks it against the
// dimensions measured on the photos. Does not import the builder.
import fs from 'node:fs';
import path from 'node:path';

const file = process.argv[2] || path.join(import.meta.dirname, 'versions', 'v4', 'clip-cover_v4.stl');
const buf = fs.readFileSync(file);
const n = buf.readUInt32LE(80);
const tris = [];
for (let i = 0; i < n; i++) {
  const o = 84 + i * 50;
  const v = [[], [], []];
  for (let k = 0; k < 3; k++) {
    v[k] = [buf.readFloatLE(o + 12 + k * 12), buf.readFloatLE(o + 16 + k * 12), buf.readFloatLE(o + 20 + k * 12)];
  }
  tris.push(v);
}
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  (ok ? pass++ : fail++);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`);
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function rayHits(o, d, maxT = 500) {
  const hits = [];
  for (const [a, b, c] of tris) {
    const e1 = sub(b, a), e2 = sub(c, a);
    const p = cross(d, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det;
    const tvec = sub(o, a);
    const u = dot(tvec, p) * inv;
    if (u < 0 || u > 1) continue;
    const q = cross(tvec, e1);
    const v = dot(d, q) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = dot(e2, q) * inv;
    if (t > 1e-4 && t < maxT) hits.push(t);
  }
  hits.sort((x, y) => x - y);
  return hits;
}

function groups(h) {
  const out = [];
  for (const t of h) {
    if (!out.length || t - out[out.length - 1][out[out.length - 1].length - 1] > 0.05) out.push([t]);
    else out[out.length - 1].push(t);
  }
  return out.map((g) => g[0]);
}

// ---------------------------------------------------------------- bbox
const xs = [], ys = [], zs = [];
for (const t of tris) for (const p of t) { xs.push(p[0]); ys.push(p[1]); zs.push(p[2]); }
const min = [Math.min(...xs), Math.min(...ys), Math.min(...zs)];
const max = [Math.max(...xs), Math.max(...ys), Math.max(...zs)];
console.log('bbox', min.map((v) => v.toFixed(2)).join(' / '), '→', max.map((v) => v.toFixed(2)).join(' / '));
check('overall X span 72.0 mm (65 front wall/floor/back + 3.5 mm hook each side, -3.50..68.50)',
  Math.abs((max[0] - min[0]) - 72.0) < 0.15 &&
  Math.abs(min[0] + 3.5) < 0.05 && Math.abs(max[0] - 68.5) < 0.05,
  `${min[0].toFixed(2)}..${max[0].toFixed(2)} (${(max[0] - min[0]).toFixed(2)})`);
check('depth 17 mm + 0.6 bumps', Math.abs(max[1] - 17.6) < 0.12, max[1].toFixed(2));
check('height 24 mm', Math.abs(max[2] - 24) < 0.12, max[2].toFixed(2));

// ---------------------------------------------------------------- open ends
const midCavity = [-5.0, 6.0, 7.0];
const endHits = groups(rayHits(midCavity, [1, 0, 0]));
check('trough is open at both ends (no end walls)', endHits.length === 0,
  endHits.length ? `blocked at x=${endHits.map((t) => (t - 5).toFixed(1)).join(', ')}` : 'clear path -5→70 at y=6');

// ---------------------------------------------------------------- walls & cavity
const across = groups(rayHits([7.0, -5, 6.0], [0, 1, 0])).map((t) => t - 5);
check('front wall 2 mm (y 0..2)', across.length >= 2 && Math.abs((across[1] - across[0]) - 2.0) < 0.05,
  across.slice(0, 2).map((y) => y.toFixed(2)).join('..'));
check('back wall 3 mm (y 14..17)', across.length >= 4 && Math.abs((across[3] - across[2]) - 3.0) < 0.05,
  across.slice(2, 4).map((y) => y.toFixed(2)).join('..'));
check('cavity 12 mm (y 2..14)', across.length >= 3 && Math.abs((across[2] - across[1]) - 12.0) < 0.05,
  `${across[1].toFixed(2)}..${across[2].toFixed(2)}`);

// ---------------------------------------------------------------- full-width walls
// With inset = 0 the back wall and floor span the full 65 mm, matching the front wall.
const backSpan = groups(rayHits([-5, 15.5, 8.0], [1, 0, 0])).map((t) => t - 5);
const frontSpan = groups(rayHits([-5, 1.0, 5.0], [1, 0, 0])).map((t) => t - 5);
check('back wall spans 65.0 mm (x 0.0..65.0) at y = 15.5, z = 8.0',
  backSpan.length === 2 &&
  Math.abs(backSpan[0]) < 0.05 && Math.abs(backSpan[1] - 65.0) < 0.05,
  backSpan.map((x) => x.toFixed(2)).join('..'));
check('front wall spans 65.0 mm (x 0.0..65.0) at y = 1.0, z = 5.0, matching the back wall',
  frontSpan.length === 2 &&
  Math.abs(frontSpan[0]) < 0.05 && Math.abs(frontSpan[1] - 65.0) < 0.05 &&
  Math.abs((frontSpan[1] - frontSpan[0]) - (backSpan[1] - backSpan[0])) < 0.05,
  frontSpan.map((x) => x.toFixed(2)).join('..'));

// ---------------------------------------------------------------- free-standing clip poles
// Ray along +Y at (x = 1.5, z = 11.0) through left pole and back wall
const leftPoleY = groups(rayHits([1.5, 0, 11.0], [0, 1, 0]));
const rightPoleY = groups(rayHits([63.5, 0, 11.0], [0, 1, 0]));
check('left pole top Y-width 3.3 mm at y 10.0..13.3 (40% less than v3; separate from back wall 14..17)',
  leftPoleY.length >= 4 &&
  Math.abs(leftPoleY[0] - 10.0) < 0.08 &&
  Math.abs(leftPoleY[1] - 13.3) < 0.08 &&
  Math.abs(leftPoleY[2] - 14.0) < 0.08 &&
  Math.abs(leftPoleY[3] - 17.0) < 0.08,
  leftPoleY.map((y) => y.toFixed(2)).join(', '));
check('right pole top Y-width 3.3 mm at y 10.0..13.3 (40% less than v3; separate from back wall 14..17)',
  rightPoleY.length >= 4 &&
  Math.abs(rightPoleY[0] - 10.0) < 0.08 &&
  Math.abs(rightPoleY[1] - 13.3) < 0.08 &&
  Math.abs(rightPoleY[2] - 14.0) < 0.08 &&
  Math.abs(rightPoleY[3] - 17.0) < 0.08,
  rightPoleY.map((y) => y.toFixed(2)).join(', '));

// Continuous air gap (y = 13.65) between poles/clips and back wall from floor to top
let gapBlocked = [];
for (const z of [4.0, 7.0, 10.0, 13.0, 15.5, 17.0]) {
  const hL = groups(rayHits([-5, 13.65, z], [1, 0, 0], 11));   // x = -5 .. 6 (left pole region)
  const hR = groups(rayHits([59, 13.65, z], [1, 0, 0], 11));   // x = 59 .. 70 (right pole region)
  if (hL.length || hR.length) gapBlocked.push(`z=${z}`);
}
check('0.7 mm air gap between poles/clips and back plate is completely clear', gapBlocked.length === 0,
  gapBlocked.length ? gapBlocked.join(' ') : 'clear at z=4..17 on both ends');

// Pole X widths above the root brace: v3 restored to the original 3.0 mm
const poleLX = groups(rayHits([-5, 11.5, 11.0], [1, 0, 0], 12)).map((t) => t - 5);
const poleRX = groups(rayHits([58, 11.5, 11.0], [1, 0, 0], 12)).map((t) => t + 58);
check('left & right pole top X-width 3.0 mm (0.0..3.0 and 62.0..65.0)',
  poleLX.length === 2 && poleRX.length === 2 &&
  Math.abs(poleLX[0]) < 0.05 && Math.abs(poleLX[1] - 3.0) < 0.05 &&
  Math.abs(poleRX[0] - 62.0) < 0.05 && Math.abs(poleRX[1] - 65.0) < 0.05,
  `L=${poleLX.map((x) => x.toFixed(2)).join('..')} R=${poleRX.map((x) => x.toFixed(2)).join('..')}`);

// v4 root pedestal: 3.0 mm reach at the floor (z=3), 7 mm high -> 3*(6/7)=2.571 mm at z=4.0.
const REACH4 = 3.0 * (1 - 1 / 7);
const braceLX = groups(rayHits([-5, 11.5, 4.0], [1, 0, 0], 12)).map((t) => t - 5);
const braceRX = groups(rayHits([58, 11.5, 4.0], [1, 0, 0], 12)).map((t) => t + 58);
check('root pedestal widens inner side at z=4.0 (left 0..5.57, right 59.43..65.0)',
  braceLX.length === 2 && braceRX.length === 2 &&
  Math.abs(braceLX[0]) < 0.05 && Math.abs(braceLX[1] - (3.0 + REACH4)) < 0.12 &&
  Math.abs(braceRX[0] - (62.0 - REACH4)) < 0.12 && Math.abs(braceRX[1] - 65.0) < 0.05,
  `L=${braceLX.map((x) => x.toFixed(2)).join('..')} R=${braceRX.map((x) => x.toFixed(2)).join('..')}`);

const braceFL = groups(rayHits([1.5, 3, 4.0], [0, 1, 0])).map((t) => t + 3);
const braceFR = groups(rayHits([63.5, 3, 4.0], [0, 1, 0])).map((t) => t + 3);
check('root pedestal widens front side to y=7.43 at z=4.0; back face 13.3 / 0.7 mm gap unchanged',
  braceFL.length >= 4 && braceFR.length >= 4 &&
  Math.abs(braceFL[0] - (10.0 - REACH4)) < 0.12 && Math.abs(braceFR[0] - (10.0 - REACH4)) < 0.12 &&
  Math.abs(braceFL[1] - 13.3) < 0.08 && Math.abs(braceFR[1] - 13.3) < 0.08 &&
  Math.abs(braceFL[2] - 14.0) < 0.08 && Math.abs(braceFR[2] - 14.0) < 0.08 &&
  Math.abs(braceFL[3] - 17.0) < 0.08 && Math.abs(braceFR[3] - 17.0) < 0.08,
  `L=${braceFL.map((y) => y.toFixed(2)).join(',')} R=${braceFR.map((y) => y.toFixed(2)).join(',')}`);

// Hook Y width (v4: 3.3 mm = 40% narrower than v3 5.5 mm)
const hookYL = groups(rayHits([-1.5, 3, 15.2], [0, 1, 0])).map((t) => t + 3);
const hookYR = groups(rayHits([66.5, 3, 15.2], [0, 1, 0])).map((t) => t + 3);
check('hook width in Y is 3.3 mm (y 10.0..13.3, 40% less than 5.5)',
  hookYL.length === 2 && hookYR.length === 2 &&
  Math.abs(hookYL[0] - 10.0) < 0.08 && Math.abs(hookYL[1] - 13.3) < 0.08 &&
  Math.abs(hookYR[0] - 10.0) < 0.08 && Math.abs(hookYR[1] - 13.3) < 0.08,
  `L=${hookYL.map((y) => y.toFixed(2)).join('..')} R=${hookYR.map((y) => y.toFixed(2)).join('..')}`);

// Clip hook reach (3.5 mm = 0.35 cm beyond the pole outer face)
const hookLX = groups(rayHits([-5, 11.5, 15.2], [1, 0, 0], 12)).map((t) => t - 5);
const hookRX = groups(rayHits([58, 11.5, 15.2], [1, 0, 0], 12)).map((t) => t + 58);
check('left & right clip hooks protrude 3.5 mm (-3.5..3.0 and 62.0..68.5 at z=15.2)',
  hookLX.length === 2 && hookRX.length === 2 &&
  Math.abs((0 - hookLX[0]) - 3.5) < 0.12 &&
  Math.abs((hookRX[1] - 65.0) - 3.5) < 0.12 &&
  Math.abs(hookLX[1] - 3.0) < 0.08 &&
  Math.abs(hookRX[0] - 62.0) < 0.08,
  `L=${hookLX.map((x) => x.toFixed(2)).join('..')} R=${hookRX.map((x) => x.toFixed(2)).join('..')}`);

const hookZLeft = groups(rayHits([-1.5, 11.5, 0.0], [0, 0, 1]));
const hookZRight = groups(rayHits([66.5, 11.5, 0.0], [0, 0, 1]));
check('clip hooks have flat underside at z = 14.8 and sloped top',
  hookZLeft.length === 2 && hookZRight.length === 2 &&
  Math.abs(hookZLeft[0] - 14.8) < 0.08 &&
  Math.abs(hookZRight[0] - 14.8) < 0.08 &&
  hookZLeft[1] > 16.0 && hookZLeft[1] < 17.2,
  `z=${hookZLeft.map((z) => z.toFixed(2)).join('..')}`);

// ---------------------------------------------------------------- ribs
const ribXs = [];
for (let x = 6.0; x < 59.0; x += 0.1) {
  const h = groups(rayHits([x, 13.9, 14.0], [0, -1, 0], 3));
  if (h.length) ribXs.push([x, h[0] + 0.1]);
}
const ribs = [];
for (const [x, d] of ribXs) {
  if (!ribs.length || x - ribs[ribs.length - 1].x1 > 0.3) ribs.push({ x0: x, x1: x, depths: [d] });
  else { const r = ribs[ribs.length - 1]; r.x1 = x; r.depths.push(d); }
}
console.log('ribs found:', ribs.map((r) => `${((r.x0 + r.x1) / 2).toFixed(1)}mm d=${Math.max(...r.depths).toFixed(2)}`).join(' | '));
check('5 internal ribs', ribs.length === 5, ribs.length + '');
const centres = ribs.map((r) => (r.x0 + r.x1) / 2);
const depthOf = ribs.map((r) => Math.max(...r.depths));
check('rib depths alternate 2.5 / 1.0 / 2.5 / 1.0 / 2.5 mm',
  depthOf.every((d, i) => Math.abs(d - (i % 2 === 0 ? 2.5 : 1.0)) < 0.12),
  depthOf.map((d) => d.toFixed(2)).join(' / '));
check('outermost ribs moved 2 mm outward (centres 8.5 / 21.5 / 32.5 / 43.5 / 56.5)',
  Math.abs(centres[0] - 8.5) < 0.2 && Math.abs(centres[1] - 21.5) < 0.2 &&
  Math.abs(centres[2] - 32.5) < 0.2 && Math.abs(centres[3] - 43.5) < 0.2 &&
  Math.abs(centres[4] - 56.5) < 0.2,
  centres.map((c) => c.toFixed(1)).join(' / '));

// ---------------------------------------------------------------- 38 raised dots on back
const bumpPts = [];
for (const t of tris) for (const p of t) if (p[1] > 17.05) bumpPts.push(p);
const clusters = [];
for (const p of bumpPts) {
  let hit = null;
  for (const c of clusters) if (Math.hypot(c.x - p[0], c.z - p[2]) < 1.2) { hit = c; break; }
  if (hit) { hit.n++; hit.x = (hit.x * (hit.n - 1) + p[0]) / hit.n; hit.z = (hit.z * (hit.n - 1) + p[2]) / hit.n; }
  else clusters.push({ x: p[0], z: p[2], n: 1 });
}
const solid = clusters.filter((c) => c.n > 8);
check('38 raised dots on back plate', solid.length === 38, solid.length + ' dots');

// Group dots into columns
solid.sort((a, b) => a.x - b.x);
const dotCols = [];
for (const c of solid) {
  if (!dotCols.length || c.x - dotCols[dotCols.length - 1].x > 1.5) dotCols.push({ x: c.x, dots: [c] });
  else {
    const col = dotCols[dotCols.length - 1];
    col.dots.push(c);
    col.x = col.dots.reduce((s, d) => s + d.x, 0) / col.dots.length;
  }
}
const colCounts = dotCols.map((c) => c.dots.length);
check('11 dot columns with counts 3,3,3,4,4,4,4,4,3,3,3',
  dotCols.length === 11 && colCounts.join(',') === '3,3,3,4,4,4,4,4,3,3,3',
  colCounts.join(','));

const unpaired = solid.filter((c) => Math.abs(c.x - 32.5) > 0.4 &&
  !solid.some((d) => d !== c && Math.abs(d.x - (65 - c.x)) < 0.4 && Math.abs(d.z - c.z) < 0.4));
check('dot pattern mirror-symmetric about x = 32.5', unpaired.length === 0,
  unpaired.length ? unpaired.length + ' unpaired' : 'all 38 paired');

// ---------------------------------------------------------------- floor mark
// v3: "ps." debossed into the cavity floor, enlarged 2.0x (~15.9 x 8.3 mm)
// and 1.0 mm deep (5 layers); it sits across the middle of the clear floor
// band in front of the ribs (y = 2.6..10.9, rib fronts start at y = 11.5).
// Vertical rays from above must hit either the floor face (z = 3.0) or the
// groove bottom (z = 2.00) — nothing else, nothing deeper, no breakthrough.
{
  const FLOOR = 3.0, DEPTH = 1.0;
  let faceHits = 0, grooveHits = 0, misses = 0, deeper = 0;
  let xMin = 1e9, xMax = -1e9, yMin = 1e9, yMax = -1e9;
  for (let y = 2.3; y <= 11.2; y += 0.08) {
    for (let x = 29.0; x <= 47.0; x += 0.08) {
      const h = rayHits([x, y, 20], [0, 0, -1], 20);
      if (!h.length) { misses++; continue; }
      const z = 20 - h[0];
      if (z > FLOOR + 0.02) deeper++;          // something above the floor face
      else if (z > FLOOR - 0.06) faceHits++;
      else if (Math.abs(z - (FLOOR - DEPTH)) <= 0.08) {
        grooveHits++;
        if (x < xMin) xMin = x; if (x > xMax) xMax = x;
        if (y < yMin) yMin = y; if (y > yMax) yMax = y;
      } else deeper++;
    }
  }
  const total = faceHits + grooveHits + misses + deeper;
  check('mark: floor face clean above, no breakthrough below', deeper === 0 && misses === 0,
    `${faceHits} face / ${grooveHits} groove rays`);
  check('mark: grooves exactly 1.0 mm deep (5 layers at 0.2 mm)', grooveHits > total * 0.08,
    `${(100 * grooveHits / total).toFixed(0)}% of the patch is grooved`);
  check('mark 2.0x size clear of front wall and rib fronts',
    xMin > 29.7 && xMax < 46.3 && yMin > 2.4 && yMax < 11.1 &&
    Math.abs((xMax - xMin) - 15.91) < 0.3 && Math.abs((yMax - yMin) - 8.30) < 0.3,
    `x ${xMin.toFixed(2)}..${xMax.toFixed(2)} (${(xMax - xMin).toFixed(2)} mm), y ${yMin.toFixed(2)}..${yMax.toFixed(2)} (${(yMax - yMin).toFixed(2)} mm)`);
  // glyphs: separate groove segments along the mark's centreline
  let segs = 0, inGroove = false;
  for (let x = 29.0; x <= 47.0; x += 0.04) {
    const h = rayHits([x, 6.75, 20], [0, 0, -1], 20);
    const z = h.length ? 20 - h[0] : 99;
    const g = h.length && Math.abs(z - (FLOOR - DEPTH)) <= 0.08;
    if (g && !inGroove) segs++;
    inGroove = g;
  }
  check('mark: p / s / period are separate strokes', segs >= 3 && segs <= 8, segs + ' segments');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
