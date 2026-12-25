// "ps." maker's mark — traced letterforms (Nougat ExtraBlack by Dieter Steffmann,
// dafont.com/nougat.font, licence "100% Free"), cut at an ink span of 4.15 mm,
// as CAD polygons. Two layout helpers:
//  - stampPolysFloor(cx, cy): glyphs laid out for a FLOOR face (+z up, viewed
//    from above): reads with +x to the right, +y up. This is the one this part
//    uses — the mark sits on the cavity floor.
//  - stampPolys(cx, faceZ): the older WALL layout (glyphs in the XZ plane,
//    mirrored in x for a +y-facing wall). Kept for other parts.
// Dependency-free data + helpers; regenerate with genlogo.mjs
// (LOGO_FONT="Nougat" LOGO_TEXT="ps." LOGO_SPAN="4.15").

export const LOGO = {
  text: "ps.",
  font: 'Nougat ExtraBlack (Dieter Steffmann, dafont.com, 100% Free)',
  mmPerEm: 4,
  bbox: {"xL":-3.9776,"xR":3.9776,"zBot":-1.0048,"zTop":3.1452},
  glyphPolys: [[[-0.9632,3.1452], [-0.2735,2.9074], [0.0892,2.1166], [-0.1903,1.5042], [-1.0405,1.0821], [-0.8324,0.9097], [-0.1665,1.1951], [0.0892,0.2021], [-0.9394,-0.0416], [-1.8669,0.1367], [-2.3128,0.8324], [-2.1226,1.4745], [-1.1713,2.0096], [-1.3913,2.1582], [-1.8907,1.9085], [-2.182,2.8063], [-0.9751,3.1452]], [[3.6862,3.0976], [3.9776,1.9858], [3.6922,1.962], [3.6862,-1.0048], [2.4615,-1.0048], [2.4555,0.0476], [1.7361,-0.0178], [1.0107,0.1843], [0.4816,0.6778], [0.2794,1.3199], [0.4102,2.2355], [1.0226,2.9549], [2.1761,3.0976], [2.4496,2.6101], [2.4615,3.0976], [3.6744,3.0976]], [[2.2831,1.9204], [2.4555,1.9026], [2.4436,1.4388], [2.0215,1.088], [1.6231,1.2248], [1.5756,1.6766], [1.7837,1.8847], [2.2712,1.9204]], [[-3.163,1.3021], [-2.7171,1.0464], [-2.5625,0.5113], [-2.8182,0.0416], [-3.1987,-0.113], [-3.7754,0.0951], [-3.9776,0.6778], [-3.6981,1.1594], [-3.1749,1.3021]]],
};

/** Glyph polygons laid out for a horizontal floor face, reading with +x right.
 *  The traced data is stored mirrored (wall convention); this un-mirrors it:
 *  a viewer looking down from +z with +y up sees the text left-to-right.
 *  `scale` multiplies the whole mark about its centre (default 1). */
export function stampPolysFloor(cx, cy, scale = 1) {
  const b = LOGO.bbox;
  const zc = (b.zTop + b.zBot) / 2;
  const glyphs = LOGO.glyphPolys.map((p) => p.map(([x, z]) => [
    cx - x * scale,
    cy + (z - zc) * scale,
  ]));
  return { glyphs, baselineY: cy - zc * scale };
}

/** Rounded rectangle centred on (cx, cz), CCW polygon. */
export function roundedRectPoly(w, h, r, cx, cz, seg = 10) {
  const pts = [];
  const cs = [
    [w / 2 - r, h / 2 - r, 0], [-(w / 2 - r), h / 2 - r, 90],
    [-(w / 2 - r), -(h / 2 - r), 180], [w / 2 - r, -(h / 2 - r), 270],
  ];
  for (const [ox, oz, a0] of cs) {
    for (let i = 0; i <= seg; i++) {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      pts.push([cx + ox + r * Math.cos(a), cz + oz + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Wall layout (XZ plane, text mirrored for a +y-facing wall). */
export function stampPolys(cx, faceZ, opts = {}) {
  const pad = opts.pad ?? 0.55;
  const stroke = opts.stroke ?? 0.55;
  const rx = opts.rx ?? 0.8;
  const b = LOGO.bbox;
  const w = b.xR - b.xL, h = b.zTop - b.zBot;
  const zc = faceZ;
  const outer = roundedRectPoly(w + 2 * (pad + stroke), h + 2 * (pad + stroke), rx, cx, zc);
  const inner = roundedRectPoly(w + 2 * pad, h + 2 * pad, Math.max(0.2, rx - stroke / 2), cx, zc);
  const baselineZ = zc - (b.zTop + b.zBot) / 2;
  const glyphs = LOGO.glyphPolys.map((p) => p.map(([x, z]) => [x + cx, z + baselineZ]));
  return { outer, inner, glyphs, baselineZ };
}
