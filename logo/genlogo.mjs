// Generates the "pstiegele" stamp letterforms as printable polygons.
//
// 1. Renders the word in DejaVu Sans Mono Bold (via sharp/librsvg at high res)
// 2. Traces the glyph contours with marching squares
// 3. Simplifies (RDP) and converts to mm, mirrored so the text reads correctly
//    when the stamp is debossed into the front wall's inner face (viewed from
//    the cavity side)
//
// Output: logo-polys.json — polygons in "design space": x centred on 0,
// z with the baseline at 0 (z up). No font needed to *use* the result; this
// script only regenerates it.
import fs from 'node:fs';
import sharp from 'sharp';

const FONT_SIZE = 520;         // px
const FONT_FAMILY = process.env.LOGO_FONT || 'DejaVu Sans Mono';
const FONT_TEXT = process.env.LOGO_TEXT || 'pstiegele';
const TARGET_SPAN = parseFloat(process.env.LOGO_SPAN || '0'); // mm: ascender-to-descender fit
const MM_PER_EM = parseFloat(process.env.LOGO_EM || '4.0');   // used when TARGET_SPAN = 0
const RDP_TOL_PX = 10;          // ~0.077 mm at FONT_SIZE 520
const W = 3600, H = 1300, BASELINE = 900;

const svg = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
  `<rect width="100%" height="100%" fill="black"/>` +
  `<text x="${W / 2}" y="${BASELINE}" text-anchor="middle" ` +
  `font-family="${FONT_FAMILY}" font-weight="bold" font-size="${FONT_SIZE}" fill="white">${FONT_TEXT}</text></svg>`);

const { data, info } = await sharp(svg).raw().toBuffer({ resolveWithObject: true });
const G = new Uint8Array(info.width * info.height);
let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * info.channels;
    const on = data[i] > 128 ? 1 : 0;
    G[y * info.width + x] = on;
    if (on) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
}
console.log('bbox px:', minX, minY, maxX, maxY, `(${maxX - minX + 1} x ${maxY - minY + 1})`);
let S = MM_PER_EM / FONT_SIZE;
if (TARGET_SPAN > 0) { S = TARGET_SPAN / (maxY - minY + 1); console.log('auto-fit: mm/px =', S.toFixed(6)); }

// ------------------------------------------------------------ marching squares
const segsByStart = new Map();
const segs = [];
function addSeg(a, b) {
  const s = [a, b];
  s.id = segs.length;
  segs.push(s);
  for (const p of [a, b]) {
    const k = p[0] + ',' + p[1];
    if (!segsByStart.has(k)) segsByStart.set(k, []);
    segsByStart.get(k).push(s.id);
  }
}
const T = (x, y) => [x + 0.5, y], R = (x, y) => [x + 1, y + 0.5], B = (x, y) => [x + 0.5, y + 1], L = (x, y) => [x, y + 0.5];
for (let y = minY - 2; y <= maxY + 1; y++) {
  for (let x = minX - 2; x <= maxX + 1; x++) {
    const tl = G[y * info.width + x], tr = G[y * info.width + x + 1];
    const br = G[(y + 1) * info.width + x + 1], bl = G[(y + 1) * info.width + x];
    const idx = tl * 1 + tr * 2 + br * 4 + bl * 8;
    switch (idx) {
      case 1: case 14: addSeg(L(x, y), T(x, y)); break;
      case 2: case 13: addSeg(T(x, y), R(x, y)); break;
      case 3: case 12: addSeg(L(x, y), R(x, y)); break;
      case 4: case 11: addSeg(R(x, y), B(x, y)); break;
      case 6: case 9:  addSeg(T(x, y), B(x, y)); break;
      case 7: case 8:  addSeg(L(x, y), B(x, y)); break;
      case 5:  addSeg(L(x, y), T(x, y)); addSeg(R(x, y), B(x, y)); break;
      case 10: addSeg(T(x, y), R(x, y)); addSeg(B(x, y), L(x, y)); break;
      default: break; // 0 and 15
    }
  }
}
console.log('segments:', segs.length);

// chain segments into closed loops
const used = new Uint8Array(segs.length);
const loops = [];
for (let i = 0; i < segs.length; i++) {
  if (used[i]) continue;
  used[i] = 1;
  const loop = [segs[i][0], segs[i][1]];
  let guard = 0;
  while (guard++ < 100000) {
    const tail = loop[loop.length - 1];
    const k = tail[0] + ',' + tail[1];
    const cands = (segsByStart.get(k) || []).filter((id) => !used[id]);
    if (!cands.length) break;
    // prefer a candidate that isn't just bouncing straight back
    let best = cands[0];
    if (cands.length > 1) {
      const prev = loop[loop.length - 2];
      const dir = [tail[0] - prev[0], tail[1] - prev[1]];
      let bestScore = -1;
      for (const id of cands) {
        const s = segs[id];
        const nxt = (s[0][0] === tail[0] && s[0][1] === tail[1]) ? s[1] : s[0];
        const nd = [nxt[0] - tail[0], nxt[1] - tail[1]];
        const dot = nd[0] * dir[0] + nd[1] * dir[1]; // straight on preferred over reverse
        if (dot > bestScore) { bestScore = dot; best = id; }
      }
    }
    used[best] = 1;
    const s = segs[best];
    const nxt = (s[0][0] === tail[0] && s[0][1] === tail[1]) ? s[1] : s[0];
    if (nxt[0] === loop[0][0] && nxt[1] === loop[0][1]) break; // closed
    loop.push(nxt);
  }
  if (loop.length >= 4) loops.push(loop);
}
console.log('loops:', loops.length);

// ------------------------------------------------------------ simplify (RDP)
function rdp(pts, tol) {
  if (pts.length < 3) return pts;
  const sqTol = tol * tol;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const A = pts[a], Bp = pts[b];
    const dx = Bp[0] - A[0], dy = Bp[1] - A[1];
    const len2 = dx * dx + dy * dy || 1;
    let maxD = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const t = ((pts[i][0] - A[0]) * dx + (pts[i][1] - A[1]) * dy) / len2;
      const px = A[0] + t * dx - pts[i][0], py = A[1] + t * dy - pts[i][1];
      const d = px * px + py * py;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > sqTol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const cxPx = (minX + maxX) / 2;
const polys = [];
for (const loop of loops) {
  const simple = rdp(loop, RDP_TOL_PX);
  if (simple.length < 3) continue;
  // px -> design mm; mirror x so the debossed text reads correctly from the
  // cavity side; z up with baseline at 0
  polys.push(simple.map(([px, py]) => [
    +((cxPx - px) * S).toFixed(4),
    +((BASELINE - py) * S).toFixed(4),
  ]));
}
console.log('polygons:', polys.length, 'total points:', polys.reduce((a, p) => a + p.length, 0));

// ------------------------------------------------------------ checks + ascii preview
let zTop = -1e9, zBot = 1e9, xL = 1e9, xR = -1e9;
for (const p of polys) for (const [x, z] of p) {
  if (z > zTop) zTop = z; if (z < zBot) zBot = z;
  if (x < xL) xL = x; if (x > xR) xR = x;
}
console.log('design bbox mm:', xL.toFixed(2), zBot.toFixed(2), xR.toFixed(2), zTop.toFixed(2),
  `w=${(xR - xL).toFixed(2)} h=${(zTop - zBot).toFixed(2)}`);
console.log('polygon sizes:', polys.map(p => p.length).join(','));

// point-in-polygon (ray cast) for the ascii preview
function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > pt[1]) !== (zj > pt[1]) &&
      pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function pointInAny(pt) {
  let cnt = 0;
  for (const poly of polys) if (inside(pt, poly)) cnt++;
  return cnt; // even = outside, odd = inside glyph material
}
const rows = 26, cols = 118;
let art = '';
for (let r = 0; r < rows; r++) {
  const z = zTop - (r + 0.5) * (zTop - zBot) / rows;
  for (let c = 0; c < cols; c++) {
    const x = xL + (c + 0.5) * (xR - xL) / cols;
    art += pointInAny([x, z]) % 2 ? '#' : ' ';
  }
  art += '\n';
}
console.log(art);

fs.writeFileSync(new URL('./logo-polys.json', import.meta.url), JSON.stringify({
  fontFile: process.env.LOGO_FONT_FILE || '',
  text: FONT_TEXT,
  font: process.env.LOGO_FONT || 'DejaVu Sans Mono Bold',
  mmPerEm: MM_PER_EM,
  bbox: { xL, xR, zBot, zTop },
  polys,
}));
console.log('wrote logo-polys.json');
