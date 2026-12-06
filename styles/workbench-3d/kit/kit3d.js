// kit3d.js — Workbench 3D Explainer kit (three.js r170, ES module).
// A stylised low-poly 3D world (toon shading, ink outlines, soft shadows) on a maker's workbench, with props, actions,
// an always-moving camera and word-synced top captions. Every frame is a pure function of t: build everything once,
// register keys/actions, then render(t) evaluates them. No Math.random, no clock, no state carried between frames.
//
//   import * as K from './kit/kit3d.js';
//   const k = await K.stage();                 // renderer, scene, camera, overlay, sizes
//   const set = K.workbench(k);                // desk, grid mat, pegboard, monitor, lamp, mug
//   const gpu = K.props.gpu(k); K.place(gpu, [0, set.top, 0]);
//   K.pop(k, gpu, 1.2); K.explode(k, gpu, 3.0, 1.6);
//   K.shot(k, 0, { pos: [9, 9, 12], look: [0, 1, 0] }); K.shot(k, 4, { pos: [4, 5, 6], look: [0, 1.5, 0] });
//   K.captions(k, CAPS, words, VO);
//   window.render = t => k.render(t); window.DUR = 30; window.EV = k.ev; window.TEXTS = () => k.texts(); window.READY = true;
import * as THREE from 'three';
export { THREE };

// ── palette (from the reference look: pastel workshop, saturated props, one lime highlight, one red keyword) ──
export const PAL = {
  wall: 0xcfe9dd, wood: 0xe8c08a, woodDark: 0xb98a55, mat: 0x8fc3e3, matLine: 0x5d9ccc, peg: 0xf3dcb4,
  floor: 0xe9e7e2, factory: 0xdfe4ea, white: 0xf7f7f4, silver: 0xd5d9df, steel: 0x9aa3ad, dark: 0x2b2f36,
  ink: 0x15171c, pcb: 0x2f9a52, pcbDark: 0x1f6e3a, chip: 0x3a3f47, gold: 0xe7b43c, copper: 0xd9774a,
  lime: 0xd6f23a, red: 0xe5383b, orange: 0xf28c28, yellow: 0xf6c945, blue: 0x3d7be0, sky: 0x7fc8f8,
  purple: 0x8b5cf6, pink: 0xec5f9b, teal: 0x2bb5a0, green: 0x5cbf4a, brown: 0x8a5a36, cream: 0xfff4dd,
};
export const CSS = { ink: '#15171c', red: '#e5383b', lime: '#d6f23a', white: '#ffffff' };

// ── deterministic helpers ──
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Sound-effect priority when two land too close together: the stronger, more motivated one wins. */
const SFX_RANK = { ding: 5, thump: 4, crash: 4, whoosh: 3, pop: 2, clack: 2 };
/** Minimum seconds between two sound effects, so a busy scene never turns into a rattle. */
export const SFX_MIN_GAP = 1.2;
/**
 * Adds effect e to ev (in place, films hand ev straight to window.EV) unless a stronger or equal one
 * (ties: the earlier) is already within SFX_MIN_GAP; a weaker one in the window is replaced.
 */
function addSfx(ev, e, gap = SFX_MIN_GAP) {
  const rank = (x) => SFX_RANK[x.type] ?? 1;
  const near = ev.filter((x) => x.type !== 'vo' && Math.abs(x.t - e.t) < gap);
  if (near.some((x) => rank(x) > rank(e) || (rank(x) === rank(e) && x.t <= e.t))) return;
  near.forEach((x) => ev.splice(ev.indexOf(x), 1));
  ev.push(e);
}

export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0), (s >>> 8) / 16777216); }
export const ease = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  bounce: (k) => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; },
  smooth: (k) => k * k * (3 - 2 * k),
};

// ── the stage ──
/**
 * Renderer, scene, camera and the 2D overlay (captions, watermark, end card). Size comes from the page
 * (innerWidth x innerHeight: 1080x1920 for Reels). opts: { bg, fov, shadows (map size), handle ('@name' watermark) }
 */
export async function stage(opts = {}) {
  const W = innerWidth || 1080, H = innerHeight || 1920;
  const host = document.getElementById('stage') || document.body;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = opts.shadows !== 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.domElement.style.cssText = 'position:absolute;left:0;top:0';
  host.appendChild(renderer.domElement);
  const ovEl = document.getElementById('ov') || Object.assign(document.createElement('canvas'), { id: 'ov' });
  ovEl.width = W; ovEl.height = H; ovEl.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  if (!ovEl.parentNode) host.appendChild(ovEl);
  const ov = ovEl.getContext('2d');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.bg ?? PAL.wall);
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 34, W / H, 0.1, 400);

  // Light: soft sky fill + one warm key with soft shadows (the reference's look: flat colours, gentle shade, clear shadows).
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cbb5, 1.35));
  const key = new THREE.DirectionalLight(0xfff6e8, 1.55);
  key.position.set(9, 18, 11);
  key.castShadow = true;
  const sm = opts.shadows || 2048;
  key.shadow.mapSize.set(sm, sm);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xcfe6ff, 0.45);
  rim.position.set(-10, 8, -12);
  scene.add(rim);

  try { await document.fonts.load(`800 64px "${FONT}"`); } catch { /* fallback font */ }

  const k = {
    THREE, W, H, scene, camera, renderer, ov, key, rim, vertical: H > W,
    tracks: [], fns: [], shots: [], caps: [], labels: [], owned: [], ev: [], handle: opts.handle ?? null, end: null,
    drift: opts.drift ?? 1,
    /** Register a function called every frame with t (custom animation, after the tracks). */
    each(fn) { k.fns.push(fn); },
    /** A sound event for mix.py: types pop, clack, whoosh, crash, thump, ding, click, creak (sfx.py). */
    sfx(type, t, o = {}) { addSfx(k.ev, { type, t: +t.toFixed(3), ...o }); },
    render(t) { renderAt(k, t); },
    texts() { return textsAt(k); },
  };
  window.__K = k;
  return k;
}

const FONT = 'Rubik';
(() => {
  // The caption face, shipped next to the kit (fonts/Rubik-800-latin.woff2, OFL).
  const url = new URL('./fonts/Rubik-800-latin.woff2', import.meta.url).href;
  const css = document.createElement('style');
  css.textContent = `@font-face{font-family:"${FONT}";font-weight:800;font-display:block;src:url(${url}) format("woff2")}`;
  document.head.appendChild(css);
})();

// ── materials and outlines ──
const GRAD = (() => {
  const d = new Uint8Array([90, 160, 215, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
/** Toon material (cached per colour unless opts.unique, e.g. for a part that flashes on its own). */
export function toon(color, opts = {}) {
  const keyName = `${color}|${opts.emissive ?? 0}|${opts.opacity ?? 1}`;
  if (!opts.unique && matCache.has(keyName)) return matCache.get(keyName);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: GRAD, emissive: opts.emissive ?? 0x000000, transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1 });
  if (!opts.unique) matCache.set(keyName, m);
  return m;
}
const INK = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
/**
 * Ink outline: a back-face hull a fixed world thickness larger than the mesh (exact for the convex primitives below).
 * w = thickness in world units (0.03 suits desk-sized props; 0 = none).
 */
export function outline(mesh, w = 0.03) {
  if (!w) return mesh;
  mesh.geometry.computeBoundingBox();
  const s = new THREE.Vector3(); mesh.geometry.boundingBox.getSize(s);
  const c = new THREE.Vector3(); mesh.geometry.boundingBox.getCenter(c);
  const hull = new THREE.Mesh(mesh.geometry, INK);
  hull.scale.set((s.x + 2 * w) / Math.max(s.x, 1e-4), (s.y + 2 * w) / Math.max(s.y, 1e-4), (s.z + 2 * w) / Math.max(s.z, 1e-4));
  hull.position.set(c.x * (1 - hull.scale.x), c.y * (1 - hull.scale.y), c.z * (1 - hull.scale.z));
  hull.castShadow = false; hull.receiveShadow = false; hull.userData.hull = true;
  mesh.add(hull);
  return mesh;
}
function finish(mesh, o) {
  mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true;
  outline(mesh, o.ink ?? 0.03);
  if (o.at) mesh.position.set(...o.at);
  if (o.rot) mesh.rotation.set(...o.rot);
  return mesh;
}
const geo = new Map();
const g = (k, make) => (geo.has(k) ? geo.get(k) : (geo.set(k, make()), geo.get(k)));

// ── primitives (all outlined, shadowed; o: { at:[x,y,z], rot:[x,y,z], ink, shadow, mat } ) ──
/** Box w x h x d, resting on y=0 (its base at the origin), so place() puts it ON a surface. */
export function box(w, h, d, color, o = {}) {
  const geom = g(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), o);
}
/** Cylinder radius r (top rt), height h, base on y=0. */
export function cyl(r, h, color, o = {}) {
  const seg = o.seg ?? 28, rt = o.rt ?? r;
  const geom = g(`c${r},${rt},${h},${seg}`, () => new THREE.CylinderGeometry(rt, r, h, seg).translate(0, h / 2, 0));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), o);
}
/** Sphere radius r, centred (o.base = true rests it on y=0). */
export function sphere(r, color, o = {}) {
  const geom = g(`s${r},${o.base ? 1 : 0}`, () => new THREE.SphereGeometry(r, o.seg ?? 28, Math.round((o.seg ?? 28) * 0.7)).translate(0, o.base ? r : 0, 0));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), o);
}
/** Cone radius r, height h, base on y=0. */
export function cone(r, h, color, o = {}) {
  const geom = g(`k${r},${h}`, () => new THREE.ConeGeometry(r, h, o.seg ?? 28).translate(0, h / 2, 0));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), o);
}
/** Half sphere (dome) radius r on y=0. */
export function dome(r, color, o = {}) {
  const geom = g(`d${r}`, () => new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), o);
}
/** Torus (ring) radius r, tube t, lying flat. */
export function ring(r, t, color, o = {}) {
  const geom = g(`r${r},${t}`, () => new THREE.TorusGeometry(r, t, 12, 40).rotateX(Math.PI / 2));
  return finish(new THREE.Mesh(geom, o.mat ?? toon(color, o)), { ...o, ink: o.ink ?? 0 });
}
/** Group of children (arrays are flattened). */
export function group(...kids) { const gr = new THREE.Group(); for (const c of kids.flat()) if (c) gr.add(c); return gr; }
/** Position an object at [x, y, z] (y = the surface it stands on), optional rotation [x, y, z] and uniform scale. */
export function place(obj, at, rot, s) { obj.position.set(...at); if (rot) obj.rotation.set(...rot); if (s) obj.scale.setScalar(s); return obj; }
/** Place an object AND add it to the scene (use this for every top-level prop: place() alone doesn't show it). */
export function put(k, obj, at, rot, s) { place(obj, at, rot, s); k.scene.add(obj); return obj; }

/**
 * A text label on a flat card in 3D (on a prop, on the desk, floating). It faces +z unless rotated; o: { h (letter
 * height, world units), color (CSS), bg (CSS or null), pad, flat (lie on the surface), onTop (never hidden behind
 * props: floating callouts), fit (the longest text it will show, for counters), face (always turn to the camera),
 * minPx (never smaller than this many pixels tall on screen: names that must stay readable in wide shots), pass
 * (decoration not meant to be read: excused from the size check), id }.
 */
export function label(k, text, o = {}) {
  const h = o.h ?? 0.4, px = 96, pad = o.bg ? (o.pad ?? 0.35) : 0.05;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `800 ${px}px "${FONT}", Arial Black, sans-serif`;
  const tw = Math.ceil(x.measureText(o.fit && o.fit.length > text.length ? o.fit : text).width) + px * pad * 2;
  c.width = tw; c.height = Math.ceil(px * (1.25 + pad * 2));
  if (o.bg) { x.fillStyle = o.bg; roundRect(x, 0, 0, c.width, c.height, px * 0.18); x.fill(); }
  x.font = `800 ${px}px "${FONT}", Arial Black, sans-serif`;
  x.fillStyle = o.color ?? CSS.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + px * 0.04);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const ww = (c.width / c.height) * h * (1.25 + pad * 2);
  const hh = h * (1.25 + pad * 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  if (o.flat) m.rotation.x = -Math.PI / 2;
  m.renderOrder = o.onTop ? 10 : 2;
  if (o.onTop) m.material.depthTest = false;
  m.userData.text = text; m.userData.id = o.id ?? text; m.userData.size = [ww, hh]; m.userData.bg = o.bg ?? null; m.userData.color = o.color ?? CSS.ink; m.userData.face = !!o.face; m.userData.minPx = o.minPx ?? 0; m.userData.pass = !!o.pass;
  k.labels.push(m);
  return m;
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

/** An arrow from a to b (world points), thick and outlined, colour c. */
export function arrow(a, b, color = PAL.red, o = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(), r = o.r ?? 0.07;
  const head = Math.min(len * 0.35, r * 5);
  const gr = group(cyl(r, len - head, color, { ink: 0.02 }), cone(r * 2.6, head, color, { ink: 0.02, at: [0, len - head, 0] }));
  gr.position.copy(A);
  gr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return gr;
}

// ── sets ──
/** Canvas texture with a grid (cutting mat, factory floor). */
function gridTex(bg, line, cells, sizePx = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = sizePx;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, sizePx, sizePx);
  x.strokeStyle = line; x.lineWidth = 3; const st = sizePx / cells;
  for (let i = 0; i <= cells; i++) { x.beginPath(); x.moveTo(i * st, 0); x.lineTo(i * st, sizePx); x.stroke(); x.beginPath(); x.moveTo(0, i * st); x.lineTo(sizePx, i * st); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * The maker's workbench: wooden desk with a blue grid cutting mat, a pegboard wall with tools, a monitor, a desk lamp,
 * a mug. Returns { group, top (y of the desk surface), mat: {w, d}, spots: named free places on the desk }.
 * o: { monitor, lamp, mug, peg (false to leave out), w, d }
 */
export function workbench(k, o = {}) {
  // `front`: extra desk depth towards the camera (the mat stays where it is), so a vertical frame looking down at
  // the mat shows wood at the bottom instead of the floor beyond the desk's edge.
  const W = o.w ?? 18, D = o.d ?? 11, F = o.front ?? (k.vertical ? 7 : 2), top = 4.2;
  const gr = new THREE.Group();
  gr.add(box(W, 0.5, D + F, PAL.wood, { at: [0, top - 0.5, F / 2], ink: 0.04 }));
  for (const [x, z] of [[-W / 2 + 0.7, -D / 2 + 0.7], [W / 2 - 0.7, -D / 2 + 0.7], [-W / 2 + 0.7, D / 2 + F - 0.7], [W / 2 - 0.7, D / 2 + F - 0.7]])
    gr.add(box(0.6, top - 0.5, 0.6, PAL.woodDark, { at: [x, 0, z], ink: 0.04 }));
  const mat = new THREE.Mesh(new THREE.BoxGeometry(W - 3, 0.06, D - 2).translate(0, 0.03, 0),
    new THREE.MeshToonMaterial({ map: gridTex(hex(PAL.mat), hex(PAL.matLine), 12), gradientMap: GRAD }));
  mat.position.set(0, top, 0.3); mat.receiveShadow = true; gr.add(mat);
  // floor and wall
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), toon(PAL.cream));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; gr.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), toon(PAL.wall));
  wall.position.set(0, 30, -D / 2 - 1.2); wall.receiveShadow = true; gr.add(wall);
  if (o.peg !== false) {
    const peg = box(13, 6.5, 0.25, PAL.peg, { at: [-1, top + 2.4, -D / 2 - 1], ink: 0.04 });
    gr.add(peg);
    const holes = new THREE.InstancedMesh(g('hole', () => new THREE.CircleGeometry(0.07, 10)), new THREE.MeshBasicMaterial({ color: 0x7a5e3a }), 14 * 7);
    let n = 0; const m4 = new THREE.Matrix4();
    for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) { m4.makeTranslation(-7 + i * 0.92, top + 2.9 + j * 0.85, -D / 2 - 0.86); holes.setMatrixAt(n++, m4); }
    gr.add(holes);
    // tools: screwdriver, pliers, ruler, tape
    gr.add(group(cyl(0.12, 1.4, PAL.red, { at: [0, 0, 0] }), cyl(0.04, 1.6, PAL.steel, { at: [0, -1.6, 0], ink: 0.015 })).translateX(-5).translateY(top + 5.6).translateZ(-D / 2 - 0.7));
    gr.add(group(box(0.18, 1.6, 0.12, PAL.red, { rot: [0, 0, 0.25] }), box(0.18, 1.6, 0.12, PAL.red, { rot: [0, 0, -0.25], at: [0.45, 0, 0] })).translateX(-2.6).translateY(top + 4.3).translateZ(-D / 2 - 0.7));
    gr.add(box(0.5, 3.2, 0.06, PAL.silver, { at: [1.2, top + 3.4, -D / 2 - 0.75] }));
    gr.add(group(cyl(0.55, 0.3, PAL.yellow, { rot: [Math.PI / 2, 0, 0] }), cyl(0.2, 0.32, PAL.ink, { rot: [Math.PI / 2, 0, 0], ink: 0 })).translateX(4.2).translateY(top + 4.6).translateZ(-D / 2 - 0.55));
  }
  if (o.monitor !== false) {
    const mon = group(box(3.6, 2.3, 0.18, PAL.dark, { at: [0, 1.1, 0] }), box(3.3, 2.0, 0.02, 0x30343b, { at: [0, 1.25, 0.1], ink: 0 }),
      box(0.3, 1.1, 0.25, PAL.dark, { at: [0, 0, -0.05] }), box(1.4, 0.1, 0.9, PAL.dark));
    place(mon, [-W / 2 + 2.6, top, -D / 2 + 1.4], [0, 0.35, 0]); gr.add(mon);
  }
  if (o.lamp !== false) {
    const lamp = group(cyl(0.55, 0.15, PAL.white), cyl(0.07, 2.4, PAL.white, { at: [0, 0.15, 0], rot: [0, 0, 0.25] }),
      group(cone(0.6, 0.8, PAL.white, { rot: [Math.PI, 0, 0] })).translateX(-0.6).translateY(2.9));
    place(lamp, [W / 2 - 2.2, top, -D / 2 + 1.3]); gr.add(lamp);
  }
  if (o.mug !== false) gr.add(place(group(cyl(0.38, 0.75, PAL.red), ring(0.22, 0.06, PAL.red, { at: [0.42, 0.4, 0] })), [W / 2 - 3.6, top, D / 2 - 1.6]));
  k.scene.add(gr);
  const spots = { center: [0, top, 0.4], left: [-4.2, top, 0.6], right: [4.2, top, 0.6], back: [0, top, -2.6], front: [0, top, 3] };
  return { group: gr, top, mat: { w: W - 3, d: D - 2 }, spots };
}

/** A clean factory / cleanroom floor (grey grid floor, rail along the back, distant walls). Returns { group, top: 0 }. */
export function factory(k, o = {}) {
  const gr = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshToonMaterial({ map: gridTex('#e3e6ea', '#cfd4da', 14), gradientMap: GRAD }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; gr.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(140, 50), toon(o.wall ?? 0xeef2f5));
  wall.position.set(0, 25, -30); gr.add(wall);
  for (let i = -8; i <= 8; i++) gr.add(box(0.15, 1.4, 0.15, PAL.steel, { at: [i * 3, 0, -14], ink: 0.02 }));
  gr.add(box(48, 0.15, 0.2, PAL.steel, { at: [0, 1.4, -14], ink: 0.02 }));
  gr.add(box(60, 0.05, 0.6, PAL.yellow, { at: [0, 0, 6], ink: 0, shadow: false }));
  k.scene.background = new THREE.Color(o.bg ?? 0xe8eef2);
  k.scene.add(gr);
  return { group: gr, top: 0 };
}

/** An empty pastel studio (floor + backdrop) for close-ups and metaphors. Returns { group, top: 0 }. */
export function studio(k, color = PAL.wall) {
  const gr = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), toon(color)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  gr.add(floor); k.scene.add(gr); return { group: gr, top: 0 };
}

// ── props: low-poly, recognisable, all built from the primitives above; each returns a Group standing on y=0 ──
// Sizes are "desk scale" (a graphics card is ~6 units long). Scale them with place(obj, at, rot, s).
export const props = {
  /** A graphics card: PCB, cooler shroud with three fans, backplate; parts named for explode(): pcb, die, shroud, fans, sink, pipes. */
  gpu(k) {
    const pcb = group(box(6, 0.12, 2.6, PAL.pcb), box(0.6, 0.1, 2.0, PAL.gold, { at: [-2.4, -0.04, 1.35], ink: 0.01 })); pcb.name = 'pcb';
    const die = box(1.0, 0.12, 1.0, PAL.silver, { at: [0, 0.12, 0] }); die.name = 'die';
    const mem = group([-1.6, 1.6].flatMap((x) => [-0.7, 0.7].map((z) => box(0.45, 0.08, 0.45, PAL.chip, { at: [x, 0.12, z], ink: 0.015 })))); mem.name = 'mem';
    const sink = group(Array.from({ length: 22 }, (_, i) => box(0.06, 0.55, 2.3, PAL.silver, { at: [-2.6 + i * 0.25, 0, 0], ink: 0.01 }))); sink.position.y = 0.45; sink.name = 'sink';
    const pipes = group([-0.6, 0, 0.6].map((z) => cyl(0.07, 5.2, PAL.copper, { at: [-2.6, 0.35, z], rot: [0, 0, -Math.PI / 2], ink: 0.015 }))); pipes.name = 'pipes';
    const shroud = group(box(6.1, 0.35, 2.7, PAL.white, { at: [0, 0, 0] }), box(6.1, 0.06, 0.25, PAL.red, { at: [0, 0.35, 1.2], ink: 0.01 }));
    shroud.position.y = 1.05; shroud.name = 'shroud';
    const fans = group([-1.9, 0, 1.9].map((x) => group(cyl(0.82, 0.08, PAL.dark, { at: [x, 0, 0] }), cyl(0.3, 0.1, PAL.silver, { at: [x, 0.02, 0], ink: 0.015 }), ring(0.82, 0.05, PAL.red, { at: [x, 0.08, 0] }))));
    fans.position.y = 1.4; fans.name = 'fans';
    return group(pcb, die, mem, sink, pipes, shroud, fans);
  },
  /** A chip on a substrate (silver die on green), die named 'die'. */
  chip(k) { const s = box(2.4, 0.15, 2.4, PAL.pcbDark); const d = box(1.4, 0.12, 1.4, PAL.silver, { at: [0, 0.15, 0] }); d.name = 'die'; return group(s, d); },
  /** A circuit board with chips. */
  board(k, w = 6, d = 3.5) {
    const r = rng(w * 7 + d); const kids = [box(w, 0.12, d, PAL.pcb)];
    for (let i = 0; i < 12; i++) kids.push(box(0.3 + r() * 0.6, 0.08, 0.3 + r() * 0.5, PAL.chip, { at: [(r() - 0.5) * (w - 1), 0.12, (r() - 0.5) * (d - 1)], ink: 0.012 }));
    return group(kids);
  },
  monitor(k) { return group(box(3.6, 2.3, 0.18, PAL.dark, { at: [0, 1.1, 0] }), box(3.3, 2.0, 0.02, 0x3b4a5e, { at: [0, 1.25, 0.1], ink: 0 }), box(0.3, 1.1, 0.25, PAL.dark), box(1.4, 0.1, 0.9, PAL.dark)); },
  laptop(k) { return group(box(3.2, 0.12, 2.2, PAL.silver), box(3.2, 2.0, 0.08, PAL.silver, { at: [0, 0.12, -1.05], rot: [-0.25, 0, 0] }), box(2.9, 1.7, 0.02, 0x3b4a5e, { at: [0, 0.3, -0.98], rot: [-0.25, 0, 0], ink: 0 })); },
  phone(k) { return group(box(1.1, 0.12, 2.2, PAL.dark), box(1.0, 0.02, 2.05, 0x3b4a5e, { at: [0, 0.12, 0], ink: 0 })); },
  /** A battery cell (cylinder with a cap), colour c. */
  battery(k, c = PAL.green) { return group(cyl(0.45, 1.6, c), cyl(0.46, 0.25, PAL.silver, { at: [0, 1.6, 0] }), cyl(0.15, 0.12, PAL.silver, { at: [0, 1.85, 0] })); },
  server(k) { const kids = [box(2.2, 5, 1.6, PAL.dark)]; for (let i = 0; i < 8; i++) kids.push(box(1.9, 0.38, 0.05, 0x3a4048, { at: [0, 0.4 + i * 0.56, 0.8], ink: 0.01 }), box(0.12, 0.08, 0.06, i % 3 ? PAL.green : PAL.lime, { at: [0.7, 0.55 + i * 0.56, 0.82], ink: 0 })); return group(kids); },
  /** A yellow school bus (scale reference). */
  bus(k) {
    const kids = [box(9, 2.6, 2.6, PAL.yellow, { at: [0, 0.5, 0] }), box(1.6, 1.6, 2.6, PAL.yellow, { at: [5.2, 0.5, 0] }), box(9, 0.25, 2.62, PAL.ink, { at: [0, 1.5, 0], ink: 0 })];
    for (let i = 0; i < 6; i++) kids.push(box(1.0, 0.8, 2.64, 0x2b3a4a, { at: [-3.6 + i * 1.35, 2.1, 0], ink: 0.01 }));
    for (const x of [-3, 3.6]) for (const z of [-1.3, 1.3]) kids.push(cyl(0.6, 0.4, PAL.ink, { at: [x, 0.6, z], rot: [Math.PI / 2, 0, 0], ink: 0 }));
    return group(kids);
  },
  car(k, c = PAL.red) { const kids = [box(3.6, 0.8, 1.7, c, { at: [0, 0.35, 0] }), box(2.0, 0.7, 1.5, c, { at: [-0.2, 1.15, 0] }), box(1.9, 0.5, 1.52, 0x2b3a4a, { at: [-0.2, 1.2, 0], ink: 0.01 })]; for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) kids.push(cyl(0.38, 0.3, PAL.ink, { at: [x, 0.38, z], rot: [Math.PI / 2, 0, 0], ink: 0 })); return group(kids); },
  truck(k, c = PAL.blue) { return group(box(5, 2.4, 2.2, PAL.white, { at: [-0.8, 0.6, 0] }), box(1.8, 1.8, 2.2, c, { at: [2.7, 0.6, 0] }), ...[-2.6, 0.2, 2.8].flatMap((x) => [-1.1, 1.1].map((z) => cyl(0.5, 0.35, PAL.ink, { at: [x, 0.5, z], rot: [Math.PI / 2, 0, 0], ink: 0 })))); },
  tank(k) { return group(box(3.5, 1.0, 2.4, 0x6b8e3a, { at: [0, 0.4, 0] }), box(3.8, 0.55, 0.5, PAL.dark, { at: [0, 0, 1.1] }), box(3.8, 0.55, 0.5, PAL.dark, { at: [0, 0, -1.1] }), box(1.7, 0.7, 1.6, 0x587a2e, { at: [-0.2, 1.4, 0] }), cyl(0.12, 2.6, 0x4a6626, { at: [0.6, 1.75, 0], rot: [0, 0, -Math.PI / 2] })); },
  plane(k) { return group(cyl(0.45, 5, PAL.white, { rot: [0, 0, -Math.PI / 2], at: [-2.5, 0.8, 0] }), cone(0.45, 1, PAL.white, { rot: [0, 0, -Math.PI / 2], at: [2.5, 0.8, 0] }), box(1.3, 0.1, 6, PAL.sky, { at: [-0.3, 0.75, 0] }), box(0.8, 0.1, 2.2, PAL.sky, { at: [-2.3, 0.8, 0] }), box(0.7, 1.2, 0.1, PAL.red, { at: [-2.4, 0.9, 0] })); },
  rocket(k) { return group(cyl(0.6, 3.2, PAL.white), cone(0.6, 1.3, PAL.red, { at: [0, 3.2, 0] }), ...[0, 1, 2].map((i) => box(0.1, 0.9, 0.7, PAL.red, { at: [Math.cos(i * 2.09) * 0.6, 0, Math.sin(i * 2.09) * 0.6], rot: [0, -i * 2.09, 0] }))); },
  /** A building h units tall with window rows. */
  building(k, h = 6, c = 0xb8c4d0) { const kids = [box(2.4, h, 2.4, c)]; for (let y = 0.6; y < h - 0.4; y += 0.8) kids.push(box(2.42, 0.3, 2.42, 0x5b7590, { at: [0, y, 0], ink: 0 })); return group(kids); },
  house(k, c = PAL.cream) { const roof = cone(2.0, 1.4, PAL.red, { seg: 4, at: [0, 2, 0], rot: [0, Math.PI / 4, 0] }); return group(box(2.6, 2, 2.6, c), roof, box(0.6, 1.0, 0.05, PAL.brown, { at: [0, 0, 1.31], ink: 0.01 })); },
  tree(k) { return group(cyl(0.18, 1.2, PAL.brown), cone(1.0, 2.2, PAL.green, { at: [0, 1.0, 0], seg: 8 }), cone(0.8, 1.8, PAL.green, { at: [0, 2.0, 0], seg: 8 })); },
  globe(k) { return group(sphere(1.5, PAL.sky, { at: [0, 2.4, 0] }), ring(1.75, 0.05, PAL.gold, { at: [0, 2.4, 0], rot: [0.4, 0, 0] }), cyl(0.7, 0.2, PAL.dark), cyl(0.08, 0.9, PAL.gold, { at: [0, 0.2, 0] })); },
  coin(k) { return cyl(0.6, 0.12, PAL.gold, { ink: 0.015 }); },
  /** n coins stacked. */
  coins(k, n = 8) { return group(Array.from({ length: n }, (_, i) => cyl(0.6, 0.12, PAL.gold, { at: [Math.sin(i * 1.7) * 0.04, i * 0.13, 0], ink: 0.015 }))); },
  moneyBag(k) { return group(sphere(1.0, 0xc9a66b, { base: true }), cyl(0.35, 0.4, 0xc9a66b, { at: [0, 1.8, 0] }), ring(0.36, 0.06, PAL.brown, { at: [0, 1.95, 0] })); },
  bulb(k) { return group(sphere(0.7, PAL.yellow, { at: [0, 1.4, 0], emissive: 0x4a3a00 }), cyl(0.35, 0.6, PAL.silver)); },
  gear(k, r = 1, c = PAL.steel) { const kids = [cyl(r, 0.35, c, { seg: 24 }), cyl(r * 0.3, 0.4, PAL.dark, { ink: 0 })]; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; kids.push(box(r * 0.3, 0.35, r * 0.3, c, { at: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [0, -a, 0], ink: 0.015 })); } return group(kids); },
  /** A white robot arm; children named base, upper, fore, head for animation. */
  robotArm(k) {
    const head = group(cyl(0.2, 0.5, PAL.white), cone(0.2, 0.3, PAL.dark, { at: [0, -0.3, 0], rot: [Math.PI, 0, 0] })); head.name = 'head'; head.position.y = 2.2;
    const fore = group(box(0.4, 2.2, 0.4, PAL.white), head); fore.name = 'fore'; fore.position.y = 2.4; fore.rotation.z = 1.2;
    const upper = group(box(0.5, 2.4, 0.5, PAL.white), fore); upper.name = 'upper'; upper.position.y = 0.6; upper.rotation.z = -0.4;
    const base = group(cyl(0.9, 0.6, PAL.white), upper); base.name = 'base';
    return base;
  },
  microscope(k) { return group(box(1.6, 0.3, 1.4, PAL.white), box(0.35, 2.4, 0.35, PAL.white, { at: [-0.5, 0.3, 0] }), cyl(0.25, 1.6, PAL.dark, { at: [0, 1.0, 0], rot: [0, 0, 0.3] }), box(1.0, 0.1, 0.8, PAL.silver, { at: [0.1, 0.9, 0] })); },
  magnifier(k) { return group(ring(0.8, 0.12, PAL.dark, { rot: [Math.PI / 2, 0, 0], at: [0, 1.6, 0] }), cyl(0.12, 1.4, PAL.red, { at: [0.8, 0, 0], rot: [0, 0, 0.5] })); },
  burger(k) { return group(cyl(1.4, 0.4, 0xe2a24b), cyl(1.5, 0.3, 0x5a2d15, { at: [0, 0.4, 0] }), box(3.0, 0.08, 3.0, PAL.green, { at: [0, 0.7, 0], rot: [0, 0.4, 0], ink: 0.015 }), cyl(1.45, 0.12, PAL.yellow, { at: [0, 0.78, 0] }), dome(1.4, 0xe2a24b, { at: [0, 0.9, 0] })); },
  book(k, c = PAL.blue) { return group(box(2.2, 0.5, 3, c), box(2.05, 0.42, 2.85, PAL.cream, { at: [0.08, 0.04, 0], ink: 0 })); },
  /** A simple low-poly person (body, head), colour c; children named body, head. */
  person(k, c = PAL.blue) { const b = cyl(0.45, 1.6, c, { rt: 0.35 }); b.name = 'body'; const h = sphere(0.42, 0xf1c9a5, { at: [0, 2.05, 0] }); h.name = 'head'; return group(b, h, cyl(0.2, 0.9, PAL.dark, { at: [-0.18, -0.9, 0] }), cyl(0.2, 0.9, PAL.dark, { at: [0.18, -0.9, 0] })).translateY(0.9); },
  /** A labelled block (software layer, category, team…): colour c, text on its front face. */
  block(k, text, c = PAL.teal, w = 3, h = 0.7, d = 2) { const b = box(w, h, d, c); const l = label(k, text, { h: h * 0.42, color: CSS.white }); l.position.set(0, h / 2, d / 2 + 0.02); return group(b, l); },
  /** Bar chart: values (0..1) -> bars, colour c. */
  bars(k, values, c = PAL.blue) { return group(values.map((v, i) => box(0.7, Math.max(0.05, v * 4), 0.7, i === values.length - 1 ? PAL.red : c, { at: [(i - (values.length - 1) / 2) * 1, 0, 0] }))); },
  crate(k, c = PAL.woodDark) { return group(box(1.6, 1.6, 1.6, c), box(1.62, 0.15, 1.62, PAL.brown, { at: [0, 0.75, 0], ink: 0.01 })); },
  droplet(k, c = PAL.silver) { return group(sphere(0.3, c, { at: [0, 0.3, 0] }), cone(0.22, 0.4, c, { at: [0, 0.5, 0] })); },
  flame(k) { return group(cone(0.6, 1.6, PAL.orange, { emissive: 0x552200 }), cone(0.35, 1.0, PAL.yellow, { at: [0, 0.05, 0], emissive: 0x554400, ink: 0 })); },
  /** A wide white industrial machine (lithography scanner, press, printer…) with modules; size scales it. */
  machine(k, n = 3) { const kids = []; for (let i = 0; i < n; i++) kids.push(box(3.2, 3.2, 3.4, PAL.white, { at: [(i - (n - 1) / 2) * 3.4, 0, 0] }), box(2.6, 1.6, 0.05, 0x2b3a4a, { at: [(i - (n - 1) / 2) * 3.4, 1.2, 1.71], ink: 0.01 }), box(3.2, 0.12, 3.42, PAL.blue, { at: [(i - (n - 1) / 2) * 3.4, 0.4, 0], ink: 0 })); return group(kids); },
  toyTrain(k, c = PAL.red) { return group(box(1.6, 0.9, 0.8, c), box(0.6, 0.6, 0.8, c, { at: [-0.5, 0.9, 0] }), cyl(0.18, 0.4, PAL.dark, { at: [0.5, 0.9, 0] }), ...[-0.5, 0.5].flatMap((x) => [-0.42, 0.42].map((z) => cyl(0.22, 0.12, PAL.dark, { at: [x, 0.2, z], rot: [Math.PI / 2, 0, 0], ink: 0 })))); },
  /** A flat sheet (paper, photo, blueprint) w x d, colour c, optional label. */
  sheet(k, w = 2, d = 2.6, c = PAL.white) { return box(w, 0.03, d, c, { ink: 0.015 }); },
};

/**
 * Copper/wiring "city": n stacked layers of plates and vertical vias (chip interconnects, data-centre racks, any
 * dense structure). Layers are named layer0..layerN for grow()/explode().
 */
export function layerStack(k, n = 6, size = 3.2, c = PAL.copper) {
  const r = rng(n * 13); const gr = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const L = new THREE.Group(); L.name = `layer${i}`; L.position.y = i * 0.55;
    for (let j = 0; j < 7; j++) L.add(box(size, 0.12, 0.22, c, { at: [0, 0.3, (j - 3) * 0.45], ink: 0.012, rot: [0, i % 2 ? Math.PI / 2 : 0, 0] }));
    for (let v = 0; v < 10; v++) L.add(cyl(0.05, 0.3, 0xb35d33, { at: [(r() - 0.5) * size, 0, (r() - 0.5) * size], ink: 0, seg: 8 }));
    gr.add(L);
  }
  return gr;
}

// ── keyframe tracks (the heart of determinism) ──
// A track animates one property (position, rotation, scale, or a custom number) through keys [t, value, ease].
// Each helper below appends keys; render(t) evaluates every track at t. Keys are evaluated in time order, so a
// move() registered later starts from wherever earlier keys left the object.
function trackOf(k, obj, prop) {
  let tr = k.tracks.find((x) => x.obj === obj && x.prop === prop);
  if (!tr) {
    const base = prop === 'opacity' ? 1 : obj[prop].toArray ? obj[prop].toArray().slice(0, 3) : obj[prop];
    tr = { obj, prop, base, keys: [] };
    k.tracks.push(tr);
  }
  return tr;
}
function valueAt(tr, t) {
  const ks = tr.keys;
  if (!ks.length) return tr.base;
  if (t <= ks[0].t) return ks[0].v;
  for (let i = 1; i < ks.length; i++) {
    if (t < ks[i].t) {
      const a = ks[i - 1], b = ks[i], e = (ease[b.ease] ?? ease.inOut)(clamp((t - a.t) / Math.max(1e-6, b.t - a.t)));
      return Array.isArray(a.v) ? a.v.map((x, j) => lerp(x, b.v[j], e)) : lerp(a.v, b.v, e);
    }
  }
  return ks[ks.length - 1].v;
}
/** Low-level: add a key to obj[prop] at time t (value: [x,y,z] or a number), easing into it. */
export function key(k, obj, prop, t, v, easeName = 'inOut') {
  const tr = trackOf(k, obj, prop);
  const before = valueAt(tr, t);
  if (!tr.keys.length) tr.keys.push({ t: Math.max(0, t - 1e-4), v: Array.isArray(before) ? [...before] : before, hold: false });
  tr.keys.push({ t, v, ease: easeName });
  tr.keys.sort((a, b) => a.t - b.t);
  return tr;
}
const v3 = (o, p) => o[p].toArray().slice(0, 3);
const at = (k, obj, prop, t) => valueAt(trackOf(k, obj, prop), t);

/** Hidden until t, then scales up with a springy overshoot. o: { dur, from (scale), s (final scale), sfx } */
export function pop(k, obj, t, o = {}) {
  const s = o.s ?? (obj.scale.x || 1), d = o.dur ?? 0.45;
  const tr = trackOf(k, obj, 'scale');
  if (!tr.keys.length) tr.keys.push({ t: 0, v: [1e-3, 1e-3, 1e-3], hold: true });
  key(k, obj, 'scale', t, [1e-3, 1e-3, 1e-3], 'linear');
  key(k, obj, 'scale', t + d, [s, s, s], 'back');
  if (o.sfx !== false) k.sfx(o.sfx ?? 'pop', t, { v: o.v ?? 0.7 });
  return obj;
}
/** Shrinks away over dur (default 0.3 s) starting at t. */
export function hide(k, obj, t, o = {}) { const cur = at(k, obj, 'scale', t); key(k, obj, 'scale', t, cur, 'linear'); key(k, obj, 'scale', t + (o.dur ?? 0.3), [1e-3, 1e-3, 1e-3], 'in'); return obj; }
/** Visible from the start (no pop) but only from time t (a hard cut-in). */
export function showAt(k, obj, t) { const tr = trackOf(k, obj, 'scale'); const s = obj.scale.x || 1; if (!tr.keys.length) tr.keys.push({ t: 0, v: [1e-3, 1e-3, 1e-3], hold: true }); key(k, obj, 'scale', t, [1e-3, 1e-3, 1e-3], 'linear'); key(k, obj, 'scale', t + 0.001, [s, s, s], 'linear'); return obj; }
/** Moves obj to position `to` between t0 and t1. */
export function move(k, obj, t0, t1, to, easeName = 'inOut') { key(k, obj, 'position', t0, at(k, obj, 'position', t0), 'linear'); key(k, obj, 'position', t1, to, easeName); return obj; }
/** Rotates obj to Euler `to` [x,y,z] between t0 and t1. */
export function turn(k, obj, t0, t1, to, easeName = 'inOut') { key(k, obj, 'rotation', t0, at(k, obj, 'rotation', t0), 'linear'); key(k, obj, 'rotation', t1, to, easeName); return obj; }
/** Scales obj to s (number or [x,y,z]) between t0 and t1. */
export function scaleTo(k, obj, t0, t1, s, easeName = 'inOut') { key(k, obj, 'scale', t0, at(k, obj, 'scale', t0), 'linear'); key(k, obj, 'scale', t1, Array.isArray(s) ? s : [s, s, s], easeName); return obj; }
/** Drops obj from `height` above its place onto it at t (bounce), with a clack. */
export function drop(k, obj, t, o = {}) {
  const p = v3(obj, 'position'), h = o.height ?? 4, d = o.dur ?? 0.55;
  showAt(k, obj, t);
  key(k, obj, 'position', t, [p[0], p[1] + h, p[2]], 'linear'); key(k, obj, 'position', t + d, p, 'bounce');
  k.sfx(o.sfx ?? 'clack', t + d * 0.45, { v: o.v ?? 0.8 });
  return obj;
}
/**
 * Exploded view: every child of group moves out along its own direction from the group centre (or straight up in
 * layers when o.up), scaled by spread, between t and t+dur. Reverse it with assemble(). Whoosh at the start.
 */
export function explode(k, grp, t, spread = 1.5, o = {}) {
  const d = o.dur ?? 1.2;
  grp.children.forEach((c, i) => {
    const p = v3(c, 'position');
    const dir = o.up ? [0, (i + 1) * spread * 0.6, 0] : (() => { const v = new THREE.Vector3(...p); if (v.lengthSq() < 1e-4) v.set(0, 1, 0); v.y += 0.6; v.normalize().multiplyScalar(spread * (1 + (i % 3) * 0.25)); return v.toArray(); })();
    move(k, c, t + i * (o.stagger ?? 0.06), t + d + i * (o.stagger ?? 0.06), [p[0] + dir[0], p[1] + dir[1], p[2] + dir[2]], 'out');
  });
  if (o.sfx !== false) k.sfx('whoosh', t, { v: 0.7 });
  return grp;
}
/** Brings every child of group back to its place (the reverse of explode) between t and t+dur, with a click. */
export function assemble(k, grp, t, o = {}) {
  const d = o.dur ?? 0.9;
  grp.children.forEach((c, i) => { const tr = trackOf(k, c, 'position'); move(k, c, t + i * 0.04, t + d + i * 0.04, tr.base, 'inOut'); });
  k.sfx('click', t + d, { v: 0.8 });
  return grp;
}
/** Stacks objs one after another from t (each drops in `step` seconds after the previous), clack on each. */
export function stack(k, objs, t, step = 0.35, o = {}) { objs.forEach((ob, i) => drop(k, ob, t + i * step, { height: o.height ?? 3, v: 0.7 })); return objs; }
/** Grows obj up from its base along y (towers, bars, layers rising) between t and t+dur. */
export function grow(k, obj, t, dur = 1.0, o = {}) {
  const s = obj.scale.x || 1;
  const tr = trackOf(k, obj, 'scale'); if (!tr.keys.length) tr.keys.push({ t: 0, v: [s, 1e-3, s], hold: true });
  key(k, obj, 'scale', t, [s, 1e-3, s], 'linear'); key(k, obj, 'scale', t + dur, [s, s, s], o.ease ?? 'back');
  k.sfx('whoosh', t, { v: 0.4 });
  return obj;
}
/** Continuous spin about an axis ('x'|'y'|'z') at speed rad/s from t0 to t1 (fans, gears, globes). */
export function spin(k, obj, axis = 'y', speed = 3, t0 = 0, t1 = 1e9) { const base = obj.rotation[axis]; k.each((t) => { obj.rotation[axis] = base + speed * clamp(t - t0, 0, t1 - t0); }); return obj; }
/** A quick shake (impact, error, "wrong") from t for dur, with a thump. */
export function shake(k, obj, t, dur = 0.5, amp = 0.15) { trackOf(k, obj, 'position'); trackOf(k, obj, 'rotation'); k.each((tt) => { const x = tt - t; if (x > 0 && x < dur) { const f = 1 - x / dur; obj.position.x += Math.sin(x * 60) * amp * f; obj.rotation.z += Math.sin(x * 47) * amp * 0.3 * f; } }); k.sfx('thump', t, { v: 0.8 }); return obj; }
/** Hovers obj up and down gently (floating callouts, hero objects). */
export function bob(k, obj, amp = 0.12, speed = 2, phase = 0) { trackOf(k, obj, 'position'); k.each((t) => { obj.position.y += Math.sin(t * speed + phase) * amp; }); return obj; }
/**
 * Highlight: every mesh under obj flashes to lime (or o.color) from t for dur and back — the reference's "this one"
 * cue. Materials are cloned so only this object lights up. Ding at t.
 */
export function flash(k, obj, t, dur = 1.2, o = {}) {
  const col = new THREE.Color(o.color ?? PAL.lime), mats = [];
  obj.traverse((m) => {
    if (!m.isMesh || m.userData.hull || !m.material?.color) return;
    if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = true; m.userData.c0 = m.material.color.clone(); k.owned.push(m); }
    mats.push(m);
  });
  k.each((tt) => { const x = tt - t; const a = x < 0 || x > dur ? 0 : Math.min(1, x / 0.12, (dur - x) / 0.25); if (a > 0) for (const m of mats) m.material.color.copy(m.userData.c0).lerp(col, a); });
  if (o.sfx !== false) k.sfx('ding', t, { v: 0.6 });
  return obj;
}
/** Moves obj along a smooth path of points [[x,y,z]…] between t0 and t1 (trains, droplets, parcels). */
export function follow(k, obj, pts, t0, t1, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.loop);
  trackOf(k, obj, 'position');
  k.each((t) => { const u = clamp((t - t0) / (t1 - t0)); if (t < t0 && !o.before) return; const e = o.loop ? u : ease.inOut(u); const p = curve.getPointAt(o.loop ? (u * (o.laps ?? 1)) % 1 : e); obj.position.copy(p); if (o.face) { const q = curve.getTangentAt(o.loop ? (u * (o.laps ?? 1)) % 1 : e); obj.rotation.y = Math.atan2(-q.z, q.x); } });
  return obj;
}
/**
 * Particles pouring from a point into a pile (parts, coins, data, ions, sand): n small boxes falling from `from`
 * onto `to` (radius r) between t and t+dur, landing in a deterministic heap. colors: array of hex; o.until: the time the
 * pile disappears (clear it when its object leaves). Rattle on landing.
 */
export function pour(k, n, from, to, t, dur = 2, o = {}) {
  const r = o.r ?? 1.4, size = o.size ?? 0.18, cols = o.colors ?? [PAL.red, PAL.blue, PAL.yellow, PAL.green, PAL.white, PAL.dark];
  const R = rng(o.seed ?? n);
  const mesh = new THREE.InstancedMesh(g(`p${size}`, () => new THREE.BoxGeometry(size, size * 0.6, size)), toon(0xffffff, { unique: true }), n);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; // bounds would be stale: particles move
  const items = Array.from({ length: n }, (_, i) => {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r, h = (1 - d / r) * r * 0.55 * R();
    return { t0: t + (i / n) * dur, land: [to[0] + Math.cos(a) * d, to[1] + h + size * 0.3, to[2] + Math.sin(a) * d], sx: (R() - 0.5) * 0.6, sz: (R() - 0.5) * 0.6, rot: R() * 6 };
  });
  items.forEach((it, i) => mesh.setColorAt(i, new THREE.Color(cols[i % cols.length])));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), s0 = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3();
  const fall = o.fall ?? 0.55;
  k.each((tt) => {
    items.forEach((it, i) => {
      const x = tt - it.t0;
      if (x < 0 || (o.until != null && tt >= o.until)) { m4.compose(p.set(...from), q, s0); mesh.setMatrixAt(i, m4); return; }
      const u = Math.min(1, x / fall);
      p.set(lerp(from[0] + it.sx, it.land[0], u), lerp(from[1], it.land[1], u * u), lerp(from[2] + it.sz, it.land[2], u));
      e.set(it.rot * (1 - u) + 0.3, it.rot, 0); q.setFromEuler(e);
      m4.compose(p, q, s1); mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  k.scene.add(mesh);
  k.sfx('click', t + fall, { v: 0.35 }); // one click as the pile lands (was a burst of up to 14)
  return mesh;
}
/**
 * A light beam (laser, EUV light, signal) from a to b, colour c, visible t0..t1 with a fast flicker and a glow
 * sphere at b. Thump-zap at t0.
 */
export function beam(k, a, b, t0, t1, color = PAL.red, o = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(o.r ?? 0.08, o.r ?? 0.08, len, 12).translate(0, len / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.position.copy(A); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  const glow = new THREE.Mesh(new THREE.SphereGeometry(o.glow ?? 0.35, 20, 14), new THREE.MeshBasicMaterial({ color: o.glowColor ?? 0xffd1f2, transparent: true, opacity: 0.85 }));
  glow.position.copy(B);
  k.scene.add(m, glow);
  k.each((t) => { const on = t >= t0 && t <= t1; m.visible = glow.visible = on; if (on) { const f = 0.85 + 0.15 * Math.sin(t * 90); m.material.opacity = f; glow.scale.setScalar(0.9 + 0.25 * Math.sin(t * 40)); } });
  k.sfx('crash', t0, { v: 0.35 });
  return { beam: m, glow };
}
/** A 3D label whose number counts from a to b between t0 and t1 (fmt(n) -> text). Rebuilds its texture per frame. */
export function counter(k, mesh, t0, t1, a, b, fmt = (n) => Math.round(n).toLocaleString('en-US')) {
  const c = mesh.material.map.image, x = c.getContext('2d');
  let last = '';
  k.each((t) => {
    const s = fmt(lerp(a, b, ease.out(clamp((t - t0) / (t1 - t0)))));
    if (s === last) return; last = s;
    x.clearRect(0, 0, c.width, c.height);
    if (mesh.userData.bg) { x.fillStyle = mesh.userData.bg; roundRect(x, 0, 0, c.width, c.height, 96 * 0.18); x.fill(); }
    let px = 96; x.font = `800 ${px}px "${FONT}", Arial Black, sans-serif`;
    while (px > 40 && x.measureText(s).width > c.width * 0.9) x.font = `800 ${(px -= 4)}px "${FONT}", Arial Black, sans-serif`;
    x.fillStyle = mesh.userData.color ?? CSS.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(s, c.width / 2, c.height / 2 + 4); mesh.material.map.needsUpdate = true; mesh.userData.text = s;
  });
  return mesh;
}

// ── camera: keyed shots + a constant gentle drift so the frame is never static ──
/**
 * A camera shot starting at t: the camera eases from wherever it was to pos, looking at look (and fov), over dur
 * (default 1.2 s). The first shot is a hard start. o: { dur, ease, fov, cut (hard cut, no move), sfx }
 */
/**
 * The nearest the camera may get to what it looks at (world units) without `close: true`. The desk is 18 × 11, so
 * from 7 units a vertical frame still shows a prop with the mat and the desk around it. Nearer shots are pushed
 * back along their own direction and noted in window.KIT_CAMERA, which the layout check reads.
 */
export const MIN_SHOT = 7;
const camNotes = (k) => {
  if (typeof window === 'undefined') return { pulledBack: [], close: [] };
  return (window.KIT_CAMERA ??= { minShot: k.minShot ?? MIN_SHOT, pulledBack: [], close: [], last: null });
};
export function shot(k, t, s) {
  let pos = s.pos;
  const d = [0, 1, 2].map((i) => s.pos[i] - s.look[i]);
  const dist = Math.hypot(...d), min = k.minShot ?? MIN_SHOT;
  const notes = camNotes(k);
  if (s.close) notes.close.push(t);
  else if (dist > 1e-6 && dist < min) {
    pos = s.look.map((x, i) => x + (d[i] * min) / dist);
    notes.pulledBack.push({ t, dist: Math.round(dist * 100) / 100 });
  }
  k.shots.push({ t, pos, look: s.look, fov: s.fov ?? null, dur: s.cut ? 0 : (s.dur ?? 1.2), ease: s.ease ?? 'inOut' });
  k.shots.sort((a, b) => a.t - b.t);
  if (s.whoosh) k.sfx('whoosh', t, { v: 0.5 });
}
/**
 * A shot that FRAMES things: the camera looks at the objects (or [x,y,z] points) from direction `dir` (from the
 * subject towards the camera, e.g. [0.3, 1, 1] = high front three-quarter) and backs off until they fit inside the
 * frame's safe area (captions on top, platform UI at the bottom), with `pad` breathing room. Use it instead of
 * hand-typed positions. o: { dir, pad (1.3 vertical, 1.15 horizontal), dur, ease, cut, whoosh, lift (negative moves
 * the subject up in the frame, away from the platform UI at the bottom), close (allow nearer than MIN_SHOT: a real
 * close-up, at most three in a film) }
 */
export function fit(k, t, targets, o = {}) {
  const box = new THREE.Box3();
  for (const x of [].concat(targets)) {
    if (Array.isArray(x)) box.expandByPoint(new THREE.Vector3(...x));
    else { x.updateMatrixWorld(true); box.expandByObject(x); }
  }
  const sph = box.getBoundingSphere(new THREE.Sphere());
  const vf = (k.camera.fov * Math.PI) / 180, aspect = k.W / k.H;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const usableV = k.vertical ? 0.62 : 0.8;            // part of the height free of captions and platform UI
  const half = Math.min(hf / 2, (vf * usableV) / 2);
  // Name cards grow to stay readable in wide shots (minPx), so vertical frames get more room by default.
  const dist = (sph.radius * (o.pad ?? (k.vertical ? 1.3 : 1.15))) / Math.sin(half);
  const d = new THREE.Vector3(...(o.dir ?? [0.35, 1, 1.1])).normalize();
  const look = sph.center.clone(); look.y += (o.lift ?? 0) * sph.radius - (k.vertical ? sph.radius * 0.12 : 0);
  const pos = sph.center.clone().add(d.multiplyScalar(dist));
  shot(k, t, { pos: pos.toArray(), look: look.toArray(), dur: o.dur, ease: o.ease, cut: o.cut, whoosh: o.whoosh, close: o.close });
  return { pos: pos.toArray(), look: look.toArray(), dist: o.close ? dist : Math.max(dist, k.minShot ?? MIN_SHOT) };
}
function camAt(k, t) {
  const S = k.shots; if (!S.length) return { pos: [10, 10, 14], look: [0, 4, 0], fov: k.camera.fov };
  let cur = { pos: S[0].pos, look: S[0].look, fov: S[0].fov ?? 34 };
  for (let i = 1; i < S.length; i++) {
    const s = S[i]; if (t < s.t) break;
    const u = s.dur ? (ease[s.ease] ?? ease.inOut)(clamp((t - s.t) / s.dur)) : 1;
    cur = { pos: cur.pos.map((x, j) => lerp(x, s.pos[j], u)), look: cur.look.map((x, j) => lerp(x, s.look[j], u)), fov: lerp(cur.fov, s.fov ?? cur.fov, u) };
  }
  return cur;
}

// ── captions: 1-4 words at the top, word by word, keyword in red ──
/**
 * cues: [{ t, text, red: ['word', …], until }] — the on-screen words for each beat (a short phrase from the line,
 * not the whole sentence). Words reveal one by one: at their spoken time when `words` (voices/words.json) and `VO`
 * (line id -> start time) are given and the word is found in that line, else every 0.12 s. A cue lasts until the
 * next one (or `until`), at most 3.2 s.
 */
export function captions(k, cues, words = null, VO = null, o = {}) {
  // o.plate: a white rounded plate behind the words (true, or a CSS colour) for busy backgrounds. It grows word by
  // word with the words shown, so it is never an empty box.
  if (o.plate) k.capPlate = o.plate === true ? '#ffffff' : o.plate;
  const spoken = [];
  if (words && VO) for (const [id, list] of Object.entries(words)) for (const [w, s] of list) if (VO[id] != null) spoken.push({ w: norm(w), t: VO[id] + Math.max(0, s) });
  cues.forEach((c, i) => {
    const next = cues[i + 1]?.t ?? c.t + 3.2;
    const end = Math.min(c.until ?? next, c.t + 3.2, next);
    const ws = c.text.split(/\s+/);
    let tt = c.t;
    const times = ws.map((w) => { const hit = spoken.find((s) => s.w === norm(w) && s.t >= tt - 0.05 && s.t < tt + 1.5); tt = hit ? hit.t : tt + 0.12; return tt; });
    // Caption words the narrator never says around this cue (numbers aside: "4" may be read "four"): the layout
    // check fails them, so captions stay the spoken key words.
    if (spoken.length && typeof window !== 'undefined') {
      // Spoken words near the cue, with each pair also joined ("phone"+"book" = "phonebook").
      const near = spoken.filter((s) => s.t >= c.t - 1.2 && s.t <= c.t + 4).sort((a, b) => a.t - b.t);
      const said = new Set(near.map((s) => s.w));
      near.forEach((s, i) => near[i + 1] && said.add(s.w + near[i + 1].w));
      // Word forms count ("instant" ~ "instantly", "reroute" ~ "rerouting"); small connecting words and numbers don't.
      const stem = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= 4 && i >= Math.min(a.length, b.length) - 2; };
      const checked = ws.map(norm).filter((n) => n && !/^[0-9%²°]+$/.test(n) && !CAPTION_SKIP.has(n));
      const missed = checked.filter((n) => !said.has(n) && ![...said].some((w) => stem(n, w)));
      if (missed.length) (window.KIT_CAPTIONS ??= { misses: [] }).misses.push({ t: c.t, text: c.text, words: missed, of: checked.length });
    }
    k.caps.push({ t: c.t, end, words: ws, times, red: (c.red ?? []).map(norm) });
    // No sound per caption: a click on every line became 22-44 clicks a minute. Effects belong to
    // motivated events (something lands, a reveal, a cut), and sfx() rate-limits those.
  });
}
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9%²°]/g, '');
const CAPTION_SKIP = new Set(['a', 'an', 'the', 'per', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'is', 'it', 'by', 'vs', 'with', 'your', 'you', 'its']);
function drawCaption(k, t) {
  const c = k.caps.find((x) => t >= x.t && t < x.end);
  if (!c || (k.end && t >= k.end.t)) return null;
  const { ov, W, H } = k;
  const size = Math.round(W * (c.words.join(' ').length > 18 ? 0.062 : 0.076));
  ov.font = `800 ${size}px "${FONT}", Arial Black, sans-serif`;
  ov.textBaseline = 'alphabetic';
  const space = size * 0.28, widths = c.words.map((w) => ov.measureText(w).width);
  const total = widths.reduce((a, b) => a + b, 0) + space * (c.words.length - 1);
  const y = Math.round(H * (k.vertical ? 0.145 : 0.13));
  let x = (W - total) / 2;
  const fade = clamp((c.end - t) / 0.18);
  const pad = size * 0.32;
  if (k.capPlate) {
    const shown = c.times.filter((tt) => t >= tt).length;
    if (shown) {
      const grow = clamp((t - c.times[shown - 1]) / 0.16);
      const w = widths.slice(0, shown - 1).reduce((a, b) => a + b, 0) + space * (shown - 1) + widths[shown - 1] * (0.35 + 0.65 * grow);
      ov.save();
      ov.globalAlpha = clamp((t - c.times[0]) / 0.1) * fade * 0.95;
      ov.fillStyle = k.capPlate;
      roundRect(ov, x - pad, y - size * 1.02, w + pad * 2, size * 1.38, size * 0.24);
      ov.fill();
      ov.restore();
    }
  }
  c.words.forEach((w, i) => {
    const a = t - c.times[i];
    if (a < 0) { x += widths[i] + space; return; }
    const pop = ease.back(clamp(a / 0.22)), sc = 0.7 + 0.3 * pop;
    ov.save();
    ov.globalAlpha = clamp(a / 0.1) * fade;
    ov.translate(x + widths[i] / 2, y); ov.scale(sc, sc);
    ov.lineJoin = 'round'; ov.lineWidth = size * 0.16; ov.strokeStyle = 'rgba(255,255,255,0.9)';
    ov.strokeText(w, -widths[i] / 2, 0);
    ov.fillStyle = c.red.includes(norm(w)) ? CSS.red : CSS.ink;
    ov.fillText(w, -widths[i] / 2, 0);
    ov.restore();
    x += widths[i] + space;
  });
  const m = k.capPlate ? pad : 4;
  return { id: `cap@${c.t}`, text: c.words.join(' '), x0: (W - total) / 2 - m, y0: y - size * (k.capPlate ? 1.02 : 1), x1: (W + total) / 2 + m, y1: y + size * (k.capPlate ? 0.36 : 0.3) };
}

/** The closing card from t: the frame dims and `text` (e.g. "follow for more") holds with the handle. */
export function endCard(k, t, text = 'follow for more') { k.end = { t, text }; k.sfx('ding', t, { v: 0.5 }); }

// ── per-frame evaluation ──
function renderAt(k, t) {
  k._t = t;
  for (const tr of k.tracks) {
    const v = valueAt(tr, t);
    if (tr.prop === 'scale') { tr.obj.scale.set(...v); tr.obj.visible = v[0] > 2e-3; }
    else if (tr.prop === 'rotation') tr.obj.rotation.set(...v);
    else if (Array.isArray(v)) tr.obj[tr.prop].set(...v);
    else tr.obj[tr.prop] = v;
  }
  for (const m of k.owned) m.material.color.copy(m.userData.c0);
  for (const fn of k.fns) fn(t);
  const c = camAt(k, t), d = k.drift;
  const cam = k.camera;
  cam.position.set(c.pos[0] + Math.sin(t * 0.37) * 0.35 * d, c.pos[1] + Math.sin(t * 0.53 + 1) * 0.18 * d, c.pos[2] + Math.cos(t * 0.31) * 0.3 * d);
  if (c.fov !== cam.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(c.look[0], c.look[1], c.look[2]);
  cam.updateMatrixWorld();
  // How far the camera is from what it looks at, for the layout check's shot-size measure.
  if (typeof window !== 'undefined' && window.KIT_CAMERA) window.KIT_CAMERA.last = { t, dist: Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]) };
  // Labels that face the camera and keep a readable size on screen.
  const wp = new THREE.Vector3(), pq = new THREE.Quaternion();
  const ending = k.end && t >= k.end.t;
  for (const m of k.labels) {
    if (ending && m.material.depthTest === false) m.visible = false;   // floating callouts clear for the end card
    if (!m.userData.face && !m.userData.minPx) continue;
    if (m.userData.face && m.parent) { m.parent.getWorldQuaternion(pq); m.quaternion.copy(pq.invert().multiply(cam.quaternion)); }
    if (m.userData.minPx) {
      m.scale.setScalar(1); m.getWorldPosition(wp);
      const dist = wp.distanceTo(cam.position), px = (m.userData.size[1] / (2 * dist * Math.tan((cam.fov * Math.PI) / 360))) * k.H;
      if (px > 0 && px < m.userData.minPx) m.scale.setScalar(m.userData.minPx / px);
    }
  }
  // Labels at the frame's edge (or, vertical, in the platform-UI zone at the bottom) fade out instead of being cut:
  // in a medium shot the neighbours' name cards slide out of the frame cleanly. Depends only on this frame.
  const sv = new THREE.Vector3(), bottom = k.vertical ? 0.8 * k.H : k.H, inner = 0.03 * k.W, band = 0.03 * k.W;
  for (const m of k.labels) {
    if (!m.material || !m.userData.size) continue;
    if (m.userData.op0 == null) m.userData.op0 = m.material.opacity ?? 1;
    m.updateMatrixWorld(true);
    const [w, h] = m.userData.size; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
    for (const [a, b] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
      sv.set(a, b, 0).applyMatrix4(m.matrixWorld).project(cam);
      if (sv.z > 1) behind = true;
      const sx = (sv.x * 0.5 + 0.5) * k.W, sy = (-sv.y * 0.5 + 0.5) * k.H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    const room = Math.min(x0, k.W - x1, y0, bottom - y1);
    const f = behind ? 1 : clamp((room - inner) / band);
    m.userData.edgeFade = f;
    m.material.transparent = true;
    m.material.opacity = m.userData.op0 * f;
  }
  k.renderer.render(k.scene, cam);
  // overlay
  const { ov, W, H } = k;
  ov.clearRect(0, 0, W, H);
  k._cap = drawCaption(k, t);
  if (k.handle) { ov.font = `800 ${Math.round(W * 0.018)}px "${FONT}", sans-serif`; ov.fillStyle = 'rgba(255,255,255,0.75)'; ov.textAlign = 'right'; ov.fillText(k.handle, W * 0.93, H * 0.64); ov.textAlign = 'left'; }
  if (k.end && t >= k.end.t) {
    const a = clamp((t - k.end.t) / 0.5);
    ov.fillStyle = `rgba(10,12,16,${0.55 * a})`; ov.fillRect(0, 0, W, H);
    ov.globalAlpha = a; ov.font = `800 ${Math.round(W * 0.07)}px "${FONT}", sans-serif`; ov.textAlign = 'center';
    ov.lineWidth = W * 0.012; ov.strokeStyle = 'rgba(0,0,0,0.5)'; ov.strokeText(k.end.text, W / 2, H * 0.42); ov.fillStyle = '#fff'; ov.fillText(k.end.text, W / 2, H * 0.42);
    if (k.handle) { ov.font = `800 ${Math.round(W * 0.04)}px "${FONT}", sans-serif`; ov.fillText(k.handle, W / 2, H * 0.5); }
    ov.textAlign = 'left'; ov.globalAlpha = 1;
  }
}

// ── TEXTS for the layout check and readcheck: the caption and every visible 3D label, as screen boxes ──
function textsAt(k) {
  const out = [];
  if (k._cap) out.push(k._cap);
  const v = new THREE.Vector3(), { W, H } = k;
  for (const m of k.labels) {
    let vis = true; for (let o = m; o; o = o.parent) if (!o.visible) { vis = false; break; }
    if (!vis || !m.parent || (m.userData.edgeFade ?? 1) < 1) continue; // fading out at the frame's edge: not for reading
    const [w, h] = m.userData.size; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
    for (const [a, b] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
      v.set(a, b, 0).applyMatrix4(m.matrixWorld).project(k.camera);
      if (v.z > 1) behind = true;
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    if (!behind) out.push({ id: m.userData.id, text: m.userData.text, x0, y0, x1, y1, pass: !!m.userData.pass });
  }
  if (k.end && k._t >= k.end.t) out.push({ id: 'end', text: k.end.text, x0: W * 0.2, y0: H * 0.36, x1: W * 0.8, y1: H * 0.44, pass: true });
  return out;
}

// ── voice timing: the picture follows the recorded narration ──
/**
 * Start time of every voice line, from lines.json (order) and voices/dur.json (lengths, written by tts.py):
 * lines follow each other with `gap` seconds of air (0.3-0.4 s keeps the reference's ~190 wpm drive);
 * extra[id] adds a longer pause before a line (a beat for a reveal). Returns { VO: {id: start}, end, dur }.
 */
export async function voTimes(o = {}) {
  const lines = await (await fetch(o.lines ?? 'lines.json')).json();
  let dur = {};
  try { dur = await (await fetch(o.dur ?? 'voices/dur.json')).json(); } catch { /* not recorded yet: estimate */ }
  let t = o.start ?? 0.3; const VO = {};
  for (const l of lines) {
    t += o.extra?.[l.id] ?? 0;
    VO[l.id] = +t.toFixed(3);
    const d = dur[l.id] ?? (l.text.split(/\s+/).length / 3.2);
    t += d + (o.gap ?? 0.35);
  }
  return { VO, end: t, dur };
}
/** Per-word timings (voices/words.json from asr_check.py), or null before the speech check has run. */
export async function loadWords(url = 'voices/words.json') { try { return await (await fetch(url)).json(); } catch { return null; } }
