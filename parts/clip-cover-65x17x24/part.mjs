// Replacement cover for the red plastic clip part (v3 public revision).
// All dimensions in millimetres, measured from the reference photos.
// Coordinate system: X = length (0..L), Y = depth (0 = front face), Z = height (0 = print bed).

import Module from 'manifold-3d';

const wasm = await Module();
wasm.setup();
const { Manifold, CrossSection } = wasm;
import { stampPolysFloor } from '../../logo/logo.mjs';

export const P = {
  L: 65.0,           // overall front-wall length (6.5 cm)
  D: 17.0,           // overall depth (1.7 cm)
  floor: 3.0,        // floor thickness
  frontWall: 2.0,    // front wall thickness (17 - 12 cavity - 3 back wall)
  frontH: 10.0,      // front wall / base bar height (1.0 cm)
  backWall: 3.0,     // back wall thickness
  endH: 17.6,        // height of back wall at its ends (x = 0 .. L)
  crown: 24.0,       // arch crown height (end + ~0.65-0.7 cm)
  inset: 0.0,        // floor & back wall inset from each end of the front wall (full length)
  planR: 1.0,        // corner radius in plan view (only y = 0..1 and 16..17)
  bottomRound: 1.0,  // roundover of the bottom front/back edges

  // 5 internal ribs on the back wall
  // v2: the two outermost ribs move 2 mm outward (8.5 and 56.5); inner three stay put.
  ribCount: 5,
  ribPitch: 11.0,    // centres at 10.5, 21.5, 32.5, 43.5, 54.5 before the outer shift
  ribFirst: 10.5,
  ribOuterShift: 2.0, // v2: outermost ribs at 8.5 and 56.5 (were 10.5 / 54.5)
  ribW: 2.0,         // rib width
  ribDepths: [2.5, 1.0, 2.5, 1.0, 2.5],  // 0.25 cm / 0.1 cm alternating
  ribTopGap: 4.6,    // gap between rib tip and arch top edge

  // Free-standing clip poles + hooks (separated from the back wall by a 0.7 mm gap)
  // v3: clip top width is back to the original 3.0 mm (the mating width matters);
  // the pole stays 2.0 mm thicker toward the front from v2, and gets a flared
  // root brace on its inner and front sides to stop it snapping off at the floor.
  // The 0.7 mm air gap to the back wall (y = 14.0) is unchanged.
  poleW: 3.0,        // v3: original 3.0 mm width at the top/hook: left [0.0..3.0], right [62.0..65.0]
  poleGap: 0.7,      // unchanged air gap between back wall inner face (y=14.0) and pole back face (y=13.3)
  poleY0: 7.8,       // v2: 9.8 - 2.0 mm thicker toward the front
  poleY1: 13.3,      // pole back face unchanged (5.5 mm pole depth in Y)
  rootBrace: 1.5,    // v3: root brace reach at the floor (inward in X and toward front in Y)
  rootBraceH: 6.0,   // v3: root brace height above cavity floor (z = 3 .. 9)
  clipOut: 3.5,      // hook protrusion beyond the pole outer face (0.35 cm)
  clipBottom: 14.8,  // flat underside height of the hook
  clipTopRoot: 17.6, // flat top height over the pole
  clipTopTip: 15.6,  // sloped top height at the hook tip

  // 38 raised dots on the arched back: 11 columns following the arch curve
  mark: {
    on: true,
    cx: 38.0,          // centred in the floor gap between ribs 3 and 4
    cy: 6.75,          // centred in the clear floor band y 2..11.5
    floorZ: 3.0,       // the cavity floor face
    scale: 1.5,        // v3: mark enlarged 1.5x for readability (was 1.0)
    depth: 0.8,        // v3: groove depth = 4 layers at 0.20 mm (was 0.6)
  },

  dotColPitch: 5.65, // 11 columns at 32.5 + i * 5.65 (i = -5..5)
  dotRowPitch: 4.90, // vertical spacing within each column
  dotTopByAbsI: [19.45, 19.15, 18.35, 17.05, 15.45, 13.65], // top dot height for |i| = 0..5
  dotRim: 0.95,      // bump radius (1.9 mm across)
  dotDepth: 0.60,    // bump dome height
};

// Circular arch through the two back-wall ends and the crown.
const HALF = (P.L - 2 * P.inset) / 2;
const SAG = P.crown - P.endH;
const R = (HALF * HALF + SAG * SAG) / (2 * SAG);
const CZ = P.crown - R;

export function archZ(x) {
  const xc = Math.min(Math.max(x, P.inset), P.L - P.inset);
  const dx = xc - P.L / 2;
  return CZ + Math.sqrt(R * R - dx * dx);
}

// ---------- helpers -------------------------------------------------------
export const box = (x0, x1, y0, y1, z0, z1) =>
  Manifold.cube([x1 - x0, y1 - y0, z1 - z0], true).translate([
    (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
  ]);

/** Closed polygon for a rounded rectangle centred on the origin. */
export function roundedRect(w, h, r, seg = 12) {
  const pts = [];
  const cs = [
    [w / 2 - r, h / 2 - r, 0],
    [-(w / 2 - r), h / 2 - r, 90],
    [-(w / 2 - r), -(h / 2 - r), 180],
    [w / 2 - r, -(h / 2 - r), 270],
  ];
  for (const [cx, cy, a0] of cs) {
    for (let i = 0; i <= seg; i++) {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Arc points from a0 to a1 (degrees), centre (cx,cy), radius r. */
function arc(cx, cy, r, a0, a1, seg = 24) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = ((a0 + ((a1 - a0) * i) / seg) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

/** Extrude polygons drawn in the XY plane from z0 to z1 along +Z. */
export function prismXY(polys, z0, z1, fillRule) {
  const local = polys.map((p) => {
    const q = p.map(([x, y]) => [x, y]);
    if (signedArea(q) < 0) q.reverse();
    return q;
  });
  const cs = CrossSection.ofPolygons(local, fillRule);
  return Manifold.extrude(cs, z1 - z0, 0).translate([0, 0, z0]);
}

/** Extrude polygons drawn in the XZ plane from y0 to y1 along +Y. */
export function prismXZ(points, y0, y1) {
  return prismXZMulti([points], y0, y1);
}

export function prismXZMulti(polys, y0, y1, fillRule) {
  const local = polys.map((p) => {
    const q = p.map(([x, z]) => [x, -z]);
    if (signedArea(q) < 0) q.reverse();
    return q;
  });
  const cs = CrossSection.ofPolygons(local, fillRule);
  return Manifold.extrude(cs, y1 - y0, 0).rotate([-90, 0, 0]).translate([0, y0, 0]);
}

/** Extrude a polygon drawn in the YZ plane from x0 to x1 along +X. */
export function prismYZ(points, x0, x1) {
  // Reuse prismXZ with (y, z) as its (first, second) axes: it yields (y, t, z).
  // Rotate +90° about Z -> (-t, y, z), then shift by x1 -> (x1 - t, y, z).
  return prismXZ(points, 0, x1 - x0)
    .rotate([0, 0, 90])
    .translate([x1, 0, 0]);
}

// ---------- main body -----------------------------------------------------
export function buildBody() {
  const plan = CrossSection.ofPolygons([roundedRect(P.L, P.D, P.planR, 16)]);
  const planPrism = Manifold.extrude(plan, 28).translate([P.L / 2, P.D / 2, 0]);

  // Front wall spans the full 65 mm length (y = 0..2, z = 0..10).
  const front = planPrism.intersect(box(-2, P.L + 2, -2, P.frontWall, -2, P.frontH));

  // Floor between front and back walls spans the full 65 mm length (and merges with front wall).
  const floor = planPrism.intersect(box(0, P.L, -2, P.D + 2, -2, P.floor));

  // Back wall: arched slab at y = D - backWall .. D, x = 0 .. L (full 65 mm),
  // with rounded top-left and top-right corners (r = 1.6 mm).
  const rCorner = 1.6;
  const xL = 0, xR = P.L;
  const prof = [[xL, 0], [xR, 0]];
  const zEndR = archZ(xR - rCorner);
  for (const [x, z] of arc(xR - rCorner, zEndR - rCorner, rCorner, 0, 78, 8)) prof.push([x, z]);
  const steps = 60;
  for (let i = steps; i >= 0; i--) {
    const x = (xL + rCorner) + ((xR - xL - 2 * rCorner) * i) / steps;
    prof.push([x, archZ(x)]);
  }
  const zEndL = archZ(xL + rCorner);
  for (const [x, z] of arc(xL + rCorner, zEndL - rCorner, rCorner, 102, 180, 8)) prof.push([x, z]);
  const back = prismXZ(prof, P.D - P.backWall, P.D).intersect(planPrism);

  let body = floor.add(front).add(back);

  // Round the top-outer edge of the front wall
  const cr = 0.8, czr = P.frontH - cr;
  body = body.subtract(
    box(-2, P.L + 2, -2, cr, czr, P.frontH + 1).subtract(
      Manifold.cylinder(80, cr, cr, 24, true).rotate([0, 90, 0]).translate([P.L / 2, cr, czr]),
    ),
  );

  // Deboss the "ps." mark into the cavity floor (between two rib feet)
  if (P.mark.on) {
    const m = P.mark;
    const { glyphs } = stampPolysFloor(m.cx, m.cy, m.scale ?? 1);
    const stamp = prismXY(glyphs, m.floorZ - m.depth, m.floorZ + 0.05, 'EvenOdd');
    body = body.subtract(stamp);
  }

  // Round the bottom-outer edges, front and back
  const br = P.bottomRound;
  for (const yEdge of [0, P.D]) {
    const cy = yEdge === 0 ? br : P.D - br;
    body = body.subtract(
      box(-2, P.L + 2, yEdge === 0 ? -2 : P.D - br, yEdge === 0 ? br : P.D + 2, -2, br).subtract(
        Manifold.cylinder(80, br, br, 24, true).rotate([0, 90, 0]).translate([P.L / 2, cy, br]),
      ),
    );
  }

  return body;
}

// ---------- ribs ----------------------------------------------------------
export function ribCentre(i) {
  const shift = i === 0 ? -P.ribOuterShift : i === P.ribCount - 1 ? P.ribOuterShift : 0;
  return P.ribFirst + i * P.ribPitch + shift;
}

export function buildRibs() {
  const yBack = P.D - P.backWall;      // 14, back wall inner face
  const ribs = [];
  for (let i = 0; i < P.ribCount; i++) {
    const cx = ribCentre(i);
    const depth = P.ribDepths[i] ?? 2.5;
    const zTop = Math.max(archZ(cx) - P.ribTopGap, P.floor + 6);
    const bw = (P.ribW + 0.4) / 2;
    const tw = P.ribW / 2;
    const flare = 2.5;
    const rCap = tw;
    const pts = [
      [cx - bw, P.floor],
      [cx + bw, P.floor],
      [cx + tw, P.floor + flare],
      [cx + tw, zTop - rCap],
    ];
    for (const [x, z] of arc(0, 0, rCap, 0, 180, 10).slice(1, -1)) {
      pts.push([cx + x, zTop - rCap + z]);
    }
    pts.push([cx - tw, zTop - rCap]);
    pts.push([cx - tw, P.floor + flare]);
    ribs.push(prismXZ(pts, yBack - depth, yBack + 0.4));
  }
  return ribs.reduce((a, b) => a.add(b));
}

// ---------- free-standing clip pole + hook --------------------------------
// Each clip sits on its own vertical pole rising from the floor (z = floor - 0.5)
// at y = poleY0..poleY1 (7.8..13.3), separated from the back wall (y = 14.0..17.0)
// by a 0.7 mm air gap so it is completely independent of the back plate.
export function poleAndClipProfile(sign) {
  // sign = +1 -> right end, -1 -> left end.
  // Local x is measured outward from the pole's outer face (x = 0 at the floor end:
  // x = 0 on left, x = L on right; x < 0 is the pole shaft inside,
  // x > 0 is the protruding hook outside).
  const pw = P.poleW;          // 3.0 mm top/clip width (original width, v3)
  const out = P.clipOut;       // 3.5 mm hook protrusion
  const zBase = P.floor - 0.5; // sink 0.5 mm into the floor for a clean union
  const rTip = 0.35;
  const pts = [
    [-pw, zBase],
    [-pw, P.clipTopRoot],
    [0, P.clipTopRoot],
    [out - rTip, P.clipTopTip],
    ...arc(out - rTip, P.clipTopTip - rTip, rTip, 75, -90, 8),
    [0, P.clipBottom],
    [0, zBase],
  ];
  const outerX = sign > 0 ? P.L - P.inset : P.inset;
  return pts.map(([x, z]) => [outerX + sign * x, z]);
}

export function buildClip(sign) {
  let solid = prismXZ(poleAndClipProfile(sign), P.poleY0, P.poleY1);
  // Slightly round the top front/back edges across Y (as seen in the end photo)
  const rY = 0.65;
  const xMin = -5, xMax = P.L + 5;
  for (const [yEdge, cy] of [[P.poleY0, P.poleY0 + rY], [P.poleY1, P.poleY1 - rY]]) {
    const cz = P.clipTopRoot - rY;
    const cutter = box(
      xMin, xMax,
      yEdge === P.poleY0 ? P.poleY0 - 0.5 : P.poleY1 - rY,
      yEdge === P.poleY0 ? P.poleY0 + rY : P.poleY1 + 0.5,
      cz, P.clipTopRoot + 1.0,
    ).subtract(
      Manifold.cylinder(xMax - xMin + 4, rY, rY, 20, true)
        .rotate([0, 90, 0])
        .translate([(xMin + xMax) / 2, cy, cz]),
    );
    solid = solid.subtract(cutter);
  }
  return solid;
}

// v3: flared root brace around the pole bottom — a wedge on the inner side
// (X) and a wedge on the front side (Y), each reaching P.rootBrace at the
// cavity floor and tapering to the pole at z = floor + rootBraceH. The pole
// keeps its 3.0 mm width above the brace, and the back face stays at y = 13.3
// so the 0.7 mm gap to the back wall is untouched.
export function buildClipRootBrace(sign) {
  const pw = P.poleW;
  const g = P.rootBrace;
  const h = P.rootBraceH;
  const z0 = P.floor;
  const zs = z0 - 0.5; // sink 0.5 mm into the floor for a clean union
  const outerX = sign > 0 ? P.L - P.inset : P.inset;
  const xAt = (localX) => outerX + sign * localX;

  const overlap = 0.5; // overlap 0.5 mm into the pole so the union is solid

  // Inner-side wedge: profile in XZ, extruded across the pole depth.
  const inner = prismXZ([
    [xAt(-pw - g), zs],
    [xAt(-pw - g), z0],
    [xAt(-pw), z0 + h],
    [xAt(-pw + overlap), z0 + h],
    [xAt(-pw + overlap), zs],
  ], P.poleY0, P.poleY1);

  // Front-side wedge: profile in YZ, extruded across the pole width.
  const xInner = xAt(-pw);
  const front = prismYZ([
    [P.poleY0 - g, zs],
    [P.poleY0 - g, z0],
    [P.poleY0, z0 + h],
    [P.poleY0 + overlap, z0 + h],
    [P.poleY0 + overlap, zs],
  ], Math.min(outerX, xInner), Math.max(outerX, xInner));

  return inner.add(front);
}

export function buildClips() {
  return buildClip(1).add(buildClip(-1));
}

// ---------- 38 raised dots on the arched back -----------------------------
// 11 columns centered at x = 32.5, pitch 5.65 mm.
// Middle 5 columns (|i| <= 2) have 4 dots; outer 3 columns on each side (|i| >= 3)
// have 3 dots. Top dot follows the arch curve; vertical spacing within a column is 4.90 mm.
export function buildDotLattice() {
  const a = P.dotRim, d = P.dotDepth;
  const rs = (a * a + d * d) / (2 * d);
  const cy = P.D - (rs - d);
  const bumps = [];
  for (let i = -5; i <= 5; i++) {
    const x = P.L / 2 + i * P.dotColPitch;
    const rows = Math.abs(i) <= 2 ? 4 : 3;
    const z0 = P.dotTopByAbsI[Math.abs(i)];
    for (let r = 0; r < rows; r++) {
      const z = z0 - r * P.dotRowPitch;
      bumps.push(Manifold.sphere(rs, 20).translate([x, cy, z]));
    }
  }
  return { count: bumps.length, solid: bumps.reduce((p, q) => p.add(q)) };
}

export function buildPart({ dots = true, clips = 'both' } = {}) {
  let part = buildBody();
  part = part.add(buildRibs());
  if (dots) {
    const lattice = buildDotLattice();
    part = part.add(lattice.solid);
  }
  if (clips === 'both') {
    part = part.add(buildClip(1)).add(buildClip(-1))
      .add(buildClipRootBrace(1)).add(buildClipRootBrace(-1));
  } else if (clips === 'left') {
    part = part.add(buildClip(-1)).add(buildClipRootBrace(-1));
  }
  return part;
}

// ---------- mesh / STL export --------------------------------------------
export function meshOf(manifold) {
  const m = manifold.getMesh();
  const verts = new Float32Array(m.vertProperties);
  const tris = new Uint32Array(m.triVerts);
  return { verts, tris };
}

export function stlBuffer(manifold) {
  const { verts, tris } = meshOf(manifold);
  const n = tris.length / 3;
  const buf = Buffer.alloc(84 + n * 50);
  buf.write('binary STL - replacement cover with clips on both sides', 0, 'ascii');
  buf.writeUInt32LE(n, 80);
  let o = 84;
  const ax = [0, 0, 0], bx = [0, 0, 0], cx = [0, 0, 0], ab = [0, 0, 0], ac = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const p = tris[i * 3 + k];
      (k === 0 ? ax : k === 1 ? bx : cx)[0] = verts[p * 3];
      (k === 0 ? ax : k === 1 ? bx : cx)[1] = verts[p * 3 + 1];
      (k === 0 ? ax : k === 1 ? bx : cx)[2] = verts[p * 3 + 2];
    }
    for (let k = 0; k < 3; k++) {
      ab[k] = bx[k] - ax[k];
      ac[k] = cx[k] - ax[k];
    }
    let nx = ab[1] * ac[2] - ab[2] * ac[1];
    let ny = ab[2] * ac[0] - ab[0] * ac[2];
    let nz = ab[0] * ac[1] - ab[1] * ac[0];
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    buf.writeFloatLE(nx, o); buf.writeFloatLE(ny, o + 4); buf.writeFloatLE(nz, o + 8);
    buf.writeFloatLE(ax[0], o + 12); buf.writeFloatLE(ax[1], o + 16); buf.writeFloatLE(ax[2], o + 20);
    buf.writeFloatLE(bx[0], o + 24); buf.writeFloatLE(bx[1], o + 28); buf.writeFloatLE(bx[2], o + 32);
    buf.writeFloatLE(cx[0], o + 36); buf.writeFloatLE(cx[1], o + 40); buf.writeFloatLE(cx[2], o + 44);
    o += 50;
  }
  return buf;
}
