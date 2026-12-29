// Print library + independent 3D part viewer.
//
// Parts live in ../parts/ (see parts/index.json). The library lists models
// (families of versions); each version keeps its STL, 3MF, STEP, FCStd and
// preview next to each other under parts/<model>/versions/<version>/.
//
// Coordinates in version entries are CAD coordinates (Z-up, bed at z = 0);
// the viewer rotates them to three.js's Y-up frame and centres the actual mesh.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const canvas = document.getElementById('c');
const fallback = document.getElementById('fallback');
const dimLayer = document.getElementById('dims');

// Served either from a site root (GitHub Pages build) or from /viewer/ in a checkout.
const BASE = /\/viewer(\/|$)/.test(location.pathname) ? '../' : './';
const NO_CUT = 1000;

const SETTING_LABELS = {
  profile: 'Profile',
  layer: 'Layer height',
  first_layer: 'First layer',
  nozzle: 'Nozzle',
  walls: 'Walls',
  shells: 'Top / bottom shells',
  infill: 'Infill',
  supports: 'Supports',
  material: 'Material',
  plate: 'Build plate',
};
const SETTING_ORDER = Object.keys(SETTING_LABELS);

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
  library: document.getElementById('library'),
  viewer: document.getElementById('viewer'),
  libSub: document.getElementById('libSub'),
  libSearch: document.getElementById('libSearch'),
  libCats: document.getElementById('libCats'),
  libGrid: document.getElementById('libGrid'),
  partTitle: document.getElementById('partTitle'),
  partDesc: document.getElementById('partDesc'),
  stateBadge: document.getElementById('stateBadge'),
  clipCount: document.getElementById('clipCount'),
  fixed: document.getElementById('bFixed'),
  broken: document.getElementById('bBroken'),
  spin: document.getElementById('bSpin'),
  wire: document.getElementById('bWire'),
  dims: document.getElementById('bDims'),
  reset: document.getElementById('bReset'),
  copy: document.getElementById('bCopy'),
  mark: document.getElementById('bMark'),
  back: document.getElementById('bLibrary'),
  versionBar: document.getElementById('versionBar'),
  panelCredit: document.getElementById('panelCredit'),
  panelKv: document.getElementById('panelKv'),
  panelSettings: document.getElementById('panelSettings'),
  settingsBlock: document.getElementById('settingsBlock'),
  panelDiffs: document.getElementById('panelDiffs'),
  diffBlock: document.getElementById('diffBlock'),
  compare: document.getElementById('bCompare'),
  panelFiles: document.getElementById('panelFiles'),
  panelTip: document.getElementById('panelTip'),
  panelRepo: document.getElementById('panelRepo'),
  hint: document.getElementById('hint'),
  fallback: document.getElementById('fallback'),
  fallbackImg: document.getElementById('fallbackImg'),
  fallbackMsg: document.getElementById('fallbackMsg'),
  compareModal: document.getElementById('compareModal'),
  compareTitle: document.getElementById('compareTitle'),
  compareSub: document.getElementById('compareSub'),
  compareBody: document.getElementById('compareBody'),
  closeCompare: document.getElementById('bCloseCompare'),
  toast: document.getElementById('toast'),
};

const state = {
  models: [],
  aliases: new Map(),
  model: null,
  version: null,
  fixed: true,
  wire: false,
  dims: false,
  spin: true,
  libQuery: '',
  libCat: 'All',
};
const cache = new Map(); // model/version -> ArrayBuffer
let app = null;          // 3D application, built once
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
state.spin = !reduceMotion;
let loadToken = 0;
let toastTimer = 0;

// ---------------------------------------------------------------- boot
(async () => {
  bindEvents();
  try {
    const res = await fetch(BASE + 'parts/index.json?ts=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.models = normalizeIndex(await res.json());
  } catch (err) {
    ui.libGrid.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'empty';
    box.textContent = 'Could not load parts/index.json (' + err.message + '). Open the site over HTTP or on GitHub Pages — fetching files does not work from file://.';
    ui.libGrid.appendChild(box);
    return;
  }
  if (!state.models.length) {
    ui.libGrid.innerHTML = '<div class="empty">parts/index.json lists no models.</div>';
    return;
  }
  buildAliases();
  renderCategories();
  updateLibrarySummary();
  await route();
  window.addEventListener('hashchange', route);
})();

function normalizeIndex(data) {
  if (Array.isArray(data.models)) return data.models;
  // Backwards compatibility with the old flat `parts` catalogue.
  const parts = data.parts || [];
  return parts.map((p) => {
    const v = { ...p, id: p.version || 'v1', version: p.version || 'v1', default: true };
    if (!v.files) v.files = [{ type: 'stl', label: 'STL', file: p.file, primary: true }];
    return {
      id: p.id, name: p.name, short: p.short, category: p.category || 'Part',
      description: p.description, tags: p.tags || [], versions: [v],
    };
  });
}

function buildAliases() {
  state.aliases = new Map();
  for (const m of state.models) {
    state.aliases.set(m.id, { modelId: m.id, versionId: null });
    for (const v of m.versions || []) {
      for (const a of v.aliases || []) state.aliases.set(a, { modelId: m.id, versionId: v.id });
    }
  }
}

// ---------------------------------------------------------------- routing
function modelById(id) { return state.models.find((m) => m.id === id); }
function versionById(model, id) { return model && (model.versions || []).find((v) => v.id === id); }
function defaultVersion(model) { return (model.versions || []).find((v) => v.default) || model.versions[0]; }

function resolveHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#/, '') || '');
  if (!raw || raw === 'library') return { view: 'library' };
  const slash = raw.indexOf('/');
  if (slash > 0) {
    const model = modelById(raw.slice(0, slash));
    const version = versionById(model, raw.slice(slash + 1));
    if (model && version) return { view: 'viewer', model, version };
  }
  const alias = state.aliases.get(raw);
  if (alias) {
    const model = modelById(alias.modelId);
    const version = alias.versionId ? versionById(model, alias.versionId) : defaultVersion(model);
    if (model && version) return { view: 'viewer', model, version };
  }
  const model = modelById(raw);
  if (model) return { view: 'viewer', model, version: defaultVersion(model) };
  return { view: 'library' };
}

async function route() {
  const target = resolveHash();
  if (target.view === 'library') {
    if (location.hash && location.hash !== '#library') history.replaceState(null, '', '#library');
    showLibrary();
    return;
  }
  const canonical = encodeURIComponent(target.model.id) + '/' + encodeURIComponent(target.version.id);
  if (decodeURIComponent(location.hash.replace(/^#/, '')) !== target.model.id + '/' + target.version.id) {
    history.replaceState(null, '', '#' + canonical);
  }
  await openViewer(target.model, target.version);
}

function navigate(modelId, versionId) {
  const hash = '#' + encodeURIComponent(modelId) + '/' + encodeURIComponent(versionId);
  if (location.hash === hash) { route(); return; }
  location.hash = hash;
}

function showLibrary() {
  closeCompare();
  ui.library.hidden = false;
  ui.viewer.hidden = true;
  document.body.classList.add('library');
  dimLayer.style.display = 'none';
  document.title = 'Print · Model library';
  renderLibrary();
}

// ---------------------------------------------------------------- library
function updateLibrarySummary() {
  const versions = state.models.reduce((n, m) => n + (m.versions || []).length, 0);
  ui.libSub.textContent = `${state.models.length} models · ${versions} versions · STL, 3MF, STEP, FreeCAD and print settings in one place.`;
}

function renderCategories() {
  const cats = ['All', ...new Set(state.models.map((m) => m.category || 'Part'))];
  ui.libCats.innerHTML = '';
  for (const c of cats) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c;
    b.classList.toggle('on', state.libCat === c);
    b.onclick = () => { state.libCat = c; renderCategories(); renderLibrary(); };
    ui.libCats.appendChild(b);
  }
}

function matchesQuery(model, q) {
  if (!q) return true;
  const hay = [
    model.name, model.description, model.category, model.credit,
    ...(model.tags || []),
    ...(model.versions || []).flatMap((v) => [
      v.name, v.id, v.version, v.short, v.description,
      ...(v.info || []).flat(),
      ...Object.values(v.settings || {}),
      ...(v.files || []).map((f) => f.label + ' ' + f.type),
    ]),
  ].filter(Boolean).join(' ').toLowerCase();
  return hay.includes(q);
}

function fmtNum(n) {
  const x = Number(n);
  return Number.isFinite(x) ? String(Math.round(x * 100) / 100) : '—';
}
function fmtDims(size) {
  if (!Array.isArray(size) || size.length < 3) return '';
  return size.map(fmtNum).join(' × ') + ' mm';
}
function volumeOf(v) {
  const row = (v.info || []).find(([k]) => /volume/i.test(k));
  if (row) return row[1];
  return null;
}
function settingKeys(versions) {
  const keys = new Set();
  for (const v of versions) for (const k of Object.keys(v.settings || {})) keys.add(k);
  return [...SETTING_ORDER.filter((k) => keys.has(k)), ...[...keys].filter((k) => !SETTING_ORDER.includes(k))];
}
function fileTypeBadges(versions) {
  const order = [['stl', 'STL'], ['3mf', '3MF'], ['step', 'STEP'], ['fcstd', 'FCStd']];
  const present = new Set(versions.flatMap((v) => (v.files || []).map((f) => f.type)));
  return order.filter(([t]) => present.has(t)).map(([, label]) => label);
}
function resolveAsset(rel) {
  return BASE + 'parts/' + rel.split('/').map(encodeURIComponent).join('/');
}

function renderLibrary() {
  const q = state.libQuery.trim().toLowerCase();
  const visible = state.models.filter((m) =>
    (state.libCat === 'All' || (m.category || 'Part') === state.libCat) && matchesQuery(m, q));
  ui.libGrid.innerHTML = '';
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No models match that filter.';
    ui.libGrid.appendChild(empty);
    return;
  }
  for (const model of visible) ui.libGrid.appendChild(buildCard(model));
}

function buildCard(model) {
  const versions = model.versions || [];
  const def = defaultVersion(model);
  const card = document.createElement('article');
  card.className = 'card';

  const media = document.createElement('button');
  media.type = 'button';
  media.className = 'card-media';
  media.title = 'Open ' + (def.name || model.name);
  const img = document.createElement('img');
  img.loading = 'lazy';
  img.alt = (def.name || model.name) + ' preview';
  if (def.preview) img.src = resolveAsset(def.preview);
  media.appendChild(img);
  if (model.category) {
    const cat = document.createElement('span');
    cat.className = 'cat';
    cat.textContent = model.category;
    media.appendChild(cat);
  }
  media.onclick = () => navigate(model.id, def.id);
  card.appendChild(media);

  const body = document.createElement('div');
  body.className = 'card-body';
  const h2 = document.createElement('h2'); h2.textContent = model.name || model.id;
  const desc = document.createElement('p'); desc.textContent = model.description || '';
  body.append(h2, desc);
  if (model.credit) {
    const cr = document.createElement('p'); cr.className = 'credit'; cr.textContent = model.credit;
    body.appendChild(cr);
  }

  const chips = document.createElement('div'); chips.className = 'chips';
  const dims = versions.map((v) => v.size).filter(Array.isArray);
  if (versions.length > 1) {
    const uniq = (idx) => [...new Set(dims.map((s) => fmtNum(s[idx])))];
    const add = (label, values) => {
      const t = document.createElement('span'); t.className = 'tag size';
      t.textContent = `${label} ${values.join(' / ')} mm`; chips.appendChild(t);
    };
    add('W', uniq(0)); add('D', uniq(1)); add('H', uniq(2));
    const vt = document.createElement('span'); vt.className = 'tag'; vt.textContent = `${versions.length} versions`; chips.appendChild(vt);
  } else if (def.size) {
    const t = document.createElement('span'); t.className = 'tag size'; t.textContent = fmtDims(def.size); chips.appendChild(t);
  }
  if (def.settings) {
    const bits = [];
    if (def.settings.material) bits.push(def.settings.material);
    if (def.settings.layer) bits.push(def.settings.layer + ' layers');
    if (bits.length) {
      const t = document.createElement('span'); t.className = 'tag'; t.textContent = bits.join(' · '); chips.appendChild(t);
    }
  }
  body.appendChild(chips);

  const verWrap = document.createElement('div'); verWrap.className = 'versions';
  const vl = document.createElement('div'); vl.className = 'label';
  vl.textContent = versions.length > 1 ? 'Versions' : 'Version';
  verWrap.appendChild(vl);
  const vchips = document.createElement('div'); vchips.className = 'vchips';
  for (const v of versions) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vchip';
    b.title = v.name || v.id;
    b.append(document.createTextNode(v.short || v.version || v.id));
    if (v.default) {
      const s = document.createElement('small'); s.textContent = 'default'; b.appendChild(s);
    }
    b.onclick = () => navigate(model.id, v.id);
    vchips.appendChild(b);
  }
  verWrap.appendChild(vchips);
  body.appendChild(verWrap);

  const foot = document.createElement('div'); foot.className = 'card-foot';
  const types = document.createElement('div'); types.className = 'filetypes';
  for (const label of fileTypeBadges(versions)) {
    const t = document.createElement('span'); t.className = 'ft'; t.textContent = label; types.appendChild(t);
  }
  const open = document.createElement('button');
  open.type = 'button'; open.className = 'open'; open.textContent = 'Open 3D viewer →';
  open.onclick = () => navigate(model.id, def.id);
  foot.append(types, open);
  body.appendChild(foot);
  card.appendChild(body);
  return card;
}

// ---------------------------------------------------------------- viewer
function primaryFile(version) {
  return (version.files || []).find((f) => f.primary)
    || (version.files || []).find((f) => f.type === 'stl')
    || (version.file ? { type: 'stl', label: 'STL', file: version.file, primary: true } : null);
}

async function openViewer(model, version) {
  const token = ++loadToken;
  closeCompare();
  state.model = model;
  state.version = version;
  state.fixed = true;
  if (!version.dims || !version.dims.length) state.dims = false;
  state.wire = false;

  ui.library.hidden = true;
  ui.viewer.hidden = false;
  document.body.classList.remove('library');
  document.title = (version.name || model.name || version.id) + ' · Print';

  ui.partTitle.textContent = version.name || model.name || version.id;
  ui.partDesc.textContent = version.description || model.description || '';
  ui.back.textContent = '← ' + (model.name || 'Library');

  renderVersionBar(model, version);
  fillPanel(model, version);
  applyState();

  const primary = primaryFile(version);
  if (!primary) {
    showFallback(version, 'No STL preview is available for this version — use the download links in the panel.');
    return;
  }
  try {
    let bytes = cache.get(model.id + '/' + version.id);
    if (!bytes) {
      const res = await fetch(resolveAsset(primary.file));
      if (!res.ok) throw new Error(primary.file + ': HTTP ' + res.status);
      bytes = await res.arrayBuffer();
      cache.set(model.id + '/' + version.id, bytes);
    }
    if (token !== loadToken) return;
    if (renderer) {
      ui.fallback.hidden = true;
      ui.fallbackImg.removeAttribute('src');
      canvas.style.display = 'block';
      if (!app) app = buildApp();
      app.setPart(version, bytes);
    } else {
      showFallback(version);
    }
    applyState();
  } catch (err) {
    if (token !== loadToken) return;
    console.error(err);
    showFallback(version, 'Could not load the 3D file (' + err.message + ').');
  }
}

function showFallback(version, msg) {
  canvas.style.display = 'none';
  ui.fallback.hidden = false;
  if (version && version.preview) {
    ui.fallbackImg.style.display = '';
    ui.fallbackImg.src = resolveAsset(version.preview);
  } else {
    ui.fallbackImg.style.display = 'none';
    ui.fallbackImg.removeAttribute('src');
  }
  ui.fallbackMsg.textContent = msg || '3D view needs WebGL — here is a static preview. Files are still downloadable in the panel.';
}

function renderVersionBar(model, version) {
  ui.versionBar.innerHTML = '';
  const label = document.createElement('span');
  label.className = 'vlabel';
  label.textContent = (model.versions || []).length > 1 ? 'Versions' : 'Version';
  ui.versionBar.appendChild(label);
  for (const v of model.versions || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = v.name || v.id;
    b.append(document.createTextNode(v.short || v.version || v.id));
    if (v.default) {
      const note = document.createElement('span'); note.className = 'vnote'; note.textContent = 'default';
      b.appendChild(note);
    }
    b.classList.toggle('on', v.id === version.id);
    b.setAttribute('aria-current', v.id === version.id ? 'true' : 'false');
    b.onclick = () => navigate(model.id, v.id);
    ui.versionBar.appendChild(b);
  }
}

function fillPanel(model, version) {
  if (model.credit) {
    ui.panelCredit.hidden = false;
    ui.panelCredit.textContent = model.credit;
  } else {
    ui.panelCredit.hidden = true;
    ui.panelCredit.textContent = '';
  }

  ui.panelKv.innerHTML = '';
  const rows = [...(version.info || [])];
  if (!rows.some(([k]) => /^(size|dimensions)$/i.test(k)) && version.size) rows.unshift(['Size', fmtDims(version.size)]);
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    ui.panelKv.append(dt, dd);
  }

  const keys = settingKeys([version]);
  if (version.settings && keys.length) {
    ui.settingsBlock.hidden = false;
    ui.panelSettings.innerHTML = '';
    for (const key of keys) {
      if (version.settings[key] == null || version.settings[key] === '') continue;
      const dt = document.createElement('dt'); dt.textContent = SETTING_LABELS[key] || key;
      const dd = document.createElement('dd'); dd.textContent = version.settings[key];
      ui.panelSettings.append(dt, dd);
    }
  } else {
    ui.settingsBlock.hidden = true;
    ui.panelSettings.innerHTML = '';
  }

  // Differences against the other versions of this model.
  const others = (model.versions || []).filter((v) => v.id !== version.id);
  if (others.length) {
    ui.diffBlock.hidden = false;
    ui.panelDiffs.innerHTML = '';
    for (const other of others) {
      const box = document.createElement('div'); box.className = 'diffcard';
      const title = document.createElement('b'); title.textContent = 'vs ' + (other.short || other.version || other.id);
      const list = document.createElement('ul');
      const rows2 = diffRows(version, other);
      for (const line of rows2) {
        const li = document.createElement('li');
        const parts = line.split('|');
        if (parts.length === 2) {
          li.append(document.createTextNode(parts[0] + ' '));
          const sp = document.createElement('span'); sp.textContent = parts[1]; li.appendChild(sp);
        } else li.textContent = line;
        list.appendChild(li);
      }
      box.append(title, list);
      ui.panelDiffs.appendChild(box);
    }
  } else {
    ui.diffBlock.hidden = true;
    ui.panelDiffs.innerHTML = '';
  }

  ui.panelFiles.innerHTML = '';
  const files = version.files && version.files.length
    ? version.files
    : (version.file ? [{ type: 'stl', label: 'STL', file: version.file, primary: true }] : []);
  for (const f of files) {
    const a = document.createElement('a');
    a.className = 'filelink' + (f.primary ? ' primary' : '');
    a.href = resolveAsset(f.file);
    a.download = f.file.split('/').pop();
    a.title = 'Download ' + f.file.split('/').pop();
    const l = document.createElement('span'); l.className = 'flabel'; l.textContent = f.label || f.type.toUpperCase();
    const t = document.createElement('span'); t.className = 'ftype'; t.textContent = f.type;
    a.append(l, t);
    ui.panelFiles.appendChild(a);
  }

  ui.panelTip.textContent = version.tip || '';
  ui.panelTip.style.display = version.tip ? '' : 'none';
  ui.panelRepo.href = 'https://github.com/pstiegele/print/tree/main/parts/' + encodeURIComponent(model.id);
}

function diffRows(a, b) {
  const out = [];
  const axis = ['Width', 'Depth', 'Height'];
  if (Array.isArray(a.size) && Array.isArray(b.size)) {
    for (let i = 0; i < 3; i++) {
      const av = Number(a.size[i]), bv = Number(b.size[i]);
      if (Number.isFinite(av) && Number.isFinite(bv) && Math.abs(av - bv) > 0.05) {
        const d = Math.round((bv - av) * 100) / 100;
        out.push(`${axis[i]}|${fmtNum(av)} → ${fmtNum(bv)} mm (${d > 0 ? '+' : ''}${fmtNum(d)})`);
      }
    }
  }
  const va = volumeOf(a), vb = volumeOf(b);
  if (va && vb && va !== vb) out.push(`Volume|${va} → ${vb}`);
  for (const [type, label] of [['stl', 'STL'], ['3mf', '3MF project'], ['step', 'STEP'], ['fcstd', 'FCStd']]) {
    const ah = (a.files || []).some((f) => f.type === type);
    const bh = (b.files || []).some((f) => f.type === type);
    if (ah !== bh) out.push(`${label}|${ah ? 'yes' : 'none'} → ${bh ? 'yes' : 'none'}`);
  }
  if (a.settings && b.settings) {
    const keys = settingKeys([a, b]);
    for (const k of keys) {
      const av = a.settings[k];
      const bv = b.settings[k];
      if ((av || '') !== (bv || '')) {
        out.push(`${SETTING_LABELS[k] || k}|${av || '—'} → ${bv || '—'}`);
      }
    }
  } else if (a.settings || b.settings) {
    out.push(`3MF print settings|${a.settings ? 'saved' : 'not included'} → ${b.settings ? 'saved' : 'not included'}`);
  }
  if (!out.length) out.push('Identical specs');
  return out;
}

// ---------------------------------------------------------------- state -> dom + 3d
function applyState() {
  const part = state.version;
  const hasFound = !!(part && part.asFound);
  const hasDims = !!(part && part.dims && part.dims.length);
  const badge = (part && part.asFound && part.asFound.badge) || ['fixed', 'as found'];
  const chip = (part && part.asFound && part.asFound.chip) || ['', ''];

  ui.fixed.parentElement.style.display = hasFound ? '' : 'none';
  ui.dims.style.display = hasDims ? '' : 'none';
  ui.mark.style.display = (part && part.focus) ? '' : 'none';
  ui.stateBadge.style.display = hasFound ? '' : 'none';
  ui.clipCount.style.display = hasFound ? '' : 'none';

  if (hasFound) {
    ui.stateBadge.textContent = state.fixed ? badge[0] : badge[1];
    ui.stateBadge.className = 'badge ' + (state.fixed ? 'good' : 'bad');
    ui.clipCount.textContent = state.fixed ? chip[0] : chip[1];
    ui.clipCount.className = 'chip ' + (state.fixed ? 'good' : 'bad');
  }
  ui.fixed.classList.toggle('on', state.fixed);
  ui.broken.classList.toggle('on', !state.fixed);
  ui.spin.classList.toggle('on', state.spin);
  ui.wire.classList.toggle('on', state.wire);
  ui.dims.classList.toggle('on', state.dims);
  if (!ui.viewer.hidden) dimLayer.style.display = state.dims ? '' : 'none';
  if (app) app.applyState(state);
}

function toast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1800);
}

// ---------------------------------------------------------------- compare modal
function openCompare() {
  const model = state.model, cur = state.version;
  if (!model || !cur || (model.versions || []).length < 2) return;
  const versions = model.versions;
  ui.compareTitle.textContent = 'Compare versions — ' + (model.name || model.id);
  ui.compareSub.textContent = 'Highlighted cells differ between versions. Click a version name to open it.';

  const table = document.createElement('table');
  table.className = 'ctable';
  const thead = document.createElement('thead');
  const htr = document.createElement('tr');
  const corner = document.createElement('th'); corner.textContent = 'Feature';
  htr.appendChild(corner);
  for (const v of versions) {
    const th = document.createElement('th');
    if (v.id === cur.id) th.className = 'cur';
    const b = document.createElement('button');
    b.type = 'button'; b.className = v.id === cur.id ? 'on' : '';
    b.textContent = v.short || v.version || v.id;
    b.title = v.name || v.id;
    b.onclick = () => { closeCompare(); navigate(model.id, v.id); };
    th.appendChild(b);
    if (v.id === cur.id) {
      const mark = document.createElement('span'); mark.className = 'curmark'; mark.textContent = 'current';
      th.appendChild(mark);
    }
    htr.appendChild(th);
  }
  thead.appendChild(htr); table.appendChild(thead);
  const tbody = document.createElement('tbody');
  const addGroup = (title) => {
    const tr = document.createElement('tr'); tr.className = 'group';
    const td = document.createElement('td'); td.colSpan = versions.length + 1; td.textContent = title;
    tr.appendChild(td); tbody.appendChild(tr);
  };
  const addRow = (label, values) => {
    const tr = document.createElement('tr');
    const td0 = document.createElement('td'); td0.textContent = label; tr.appendChild(td0);
    const distinct = new Set(values.map((x) => String(x)));
    const differs = distinct.size > 1;
    versions.forEach((v, i) => {
      const td = document.createElement('td');
      td.textContent = values[i];
      if (differs) td.classList.add('diff');
      if (v.id === cur.id) td.classList.add('cur');
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  };

  addGroup('Dimensions');
  ['Width', 'Depth', 'Height'].forEach((label, i) => {
    addRow(label, versions.map((v) => (Array.isArray(v.size) ? fmtNum(v.size[i]) + ' mm' : '—')));
  });
  addRow('Volume', versions.map((v) => volumeOf(v) || '—'));

  addGroup('Files');
  for (const [type, label] of [['stl', 'STL'], ['3mf', '3MF project'], ['step', 'STEP'], ['fcstd', 'FreeCAD']]) {
    addRow(label, versions.map((v) => ((v.files || []).some((f) => f.type === type) ? '✓' : '—')));
  }
  addRow('All files', versions.map((v) => (v.files || []).map((f) => f.label || f.type).join(', ') || '—'));

  const keys = settingKeys(versions);
  if (keys.some((k) => versions.some((v) => v.settings && v.settings[k] != null))) {
    addGroup('3MF print settings');
    for (const key of keys) {
      addRow(SETTING_LABELS[key] || key, versions.map((v) => (v.settings && v.settings[key]) || '—'));
    }
  }

  table.appendChild(tbody);
  ui.compareBody.innerHTML = '';
  ui.compareBody.appendChild(table);
  ui.compareModal.hidden = false;
  ui.closeCompare.focus();
}

function closeCompare() {
  ui.compareModal.hidden = true;
}

// ---------------------------------------------------------------- events
function bindEvents() {
  ui.libSearch.addEventListener('input', () => {
    state.libQuery = ui.libSearch.value || '';
    renderLibrary();
  });
  ui.back.addEventListener('click', () => navigateLibrary());
  ui.fixed.addEventListener('click', () => { state.fixed = true; applyState(); });
  ui.broken.addEventListener('click', () => { state.fixed = false; applyState(); });
  ui.spin.addEventListener('click', () => { state.spin = !state.spin; applyState(); });
  ui.wire.addEventListener('click', () => { state.wire = !state.wire; applyState(); });
  ui.dims.addEventListener('click', () => { state.dims = !state.dims; applyState(); });
  ui.reset.addEventListener('click', () => {
    if (!app) return;
    app.camera.fov = 32;
    app.camera.updateProjectionMatrix();
    app.resetView();
  });
  ui.copy.addEventListener('click', async () => {
    const text = location.href;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (err) { /* fall through to execCommand */ }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (err) { ok = false; }
    }
    toast(ok ? 'Link copied' : 'Could not copy link');
  });
  ui.mark.addEventListener('click', () => {
    const f = state.version && state.version.focus;
    if (!f || !app) return;
    app.camera.fov = f.fov || app.camera.fov;
    app.camera.updateProjectionMatrix();
    app.camera.position.set(...f.eye);
    app.controls.target.set(...f.target);
    app.controls.minDistance = 5;
    app.controls.update();
    state.spin = false;
    applyState();
  });
  ui.compare.addEventListener('click', openCompare);
  ui.closeCompare.addEventListener('click', closeCompare);
  ui.compareModal.addEventListener('click', (e) => { if (e.target === ui.compareModal) closeCompare(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !ui.compareModal.hidden) closeCompare();
  });
}

function navigateLibrary() {
  if (location.hash === '#library' || !location.hash) {
    if (location.hash) history.replaceState(null, '', '#library');
    showLibrary();
  } else {
    location.hash = 'library';
  }
}

// ---------------------------------------------------------------- 3d app
function buildApp() {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 6000);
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

  // Four permanent clipping planes; switching versions or "as found" only moves constants.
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
  let cutCx = 0, cutCy = 0;
  let radius = 37.4, partH = 24;

  function line(a, b, mat) {
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]),
      mat,
    );
  }

  function setPart(part, bytes) {
    if (mesh) {
      group.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
      mesh = wireMesh = null;
    }
    const geo = makeGeometry(bytes);
    const bb = geo.boundingBox;
    const cx = (bb.min.x + bb.max.x) / 2;
    const cy = (bb.min.y + bb.max.y) / 2;
    const minZ = bb.min.z;
    const sx = bb.max.x - bb.min.x;
    const sy = bb.max.y - bb.min.y;
    const sz = bb.max.z - bb.min.z;
    cutCx = cx; cutCy = cy;

    mesh = new THREE.Mesh(geo, matPlastic);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wireMesh = new THREE.Mesh(geo, matWire);
    wireMesh.visible = state.wire;
    mesh.add(wireMesh);
    group.add(mesh);

    // CAD (Z-up, bed z = 0) -> world (Y-up, bed on the ground), centred on the actual mesh:
    // world = (x - cx, z - minZ, cy - y)
    group.matrixAutoUpdate = false;
    group.matrix.identity();
    group.matrix.multiply(new THREE.Matrix4().makeTranslation(0, 0, cy));
    group.matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    group.matrix.multiply(new THREE.Matrix4().makeTranslation(-cx, 0, 0));
    group.matrix.multiply(new THREE.Matrix4().makeTranslation(0, -minZ, 0));
    group.matrixWorldNeedsUpdate = true;

    cut = part.asFound && part.asFound.cut;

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

    radius = Math.hypot(sx, sy, sz) / 2 * 0.96 || 37;
    partH = sz || 24;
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

  function applyPlanes() {
    if (!cut || state.fixed) {
      planes[0].constant = NO_CUT;
      planes[1].constant = NO_CUT;
      planes[2].constant = NO_CUT;
      planes[3].constant = NO_CUT;
      return;
    }
    planes[0].constant = cut.xMin != null ? cut.xMin - cutCx : NO_CUT;
    planes[1].constant = cut.zMin != null ? cut.zMin : NO_CUT;
    planes[2].constant = cut.yMax != null ? cutCy - cut.yMax : NO_CUT;
    planes[3].constant = cut.yMin != null ? cut.yMin - cutCy : NO_CUT;
  }

  function applyState(st) {
    applyPlanes();
    if (wireMesh) wireMesh.visible = st.wire;
    controls.autoRotate = st.spin;
    dimGroup.visible = st.dims;
    dimLayer.style.display = st.dims && dimDefs.length ? '' : 'none';
    for (const d of dimDefs) if (!st.dims) d.el.style.display = 'none';
  }

  const hotDir = new THREE.Vector3(0.42, 0.52, 0.74).normalize();

  function resetView() {
    controls.minDistance = radius * 1.45;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const aspect = w / h;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * (w < 700 ? 1.12 : 1.16);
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

  const proj = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const toCam = new THREE.Vector3();

  function frame() {
    requestAnimationFrame(frame);
    controls.update();
    renderer.render(scene, camera);
    if (state.dims && !ui.viewer.hidden) {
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
