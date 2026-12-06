// motion3d.js — Dark 3D Motion Graphics kit (three.js r170, ES module).
// Pitch-black studio void, obsidian metallic/glass 3D modules, glowing neon edges, 3D data arcs & networks,
// volumetric charts, ambient depth particles, and continuous 3D camera flow. Pure deterministic render(t).
import * as THREE from 'three';
export { THREE };

export const PAL = {
  void: 0x03050a,
  obsidian: 0x0c111d,
  slate: 0x161f33,
  steel: 0x24324d,
  grid: 0x132038,
  cyan: 0x38bdf8,
  indigo: 0x818cf8,
  violet: 0xa78bfa,
  emerald: 0x10b981,
  lime: 0xa3e635,
  amber: 0xf59e0b,
  red: 0xef4444,
  rose: 0xf43f5e,
  white: 0xf8fafc,
};

export const CSS = {
  bg: '#03050a',
  panel: 'rgba(11, 16, 29, 0.9)',
  border: 'rgba(56, 189, 248, 0.45)',
  white: '#f8fafc',
  cyan: '#38bdf8',
  emerald: '#10b981',
  amber: '#f59e0b',
  red: '#ef4444',
  violet: '#a78bfa',
};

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

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0), (s >>> 8) / 16777216);
}
export const ease = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  smooth: (k) => k * k * (3 - 2 * k),
};

const FONT = 'Inter Tight';
const MONO = 'JetBrains Mono';
(() => {
  const f1 = new URL('./fonts/inter-tight-latin-800-normal.woff2', import.meta.url).href;
  const f2 = new URL('./fonts/jetbrains-mono-latin-500-normal.woff2', import.meta.url).href;
  const css = document.createElement('style');
  css.textContent = [
    `@font-face{font-family:"${FONT}";font-weight:800;font-display:block;src:url(${f1}) format("woff2")}`,
    `@font-face{font-family:"${MONO}";font-weight:500;font-display:block;src:url(${f2}) format("woff2")}`,
  ].join('\n');
  document.head.appendChild(css);
})();

const geoCache = new Map();
const g = (k, make) => (geoCache.has(k) ? geoCache.get(k) : (geoCache.set(k, make()), geoCache.get(k)));

let glowTex = null;
function getGlowTex() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/**
 * Initialize the pitch-black 3D motion-graphics studio: WebGL renderer, black fog void, rim lights,
 * optional floor grid, ambient 3D depth particles, and 2D caption/HUD overlay.
 */
export async function stage(opts = {}) {
  const W = innerWidth || 1080;
  const H = innerHeight || 1920;
  const host = document.getElementById('stage') || document.body;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.2;
  renderer.domElement.style.cssText = 'position:absolute;left:0;top:0';
  host.appendChild(renderer.domElement);

  const ovEl = document.getElementById('ov') || Object.assign(document.createElement('canvas'), { id: 'ov' });
  ovEl.width = W;
  ovEl.height = H;
  ovEl.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  if (!ovEl.parentNode) host.appendChild(ovEl);
  const ov = ovEl.getContext('2d');

  const bg = opts.bg ?? PAL.void;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, opts.fog ?? 0.022);
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 38, W / H, 0.1, 300);

  // Dark studio lighting: subtle ambient fill + sharp cyan/violet rim lights + crisp white top key.
  scene.add(new THREE.HemisphereLight(0x94a3b8, 0x020617, 0.65));
  const key = new THREE.DirectionalLight(0xf8fafc, 2.1);
  key.position.set(8, 16, 12);
  scene.add(key);

  const rimA = new THREE.DirectionalLight(opts.rimA ?? PAL.cyan, 1.9);
  rimA.position.set(-14, 9, -10);
  scene.add(rimA);

  const rimB = new THREE.DirectionalLight(opts.rimB ?? PAL.indigo, 1.5);
  rimB.position.set(12, -4, -14);
  scene.add(rimB);

  try {
    await Promise.all([
      document.fonts.load(`800 64px "${FONT}"`),
      document.fonts.load(`500 32px "${MONO}"`),
    ]);
  } catch { /* fallback */ }

  const m = {
    THREE,
    W,
    H,
    scene,
    camera,
    renderer,
    ov,
    vertical: H > W,
    tracks: [],
    fns: [],
    shots: [],
    orbits: [],
    caps: [],
    labels: [],
    owned: [],
    ev: [],
    handle: opts.handle ?? null,
    accent: opts.accent ?? CSS.cyan,
    end: null,
    drift: opts.drift ?? 1,
    each(fn) { m.fns.push(fn); },
    sfx(type, t, o = {}) { addSfx(m.ev, { type, t: +t.toFixed(3), ...o }); },
    render(t) { renderAt(m, t); },
    texts() { return textsAt(m); },
  };

  if (opts.grid !== false) voidGrid(m, opts.gridOpts);
  if (opts.particles !== false) dustMotes(m, opts.particleCount ?? 140, opts.particleColor ?? PAL.cyan);
  return m;
}

// ── Materials & glow ──
export function obsidian(color = PAL.obsidian, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.72,
    roughness: opts.roughness ?? 0.24,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: (opts.opacity ?? 1) < 1,
    opacity: opts.opacity ?? 1,
  });
}

export function glass(color = PAL.slate, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.25,
    roughness: 0.14,
    emissive: opts.emissive ?? 0x06101f,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: opts.opacity ?? 0.68,
    depthWrite: false,
  });
}

export function neon(color = PAL.cyan, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: (opts.opacity ?? 1) < 1,
    opacity: opts.opacity ?? 1,
  });
}

export function edgeOutline(mesh, color = PAL.cyan, opacity = 0.75) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 25);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  );
  mesh.add(line);
  return line;
}

export function glowSprite(color = PAL.cyan, size = 1.6, opacity = 0.55) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTex(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size, size, 1);
  return sp;
}

// ── Stage environment: dark reflective grid & 3D parallax motes ──
export function voidGrid(m, o = {}) {
  const size = o.size ?? 80;
  const divs = o.divs ?? 40;
  const gr = new THREE.Group();
  const grid = new THREE.GridHelper(size, divs, o.centerColor ?? 0x1e3a5f, o.lineColor ?? PAL.grid);
  grid.position.y = o.y ?? 0;
  grid.material.transparent = true;
  grid.material.opacity = o.opacity ?? 0.35;
  gr.add(grid);

  // Concentric thin radar rings on the void floor for immediate 3D scale & depth cues.
  for (const r of [4.5, 9, 14.5]) {
    const ringGeo = new THREE.RingGeometry(r - 0.025, r + 0.025, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const rm = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: PAL.cyan, transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
    rm.position.y = (o.y ?? 0) + 0.01;
    gr.add(rm);
  }
  m.scene.add(gr);
  return gr;
}

export function dustMotes(m, count = 140, color = PAL.cyan) {
  const rand = rng(4242);
  const pos = new Float32Array(count * 3);
  const base = [];
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * 32;
    const y = rand() * 18 + 0.4;
    const z = (rand() - 0.5) * 32;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    base.push([x, y, z, 0.3 + rand() * 0.7, rand() * Math.PI * 2]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: 0.16,
    map: getGlowTex(),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pts = new THREE.Points(geom, mat);
  m.scene.add(pts);
  m.each((t) => {
    const arr = geom.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const [bx, by, bz, sp, ph] = base[i];
      arr[i * 3] = bx + Math.sin(t * 0.4 * sp + ph) * 0.35;
      arr[i * 3 + 1] = by + Math.cos(t * 0.32 * sp + ph) * 0.25;
      arr[i * 3 + 2] = bz + Math.sin(t * 0.28 * sp + ph * 1.3) * 0.35;
    }
    geom.attributes.position.needsUpdate = true;
  });
  return pts;
}

// ── Primitives & placement ──
export function group(...kids) {
  const gr = new THREE.Group();
  for (const c of kids.flat()) if (c) gr.add(c);
  return gr;
}
export function place(obj, at, rot, s) {
  obj.position.set(...at);
  if (rot) obj.rotation.set(...rot);
  if (s != null) obj.scale.setScalar(s);
  return obj;
}
export function put(m, obj, at = [0, 0, 0], rot, s) {
  place(obj, at, rot, s);
  m.scene.add(obj);
  return obj;
}

export function box(w, h, d, color = PAL.obsidian, o = {}) {
  const geom = g(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0));
  const mesh = new THREE.Mesh(geom, o.mat ?? obsidian(color, o));
  if (o.edge !== false) edgeOutline(mesh, o.edgeColor ?? PAL.cyan, o.edgeOpacity ?? 0.55);
  if (o.at) mesh.position.set(...o.at);
  if (o.rot) mesh.rotation.set(...o.rot);
  return mesh;
}

export function cyl(r, h, color = PAL.obsidian, o = {}) {
  const seg = o.seg ?? 28;
  const rt = o.rt ?? r;
  const geom = g(`c${r},${rt},${h},${seg}`, () => new THREE.CylinderGeometry(rt, r, h, seg).translate(0, h / 2, 0));
  const mesh = new THREE.Mesh(geom, o.mat ?? obsidian(color, o));
  if (o.edge) edgeOutline(mesh, o.edgeColor ?? PAL.cyan, o.edgeOpacity ?? 0.4);
  if (o.at) mesh.position.set(...o.at);
  if (o.rot) mesh.rotation.set(...o.rot);
  return mesh;
}

export function sphere(r, color = PAL.cyan, o = {}) {
  const geom = g(`s${r},${o.seg ?? 24}`, () => new THREE.SphereGeometry(r, o.seg ?? 24, Math.round((o.seg ?? 24) * 0.7)));
  const mesh = new THREE.Mesh(geom, o.mat ?? (o.glow ? neon(color, o) : obsidian(color, o)));
  if (o.at) mesh.position.set(...o.at);
  return mesh;
}

export function torus(r, tube, color = PAL.cyan, o = {}) {
  const geom = g(`t${r},${tube}`, () => new THREE.TorusGeometry(r, tube, 12, 48).rotateX(Math.PI / 2));
  const mesh = new THREE.Mesh(geom, o.mat ?? neon(color, o));
  if (o.at) mesh.position.set(...o.at);
  if (o.rot) mesh.rotation.set(...o.rot);
  return mesh;
}

// ── High-level 3D Motion Graphics Modules ──

/** Sleek dark-glass / obsidian 3D module slab (server, DB, card, hardware layer) with neon front bar, edge rim & status LED. */
export function slab(w = 3.2, h = 0.55, d = 2.2, o = {}) {
  const accent = o.accent ?? PAL.cyan;
  const body = box(w, h, d, o.color ?? PAL.obsidian, { edgeColor: accent, edgeOpacity: 0.85 });
  const frontBar = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.72, 0.06, 0.06),
    neon(accent, { opacity: 0.95 }),
  );
  frontBar.position.set(-w * 0.08, h * 0.5, d * 0.5 + 0.02);
  const topSlot = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.56, 0.025, d * 0.42),
    obsidian(0x111a2e, { emissive: accent, emissiveIntensity: 0.16 }),
  );
  topSlot.position.set(0, h + 0.012, 0);
  edgeOutline(topSlot, accent, 0.55);
  const led = sphere(0.08, accent, { glow: true, at: [w * 0.36, h * 0.5, d * 0.5 + 0.03] });
  const halo = glowSprite(accent, 0.75, 0.8);
  halo.position.copy(led.position);
  const gr = group(body, frontBar, topSlot, led, halo);
  gr.userData.trim = frontBar;
  gr.userData.topSlot = topSlot;
  gr.userData.led = led;
  gr.userData.halo = halo;
  return gr;
}

/** Glowing 3D network/hub node with orbital ring and additive halo. */
export function node(r = 0.28, color = PAL.cyan, o = {}) {
  const core = sphere(r, color, { glow: true });
  const halo = glowSprite(color, r * 6.5, o.haloOpacity ?? 0.6);
  const ring = torus(r * 1.85, r * 0.11, color, { opacity: 0.7 });
  const gr = group(core, halo, ring);
  gr.userData.core = core;
  gr.userData.halo = halo;
  gr.userData.ring = ring;
  return gr;
}

/** Smooth 3D parabolic Bezier arc between two 3D points, returning { mesh, curve, setColor }. */
export function arc(m, a, b, o = {}) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const mid = A.clone().lerp(B, 0.5);
  const dist = A.distanceTo(B);
  mid.y += o.height ?? Math.max(0.8, dist * 0.38);
  const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
  const geom = new THREE.TubeGeometry(curve, o.segments ?? 32, o.radius ?? 0.045, 8, false);
  const mat = new THREE.MeshBasicMaterial({ color: o.color ?? PAL.cyan, transparent: true, opacity: o.opacity ?? 0.85 });
  const mesh = new THREE.Mesh(geom, mat);
  m.scene.add(mesh);
  return {
    mesh,
    curve,
    mat,
    setColor(c) { mat.color.setHex(c); },
  };
}

/** Animated glowing 3D pulse orb travelling along a curve between t0 and t1. */
export function flowPacket(m, curve, t0, t1, o = {}) {
  const color = o.color ?? PAL.cyan;
  const r = o.size ?? 0.14;
  const orb = group(sphere(r, color, { glow: true }), glowSprite(color, r * 6.5, 0.85));
  orb.visible = false;
  m.scene.add(orb);
  const loop = o.loop ?? false;
  m.each((t) => {
    if (t < t0 || (!loop && t > t1)) { orb.visible = false; return; }
    const dur = Math.max(0.1, t1 - t0);
    const u = loop ? ((t - t0) % dur) / dur : clamp((t - t0) / dur);
    orb.visible = true;
    orb.position.copy(curve.getPointAt(u));
  });
  return orb;
}

/** Expanding 3D radar/shockwave ring on the XZ plane at pos, starting at t0. */
export function pulseRing(m, pos, t0, dur = 1.4, o = {}) {
  const color = o.color ?? PAL.red;
  const maxR = o.maxR ?? 5.5;
  const ring = torus(1, o.tube ?? 0.045, color, { opacity: 0.9 });
  ring.position.set(...pos);
  ring.visible = false;
  m.scene.add(ring);
  m.each((t) => {
    if (t < t0 || t > t0 + dur) { ring.visible = false; return; }
    const u = clamp((t - t0) / dur);
    const s = lerp(0.15, maxR, ease.out(u));
    ring.visible = true;
    ring.scale.set(s, 1, s);
    ring.material.opacity = (1 - u) * 0.9;
  });
  return ring;
}

/** 3D Dark Globe with latitude/longitude wireframe rings and surface glow. */
export function globe(radius = 2.6, o = {}) {
  const accent = o.accent ?? PAL.cyan;
  const gr = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 36, 24),
    obsidian(o.color ?? 0x070d1a, { metalness: 0.45, roughness: 0.35 }),
  );
  gr.add(core);
  // Latitude/longitude glowing rings
  for (const lat of [-0.9, -0.45, 0, 0.45, 0.9]) {
    const rr = Math.cos(lat) * (radius + 0.02);
    const yy = Math.sin(lat) * (radius + 0.02);
    const rg = torus(rr, 0.016, accent, { opacity: lat === 0 ? 0.55 : 0.25 });
    rg.position.y = yy;
    gr.add(rg);
  }
  for (let i = 0; i < 6; i++) {
    const lon = torus(radius + 0.02, 0.015, accent, { opacity: 0.22 });
    lon.rotation.set(Math.PI / 2, 0, (i / 6) * Math.PI);
    gr.add(lon);
  }
  gr.add(glowSprite(accent, radius * 3.4, 0.2));
  return gr;
}

/** 3D Volumetric Bar Chart on an obsidian plinth: smoked dark-glass pillars with neon edges, glowing core & luminous cap. */
export function bars3D(m, items, o = {}) {
  const accent = o.accent ?? PAL.cyan;
  const gap = o.gap ?? 1.2;
  const bw = o.barWidth ?? 0.68;
  const maxH = o.maxHeight ?? 3.8;
  const maxVal = Math.max(...items.map((it) => it.value), 1);
  const plinthW = items.length * gap + 1.2;
  const plinth = box(plinthW, 0.26, 2.2, PAL.obsidian, { edgeColor: accent, edgeOpacity: 0.65 });
  const bars = [];
  const gr = group(plinth);
  items.forEach((it, i) => {
    const x = (i - (items.length - 1) / 2) * gap;
    const h = Math.max(0.35, (it.value / maxVal) * maxH);
    const col = it.color ?? accent;
    const shell = box(bw, h, bw, 0x0a101d, {
      mat: obsidian(0x0b1222, { metalness: 0.6, roughness: 0.18, emissive: col, emissiveIntensity: 0.14 }),
      edgeColor: col,
      edgeOpacity: 0.95,
      at: [x, 0.26, 0],
    });
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.34, h * 0.92, bw * 0.34).translate(0, h * 0.46, 0),
      neon(col, { opacity: 0.85 }),
    );
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 1.06, 0.08, bw * 1.06),
      neon(col, { opacity: 0.98 }),
    );
    cap.position.set(0, h + 0.04, 0);
    const halo = glowSprite(col, 1.4, 0.55);
    halo.position.set(0, h + 0.08, 0);
    shell.add(core, cap, halo);
    gr.add(shell);
    bars.push(shell);
  });
  gr.userData.bars = bars;
  return gr;
}

// ── Crisp Dark-Glass 3D Callout Labels (auto-facing + safe-zone fade + TEXTS contract) ──
function roundRect(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}

export function label(m, text, o = {}) {
  const h = o.h ?? 0.42;
  const px = 88;
  const pad = o.pad ?? 0.42;
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const fontFace = o.mono ? `500 ${px}px "${MONO}", monospace` : `800 ${px}px "${FONT}", sans-serif`;
  x.font = fontFace;
  const ref = o.fit && o.fit.length > text.length ? o.fit : text;
  const tw = Math.ceil(x.measureText(ref).width) + px * pad * 2;
  c.width = tw;
  c.height = Math.ceil(px * (1.28 + pad * 2));

  // Dark translucent pill with glowing accent stroke
  const bg = o.bg ?? CSS.panel;
  x.fillStyle = bg;
  roundRect(x, 3, 3, c.width - 6, c.height - 6, px * 0.22);
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = o.border ?? CSS.border;
  x.stroke();

  x.font = fontFace;
  x.fillStyle = o.color ?? CSS.white;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + px * 0.03);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const ww = (c.width / c.height) * h * (1.28 + pad * 2);
  const hh = h * (1.28 + pad * 2);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, hh),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.renderOrder = o.onTop === false ? 2 : 12;
  if (o.onTop !== false) mesh.material.depthTest = false;
  mesh.userData = {
    text,
    id: o.id ?? text,
    size: [ww, hh],
    face: o.face !== false,
    minPx: o.minPx ?? 48,
    pass: !!o.pass,
    fontFace,
    px,
    pad,
    bg,
    border: o.border ?? CSS.border,
    color: o.color ?? CSS.white,
    canvas: c,
    tex,
  };
  m.labels.push(mesh);
  return mesh;
}

// ── Timeline tracks & actions ──
function track(m, obj, prop, t0, t1, from, to, easeName = 'out') {
  m.tracks.push({ obj, prop, t0, t1, from, to, ease: ease[easeName] ?? ease.out });
}
function valueAt(tr, t) {
  const u = tr.t1 <= tr.t0 ? (t >= tr.t0 ? 1 : 0) : clamp((t - tr.t0) / (tr.t1 - tr.t0));
  const k = tr.ease(u);
  return Array.isArray(tr.from) ? tr.from.map((a, i) => lerp(a, tr.to[i], k)) : lerp(tr.from, tr.to, k);
}

export function pop(m, obj, t, dur = 0.4, s = 1) {
  obj.scale.setScalar(0.001);
  track(m, obj, 'scale', t, t + dur, [0.001, 0.001, 0.001], [s, s, s], 'back');
  m.sfx('pop', t, { v: 0.45 });
}
export function hide(m, obj, t, dur = 0.25) {
  const s = obj.scale.x || 1;
  track(m, obj, 'scale', t, t + dur, [s, s, s], [0.001, 0.001, 0.001], 'in');
}
export function grow(m, obj, t, dur = 0.5, s = 1) {
  const sx = obj.scale.x || s;
  const sz = obj.scale.z || s;
  obj.scale.set(sx, 0.001, sz);
  track(m, obj, 'scale', t, t + dur, [sx, 0.001, sz], [sx, s, sz], 'back');
  m.sfx('whoosh', t, { v: 0.25 });
}
export function move(m, obj, to, t, dur = 0.7, easeName = 'inOut') {
  track(m, obj, 'position', t, t + dur, obj.position.toArray(), to, easeName);
}
export function turn(m, obj, to, t, dur = 0.7, easeName = 'inOut') {
  track(m, obj, 'rotation', t, t + dur, [obj.rotation.x, obj.rotation.y, obj.rotation.z], to, easeName);
}
export function spin(m, obj, speed = 0.5, axis = 'y') {
  m.each((t) => { obj.rotation[axis] = t * speed; });
}
export function bob(m, obj, amp = 0.14, freq = 1.4, phase = 0) {
  const y0 = obj.position.y;
  m.each((t) => { obj.position.y = y0 + Math.sin(t * freq + phase) * amp; });
}
export function explode(m, gr, t, dist = 1.1, o = {}) {
  const dur = o.dur ?? 0.8;
  gr.children.forEach((c, i) => {
    const p = c.position.toArray();
    const step = (i - (gr.children.length - 1) / 2) * dist;
    track(m, c, 'position', t, t + dur, p, [p[0], p[1] + step, p[2]], 'back');
  });
  m.sfx('whoosh', t, { v: 0.5 });
}
export function counter(m, lbl, t0, t1, from, to, fmt = (n) => `${Math.round(n)}`) {
  m.each((t) => {
    const u = clamp((t - t0) / Math.max(0.05, t1 - t0));
    const txt = fmt(lerp(from, to, ease.out(u)));
    if (lbl.userData.text === txt) return;
    lbl.userData.text = txt;
    const { canvas: c, px, bg, border, color, fontFace, tex } = lbl.userData;
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = bg;
    roundRect(x, 3, 3, c.width - 6, c.height - 6, px * 0.22);
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = border;
    x.stroke();
    x.font = fontFace;
    x.fillStyle = color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(txt, c.width / 2, c.height / 2 + px * 0.03);
    tex.needsUpdate = true;
  });
}

// ── Continuous 3D Camera Flow (shots, orbits, auto-fit, and perpetual parallax drift) ──
export function shot(m, t, s) {
  m.shots.push({ t, pos: s.pos, look: s.look, fov: s.fov ?? null, dur: s.cut ? 0 : (s.dur ?? 1.4), ease: s.ease ?? 'inOut' });
  m.shots.sort((a, b) => a.t - b.t);
  if (s.whoosh) m.sfx('whoosh', t, { v: 0.45 });
}

export function orbit(m, t0, t1, center, radius, height, startDeg, endDeg, o = {}) {
  m.orbits.push({ t0, t1, center, radius, height, startDeg, endDeg, fov: o.fov ?? null });
  m.orbits.sort((a, b) => a.t0 - b.t0);
}

export function fit(m, t, targets, o = {}) {
  const b = new THREE.Box3();
  for (const x of [].concat(targets)) {
    if (Array.isArray(x)) b.expandByPoint(new THREE.Vector3(...x));
    else { x.updateMatrixWorld(true); b.expandByObject(x); }
  }
  const sph = b.getBoundingSphere(new THREE.Sphere());
  const vf = (m.camera.fov * Math.PI) / 180;
  const aspect = m.W / m.H;
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const usableV = m.vertical ? 0.6 : 0.78;
  const half = Math.min(hf / 2, (vf * usableV) / 2);
  const dist = Math.max(4.5, (sph.radius * (o.pad ?? (m.vertical ? 1.35 : 1.15))) / Math.sin(half));
  const d = new THREE.Vector3(...(o.dir ?? [0.45, 0.75, 1.15])).normalize();
  const look = sph.center.clone();
  look.y += (o.lift ?? 0) * sph.radius - (m.vertical ? sph.radius * 0.1 : 0);
  const pos = sph.center.clone().add(d.multiplyScalar(dist));
  shot(m, t, { pos: pos.toArray(), look: look.toArray(), dur: o.dur, ease: o.ease, cut: o.cut, whoosh: o.whoosh, fov: o.fov });
  return { pos: pos.toArray(), look: look.toArray(), dist };
}

function camAt(m, t) {
  const activeOrbit = [...m.orbits].reverse().find((ob) => t >= ob.t0 && t <= ob.t1);
  if (activeOrbit) {
    const u = ease.inOut(clamp((t - activeOrbit.t0) / Math.max(0.05, activeOrbit.t1 - activeOrbit.t0)));
    const deg = lerp(activeOrbit.startDeg, activeOrbit.endDeg, u);
    const rad = (deg * Math.PI) / 180;
    const cx = activeOrbit.center[0];
    const cy = activeOrbit.center[1];
    const cz = activeOrbit.center[2];
    const h = Array.isArray(activeOrbit.height) ? lerp(activeOrbit.height[0], activeOrbit.height[1], u) : activeOrbit.height;
    const r = Array.isArray(activeOrbit.radius) ? lerp(activeOrbit.radius[0], activeOrbit.radius[1], u) : activeOrbit.radius;
    return {
      pos: [cx + Math.sin(rad) * r, cy + h, cz + Math.cos(rad) * r],
      look: [cx, cy, cz],
      fov: activeOrbit.fov ?? m.camera.fov,
    };
  }
  const S = m.shots;
  if (!S.length) return { pos: [8, 7, 12], look: [0, 1.5, 0], fov: m.camera.fov };
  let cur = { pos: S[0].pos, look: S[0].look, fov: S[0].fov ?? 38 };
  for (let i = 1; i < S.length; i++) {
    const s = S[i];
    if (t < s.t) break;
    const u = s.dur ? (ease[s.ease] ?? ease.inOut)(clamp((t - s.t) / s.dur)) : 1;
    cur = {
      pos: cur.pos.map((x, j) => lerp(x, s.pos[j], u)),
      look: cur.look.map((x, j) => lerp(x, s.look[j], u)),
      fov: lerp(cur.fov, s.fov ?? cur.fov, u),
    };
  }
  return cur;
}

// ── Viral Dark-Mode Kinetic Captions ──
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9%²°]/g, '');
export function captions(m, cues, words = null, VO = null, o = {}) {
  const accentCss = o.accent ?? m.accent ?? CSS.cyan;
  const spoken = [];
  if (words && VO) {
    for (const [id, list] of Object.entries(words)) {
      for (const [w, s] of list) if (VO[id] != null) spoken.push({ w: norm(w), t: VO[id] + Math.max(0, s) });
    }
  }
  cues.forEach((c, i) => {
    const next = cues[i + 1]?.t ?? c.t + 3.2;
    const end = Math.min(c.until ?? next, c.t + 3.2, next);
    const ws = c.text.split(/\s+/);
    let tt = c.t;
    const times = ws.map((w) => {
      const hit = spoken.find((s) => s.w === norm(w) && s.t >= tt - 0.05 && s.t < tt + 1.5);
      tt = hit ? hit.t : tt + 0.12;
      return tt;
    });
    m.caps.push({
      t: c.t,
      end,
      words: ws,
      times,
      accent: (c.accent ?? c.red ?? []).map(norm),
      accentColor: c.color ?? (c.red ? CSS.red : accentCss),
    });
    // No sound per caption: a click on every line became 22-44 clicks a minute. Effects belong to
    // motivated events (something lands, a reveal, a cut), and sfx() rate-limits those.
  });
}

function drawCaption(m, t) {
  const c = m.caps.find((x) => t >= x.t && t < x.end);
  if (!c || (m.end && t >= m.end.t)) return null;
  const { ov, W, H } = m;
  const size = Math.round(W * (c.words.join(' ').length > 18 ? 0.062 : 0.074));
  ov.font = `800 ${size}px "${FONT}", sans-serif`;
  ov.textBaseline = 'alphabetic';
  const space = size * 0.28;
  const widths = c.words.map((w) => ov.measureText(w).width);
  const total = widths.reduce((a, b) => a + b, 0) + space * (c.words.length - 1);
  const y = Math.round(H * (m.vertical ? 0.145 : 0.13));
  let x = (W - total) / 2;
  const fade = clamp((c.end - t) / 0.18);

  c.words.forEach((w, i) => {
    const a = t - c.times[i];
    if (a < 0) { x += widths[i] + space; return; }
    const popK = ease.back(clamp(a / 0.2));
    const sc = 0.72 + 0.28 * popK;
    const isHit = c.accent.includes(norm(w));
    ov.save();
    ov.globalAlpha = clamp(a / 0.08) * fade;
    ov.translate(x + widths[i] / 2, y);
    ov.scale(sc, sc);
    ov.shadowColor = isHit ? c.accentColor : 'rgba(0,0,0,0.95)';
    ov.shadowBlur = isHit ? 26 : 16;
    ov.lineJoin = 'round';
    ov.lineWidth = size * 0.14;
    ov.strokeStyle = 'rgba(3, 5, 10, 0.92)';
    ov.strokeText(w, -widths[i] / 2, 0);
    ov.fillStyle = isHit ? c.accentColor : CSS.white;
    ov.fillText(w, -widths[i] / 2, 0);
    ov.restore();
    x += widths[i] + space;
  });

  return {
    id: `cap@${c.t}`,
    text: c.words.join(' '),
    x0: (W - total) / 2 - 8,
    y0: y - size,
    x1: (W + total) / 2 + 8,
    y1: y + size * 0.3,
  };
}

export function endCard(m, t, text = 'follow for more') {
  m.end = { t, text };
  m.sfx('ding', t, { v: 0.45 });
}

// ── Per-frame evaluation ──
function renderAt(m, t) {
  m._t = t;
  for (const tr of m.tracks) {
    const v = valueAt(tr, t);
    if (tr.prop === 'scale') {
      tr.obj.scale.set(...v);
      tr.obj.visible = v[0] > 2e-3;
    } else if (tr.prop === 'rotation') {
      tr.obj.rotation.set(...v);
    } else if (Array.isArray(v)) {
      tr.obj[tr.prop].set(...v);
    } else {
      tr.obj[tr.prop] = v;
    }
  }
  for (const fn of m.fns) fn(t);

  // Continuous 3D moving flow drift layered smoothly on top of camera keyframes
  const c = camAt(m, t);
  const d = m.drift;
  const cam = m.camera;
  cam.position.set(
    c.pos[0] + Math.sin(t * 0.42) * 0.45 * d,
    c.pos[1] + Math.sin(t * 0.58 + 1.1) * 0.22 * d,
    c.pos[2] + Math.cos(t * 0.36) * 0.4 * d,
  );
  if (c.fov !== cam.fov) {
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
  }
  cam.lookAt(c.look[0], c.look[1], c.look[2]);
  cam.updateMatrixWorld();

  const wp = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const ending = m.end && t >= m.end.t;
  const sv = new THREE.Vector3();
  const bottom = m.vertical ? 0.8 * m.H : m.H;
  const inner = 0.03 * m.W;
  const band = 0.03 * m.W;

  for (const lbl of m.labels) {
    if (ending && lbl.material.depthTest === false) lbl.visible = false;
    if (lbl.userData.face && lbl.parent) {
      lbl.parent.getWorldQuaternion(pq);
      lbl.quaternion.copy(pq.invert().multiply(cam.quaternion));
    }
    if (lbl.userData.minPx) {
      lbl.scale.setScalar(1);
      lbl.getWorldPosition(wp);
      const dist = wp.distanceTo(cam.position);
      const px = (lbl.userData.size[1] / (2 * dist * Math.tan((cam.fov * Math.PI) / 360))) * m.H;
      if (px > 0 && px < lbl.userData.minPx) lbl.scale.setScalar(lbl.userData.minPx / px);
    }
    lbl.updateMatrixWorld(true);
    const [w, h] = lbl.userData.size;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
    for (const [a, b] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
      sv.set(a, b, 0).applyMatrix4(lbl.matrixWorld).project(cam);
      if (sv.z > 1) behind = true;
      const sx = (sv.x * 0.5 + 0.5) * m.W;
      const sy = (-sv.y * 0.5 + 0.5) * m.H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    const room = Math.min(x0, m.W - x1, y0, bottom - y1);
    const f = behind ? 1 : clamp((room - inner) / band);
    lbl.userData.edgeFade = f;
    lbl.material.opacity = f;
  }

  m.renderer.render(m.scene, cam);

  const { ov, W, H } = m;
  ov.clearRect(0, 0, W, H);
  m._cap = drawCaption(m, t);

  if (m.handle) {
    ov.font = `500 ${Math.round(W * 0.018)}px "${MONO}", monospace`;
    ov.fillStyle = 'rgba(248, 250, 252, 0.55)';
    ov.textAlign = 'right';
    ov.fillText(m.handle, W * 0.93, H * 0.64);
    ov.textAlign = 'left';
  }

  if (m.end && t >= m.end.t) {
    const a = clamp((t - m.end.t) / 0.45);
    ov.fillStyle = `rgba(3, 5, 10, ${0.72 * a})`;
    ov.fillRect(0, 0, W, H);
    ov.globalAlpha = a;
    ov.font = `800 ${Math.round(W * 0.072)}px "${FONT}", sans-serif`;
    ov.textAlign = 'center';
    ov.shadowColor = m.accent;
    ov.shadowBlur = 24;
    ov.fillStyle = '#ffffff';
    ov.fillText(m.end.text, W / 2, H * 0.43);
    ov.shadowBlur = 0;
    if (m.handle) {
      ov.font = `500 ${Math.round(W * 0.036)}px "${MONO}", monospace`;
      ov.fillStyle = m.accent;
      ov.fillText(m.handle, W / 2, H * 0.5);
    }
    ov.textAlign = 'left';
    ov.globalAlpha = 1;
  }
}

function textsAt(m) {
  const out = [];
  if (m._cap) out.push(m._cap);
  const v = new THREE.Vector3();
  const { W, H } = m;
  for (const lbl of m.labels) {
    let vis = true;
    for (let o = lbl; o; o = o.parent) if (!o.visible) { vis = false; break; }
    if (!vis || !lbl.parent || (lbl.userData.edgeFade ?? 1) < 1) continue;
    const [w, h] = lbl.userData.size;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = false;
    for (const [a, b] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
      v.set(a, b, 0).applyMatrix4(lbl.matrixWorld).project(m.camera);
      if (v.z > 1) behind = true;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    if (!behind) out.push({ id: lbl.userData.id, text: lbl.userData.text, x0, y0, x1, y1, pass: !!lbl.userData.pass });
  }
  if (m.end && m._t >= m.end.t) {
    out.push({ id: 'end', text: m.end.text, x0: W * 0.2, y0: H * 0.36, x1: W * 0.8, y1: H * 0.44, pass: true });
  }
  return out;
}

export async function voTimes(o = {}) {
  const lines = await (await fetch(o.lines ?? 'lines.json')).json();
  let dur = {};
  try { dur = await (await fetch(o.dur ?? 'voices/dur.json')).json(); } catch { /* estimate */ }
  let t = o.start ?? 0.3;
  const VO = {};
  for (const l of lines) {
    t += o.extra?.[l.id] ?? 0;
    VO[l.id] = +t.toFixed(3);
    const d = dur[l.id] ?? (l.text.split(/\s+/).length / 3.2);
    t += d + (o.gap ?? 0.35);
  }
  return { VO, end: t, dur };
}

export async function loadWords(url = 'voices/words.json') {
  try { return await (await fetch(url)).json(); } catch { return null; }
}
