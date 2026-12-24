// Independent 3D part viewer — the tool, not tied to any one part.
//
// Parts live in ../parts/ (see parts/index.json). The viewer lists them in a
// selector, loads the selected STL at runtime and shows per-part metadata:
// dimension lines, print settings, an optional "as found" clip and a static
// fallback preview. Add a part = drop an STL in parts/ + one entry in index.json.
//
// Coordinates in part entries are CAD coordinates (Z-up, bed at z = 0); the
// viewer rotates them to three.js's Y-up frame and centres the part.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const canvas = document.getElementById('c');
const fallback = document.getElementById('fallback');
const dimLayer = document.getElementById('dims');

// The page is served either from a site root (GitHub Pages build) or from the
// /viewer/ folder of a repo checkout — pick the matching relative base.
const BASE = /\/viewer(\/|$)/.test(location.pathname) ? '../' : './';
const NO_CUT = 1000;

// ---------------------------------------------------------------- renderer
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.localClippingEnabled = true;
} catch (err) {
  renderer = null;
}

// ---------------------------------------------------------------- dom
const ui = {
  sel: document.getElementById('partSel'),
  title: document.getElementById('partTitle'),
  desc: document.getElementById('partDesc'),
  badge: document.getElementById('stateBadge'),
  chip: document.getElementById('clipCount'),
  fixed: document.getElementById('bFixed'),
  broken: document.getElementById('bBroken'),
  spin: document.getElementById('bSpin'),
  wire: document.getElementById('bWire'),
  dims: document.getElementById('bDims'),
  reset: document.getElementById('bReset'),
  download: document.getElementById('bDownload'),
  mark: document.getElementById('bMark'),
  kv: document.getElementById('panelKv'),
  tip: document.getElementById('panelTip'),
  hint: document.getElementById('hint'),
  fallbackImg: document.getElementById('fallbackImg'),
  fallbackMsg: document.getElementById('fallbackMsg'),
};

const state = { part: null, fixed: true, wire: false, dims: false, spin: true };
const cache = new Map(); // part.id -> ArrayBuffer

let app = null;    // 3D application, built once
let parts = [];    // index.json contents

// ---------------------------------------------------------------- boot
(async () => {
  try {
    const res = await fetch(BASE + 'parts/index.json?ts=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const index = await res.json();
    parts = index.parts || [];
  } catch (err) {
    showFatal('Could not load parts/index.json (' + err.message + '). ' +
      'Open the viewer through a web server or the published GitHub Page — fetching parts does not work from file://.');
    return;
  }
  if (!parts.length) { showFatal('parts/index.json lists no parts.'); return; }

  for (const p of parts) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name || p.id;
    ui.sel.appendChild(opt);
  }

  const fromHash = parts.find((p) => p.id === decodeURIComponent(location.hash.slice(1)));
  const initial = fromHash || parts.find((p) => p.default) || parts[0];

  ui.sel.onchange = () => selectPart(ui.sel.value);
  ui.spin.onclick = () => { state.spin = !state.spin; applyState(); };
  ui.wire.onclick = () => { state.wire = !state.wire; applyState(); };
  ui.dims.onclick = () => { state.dims = !state.dims; applyState(); };
  ui.reset.onclick = () => {
    if (!app) return;
    app.camera.fov = 32;
    app.camera.updateProjectionMatrix();
    app.resetView();
  };
  ui.fixed.onclick = () => { state.fixed = true; applyState(); };
  ui.broken.onclick = () => { state.fixed = false; applyState(); };
  ui.download.onclick = downloadCurrent;
  ui.mark.onclick = () => {
    const f = state.part && state.part.focus;
    if (!f || !app) return;
    app.camera.fov = f.fov || app.camera.fov;
    app.camera.updateProjectionMatrix();
    app.camera.position.set(...f.eye);
    app.controls.target.set(...f.target);
    app.controls.minDistance = 5;
    app.controls.update();
    state.spin = false;
    applyState();
  };

  if (!renderer) {
    canvas.style.display = 'none';
    fallback.hidden = false;
  }
  await selectPart(initial.id);
})();

function showFatal(msg) {
  canvas.style.display = 'none';
  fallback.hidden = false;
  ui.fallbackImg.style.display = 'none';
  ui.fallbackImg.removeAttribute('src');
  ui.fallbackMsg.textContent = msg;
}

// ---------------------------------------------------------------- parts
async function selectPart(id) {
  const part = parts.find((p) => p.id === id);
  if (!part) return;
  history.replaceState(null, '', '#' + encodeURIComponent(id));
  ui.sel.value = id;
  ui.chip.textContent = 'loading…';
  ui.chip.className = 'chip';
  ui.chip.style.display = '';
  ui.download.disabled = true;

  try {
    let bytes = cache.get(part.id);
    if (!bytes) {
      const res = await fetch(BASE + 'parts/' + part.file);
      if (!res.ok) throw new Error(part.file + ': HTTP ' + res.status);
      bytes = await res.arrayBuffer();
      cache.set(part.id, bytes);
    }

    state.part = part;
    state.fixed = true;

    ui.title.textContent = part.name || part.id;
    ui.desc.textContent = part.description || '';
    fillPanel(part);

    if (renderer) {
      if (!app) app = buildApp();
      app.setPart(part, bytes);
    } else if (part.preview) {
      ui.fallbackImg.src = BASE + 'parts/' + part.preview;
    }
    ui.download.disabled = false;
  } catch (err) {
    ui.chip.textContent = 'load failed';
    ui.chip.className = 'chip bad';
    console.error(err);
    return;
  }
  applyState();
}

function fillPanel(part) {
  ui.kv.innerHTML = '';
  for (const [k, v] of part.info || []) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    ui.kv.appendChild(dt); ui.kv.appendChild(dd);
  }
  ui.tip.textContent = part.tip || '';
  ui.tip.style.display = part.tip ? '' : 'none';
}

function downloadCurrent() {
  const part = state.part;
  const bytes = part && cache.get(part.id);
  if (!part || !bytes) return;
  const blob = new Blob([bytes], { type: 'model/stl' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = part.file.split('/').pop();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------------------------------------------------------------- state -> dom + 3d
function applyState() {
  const part = state.part;
  const hasFound = !!(part && part.asFound);
  const hasDims = !!(part && part.dims && part.dims.length);
  const badge = (part && part.asFound && part.asFound.badge) || ['fixed', 'as found'];
  const chip = (part && part.asFound && part.asFound.chip) || ['', ''];

  ui.fixed.parentElement.style.display = hasFound ? '' : 'none';
  ui.dims.style.display = hasDims ? '' : 'none';
  const hasFocus = !!(part && part.focus);
  ui.mark.style.display = hasFocus ? '' : 'none';
  ui.badge.style.display = hasFound ? '' : 'none';
  ui.chip.style.display = hasFound ? '' : 'none';

  if (hasFound) {
    ui.badge.textContent = state.fixed ? badge[0] : badge[1];
    ui.badge.className = 'badge ' + (state.fixed ? 'good' : 'bad');
    ui.chip.textContent = state.fixed ? chip[0] : chip[1];
    ui.chip.className = 'chip ' + (state.fixed ? 'good' : 'bad');
  }

  ui.fixed.classList.toggle('on', state.fixed);
  ui.broken.classList.toggle('on', !state.fixed);
  ui.spin.classList.toggle('on', state.spin);
  ui.wire.classList.toggle('on', state.wire);
  ui.dims.classList.toggle('on', state.dims);

  if (app) app.applyState(state);
}

// ---------------------------------------------------------------- 3d app
function buildApp() {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.maxPolarAngle = Math.PI * 0.93;
  controls.rotateSpeed = 0.85;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.55;

  scene.add(new THREE.HemisphereLight(0xaebfe0, 0x1a120f, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.15);
  key.position.set(-62, 105, 68);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 40;
  key.shadow.camera.far = 640;
  key.shadow.bias = -0.0009;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffcfae, 0.95);
  rim.position.set(74, 46, -88);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.38 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.PolarGridHelper(1, 8, 6, 96, 0x333a46, 0x1f242c);
  grid.position.y = -0.06;
  grid.material.transparent = true;
  grid.material.opacity = 0.4;
  scene.add(grid);

  const loader = new STLLoader();

  function makeGeometry(buf) {
    let geo = loader.parse(buf);
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    geo = mergeVertices(geo, 1e-4);
    geo = toCreasedNormals(geo, THREE.MathUtils.degToRad(32));
    geo.computeBoundingBox();
    return geo;
  }

  const matPlastic = new THREE.MeshPhysicalMaterial({
    color: 0xa5120d,
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.55,
  });
  const matWire = new THREE.MeshBasicMaterial({
    color: 0xff9c88, wireframe: true, transparent: true, opacity: 0.2,
  });

  // Four permanent clipping planes; switching parts or the "as found" state
  // only moves their constants, so the material shader is compiled exactly once.
  //   plane[0]: x_cad > xMin   plane[1]: z_cad > zMin
  //   plane[2]: y_cad < yMax   plane[3]: y_cad > yMin
  const planes = [
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), NO_CUT),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), NO_CUT),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), NO_CUT),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), NO_CUT),
  ];
  matPlastic.clippingPlanes = planes;
  matPlastic.clipIntersection = true;
  matPlastic.clipShadows = true;

  const group = new THREE.Group();
  scene.add(group);

  let mesh = null;
  let wireMesh = null;

  const dimGroup = new THREE.Group();
  dimGroup.visible = false;
  group.add(dimGroup);

  const dimMat = new THREE.LineBasicMaterial({
    color: 0x9cd7ff, transparent: true, opacity: 0.9, depthTest: false,
  });
  const extMat = new THREE.LineBasicMaterial({
    color: 0x9cd7ff, transparent: true, opacity: 0.4, depthTest: false,
  });

  let dimDefs = [];
  let cut = null;
  let frameW = 65, frameD = 17;
  let radius = 37.4, partH = 24;

  function line(a, b, mat) {
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]),
      mat,
    );
  }

  // ------------------------------------------------------------ per-part setup
  function setPart(part, bytes) {
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
      wireMesh.geometry.dispose();
      mesh = wireMesh = null;
    }
    const geo = makeGeometry(bytes);
    mesh = new THREE.Mesh(geo, matPlastic);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wireMesh = new THREE.Mesh(geo, matWire);
    wireMesh.visible = state.wire;
    mesh.add(wireMesh);
    group.add(mesh);

    // CAD (Z-up, x 0..W, y 0..D, z 0..H) -> world (Y-up, bed on the ground):
    // world = (x - W/2, z, D/2 - y)
    const [W, D] = part.frame || part.size;
    frameW = W; frameD = D;
    group.matrixAutoUpdate = false;
    group.matrix.identity();
    group.matrix.multiply(new THREE.Matrix4().makeTranslation(0, 0, D / 2));
    group.matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    group.matrix.multiply(new THREE.Matrix4().makeTranslation(-W / 2, 0, 0));
    group.matrixWorldNeedsUpdate = true;

    cut = part.asFound && part.asFound.cut;

    // dimension lines + labels
    dimLayer.innerHTML = '';
    while (dimGroup.children.length) dimGroup.remove(dimGroup.children[0]);
    dimDefs = part.dims || [];
    for (const d of dimDefs) {
      dimGroup.add(line(d.a, d.b, dimMat));
      const A = new THREE.Vector3(...d.a), B = new THREE.Vector3(...d.b);
      const dir = new THREE.Vector3().subVectors(B, A).normalize();
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize().multiplyScalar(d.tick || 2.5);
      const p1 = A.clone().add(side), p2 = A.clone().sub(side);
      const p3 = B.clone().add(side), p4 = B.clone().sub(side);
      dimGroup.add(line([p1.x, p1.y, p1.z], [p2.x, p2.y, p2.z], dimMat));
      dimGroup.add(line([p3.x, p3.y, p3.z], [p4.x, p4.y, p4.z], dimMat));
      for (const [e0, e1] of d.ext || []) {
        const ln = line(e0, e1, extMat);
        ln.renderOrder = 9;
        dimGroup.add(ln);
      }
      d.el = document.createElement('div');
      d.el.className = 'dim';
      d.el.textContent = d.label;
      dimLayer.appendChild(d.el);
      d.pos = A.clone().lerp(B, d.at || 0.5).add(new THREE.Vector3(...(d.off || [0, 0, 4.5])));
    }

    // scale the stage to the part
    const [SX, SY, SZ] = part.size || [W, D, 24];
    radius = Math.hypot(SX, SY, SZ) / 2 * 0.96;
    partH = SZ;
    ground.scale.setScalar(radius * 6);
    grid.scale.setScalar(radius * 2.5);
    key.shadow.camera.left = -radius * 2.2;
    key.shadow.camera.right = radius * 2.2;
    key.shadow.camera.top = radius * 2.2;
    key.shadow.camera.bottom = -radius * 2.2;
    key.shadow.camera.updateProjectionMatrix();
    controls.minDistance = radius * 1.45;
    controls.maxDistance = radius * 9;
    resetView();
  }

  // ------------------------------------------------------------ state
  function applyPlanes() {
    if (!cut || state.fixed) {
      planes[0].constant = NO_CUT;
      planes[1].constant = NO_CUT;
      planes[2].constant = NO_CUT;
      planes[3].constant = NO_CUT;
      return;
    }
    planes[0].constant = cut.xMin != null ? cut.xMin - frameW / 2 : NO_CUT;
    planes[1].constant = cut.zMin != null ? cut.zMin : NO_CUT;
    planes[2].constant = cut.yMax != null ? frameD / 2 - cut.yMax : NO_CUT;
    planes[3].constant = cut.yMin != null ? -(frameD / 2 - cut.yMin) : NO_CUT;
  }

  function applyState(st) {
    applyPlanes();
    if (wireMesh) wireMesh.visible = st.wire;
    controls.autoRotate = st.spin;
    dimGroup.visible = st.dims;
    dimLayer.style.display = st.dims ? '' : 'none';
    for (const d of dimDefs) if (!st.dims) d.el.style.display = 'none';
  }

  // ------------------------------------------------------------ view
  const hotDir = new THREE.Vector3(0.42, 0.52, 0.74).normalize();

  function resetView() {
    controls.minDistance = radius * 1.45;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const aspect = w / h;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * (w < 700 ? 1.1 : 1.06);
    const shiftUp = w < 700 ? 0.12 : 0.05;
    const targetY = partH / 2 - shiftUp * dist * Math.tan(vfov / 2);
    controls.target.set(0, targetY, 0);
    camera.position.copy(controls.target).addScaledVector(hotDir, dist);
    controls.update();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);

  let interacted = false;
  controls.addEventListener('start', () => {
    if (!interacted) { interacted = true; ui.hint.classList.add('gone'); }
  });

  // ------------------------------------------------------------ loop
  const proj = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const toCam = new THREE.Vector3();

  function frame() {
    requestAnimationFrame(frame);
    controls.update();
    renderer.render(scene, camera);
    if (state.dims) {
      camera.getWorldPosition(camPos);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      for (const d of dimDefs) {
        proj.copy(d.pos).applyMatrix4(group.matrixWorld);
        toCam.subVectors(camPos, proj).normalize().multiplyScalar(6);
        proj.add(toCam).project(camera);
        const x = Math.min(w - 62, Math.max(62, (proj.x * 0.5 + 0.5) * w));
        const y = Math.min(h - 18, Math.max(18, (-proj.y * 0.5 + 0.5) * h));
        const vis = proj.z < 1;
        d.el.style.display = vis ? '' : 'none';
        if (vis) d.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
      }
    }
  }

  resize();
  frame();

  return { setPart, resetView, applyState, camera, controls };
}
