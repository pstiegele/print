// "ps." maker's mark — traced letterforms (Nougat ExtraBlack by Dieter Steffmann,
// dafont.com/nougat.font, licence "100% Free"), cut at an ink span of 4.3 mm,
// plus the stamp frame, as CAD polygons in the XZ plane (z up, baseline at
// z = 0, x centred on 0). Text runs toward -x on purpose: the mark is debossed
// into a wall facing +y, and a viewer on the +y side sees +x on their left.
// Dependency-free data + layout helpers; regenerate with genlogo.mjs
// (LOGO_FONT="Nougat" LOGO_TEXT="ps." LOGO_SPAN="4.3").

export const LOGO = {
  text: "ps.",
  font: 'Nougat ExtraBlack (Dieter Steffmann, dafont.com, 100% Free)',
  mmPerEm: 4,
  bbox: {"xL":-4.1213,"xR":4.1213,"zBot":-1.0411,"zTop":3.2589},
  glyphPolys: [[[-0.998,3.2589], [-0.2834,3.0125], [0.0924,2.1931], [-0.1971,1.5586], [-1.0781,1.1212], [-0.8625,0.9426], [-0.1725,1.2383], [0.0924,0.2095], [-0.9734,-0.0431], [-1.9344,0.1417], [-2.3964,0.8625], [-2.1993,1.5278], [-1.2136,2.0822], [-1.4415,2.2362], [-1.959,1.9775], [-2.2609,2.9077], [-1.0103,3.2589]], [[3.8195,3.2096], [4.1213,2.0576], [3.8256,2.033], [3.8195,-1.0411], [2.5504,-1.0411], [2.5443,0.0493], [1.7989,-0.0185], [1.0473,0.191], [0.499,0.7023], [0.2895,1.3676], [0.4251,2.3163], [1.0596,3.0617], [2.2547,3.2096], [2.5381,2.7044], [2.5504,3.2096], [3.8072,3.2096]], [[2.3656,1.9898], [2.5443,1.9713], [2.5319,1.4908], [2.0946,1.1274], [1.6818,1.2691], [1.6325,1.7372], [1.8481,1.9529], [2.3533,1.9898]], [[-3.2774,1.3491], [-2.8153,1.0842], [-2.6552,0.5298], [-2.9201,0.0431], [-3.3143,-0.117], [-3.9119,0.0986], [-4.1213,0.7023], [-3.8318,1.2013], [-3.2897,1.3491]]],
};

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

/**
 * Lays out the complete stamp (frame ring + letters) in CAD coordinates.
 * Returns all polygons for one EvenOdd extrusion: the frame is the ring
 * between outer and inner rounded rects; nested letter counters resolve
 * automatically. Pass the result through prismXZMulti(..., 'EvenOdd').
 *
 * @param cx      stamp centre in x (CAD)
 * @param faceZ   centre of the wall face in z — the stamp is centred on it
 * @param opts    { pad, stroke, rx } frame geometry in mm
 */
export function stampPolys(cx, faceZ, opts = {}) {
  const pad = opts.pad ?? 0.6;
  const stroke = opts.stroke ?? 0.6;
  const rx = opts.rx ?? 0.9;
  const b = LOGO.bbox;
  const w = b.xR - b.xL, h = b.zTop - b.zBot;
  const zc = faceZ;
  const outer = roundedRectPoly(w + 2 * (pad + stroke), h + 2 * (pad + stroke), rx, cx, zc);
  const inner = roundedRectPoly(w + 2 * pad, h + 2 * pad, Math.max(0.2, rx - stroke / 2), cx, zc);
  const baselineZ = zc - (b.zTop + b.zBot) / 2;
  const glyphs = LOGO.glyphPolys.map((p) => p.map(([x, z]) => [x + cx, z + baselineZ]));
  return { outer, inner, glyphs, baselineZ,
    outerSize: [w + 2 * (pad + stroke), h + 2 * (pad + stroke)] };
}
