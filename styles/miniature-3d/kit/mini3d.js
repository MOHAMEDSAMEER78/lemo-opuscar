// mini3d.js — 3D Miniature kit for Reelforge films (three.js r170, ES module).
//
// The premium base every "3D & Miniature" film starts from, so no film is built from bare spheres and boxes again:
//   · LOOKS: six tested lighting + material + post setups (toy, clay, plastic, glass, lowpoly, night), one line each
//   · real light: image-based studio light, a soft-shadow sun that follows the camera, fill and rim lights
//   · real lens: physical depth of field focused on what the camera looks at (the tilt-shift miniature feel),
//     ambient occlusion, bloom on bright things, a colour grade and vignette (core/three/post.js)
//   · rounded "toy" geometry (bevelled boxes, filleted cylinders) and ~30 props people recognise
//   · a keyframe timeline with spring / bounce easing, camera shots / fit / orbit with constant drift
//   · crisp screen-space labels and word-by-word captions that never blur, never collide, never leave the safe box
//
// Quality follows the machine: on a GPU the full chain at 2× supersampling; on software WebGL (a server without a
// GPU) the same look at 1× without ambient occlusion, so stills and checks stay fast. ?q=draft skips post entirely.
// Pure deterministic render(t). Don't edit this file in a film: use the options.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export { THREE };

let makePost = null;
try { ({ makePost } = await import('/core/three/post.js')); } catch { /* no library post: plain render */ }

// ── maths & easing ──
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0), (s >>> 8) / 16777216);
}
export const ease = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  smooth: (k) => k * k * (3 - 2 * k),
  back: (k) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  // A damped spring: overshoots a little and settles; the miniature "toy" pop.
  spring: (k) => (k >= 1 ? 1 : 1 - Math.exp(-7 * k) * Math.cos(11 * k) * (1 - k)),
  bounce: (k) => {
    const n = 7.5625, d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
    return n * (k -= 2.625 / d) * k + 0.984375;
  },
};

// ── the looks ──
// Each look is a whole photographic setup. blur: depth-of-field strength (pixels of blur at infinity at 1080 px);
// ao: ambient-occlusion amount; bloom: [strength, radius, threshold]; grade: vignette / warmth / contrast / saturation.
const BASE_PAL = {
  red: 0xef5a4c, coral: 0xff8a6b, orange: 0xf59e42, yellow: 0xffcf4a, lime: 0xb5e05a, green: 0x5dbb63,
  teal: 0x2bb5a8, sky: 0x6cc4ff, blue: 0x3d7bf2, navy: 0x27355e, purple: 0x8b6cf2, pink: 0xff8fb8,
  white: 0xf7f4ee, cream: 0xf4e7cf, gray: 0xa9b0bc, dark: 0x2b3040, ink: 0x1d2433,
  wood: 0xc69062, grass: 0x8ccf6a, soil: 0xa9774e, water: 0x4cb6e8, road: 0x4a4f5c, metal: 0xc9ced8,
  glow: 0xffd36b,
};
export const LOOKS = {
  // Tilt-shift toy town: bright soft daylight, strong lens blur above and below the subject, saturated paint.
  toy: {
    sky: ['#a9dcff', '#fff4dc'], floor: 0xb9dc94, env: 0.55, exposure: 1.05, tone: 'neutral', fog: 0.006,
    sun: [0xfff0d4, 3.0, [7, 13, 5]], hemi: [0xd9efff, 0xb8d79a, 1.0], fill: [0xcfe3ff, 0.5], rim: [0xffffff, 0.6],
    mat: 'clay', blur: 30, ao: 0.85, bloom: [0.18, 0.5, 1.5], grade: { amt: 0.3, warm: 0.3, contrast: 0.14, sat: 1.14 },
    ui: 'light', accent: '#ff5a4c', pal: {},
  },
  // Clay studio: pastel matte plasticine on a seamless backdrop, very soft light, gentle blur.
  clay: {
    sky: ['#f6e9dc', '#ecd9c8'], floor: 0xefdccb, env: 0.7, exposure: 1.0, tone: 'neutral', fog: 0.008,
    sun: [0xfff5ea, 2.2, [6, 12, 8]], hemi: [0xfff3e6, 0xd9c2ad, 1.25], fill: [0xffe8d6, 0.7], rim: [0xffffff, 0.45],
    mat: 'clay', blur: 16, ao: 1.0, bloom: [0.1, 0.4, 1.7], grade: { amt: 0.22, warm: 0.25, contrast: 0.08, sat: 1.0 },
    ui: 'light', accent: '#e8553f',
    pal: { red: 0xe8735f, coral: 0xf29a7e, orange: 0xf2b062, yellow: 0xf5d57a, green: 0x8fc79a, teal: 0x6fc2b6, sky: 0x9ccbea, blue: 0x7196e0, purple: 0xa992e0, pink: 0xf4a8c0, white: 0xfbf6ef, grass: 0xa8d49a },
  },
  // Glossy brick-toy plastic: crisp studio softboxes, clean highlights, shallow lens.
  plastic: {
    sky: ['#cfe6ff', '#ffffff'], floor: 0xe9eef5, env: 0.9, exposure: 1.0, tone: 'neutral', fog: 0.004,
    sun: [0xffffff, 2.6, [6, 14, 7]], hemi: [0xeaf4ff, 0xd0d6de, 0.8], fill: [0xdbe9ff, 0.6], rim: [0xffffff, 1.0],
    mat: 'plastic', blur: 22, ao: 0.7, bloom: [0.15, 0.4, 1.4], grade: { amt: 0.25, warm: 0.1, contrast: 0.12, sat: 1.12 },
    ui: 'light', accent: '#e3262f',
    pal: { red: 0xe3262f, yellow: 0xffc928, blue: 0x1f6fe0, green: 0x2fa54a, orange: 0xff7a1a, white: 0xf5f5f2, dark: 0x262a33 },
  },
  // Dark glass product studio: physical glass and satin metal under strip lights on a deep gradient.
  glass: {
    sky: ['#05070d', '#121a2e'], floor: 0x07090f, floorGloss: true, env: 0.55, exposure: 1.0, tone: 'aces', fog: 0.02,
    sun: [0xdfe8ff, 1.4, [5, 12, 6]], hemi: [0x4a5a8a, 0x05070d, 0.35], fill: [0x7aa7ff, 0.5], rim: [0x8fd8ff, 2.6],
    mat: 'plastic', blur: 16, ao: 0.6, bloom: [0.45, 0.55, 0.9], grade: { amt: 0.42, warm: 0.0, contrast: 0.16, sat: 1.08 },
    ui: 'dark', accent: '#5cc8ff',
    pal: { white: 0xc9d3ea, cream: 0xb7c0d6, dark: 0x151a26, glow: 0x7fd4ff, blue: 0x4f8dff, teal: 0x37d6c4, purple: 0x9d7bff, grass: 0x1e3a4a, soil: 0x182030, road: 0x1a1f2c, gray: 0x5a6378 },
  },
  // Low-poly isometric: faceted flat-shaded solids, warm late sun, long soft shadows.
  lowpoly: {
    sky: ['#ffd7a8', '#ffeedd'], floor: 0x9bd3e8, env: 0.45, exposure: 1.0, tone: 'neutral', fog: 0.007,
    sun: [0xffe1b8, 3.0, [9, 9, 4]], hemi: [0xffe9d2, 0x8fb7c9, 0.9], fill: [0xbcd8ff, 0.45], rim: [0xfff2df, 0.5],
    mat: 'flat', blur: 14, ao: 0.6, bloom: [0.15, 0.5, 1.5], grade: { amt: 0.25, warm: 0.4, contrast: 0.1, sat: 1.1 },
    ui: 'light', accent: '#ff6b4a', pal: { grass: 0x9ccc65, water: 0x5ec3e6 },
  },
  // Night diorama: deep blue dusk, warm windows and street lamps glowing, bloom on every light.
  night: {
    sky: ['#0d1430', '#2a2f5c'], floor: 0x1a2140, env: 0.25, exposure: 1.15, tone: 'aces', fog: 0.014,
    sun: [0x9fb4ff, 1.1, [-6, 12, 6]], hemi: [0x40508f, 0x0d1020, 0.55], fill: [0x5a6cc8, 0.4], rim: [0xffb46b, 1.2],
    mat: 'clay', blur: 20, ao: 0.8, bloom: [0.7, 0.6, 0.75], grade: { amt: 0.45, warm: 0.15, contrast: 0.15, sat: 1.1 },
    ui: 'dark', accent: '#ffc24a',
    pal: { white: 0xd9def0, cream: 0xe9dcc0, grass: 0x35574a, road: 0x2a2e3d, glow: 0xffc86b, water: 0x24497a },
  },
};

const FONT = 'Inter Tight';
(() => {
  if (typeof document === 'undefined') return;
  const f = new URL('./fonts/inter-tight-latin-800-normal.woff2', import.meta.url).href;
  const css = document.createElement('style');
  css.textContent = `@font-face{font-family:"${FONT}";font-weight:800;font-display:block;src:url(${f}) format("woff2")}`;
  document.head.appendChild(css);
})();

function softwareGL(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch { return false; }
}

function gradientTexture([top, bottom]) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  x.fillStyle = g; x.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TONE = { neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping };

/**
 * The stage. o: { look: 'toy'|'clay'|'plastic'|'glass'|'lowpoly'|'night', handle, accent (CSS), floor (false = none),
 * floorColor, blur (lens blur override), drift (camera breathing, default 1), minShot (nearest camera distance, 5),
 * quality ('auto'|'full'|'soft'|'draft'; ?q= wins), fov (30) }
 */
export async function stage(o = {}) {
  const lookName = LOOKS[o.look] ? o.look : 'toy';
  const L = { ...LOOKS[lookName] };
  const W = innerWidth || 1080;
  const H = innerHeight || 1920;
  const host = document.getElementById('stage') || document.body;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const soft = softwareGL(renderer);
  const qParam = new URLSearchParams(location.search).get('q');
  const want = qParam || o.quality || 'auto';
  const tier = want === 'auto' ? (soft ? 'soft' : 'full') : want;
  const ssaa = tier === 'full' ? 2 : 1;
  renderer.setPixelRatio(1);
  renderer.setSize(W * ssaa, H * ssaa, false);
  renderer.domElement.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px`;
  renderer.toneMapping = TONE[L.tone] ?? THREE.NeutralToneMapping;
  renderer.toneMappingExposure = o.exposure ?? L.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const ovEl = document.getElementById('ov') || Object.assign(document.createElement('canvas'), { id: 'ov' });
  ovEl.width = W; ovEl.height = H;
  ovEl.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  if (!ovEl.parentNode) host.appendChild(ovEl);
  const ov = ovEl.getContext('2d');

  const scene = new THREE.Scene();
  scene.background = gradientTexture(o.sky ?? L.sky);
  const horizon = new THREE.Color(o.sky?.[1] ?? L.sky[1]);
  scene.fog = new THREE.FogExp2(horizon, o.fog ?? L.fog);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = L.env;

  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, W / H, 0.1, 400);

  scene.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
  const sun = new THREE.DirectionalLight(L.sun[0], L.sun[1]);
  const sunDir = new THREE.Vector3(...L.sun[2]).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(tier === 'full' ? 2048 : 1024, tier === 'full' ? 2048 : 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(L.fill[0], L.fill[1]);
  fill.position.set(-sunDir.x * 10, 6, -sunDir.z * 10 + 8);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(L.rim[0], L.rim[1]);
  rim.position.set(-4, 7, -12);
  scene.add(rim);

  const pal = { ...BASE_PAL, ...L.pal };
  if (o.floor !== false) {
    const fm = L.floorGloss
      ? new THREE.MeshPhysicalMaterial({ color: o.floorColor ?? L.floor, roughness: 0.45, metalness: 0.0, clearcoat: 0.5, clearcoatRoughness: 0.35 })
      : new THREE.MeshStandardMaterial({ color: o.floorColor ?? L.floor, roughness: 0.95 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64).rotateX(-Math.PI / 2), fm);
    floor.receiveShadow = true;
    floor.position.y = -0.001;
    scene.add(floor);
  }

  try { await document.fonts.load(`800 64px "${FONT}"`); } catch { /* fallback font */ }

  let post = null;
  if (makePost && tier !== 'draft') {
    try {
      post = makePost(renderer, scene, camera, W * ssaa, H * ssaa, { ssaa, ao: tier === 'full' && L.ao > 0, aoAmt: L.ao });
      post.bloom.strength = L.bloom[0]; post.bloom.radius = L.bloom[1]; post.bloom.threshold = L.bloom[2];
      const g = post.vig.uniforms;
      g.amt.value = L.grade.amt; g.warm.value = L.grade.warm; g.contrast.value = L.grade.contrast; g.sat.value = L.grade.sat;
    } catch (e) { console.warn('mini3d: post-processing unavailable, plain render', e); post = null; }
  }

  const m = {
    THREE, W, H, scene, camera, renderer, ov, post, tier, pal, sun, sunDir,
    look: { name: lookName, ...L },
    vertical: H > W,
    blur: o.blur ?? L.blur,
    tracks: new Map(), fns: [], shots: [], orbits: [], caps: [], labels: [], ev: [],
    handle: o.handle ?? null,
    accent: o.accent ?? L.accent,
    ui: L.ui,
    end: null,
    drift: o.drift ?? 1,
    minShot: o.minShot ?? 5,
    each(fn) { m.fns.push(fn); },
    sfx(type, t, x = {}) { m.ev.push({ type, t: +t.toFixed(3), ...x }); },
    render(t) { renderAt(m, t); },
    texts() { return textsAt(m); },
  };
  if (typeof window !== 'undefined') window.KIT_CAMERA = { minShot: m.minShot, pulledBack: [], close: [], last: null, kit: 'mini3d', look: lookName, tier };
  return m;
}

// ── materials ──
const matCache = new Map();
/**
 * A material in the look's finish. kind: 'clay' (matte), 'plastic' (glossy clear-coat), 'glass' (physical glass),
 * 'metal' (satin), 'flat' (faceted low-poly), 'matte', 'glow' (emissive: blooms), 'screen' (lit display). o: { emissive,
 * intensity, roughness, opacity }
 */
export function mat(m, color, kind, o = {}) {
  kind = kind ?? m.look.mat;
  const key = `${kind}|${color}|${JSON.stringify(o)}`;
  if (matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(color);
  let x;
  if (kind === 'glass') {
    x = new THREE.MeshPhysicalMaterial({ color: c, roughness: o.roughness ?? 0.05, metalness: 0, transmission: 1, thickness: o.thickness ?? 0.8, ior: 1.45, clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: c, attenuationDistance: 2.5 });
  } else if (kind === 'plastic') {
    x = new THREE.MeshPhysicalMaterial({ color: c, roughness: o.roughness ?? 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 });
  } else if (kind === 'metal') {
    x = new THREE.MeshStandardMaterial({ color: c, roughness: o.roughness ?? 0.3, metalness: 1 });
  } else if (kind === 'flat') {
    x = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, flatShading: true });
  } else if (kind === 'glow' || kind === 'screen') {
    x = new THREE.MeshStandardMaterial({ color: kind === 'screen' ? 0x111111 : c, emissive: c, emissiveIntensity: o.intensity ?? (kind === 'screen' ? 1.4 : 2.6), roughness: 0.4 });
  } else if (kind === 'matte') {
    x = new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 });
  } else {
    x = new THREE.MeshStandardMaterial({ color: c, roughness: o.roughness ?? 0.78, metalness: 0 });
  }
  if (o.opacity != null && o.opacity < 1) { x.transparent = true; x.opacity = o.opacity; x.depthWrite = false; }
  matCache.set(key, x);
  return x;
}

function mesh(geo, material, o = {}) {
  const me = new THREE.Mesh(geo, material);
  me.castShadow = o.shadow !== false;
  me.receiveShadow = true;
  if (o.at) me.position.set(...o.at);
  if (o.rot) me.rotation.set(...o.rot);
  return me;
}
const geoCache = new Map();
const gc = (k, make) => (geoCache.has(k) ? geoCache.get(k) : (geoCache.set(k, make()), geoCache.get(k)));
const colorOf = (m, c) => (typeof c === 'string' && m.pal[c] != null ? m.pal[c] : c);

// ── rounded primitives (origin at the bottom centre) ──
/** Bevelled box: the toy look. o: { r (edge radius), kind, at, rot } */
export function rbox(m, w, h, d, color = 'white', o = {}) {
  const r = Math.min(o.r ?? Math.min(w, h, d) * 0.14, Math.min(w, h, d) / 2 - 1e-3);
  const geo = gc(`rb${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r).translate(0, h / 2, 0));
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
/** Cylinder with filleted edges (lathe). o: { rt (top radius), f (fillet), seg, kind } */
export function cyl(m, r, h, color = 'white', o = {}) {
  const rt = o.rt ?? r;
  const f = Math.min(o.f ?? Math.min(r, rt, h) * 0.18, h / 2 - 1e-3, Math.min(r, rt) - 1e-3);
  const geo = gc(`cy${r},${rt},${h},${f},${o.seg ?? 40}`, () => {
    const pts = [new THREE.Vector2(0, 0)];
    const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 6; i++) { const a = a0 + ((a1 - a0) * i) / 6; pts.push(new THREE.Vector2(cx + Math.cos(a) * f, cy + Math.sin(a) * f)); } };
    arc(r - f, f, -Math.PI / 2, 0);
    arc(rt - f, h - f, 0, Math.PI / 2);
    pts.push(new THREE.Vector2(0, h));
    return new THREE.LatheGeometry(pts, o.seg ?? 40);
  });
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
export function ball(m, r, color = 'white', o = {}) {
  const geo = gc(`ba${r},${o.seg ?? 32}`, () => new THREE.SphereGeometry(r, o.seg ?? 32, Math.round((o.seg ?? 32) * 0.75)).translate(0, o.center ? 0 : r, 0));
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
export function cone(m, r, h, color = 'white', o = {}) {
  const geo = gc(`co${r},${h},${o.seg ?? 32}`, () => new THREE.ConeGeometry(r, h, o.seg ?? 32).translate(0, h / 2, 0));
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
export function capsule(m, r, len, color = 'white', o = {}) {
  const geo = gc(`ca${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 8, 24).translate(0, len / 2 + r, 0));
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
export function torus(m, r, tube, color = 'white', o = {}) {
  const geo = gc(`to${r},${tube}`, () => new THREE.TorusGeometry(r, tube, 16, 64));
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}
/** Extrude a 2D outline ([[x,y],…] or a THREE.Shape) with a soft bevel, standing up in XY, depth along z. */
export function extrude(m, shape, depth, color = 'white', o = {}) {
  const sh = shape instanceof THREE.Shape ? shape : new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
  const bev = o.bevel ?? Math.min(0.06, depth * 0.3);
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -depth / 2);
  return mesh(geo, mat(m, colorOf(m, color), o.kind, o.mat), o);
}

// ── placement ──
export function group(...kids) { const g = new THREE.Group(); for (const c of kids.flat()) if (c) g.add(c); return g; }
export function place(obj, at, rot, s) { if (at) obj.position.set(...at); if (rot) obj.rotation.set(...rot); if (s != null) (Array.isArray(s) ? obj.scale.set(...s) : obj.scale.setScalar(s)); return obj; }
export function put(m, obj, at = [0, 0, 0], rot, s) { place(obj, at, rot, s); m.scene.add(obj); return obj; }
const at = (o, x, y, z) => (o.position.set(x, y, z), o);

// ── text on things (in-world signs, screens) ──
function textCanvas(text, o = {}) {
  const px = 96;
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  x.font = `800 ${px}px "${FONT}", sans-serif`;
  const w = Math.ceil(x.measureText(text).width + px * 0.8);
  c.width = o.w ?? w; c.height = o.h ?? Math.ceil(px * 1.5);
  x.fillStyle = o.bg ?? '#ffffff';
  x.fillRect(0, 0, c.width, c.height);
  x.font = `800 ${px}px "${FONT}", sans-serif`;
  x.fillStyle = o.color ?? '#1d2433';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + px * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, aspect: c.width / c.height };
}

// ── props: recognisable miniature things, built from rounded parts (origin at the base, ~1 unit tall) ──
// Every prop takes o: { color (main colour or palette name), accent, s (scale), at, rot }.
const P = (m, o, dflt) => colorOf(m, o.color ?? dflt);
const A = (m, o, dflt) => colorOf(m, o.accent ?? dflt);
function finish(gr, o) { if (o.s != null) gr.scale.setScalar(o.s); if (o.at) gr.position.set(...o.at); if (o.rot) gr.rotation.set(...o.rot); return gr; }

export const props = {
  /** A little house: body, pitched roof, door, two windows (lit at night). */
  house(m, o = {}) {
    const body = rbox(m, 1, 0.8, 0.9, P(m, o, 'cream'), { r: 0.06 });
    const roofShape = [[-0.62, 0], [0.62, 0], [0, 0.5]];
    const roof = extrude(m, roofShape, 1.02, A(m, o, 'red'), { bevel: 0.03 });
    roof.position.y = 0.8;
    const door = rbox(m, 0.22, 0.38, 0.04, 'wood', { r: 0.02, at: [0, 0, 0.46] });
    const lit = m.look.name === 'night';
    const winM = lit ? mat(m, m.pal.glow, 'glow', { intensity: 2.2 }) : mat(m, 0x9fd4ff, 'plastic');
    const w1 = mesh(gc('win', () => new RoundedBoxGeometry(0.2, 0.2, 0.04, 2, 0.03)), winM, { at: [-0.3, 0.48, 0.46] });
    const w2 = w1.clone(); w2.position.x = 0.3;
    return finish(group(body, roof, door, w1, w2), o);
  },
  /** A tower block with rows of windows (glowing at night). o.floors (5) */
  building(m, o = {}) {
    const fl = o.floors ?? 5, w = o.w ?? 1, d = o.d ?? 1, fh = 0.36;
    const body = rbox(m, w, fl * fh + 0.1, d, P(m, o, 'white'), { r: 0.05 });
    const lit = m.look.name === 'night';
    const winM = lit ? mat(m, m.pal.glow, 'glow', { intensity: 2 }) : mat(m, colorOf(m, o.accent ?? 0x8cc8f5), 'plastic');
    const win = gc(`bw${w}`, () => new RoundedBoxGeometry(w * 0.2, fh * 0.5, 0.03, 2, 0.015));
    const gr = group(body);
    const rnd = rng(o.seed ?? 7);
    for (let f = 0; f < fl; f++) for (let i = 0; i < 3; i++) {
      if (lit && rnd() < 0.3) continue;
      const wm = mesh(win, winM, { shadow: false, at: [(i - 1) * w * 0.3, 0.1 + f * fh + fh * 0.5, d / 2 + 0.005] });
      gr.add(wm);
    }
    gr.add(rbox(m, w * 1.06, 0.08, d * 1.06, A(m, o, 'gray'), { r: 0.03, at: [0, fl * fh + 0.1, 0] }));
    return finish(gr, o);
  },
  /** A tree: o.kind 'round' (default) or 'pine'. */
  tree(m, o = {}) {
    const trunk = cyl(m, 0.07, 0.35, 'wood', { f: 0.02 });
    const leaf = P(m, o, 'green');
    if (o.kind === 'pine') {
      return finish(group(trunk, cone(m, 0.38, 0.55, leaf, { at: [0, 0.3, 0] }), cone(m, 0.3, 0.45, leaf, { at: [0, 0.6, 0] }), cone(m, 0.2, 0.35, leaf, { at: [0, 0.88, 0] })), o);
    }
    return finish(group(trunk, ball(m, 0.36, leaf, { at: [0, 0.3, 0] }), ball(m, 0.24, leaf, { at: [0.18, 0.62, 0.05] }), ball(m, 0.2, leaf, { at: [-0.16, 0.58, -0.08] })), o);
  },
  /** A small car (faces +x). */
  car(m, o = {}) {
    const c = P(m, o, 'red');
    const body = rbox(m, 1.1, 0.32, 0.56, c, { r: 0.12, at: [0, 0.12, 0] });
    const cab = rbox(m, 0.6, 0.26, 0.5, c, { r: 0.1, at: [-0.05, 0.4, 0] });
    const glass = rbox(m, 0.5, 0.18, 0.52, 0x9fd4ff, { kind: 'plastic', r: 0.06, at: [-0.05, 0.44, 0] });
    const gr = group(body, cab, glass);
    const wheel = gc('wheel', () => new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24).rotateX(Math.PI / 2));
    for (const [x, z] of [[0.33, 0.27], [-0.33, 0.27], [0.33, -0.27], [-0.33, -0.27]]) gr.add(mesh(wheel, mat(m, m.pal.dark, 'matte'), { at: [x, 0.14, z] }));
    if (m.look.name === 'night') for (const z of [0.16, -0.16]) gr.add(mesh(gc('hl', () => new THREE.SphereGeometry(0.05, 12, 8)), mat(m, 0xfff2c8, 'glow', { intensity: 3 }), { shadow: false, at: [0.56, 0.24, z] }));
    return finish(gr, o);
  },
  /** A delivery truck (faces +x): carries data, parcels, money. */
  truck(m, o = {}) {
    const cab = rbox(m, 0.45, 0.5, 0.56, P(m, o, 'blue'), { r: 0.08, at: [0.5, 0.12, 0] });
    const box = rbox(m, 1.0, 0.7, 0.62, A(m, o, 'white'), { r: 0.06, at: [-0.25, 0.12, 0] });
    const gr = group(cab, box, rbox(m, 0.3, 0.18, 0.58, 0x9fd4ff, { kind: 'plastic', r: 0.05, at: [0.56, 0.38, 0] }));
    const wheel = gc('wheel', () => new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24).rotateX(Math.PI / 2));
    for (const [x, z] of [[0.5, 0.29], [-0.45, 0.29], [0.5, -0.29], [-0.45, -0.29]]) gr.add(mesh(wheel, mat(m, m.pal.dark, 'matte'), { at: [x, 0.14, z] }));
    return finish(gr, o);
  },
  /** A tiny person (a peg figure). */
  person(m, o = {}) {
    return finish(group(capsule(m, 0.11, 0.22, P(m, o, 'blue')), ball(m, 0.1, A(m, o, 0xf2c8a0), { at: [0, 0.44, 0] })), o);
  },
  /** A server rack with drive slots and status lights. */
  server(m, o = {}) {
    const gr = group(rbox(m, 0.8, 1.4, 0.7, P(m, o, 'dark'), { r: 0.06 }));
    const led = mat(m, colorOf(m, o.accent ?? 'lime'), 'glow', { intensity: 3 });
    for (let i = 0; i < 5; i++) {
      gr.add(rbox(m, 0.64, 0.18, 0.04, 0x3a4152, { r: 0.02, at: [0, 0.14 + i * 0.25, 0.35] }));
      gr.add(mesh(gc('led', () => new THREE.SphereGeometry(0.025, 10, 8)), led, { shadow: false, at: [0.24, 0.23 + i * 0.25, 0.375] }));
    }
    return finish(gr, o);
  },
  /** A database: three stacked discs. */
  database(m, o = {}) {
    const c = P(m, o, 'blue');
    const gr = group();
    for (let i = 0; i < 3; i++) gr.add(cyl(m, 0.45, 0.28, c, { at: [0, i * 0.32, 0], f: 0.06 }));
    for (let i = 0; i < 3; i++) gr.add(torus(m, 0.452, 0.012, A(m, o, 'white'), { at: [0, i * 0.32 + 0.21, 0], rot: [Math.PI / 2, 0, 0] }));
    return finish(gr, o);
  },
  /** A laptop, open, screen lit. */
  laptop(m, o = {}) {
    const base = rbox(m, 1.1, 0.06, 0.75, P(m, o, 'metal'), { r: 0.025, kind: 'metal' });
    const lid = group(rbox(m, 1.1, 0.72, 0.04, P(m, o, 'metal'), { r: 0.02, kind: 'metal' }), mesh(gc('lscr', () => new THREE.PlaneGeometry(0.98, 0.6)), mat(m, colorOf(m, o.accent ?? 'sky'), 'screen'), { shadow: false, at: [0, 0.36, 0.022] }));
    lid.position.set(0, 0.06, -0.36); lid.rotation.x = -0.25;
    return finish(group(base, lid), o);
  },
  /** A phone standing up, screen lit. */
  phone(m, o = {}) {
    const body = rbox(m, 0.5, 1.0, 0.08, P(m, o, 'dark'), { r: 0.04 });
    const scr = mesh(gc('pscr', () => new THREE.PlaneGeometry(0.42, 0.88)), mat(m, colorOf(m, o.accent ?? 'sky'), 'screen'), { shadow: false, at: [0, 0.5, 0.042] });
    return finish(group(body, scr), o);
  },
  /** A desktop monitor on a stand. */
  monitor(m, o = {}) {
    const stand = group(cyl(m, 0.22, 0.04, 'metal', { kind: 'metal' }), rbox(m, 0.08, 0.4, 0.06, 'metal', { kind: 'metal', r: 0.02 }));
    const panel = rbox(m, 1.3, 0.8, 0.07, P(m, o, 'dark'), { r: 0.03, at: [0, 0.38, 0] });
    const scr = mesh(gc('mscr', () => new THREE.PlaneGeometry(1.2, 0.7)), mat(m, colorOf(m, o.accent ?? 'sky'), 'screen'), { shadow: false, at: [0, 0.78, 0.037] });
    return finish(group(stand, panel, scr), o);
  },
  /** A computer chip with pins. */
  chip(m, o = {}) {
    const gr = group(rbox(m, 1, 0.16, 1, P(m, o, 'dark'), { r: 0.04 }), rbox(m, 0.5, 0.04, 0.5, A(m, o, 'metal'), { kind: 'metal', r: 0.02, at: [0, 0.16, 0] }));
    const pin = gc('pin', () => new THREE.BoxGeometry(0.06, 0.04, 0.16));
    const pm = mat(m, 0xd9b45a, 'metal');
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
      gr.add(mesh(pin, pm, { at: [-0.375 + i * 0.15, 0.06, s * 0.56] }));
      const p2 = mesh(pin, pm, { at: [s * 0.56, 0.06, -0.375 + i * 0.15] }); p2.rotation.y = Math.PI / 2; gr.add(p2);
    }
    return finish(gr, o);
  },
  /** A puffy cloud (floats: put it in the air). */
  cloud(m, o = {}) {
    const c = P(m, o, 'white');
    return finish(group(ball(m, 0.42, c, { center: true }), ball(m, 0.32, c, { center: true, at: [0.45, -0.08, 0] }), ball(m, 0.3, c, { center: true, at: [-0.42, -0.1, 0.05] }), ball(m, 0.26, c, { center: true, at: [0.1, 0.2, 0.2] })), o);
  },
  /** A coin standing on its edge (o.flat: lying). */
  coin(m, o = {}) {
    const face = cyl(m, 0.4, 0.1, P(m, o, 0xf2c14e), { kind: 'metal', f: 0.03 });
    const g = group(face);
    if (!o.flat) { face.rotation.x = Math.PI / 2; face.position.set(0, 0.4, -0.05); }
    return finish(g, o);
  },
  /** A padlock (o.open: shackle up). */
  lock(m, o = {}) {
    const body = rbox(m, 0.7, 0.6, 0.3, P(m, o, 'yellow'), { r: 0.08 });
    const sh = torus(m, 0.22, 0.05, 'metal', { kind: 'metal', at: [0, 0.6 + (o.open ? 0.18 : 0), 0] });
    const geo = new THREE.TorusGeometry(0.22, 0.05, 12, 32, Math.PI);
    sh.geometry = geo;
    const hole = ball(m, 0.06, 'dark', { center: true, at: [0, 0.32, 0.15] });
    return finish(group(body, sh, hole), o);
  },
  /** A shield (security, protection). */
  shield(m, o = {}) {
    const s = new THREE.Shape();
    s.moveTo(0, 1); s.quadraticCurveTo(0.35, 0.92, 0.5, 0.95); s.lineTo(0.5, 0.5); s.quadraticCurveTo(0.48, 0.15, 0, 0); s.quadraticCurveTo(-0.48, 0.15, -0.5, 0.5); s.lineTo(-0.5, 0.95); s.quadraticCurveTo(-0.35, 0.92, 0, 1);
    const sh = extrude(m, s, 0.16, P(m, o, 'blue'), { bevel: 0.05 });
    const mark = s.clone ? null : null;
    void mark;
    const inner = extrude(m, [[-0.1, 0.45], [0.1, 0.45], [0.1, 0.62], [0.24, 0.62], [0.24, 0.42], [0, 0.18], [-0.24, 0.42], [-0.24, 0.62], [-0.1, 0.62]], 0.04, A(m, o, 'white'), { bevel: 0.01, at: [0, 0, 0.12] });
    return finish(group(sh, inner), o);
  },
  /** A sheet of paper / document with text lines. */
  doc(m, o = {}) {
    const gr = group(rbox(m, 0.7, 0.9, 0.04, P(m, o, 'white'), { r: 0.015 }));
    for (let i = 0; i < 5; i++) gr.add(rbox(m, i === 0 ? 0.36 : 0.5, 0.05, 0.01, A(m, o, 'gray'), { r: 0.004, at: [i === 0 ? -0.07 : 0, 0.7 - i * 0.12, 0.025] }));
    return finish(gr, o);
  },
  /** An envelope (email, message). */
  envelope(m, o = {}) {
    const body = rbox(m, 0.9, 0.6, 0.08, P(m, o, 'white'), { r: 0.03 });
    const flap = extrude(m, [[-0.43, 0.58], [0.43, 0.58], [0, 0.24]], 0.02, A(m, o, 'coral'), { bevel: 0.005, at: [0, 0, 0.05] });
    return finish(group(body, flap), o);
  },
  /** A rocket on its fins. */
  rocket(m, o = {}) {
    const bodyC = P(m, o, 'white'), acc = A(m, o, 'red');
    const gr = group(cyl(m, 0.22, 0.9, bodyC, { at: [0, 0.15, 0], f: 0.05 }), cone(m, 0.22, 0.38, acc, { at: [0, 1.05, 0] }), ball(m, 0.09, 0x9fd4ff, { kind: 'plastic', center: true, at: [0, 0.75, 0.2] }));
    for (let i = 0; i < 3; i++) {
      const fin = extrude(m, [[0, 0], [0.28, 0], [0, 0.45]], 0.05, acc, { bevel: 0.01 });
      const pivot = group(fin); fin.position.x = 0.18; pivot.rotation.y = (i * Math.PI * 2) / 3; gr.add(pivot);
    }
    return finish(gr, o);
  },
  /** A radio / cell tower with a glowing beacon. */
  tower(m, o = {}) {
    const c = P(m, o, 'gray');
    const gr = group(cyl(m, 0.12, 2.0, c, { rt: 0.05, kind: 'metal', f: 0.02 }), ball(m, 0.08, A(m, o, 'red'), { kind: 'glow', center: true, at: [0, 2.05, 0] }));
    for (const y of [0.7, 1.2, 1.6]) gr.add(torus(m, 0.18 - y * 0.05, 0.02, c, { kind: 'metal', rot: [Math.PI / 2, 0, 0], at: [0, y, 0] }));
    return finish(gr, o);
  },
  /** A friendly robot (AI, automation). */
  robot(m, o = {}) {
    const c = P(m, o, 'white'), acc = A(m, o, 'sky');
    const gr = group(
      rbox(m, 0.7, 0.6, 0.5, c, { r: 0.12, at: [0, 0.2, 0] }),
      rbox(m, 0.6, 0.45, 0.45, c, { r: 0.14, at: [0, 0.85, 0] }),
      rbox(m, 0.46, 0.22, 0.04, 'dark', { r: 0.08, at: [0, 0.98, 0.22] }),
      ball(m, 0.045, acc, { kind: 'glow', center: true, at: [-0.1, 1.09, 0.25] }),
      ball(m, 0.045, acc, { kind: 'glow', center: true, at: [0.1, 1.09, 0.25] }),
      cyl(m, 0.02, 0.18, 'gray', { at: [0, 1.3, 0] }),
      ball(m, 0.05, A(m, o, 'red'), { kind: 'glow', center: true, at: [0, 1.5, 0] }),
      cyl(m, 0.12, 0.2, 'gray', { at: [-0.18, 0, 0] }),
      cyl(m, 0.12, 0.2, 'gray', { at: [0.18, 0, 0] }),
    );
    return finish(gr, o);
  },
  /** A map pin (a place, a location). */
  pin(m, o = {}) {
    const c = P(m, o, 'red');
    const tip = cone(m, 0.16, 0.5, c, { rot: [Math.PI, 0, 0], at: [0, 0.5, 0] });
    return finish(group(tip, ball(m, 0.25, c, { center: true, at: [0, 0.62, 0] }), ball(m, 0.09, 'white', { center: true, at: [0, 0.66, 0.2] })), o);
  },
  /** A gear (process, settings, machinery). o.teeth (10) */
  gear(m, o = {}) {
    const n = o.teeth ?? 10, r0 = 0.38, r1 = 0.5;
    const s = new THREE.Shape();
    for (let i = 0; i < n * 2; i++) {
      const a0 = (i / (n * 2)) * Math.PI * 2, a1 = ((i + 1) / (n * 2)) * Math.PI * 2, r = i % 2 ? r0 : r1;
      const p0 = [Math.cos(a0) * r, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, Math.sin(a1) * r];
      if (i === 0) s.moveTo(...p0); else s.lineTo(...p0);
      s.lineTo(...p1);
    }
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.14, 0, Math.PI * 2, true); s.holes.push(hole);
    const g = extrude(m, s, 0.18, P(m, o, 'orange'), { bevel: 0.03 });
    g.position.y = 0.55;
    return finish(group(g), o);
  },
  /** A light bulb (an idea), glowing. */
  bulb(m, o = {}) {
    return finish(group(cyl(m, 0.14, 0.22, 'metal', { kind: 'metal' }), ball(m, 0.32, P(m, o, 'glow'), { kind: 'glow', center: true, at: [0, 0.5, 0] })), o);
  },
  /** A battery (energy, charge). o.level 0..1 */
  battery(m, o = {}) {
    const lv = clamp(o.level ?? 0.7);
    const gr = group(rbox(m, 0.5, 1.0, 0.5, P(m, o, 'dark'), { r: 0.08 }), rbox(m, 0.2, 0.08, 0.2, 'metal', { kind: 'metal', r: 0.03, at: [0, 1.0, 0] }));
    gr.add(rbox(m, 0.52, 0.9 * lv, 0.52, A(m, o, lv > 0.3 ? 'lime' : 'red'), { r: 0.06, at: [0, 0.05, 0], kind: 'glow', mat: { intensity: 0.8 } }));
    return finish(gr, o);
  },
  /** A tiny globe on a stand (the internet, the world). */
  globe(m, o = {}) {
    const g = ball(m, 0.45, P(m, o, 'water'), { center: true, at: [0, 0.75, 0] });
    const land = group();
    const rnd = rng(11);
    for (let i = 0; i < 9; i++) {
      const p = ball(m, 0.12 + rnd() * 0.1, A(m, o, 'grass'), { center: true });
      const th = rnd() * Math.PI * 2, ph = 0.4 + rnd() * 2.2;
      p.position.set(Math.sin(ph) * Math.cos(th) * 0.37, Math.cos(ph) * 0.37, Math.sin(ph) * Math.sin(th) * 0.37);
      land.add(p);
    }
    land.position.y = 0.75;
    return finish(group(cyl(m, 0.25, 0.08, 'wood'), cyl(m, 0.03, 0.3, 'metal', { kind: 'metal' }), g, land), o);
  },
  /** A signboard on two posts with a word on it (in the world: it gets the lens like everything else). */
  sign(m, text, o = {}) {
    const { tex, aspect } = textCanvas(text, { bg: o.bg ?? '#ffffff', color: o.ink ?? '#1d2433' });
    const h = o.h ?? 0.5, w = h * aspect;
    const board = rbox(m, w + 0.12, h + 0.12, 0.08, P(m, o, 'wood'), { r: 0.03, at: [0, 0.6, 0] });
    const face = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), { shadow: false, at: [0, 0.66 + h / 2, 0.045] });
    const posts = [-w / 2 + 0.05, w / 2 - 0.05].map((x) => rbox(m, 0.07, 0.65, 0.07, 'wood', { r: 0.02, at: [x, 0, -0.01] }));
    return finish(group(board, face, ...posts), o);
  },
};

// ── set pieces ──
/** A diorama base: a rounded slab of ground on a thicker earth layer. o: { top, side, h, r } */
export function island(m, w, d, o = {}) {
  const h = o.h ?? 0.45;
  const side = rbox(m, w, h, d, o.side ?? 'soil', { r: o.r ?? 0.18 });
  const top = rbox(m, w + 0.02, 0.14, d + 0.02, o.top ?? 'grass', { r: 0.07, at: [0, h - 0.08, 0] });
  const g = group(side, top);
  g.userData.top = h + 0.06;
  return finish(g, o);
}
/** A straight road along x with dashes. */
export function road(m, len, o = {}) {
  const w = o.w ?? 1.2;
  const g = group(rbox(m, len, 0.05, w, o.color ?? 'road', { r: 0.02 }));
  for (let x = -len / 2 + 0.4; x < len / 2 - 0.2; x += 0.7) g.add(rbox(m, 0.35, 0.012, 0.07, 'white', { r: 0.005, at: [x, 0.05, 0] }));
  return finish(g, o);
}
/** A flat pool of water. */
export function water(m, w, d, o = {}) {
  const me = rbox(m, w, 0.06, d, o.color ?? 'water', { kind: 'plastic', r: 0.03, mat: { roughness: 0.08 } });
  return finish(group(me), o);
}
/** Scatter n props over a w×d area with a seed (trees, houses, people). maker: (m, rnd, i) => obj */
export function scatter(m, maker, n, area, o = {}) {
  const rnd = rng(o.seed ?? 3), g = group();
  const [w, d] = area;
  for (let i = 0; i < n; i++) {
    const obj = maker(m, rnd, i);
    obj.position.set((rnd() - 0.5) * w, 0, (rnd() - 0.5) * d);
    obj.rotation.y = rnd() * Math.PI * 2;
    g.add(obj);
  }
  return finish(g, o);
}
/** A smooth tube through points (a cable, a data route, a pipe). Returns { mesh, curve }. */
export function path(m, pts, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.3);
  const geo = new THREE.TubeGeometry(curve, o.seg ?? 96, o.r ?? 0.05, 12, false);
  const me = mesh(geo, mat(m, colorOf(m, o.color ?? 'white'), o.kind ?? (o.glow ? 'glow' : undefined), o.mat), { shadow: o.shadow ?? true });
  m.scene.add(me);
  return { mesh: me, curve };
}
/** A glowing ball travelling along a curve from t0 to t1 (o.loop repeats). */
export function packet(m, curve, t0, t1, o = {}) {
  const b = ball(m, o.r ?? 0.12, colorOf(m, o.color ?? 'glow'), { kind: 'glow', center: true, shadow: false });
  b.visible = false;
  m.scene.add(b);
  m.each((t) => {
    const dur = Math.max(0.1, t1 - t0);
    if (t < t0 || (!o.loop && t > t1)) { b.visible = false; return; }
    const u = o.loop ? ((t - t0) % dur) / dur : ease.inOut(clamp((t - t0) / dur));
    b.visible = true;
    b.position.copy(curve.getPointAt(u));
  });
  return b;
}
/** A bar chart on a rounded base. items: [{ value, color, label }]. Returns the group; .userData.bars and .tops. */
export function bars(m, items, o = {}) {
  const gap = o.gap ?? 0.9, bw = o.bw ?? 0.6, maxH = o.maxH ?? 2.6;
  const max = Math.max(...items.map((i) => i.value), 1);
  const g = group(rbox(m, items.length * gap + 0.4, 0.2, bw + 0.6, o.base ?? 'white', { r: 0.08 }));
  g.userData.bars = []; g.userData.tops = [];
  items.forEach((it, i) => {
    const h = Math.max(0.2, (it.value / max) * maxH);
    const b = rbox(m, bw, h, bw, it.color ?? m.pal.blue, { r: 0.1, at: [(i - (items.length - 1) / 2) * gap, 0.2, 0] });
    g.add(b); g.userData.bars.push(b); g.userData.tops.push([(i - (items.length - 1) / 2) * gap, 0.2 + h, 0]);
  });
  return finish(g, o);
}

// ── timeline: keyframes per object property ──
function trackOf(m, obj, prop) {
  let byObj = m.tracks.get(obj);
  if (!byObj) m.tracks.set(obj, (byObj = {}));
  if (!byObj[prop]) {
    const v0 = prop === 'rotation' ? [obj.rotation.x, obj.rotation.y, obj.rotation.z] : obj[prop].toArray();
    byObj[prop] = { keys: [{ t: -1e9, v: v0, ease: 'linear' }] };
  }
  return byObj[prop];
}
function evalTrack(tr, t) {
  const K = tr.keys;
  if (t <= K[0].t) return K[0].v;
  for (let i = 1; i < K.length; i++) {
    if (t < K[i].t) {
      const a = K[i - 1], b = K[i];
      const u = (ease[b.ease] ?? ease.inOut)(clamp((t - a.t) / Math.max(1e-6, b.t - a.t)));
      return a.v.map((x, j) => lerp(x, b.v[j], u));
    }
  }
  return K[K.length - 1].v;
}
/** Set obj.prop ('position' | 'rotation' | 'scale') to v at time t, eased in from the previous key. */
export function key(m, obj, prop, t, v, easeName = 'inOut') {
  const tr = trackOf(m, obj, prop);
  tr.keys.push({ t, v: Array.isArray(v) ? v : [v, v, v], ease: easeName });
  tr.keys.sort((a, b) => a.t - b.t);
  return obj;
}
const valueAt = (m, obj, prop, t) => evalTrack(trackOf(m, obj, prop), t);
const S0 = 1e-3;
/** Hidden until t, then springs to full size (o: { dur 0.5, s }). */
export function pop(m, obj, t, o = {}) {
  const s = o.s ?? (obj.scale.x > S0 ? obj.scale.x : 1);
  const tr = trackOf(m, obj, 'scale');
  if (tr.keys.length === 1) tr.keys[0].v = [S0, S0, S0];
  key(m, obj, 'scale', t, [S0, S0, S0], 'linear');
  key(m, obj, 'scale', t + (o.dur ?? 0.5), [s, s, s], 'spring');
  if (o.sfx !== false) m.sfx('pop', t, { v: 0.4 });
  return obj;
}
/** Shrinks away from t (o: { dur 0.3 }). */
export function hide(m, obj, t, o = {}) {
  key(m, obj, 'scale', t, valueAt(m, obj, 'scale', t), 'linear');
  key(m, obj, 'scale', t + (o.dur ?? 0.3), [S0, S0, S0], 'in');
  return obj;
}
/** Grows up out of the ground from t (scale y), springy. */
export function rise(m, obj, t, o = {}) {
  const s = obj.scale.x > S0 ? obj.scale.x : 1;
  const tr = trackOf(m, obj, 'scale');
  if (tr.keys.length === 1) tr.keys[0].v = [s, S0, s];
  key(m, obj, 'scale', t, [s, S0, s], 'linear');
  key(m, obj, 'scale', t + (o.dur ?? 0.7), [s, s, s], 'spring');
  if (o.sfx !== false) m.sfx('whoosh', t, { v: 0.25 });
  return obj;
}
/** Falls from above onto its place at t and bounces (o: { h 3, dur 0.7 }). */
export function drop(m, obj, t, o = {}) {
  const p = obj.position.toArray();
  const tr = trackOf(m, obj, 'position');
  if (tr.keys.length === 1) tr.keys[0].v = [p[0], p[1] + (o.h ?? 3), p[2]];
  pop(m, obj, t - 0.01, { dur: 0.01, sfx: false });
  key(m, obj, 'position', t, [p[0], p[1] + (o.h ?? 3), p[2]], 'linear');
  key(m, obj, 'position', t + (o.dur ?? 0.7), p, 'bounce');
  m.sfx('thump', t + (o.dur ?? 0.7) * 0.36, { v: 0.5 });
  return obj;
}
export function move(m, obj, t0, t1, to, easeName = 'inOut') { key(m, obj, 'position', t0, valueAt(m, obj, 'position', t0), 'linear'); key(m, obj, 'position', t1, to, easeName); return obj; }
export function turn(m, obj, t0, t1, to, easeName = 'inOut') { key(m, obj, 'rotation', t0, valueAt(m, obj, 'rotation', t0), 'linear'); key(m, obj, 'rotation', t1, to, easeName); return obj; }
export function scaleTo(m, obj, t0, t1, s, easeName = 'spring') { key(m, obj, 'scale', t0, valueAt(m, obj, 'scale', t0), 'linear'); key(m, obj, 'scale', t1, Array.isArray(s) ? s : [s, s, s], easeName); return obj; }
/** Turns forever around an axis (from t0). */
export function spin(m, obj, speed = 0.6, axis = 'y', t0 = 0) {
  trackOf(m, obj, 'rotation');
  const i = 'xyz'.indexOf(axis);
  m.each((t) => { obj.rotation[axis] += speed * Math.max(0, t - t0); void i; });
  return obj;
}
/** Floats up and down. */
export function bob(m, obj, amp = 0.1, speed = 2, phase = 0) { trackOf(m, obj, 'position'); m.each((t) => { obj.position.y += Math.sin(t * speed + phase) * amp; }); return obj; }
/** A short wobble at t (a hit, a reaction). */
export function wobble(m, obj, t, o = {}) {
  trackOf(m, obj, 'rotation');
  const dur = o.dur ?? 0.6, amp = o.amp ?? 0.18;
  m.each((tt) => { const x = tt - t; if (x > 0 && x < dur) obj.rotation.z += Math.sin(x * 28) * amp * (1 - x / dur); });
  m.sfx('thump', t, { v: 0.35 });
  return obj;
}
/** Pulls a group's children apart (each along its offset from the centre, upward for stacks) and back with assemble. */
export function explode(m, grp, t, o = {}) {
  const dur = o.dur ?? 0.8, spread = o.spread ?? 1.6;
  grp.children.forEach((c, i) => {
    const p = valueAt(m, c, 'position', t);
    const dir = new THREE.Vector3(...p);
    if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
    dir.normalize().multiplyScalar(spread * (o.stackY ? 0 : 1));
    const to = o.stackY ? [p[0], p[1] + i * spread * 0.6, p[2]] : [p[0] + dir.x, p[1] + dir.y, p[2] + dir.z];
    move(m, c, t, t + dur, to, 'back');
  });
  m.sfx('whoosh', t, { v: 0.45 });
  return grp;
}
export function assemble(m, grp, t, o = {}) {
  grp.children.forEach((c) => { const tr = trackOf(m, c, 'position'); move(m, c, t, t + (o.dur ?? 0.7), tr.keys[0].v, 'spring'); });
  m.sfx('thump', t + (o.dur ?? 0.7) * 0.6, { v: 0.45 });
  return grp;
}
/** Run fn(obj, time) on each obj, step seconds apart from t: stagger(list, 2, 0.12, (o, tt) => M.pop(m, o, tt)) */
export function stagger(list, t, step, fn) { list.forEach((o, i) => fn(o, t + i * step, i)); return list; }

// ── labels: crisp screen-space name cards pinned to 3D points (never blurred, never collide, stay in the safe box) ──
/**
 * A name card that follows a 3D anchor. o: { on (object to follow), at ([x,y,z] offset / world point), dy (lift above
 * the object's top), id, accent (CSS), size (px, default 5% of the width), pass (not checked) }.
 * Returns the anchor: animate it with pop / hide like any object (its scale fades and sizes the card).
 */
export function label(m, text, o = {}) {
  const a = new THREE.Object3D();
  if (o.on) {
    o.on.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o.on);
    const top = b.isEmpty() ? 0 : b.max.y;
    const local = o.on.worldToLocal(new THREE.Vector3(o.on.getWorldPosition(new THREE.Vector3()).x, top + (o.dy ?? 0.25), o.on.getWorldPosition(new THREE.Vector3()).z));
    a.position.copy(o.at ? new THREE.Vector3(...o.at) : local);
    o.on.add(a);
  } else {
    a.position.set(...(o.at ?? [0, 0, 0]));
    m.scene.add(a);
  }
  a.userData.label = { text, id: o.id ?? text, accent: o.accent ?? m.accent, size: o.size ?? Math.round(m.W * 0.05), pass: !!o.pass, stem: o.stem !== false };
  m.labels.push(a);
  return a;
}
/** Animate a label's number from `from` to `to` between t0 and t1. */
export function counter(m, lbl, t0, t1, from, to, fmt = (n) => Math.round(n).toLocaleString('en-US')) {
  const L = lbl.userData.label;
  m.each((t) => { L.text = fmt(lerp(from, to, ease.out(clamp((t - t0) / Math.max(0.05, t1 - t0))))); });
  return lbl;
}
function roundRect(x, a, b, w, h, r) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
function visibleInTree(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }
function layoutLabels(m) {
  const { W, H, camera } = m;
  const safe = { x0: 0.065 * W, x1: 0.935 * W, y0: (m.vertical ? 0.2 : 0.18) * H, y1: (m.vertical ? 0.76 : 0.86) * H };
  const placed = [];
  if (m._capBox) placed.push(m._capBox);
  const v = new THREE.Vector3();
  m._labels = [];
  for (const a of m.labels) {
    const L = a.userData.label;
    if (!a.parent || !visibleInTree(a)) continue;
    const s = new THREE.Vector3(); a.getWorldScale(s);
    const k = clamp(s.x);
    if (k < 0.02) continue;
    a.getWorldPosition(v);
    const cam = v.clone().applyMatrix4(camera.matrixWorldInverse);
    if (cam.z > -0.1) continue;
    v.project(camera);
    const px = (v.x * 0.5 + 0.5) * W, py = (-v.y * 0.5 + 0.5) * H;
    if (px < -0.05 * W || px > 1.05 * W || py < -0.05 * H || py > 1.05 * H) continue;
    const size = L.size;
    m.ov.font = `800 ${size}px "${FONT}", sans-serif`;
    const tw = m.ov.measureText(L.text).width;
    const bw = tw + size * 0.9, bh = size * 1.42;
    const lift = size * 0.9;
    const cands = [[0, -lift - bh / 2], [0, lift + bh / 2], [bw * 0.62, -lift - bh / 2], [-bw * 0.62, -lift - bh / 2], [0, -lift * 2.6 - bh / 2], [bw * 0.62, lift + bh / 2], [-bw * 0.62, lift + bh / 2]];
    let best = null;
    for (const [dx, dy] of cands) {
      let cx = px + dx, cy = py + dy;
      cx = clamp(cx, safe.x0 + bw / 2, safe.x1 - bw / 2);
      cy = clamp(cy, safe.y0 + bh / 2, safe.y1 - bh / 2);
      const box = { x0: cx - bw / 2 - 12, y0: cy - bh / 2 - 12, x1: cx + bw / 2 + 12, y1: cy + bh / 2 + 12 };
      const hit = placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0);
      if (!hit) { best = { cx, cy, box }; break; }
      if (!best) best = { cx, cy, box, hit: true };
    }
    placed.push(best.box);
    m._labels.push({ a, L, k, px, py, bw, bh, size, ...best });
  }
}
function drawLabels(m) {
  const { ov } = m;
  const dark = m.ui === 'dark';
  for (const l of m._labels) {
    const { L, k, px, py, cx, cy, bw, bh, size } = l;
    const sc = 0.75 + 0.25 * k;
    ov.save();
    ov.globalAlpha = k;
    if (L.stem) {
      const ey = cy + (py > cy ? bh / 2 : -bh / 2) * sc;
      ov.strokeStyle = dark ? 'rgba(255,255,255,0.75)' : 'rgba(29,36,51,0.6)';
      ov.lineWidth = Math.max(3, size * 0.06);
      ov.beginPath(); ov.moveTo(px, py); ov.lineTo(cx, ey); ov.stroke();
      ov.fillStyle = L.accent;
      ov.beginPath(); ov.arc(px, py, size * 0.16, 0, Math.PI * 2); ov.fill();
    }
    ov.translate(cx, cy); ov.scale(sc, sc);
    ov.shadowColor = dark ? 'rgba(0,0,0,0.5)' : 'rgba(20,30,50,0.22)';
    ov.shadowBlur = size * 0.5; ov.shadowOffsetY = size * 0.12;
    ov.fillStyle = dark ? 'rgba(14,18,30,0.9)' : '#ffffff';
    roundRect(ov, -bw / 2, -bh / 2, bw, bh, bh / 2);
    ov.fill();
    ov.shadowColor = 'transparent';
    ov.lineWidth = Math.max(3, size * 0.07);
    ov.strokeStyle = L.accent;
    ov.stroke();
    ov.font = `800 ${size}px "${FONT}", sans-serif`;
    ov.fillStyle = dark ? '#ffffff' : '#1d2433';
    ov.textAlign = 'center'; ov.textBaseline = 'middle';
    ov.fillText(L.text, 0, size * 0.04);
    ov.restore();
    l.out = k > 0.98 ? { id: L.id, text: L.text, x0: cx - bw / 2, y0: cy - bh / 2, x1: cx + bw / 2, y1: cy + bh / 2, pass: L.pass } : null;
  }
}

// ── camera: keyed shots, orbits and framing, with a constant gentle drift ──
const camNotes = () => (typeof window === 'undefined' ? { pulledBack: [], close: [] } : (window.KIT_CAMERA ??= { pulledBack: [], close: [], last: null }));
/** The camera eases to pos looking at look from t (s: { pos, look, fov, dur 1.3, ease, cut, close, whoosh }). */
export function shot(m, t, s) {
  let pos = s.pos;
  const d = [0, 1, 2].map((i) => s.pos[i] - s.look[i]);
  const dist = Math.hypot(...d);
  const notes = camNotes();
  if (s.close) notes.close.push(t);
  else if (dist > 1e-6 && dist < m.minShot) {
    pos = s.look.map((x, i) => x + (d[i] * m.minShot) / dist);
    notes.pulledBack.push({ t, dist: Math.round(dist * 100) / 100 });
  }
  m.shots.push({ t, pos, look: s.look, fov: s.fov ?? null, dur: s.cut ? 0 : (s.dur ?? 1.3), ease: s.ease ?? 'inOut' });
  m.shots.sort((a, b) => a.t - b.t);
  if (s.whoosh) m.sfx('whoosh', t, { v: 0.45 });
}
/**
 * Frame objects (or [x,y,z] points) from direction dir (subject → camera; [0.4, 0.9, 1] = the high three-quarter
 * model-maker's view) so they fill the safe area. o: { dir, pad, lift, dur, ease, cut, close, whoosh, fov }
 */
export function fit(m, t, targets, o = {}) {
  const box = new THREE.Box3();
  for (const x of [].concat(targets)) {
    if (Array.isArray(x)) box.expandByPoint(new THREE.Vector3(...x));
    else { x.updateMatrixWorld(true); box.expandByObject(x); }
  }
  const sph = box.getBoundingSphere(new THREE.Sphere());
  const fov = o.fov ?? m.camera.fov;
  const vf = (fov * Math.PI) / 180, aspect = m.W / m.H;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const half = Math.min(hf / 2, (vf * (m.vertical ? 0.56 : 0.78)) / 2);
  const dist = (sph.radius * (o.pad ?? (m.vertical ? 1.25 : 1.12))) / Math.sin(half);
  const d = new THREE.Vector3(...(o.dir ?? [0.45, 0.85, 1])).normalize();
  const look = sph.center.clone();
  look.y += (o.lift ?? 0) * sph.radius - (m.vertical ? sph.radius * 0.08 : 0);
  const pos = sph.center.clone().add(d.multiplyScalar(dist));
  shot(m, t, { pos: pos.toArray(), look: look.toArray(), dur: o.dur, ease: o.ease, cut: o.cut, whoosh: o.whoosh, close: o.close, fov: o.fov });
  return { pos: pos.toArray(), look: look.toArray(), dist };
}
/** Circle a centre between t0 and t1 (degrees around y; radius and height may be [from, to]). */
export function orbit(m, t0, t1, center, radius, height, startDeg, endDeg, o = {}) {
  m.orbits.push({ t0, t1, center, radius, height, startDeg, endDeg, fov: o.fov ?? null, ease: o.ease ?? 'inOut' });
  m.orbits.sort((a, b) => a.t0 - b.t0);
}
function camAt(m, t) {
  const ob = [...m.orbits].reverse().find((x) => t >= x.t0 && t <= x.t1);
  if (ob) {
    const u = (ease[ob.ease] ?? ease.inOut)(clamp((t - ob.t0) / Math.max(0.05, ob.t1 - ob.t0)));
    const rad = (lerp(ob.startDeg, ob.endDeg, u) * Math.PI) / 180;
    const r = Array.isArray(ob.radius) ? lerp(ob.radius[0], ob.radius[1], u) : ob.radius;
    const h = Array.isArray(ob.height) ? lerp(ob.height[0], ob.height[1], u) : ob.height;
    const [cx, cy, cz] = ob.center;
    return { pos: [cx + Math.sin(rad) * r, cy + h, cz + Math.cos(rad) * r], look: [cx, cy, cz], fov: ob.fov ?? m.camera.fov };
  }
  const S = m.shots;
  if (!S.length) return { pos: [9, 9, 12], look: [0, 0.8, 0], fov: m.camera.fov };
  let cur = { pos: S[0].pos, look: S[0].look, fov: S[0].fov ?? m.camera.fov };
  for (let i = 1; i < S.length; i++) {
    const s = S[i];
    if (t < s.t) break;
    const u = s.dur ? (ease[s.ease] ?? ease.inOut)(clamp((t - s.t) / s.dur)) : 1;
    cur = { pos: cur.pos.map((x, j) => lerp(x, s.pos[j], u)), look: cur.look.map((x, j) => lerp(x, s.look[j], u)), fov: lerp(cur.fov, s.fov ?? cur.fov, u) };
  }
  return cur;
}

// ── captions: the spoken key words at the top, word by word ──
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9%²°]/g, '');
const CAPTION_SKIP = new Set(['a', 'an', 'the', 'per', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'is', 'it', 'by', 'vs', 'with', 'your', 'you', 'its']);
/**
 * cues: [{ t, text, hi: ['word'], until }] — 1-4 words per beat from the line. Words appear at their spoken time when
 * words (voices/words.json) and VO (line id → start) are given. o: { plate: true | CSS colour }
 */
export function captions(m, cues, words = null, VO = null, o = {}) {
  if (o.plate) m.capPlate = o.plate === true ? (m.ui === 'dark' ? 'rgba(10,14,24,0.85)' : '#ffffff') : o.plate;
  const spoken = [];
  if (words && VO) for (const [id, list] of Object.entries(words)) for (const [w, s] of list) if (VO[id] != null) spoken.push({ w: norm(w), t: VO[id] + Math.max(0, s) });
  cues.forEach((c, i) => {
    const next = cues[i + 1]?.t ?? c.t + 3.2;
    const end = Math.min(c.until ?? next, c.t + 3.2, next);
    const ws = c.text.split(/\s+/);
    let tt = c.t;
    const times = ws.map((w) => { const hit = spoken.find((s) => s.w === norm(w) && s.t >= tt - 0.05 && s.t < tt + 1.5); tt = hit ? hit.t : tt + 0.12; return tt; });
    if (spoken.length && typeof window !== 'undefined') {
      const near = spoken.filter((s) => s.t >= c.t - 1.2 && s.t <= c.t + 4).sort((a, b) => a.t - b.t);
      const said = new Set(near.map((s) => s.w));
      near.forEach((s, j) => near[j + 1] && said.add(s.w + near[j + 1].w));
      const stem = (a, b) => { let k = 0; while (k < a.length && a[k] === b[k]) k++; return k >= 4 && k >= Math.min(a.length, b.length) - 2; };
      const checked = ws.map(norm).filter((n) => n && !/^[0-9%²°]+$/.test(n) && !CAPTION_SKIP.has(n));
      const missed = checked.filter((n) => !said.has(n) && ![...said].some((w) => stem(n, w)));
      if (missed.length) (window.KIT_CAPTIONS ??= { misses: [] }).misses.push({ t: c.t, text: c.text, words: missed, of: checked.length });
    }
    m.caps.push({ t: c.t, end, words: ws, times, hi: (c.hi ?? c.accent ?? c.red ?? []).map(norm), color: c.color ?? m.accent });
    // No sound per caption: a click on every line became 22-44 clicks a minute. Effects belong to
    // motivated events (something lands, a reveal, a cut), and publish() rate-limits those.
  });
}
function drawCaption(m, t) {
  const c = m.caps.find((x) => t >= x.t && t < x.end);
  if (!c || (m.end && t >= m.end.t)) return null;
  const { ov, W, H } = m;
  const dark = m.ui === 'dark';
  const size = Math.round(W * (c.words.join(' ').length > 18 ? 0.064 : 0.078));
  ov.font = `800 ${size}px "${FONT}", sans-serif`;
  ov.textBaseline = 'alphabetic';
  const space = size * 0.28, widths = c.words.map((w) => ov.measureText(w).width);
  const total = widths.reduce((a, b) => a + b, 0) + space * (c.words.length - 1);
  const y = Math.round(H * (m.vertical ? 0.145 : 0.13));
  let x = (W - total) / 2;
  const fade = clamp((c.end - t) / 0.18);
  const pad = size * 0.32;
  if (m.capPlate) {
    const shown = c.times.filter((tt) => t >= tt).length;
    if (shown) {
      const grow = clamp((t - c.times[shown - 1]) / 0.16);
      const w = widths.slice(0, shown - 1).reduce((a, b) => a + b, 0) + space * (shown - 1) + widths[shown - 1] * (0.35 + 0.65 * grow);
      ov.save(); ov.globalAlpha = clamp((t - c.times[0]) / 0.1) * fade * 0.95; ov.fillStyle = m.capPlate;
      roundRect(ov, x - pad, y - size * 1.02, w + pad * 2, size * 1.38, size * 0.24); ov.fill(); ov.restore();
    }
  }
  c.words.forEach((w, i) => {
    const a = t - c.times[i];
    if (a < 0) { x += widths[i] + space; return; }
    const sc = 0.7 + 0.3 * ease.back(clamp(a / 0.22));
    const hit = c.hi.includes(norm(w));
    ov.save();
    ov.globalAlpha = clamp(a / 0.1) * fade;
    ov.translate(x + widths[i] / 2, y); ov.scale(sc, sc);
    ov.lineJoin = 'round'; ov.lineWidth = size * 0.17;
    ov.strokeStyle = dark ? 'rgba(6,8,14,0.92)' : 'rgba(255,255,255,0.95)';
    ov.shadowColor = dark ? 'rgba(0,0,0,0.6)' : 'rgba(20,30,50,0.18)'; ov.shadowBlur = size * 0.25;
    ov.strokeText(w, -widths[i] / 2, 0);
    ov.shadowColor = 'transparent';
    ov.fillStyle = hit ? c.color : dark ? '#ffffff' : '#1d2433';
    ov.fillText(w, -widths[i] / 2, 0);
    ov.restore();
    x += widths[i] + space;
  });
  const mm = m.capPlate ? pad : 4;
  return { id: `cap@${c.t}`, text: c.words.join(' '), x0: (W - total) / 2 - mm, y0: y - size * (m.capPlate ? 1.02 : 1), x1: (W + total) / 2 + mm, y1: y + size * (m.capPlate ? 0.36 : 0.3) };
}
/** The closing card from t: the frame softens and `text` holds with the handle. */
export function endCard(m, t, text = 'follow for more') { m.end = { t, text }; m.sfx('ding', t, { v: 0.45 }); }

// ── per frame ──
const _look = new THREE.Vector3();
function renderAt(m, t) {
  m._t = t;
  for (const [obj, props] of m.tracks) {
    for (const [prop, tr] of Object.entries(props)) {
      const v = evalTrack(tr, t);
      if (prop === 'scale') { obj.scale.set(...v); obj.visible = v[0] > 2e-3 && v[1] > 2e-3; }
      else if (prop === 'rotation') obj.rotation.set(...v);
      else obj[prop].set(...v);
    }
  }
  for (const fn of m.fns) fn(t);

  const c = camAt(m, t), d = m.drift, cam = m.camera;
  cam.position.set(c.pos[0] + Math.sin(t * 0.37) * 0.22 * d, c.pos[1] + Math.sin(t * 0.53 + 1) * 0.12 * d, c.pos[2] + Math.cos(t * 0.31) * 0.2 * d);
  if (c.fov !== cam.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(c.look[0], c.look[1], c.look[2]);
  cam.updateMatrixWorld();
  m.scene.updateMatrixWorld();
  _look.set(...c.look);
  const dist = cam.position.distanceTo(_look);
  if (typeof window !== 'undefined' && window.KIT_CAMERA) window.KIT_CAMERA.last = { t, dist };

  // The sun's shadow box follows what the camera looks at, sized to the shot: crisp soft shadows everywhere.
  const S = clamp(dist * 0.85, 5, 45);
  m.sun.target.position.copy(_look);
  m.sun.position.copy(_look).addScaledVector(m.sunDir, 40);
  const sc = m.sun.shadow.camera;
  sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = 100;
  sc.updateProjectionMatrix();
  m.sun.target.updateMatrixWorld();

  // The lens focuses on what the camera looks at: things nearer and farther soften (the miniature feel).
  if (m.post) {
    const scale = m.W / 1080;
    m.post.dof.focus = dist;
    m.post.dof.aper = m.blur * scale * dist;
    m.post.dof.maxCoc = m.blur * scale * 1.3;
    m.post.composer.render();
  } else {
    m.renderer.render(m.scene, cam);
  }

  const { ov, W, H } = m;
  ov.clearRect(0, 0, W, H);
  m._cap = drawCaption(m, t);
  m._capBox = m._cap ? { x0: m._cap.x0 - 12, y0: m._cap.y0 - 12, x1: m._cap.x1 + 12, y1: m._cap.y1 + 12 } : null;
  const ending = m.end && t >= m.end.t;
  m._labels = [];
  if (!ending) { layoutLabels(m); drawLabels(m); }

  if (m.handle) {
    ov.font = `800 ${Math.round(W * 0.018)}px "${FONT}", sans-serif`;
    ov.fillStyle = m.ui === 'dark' ? 'rgba(255,255,255,0.6)' : 'rgba(29,36,51,0.55)';
    ov.textAlign = 'right'; ov.fillText(m.handle, W * 0.93, H * 0.64); ov.textAlign = 'left';
  }
  if (ending) {
    const a = clamp((t - m.end.t) / 0.5);
    ov.fillStyle = m.ui === 'dark' ? `rgba(8,10,18,${0.6 * a})` : `rgba(255,255,255,${0.55 * a})`;
    ov.fillRect(0, 0, W, H);
    ov.globalAlpha = a;
    ov.font = `800 ${Math.round(W * 0.07)}px "${FONT}", sans-serif`;
    ov.textAlign = 'center';
    ov.fillStyle = m.ui === 'dark' ? '#ffffff' : '#1d2433';
    ov.fillText(m.end.text, W / 2, H * 0.42);
    if (m.handle) { ov.font = `800 ${Math.round(W * 0.04)}px "${FONT}", sans-serif`; ov.fillStyle = m.accent; ov.fillText(m.handle, W / 2, H * 0.49); }
    ov.textAlign = 'left'; ov.globalAlpha = 1;
  }
}

function textsAt(m) {
  const out = [];
  if (m._cap) out.push(m._cap);
  for (const l of m._labels ?? []) if (l.out) out.push(l.out);
  if (m.end && m._t >= m.end.t) out.push({ id: 'end', text: m.end.text, x0: m.W * 0.2, y0: m.H * 0.36, x1: m.W * 0.8, y1: m.H * 0.44, pass: true });
  return out;
}

// ── voice timing ──
/** Start time of every voice line from lines.json and voices/dur.json (gap seconds of air; extra[id] adds a pause). */
export async function voTimes(o = {}) {
  const lines = await (await fetch(o.lines ?? 'lines.json')).json();
  let dur = {};
  try { dur = await (await fetch(o.dur ?? 'voices/dur.json')).json(); } catch { /* not recorded yet: estimate */ }
  let t = o.start ?? 0.3;
  const VO = {};
  for (const l of lines) {
    t += o.extra?.[l.id] ?? 0;
    VO[l.id] = +t.toFixed(3);
    t += (dur[l.id] ?? l.text.split(/\s+/).length / 3.2) + (o.gap ?? 0.35);
  }
  return { VO, end: t, dur };
}
/** Per-word timings (voices/words.json from asr_check.py), or null before the speech check has run. */
export async function loadWords(url = 'voices/words.json') { try { return await (await fetch(url)).json(); } catch { return null; } }

/** Sound-effect priority when two land too close together: the stronger, more motivated one wins. */
const SFX_RANK = { ding: 5, thump: 4, whoosh: 3, pop: 2 };
/** Minimum seconds between two sound effects, so a busy scene never turns into a rattle. */
export const SFX_MIN_GAP = 1.2;
/**
 * Keeps at most one effect per SFX_MIN_GAP window: higher-ranked effects first (then earlier ones),
 * dropping any that land within the gap of one already kept. A stagger of 8 pops becomes one pop.
 */
function thinSfx(ev, gap = SFX_MIN_GAP) {
  const kept = [];
  [...ev]
    .sort((a, b) => (SFX_RANK[b.type] ?? 1) - (SFX_RANK[a.type] ?? 1) || a.t - b.t)
    .forEach((e) => { if (!kept.some((k) => Math.abs(k.t - e.t) < gap)) kept.push(e); });
  return kept;
}

/** Expose the page contract in one call: publish(m, DUR, VO) sets window.render, DUR, EV, TEXTS and READY. */
export function publish(m, dur, VO = {}, firstT = 2) {
  window.render = (t) => m.render(t);
  window.DUR = dur;
  window.EV = [...thinSfx(m.ev), ...Object.entries(VO).map(([id, t]) => ({ type: 'vo', id, t }))].sort((a, b) => a.t - b.t);
  window.TEXTS = () => m.texts();
  m.render(parseFloat(new URLSearchParams(location.search).get('t') ?? String(firstT)));
  window.READY = true;
}
void at;
