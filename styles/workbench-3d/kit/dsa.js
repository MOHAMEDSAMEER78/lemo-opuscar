// dsa.js — data structures, algorithms and system design for the Workbench 3D kit.
// Abstract ideas as toy objects on the desk: arrays are rows of numbered blocks, trees and graphs are balls on rods,
// requests are glowing packets flowing through pipes between servers, caches and databases. Same rules as kit3d.js:
// build once, register actions with times, render(t) is pure.
//
//   import * as K from './kit3d.js'; import * as D from './dsa.js';
//   const arr = D.array(k, [7, 2, 9, 4], { at: [0, Y, 0.5] });
//   D.compare(k, arr, 0, 1, 2.0); D.swap(k, arr, 0, 1, 2.6);
//   const lb = D.component(k, 'lb', 'LOAD BALANCER', [0, Y, -1]); const s1 = D.component(k, 'server', 'API', [3, Y, 1]);
//   const p = D.pipe(k, lb, s1); D.flow(k, p, 4.0, 6.0, 6);
import * as THREE from 'three';
import * as K from './kit3d.js';
const { PAL, CSS } = K;

const top = (o) => (o.userData.h ?? 1) + o.position.y;

// ── arrays ──
/**
 * A row of numbered blocks (array cells). values: numbers or strings. o: { at:[x,y,z] (centre of the row on the
 * desk), size (cell width, default 0.9), gap, color, index (show indices below, default true), cols (wrap into rows
 * of this many cells, front to back — use 4 for 8+ cells in a vertical film so they stay readable) }.
 * Returns { group, cells (current order, updated by swap/insert at registration time), pos(i) -> [x,y,z] }.
 */
export function array(k, values, o = {}) {
  const size = o.size ?? 0.9, gap = o.gap ?? 0.12, at = o.at ?? [0, 0, 0], step = size + gap;
  const group = new THREE.Group(); group.position.set(...at); k.scene.add(group);
  const cols = o.cols ?? values.length, rows = Math.ceil(values.length / cols), rowStep = size * 2.4;
  const x0 = -((Math.min(cols, values.length) - 1) * step) / 2, z0 = -((rows - 1) * rowStep) / 2;
  const pos = (i) => [x0 + (i % cols) * step, 0, z0 + Math.floor(i / cols) * rowStep];
  const cells = values.map((v, i) => {
    const c = cell(k, v, size, o.color ?? PAL.white);
    c.position.set(...pos(i)); group.add(c); return c;
  });
  if (o.index !== false) values.forEach((_, i) => {
    const l = K.label(k, String(i), { h: size * 0.26, color: '#5d6b7a', id: `idx${i}@${at}`, pass: true });
    l.rotation.x = -Math.PI / 2; l.position.set(pos(i)[0], 0.02, pos(i)[2] + size * 0.75); group.add(l);
  });
  return { group, cells, pos, step, size };
}
function cell(k, v, size, color) {
  const b = K.box(size, size * 0.7, size, color);
  const l = K.label(k, String(v), { h: size * 0.38 });
  l.rotation.x = -Math.PI / 2; l.position.set(0, size * 0.7 + 0.01, 0);
  const g = K.group(b, l); g.userData.value = v; g.userData.h = size * 0.7; g.userData.label = l;
  return g;
}
/** Lift cells i and j and light them lime (a comparison), from t for dur. */
export function compare(k, arr, i, j, t, dur = 0.7) {
  for (const n of [i, j]) {
    const c = arr.cells[n], p = c.position.toArray();
    K.move(k, c, t, t + 0.2, [p[0], p[1] + 0.35, p[2]], 'out'); K.move(k, c, t + dur - 0.2, t + dur, p, 'in');
    K.flash(k, c, t, dur, { sfx: n === i ? 'ding' : false });
  }
}
/** Swap cells i and j: they arc over each other between t and t+dur. Updates arr.cells for later steps. */
export function swap(k, arr, i, j, t, dur = 0.6) {
  const a = arr.cells[i], b = arr.cells[j], pa = arr.pos(i), pb = arr.pos(j), h = arr.size * 1.1;
  K.move(k, a, t, t + dur * 0.3, [pa[0], pa[1] + h, pa[2] - 0.4], 'out'); K.move(k, a, t + dur * 0.3, t + dur * 0.7, [pb[0], pb[1] + h, pb[2] - 0.4]); K.move(k, a, t + dur * 0.7, t + dur, pb, 'bounce');
  K.move(k, b, t, t + dur * 0.3, [pb[0], pb[1] + h, pb[2] + 0.4], 'out'); K.move(k, b, t + dur * 0.3, t + dur * 0.7, [pa[0], pa[1] + h, pa[2] + 0.4]); K.move(k, b, t + dur * 0.7, t + dur, pa, 'bounce');
  arr.cells[i] = b; arr.cells[j] = a;
  k.sfx('whoosh', t, { v: 0.4 }); k.sfx('clack', t + dur * 0.85, { v: 0.7 });
}
/** Colour a cell (sorted, found, visited…) from t on — a long flash in `color`. */
export function mark(k, c, t, color = PAL.green, until = 1e6) { K.flash(k, c, t, until - t, { color, sfx: false }); }
/** A pointer: a small red arrow hovering over cell i, moving to the cells in `path` at the given times. */
export function pointer(k, arr, steps, o = {}) {
  const ptr = K.cone(0.22, 0.45, o.color ?? PAL.red, { rot: [Math.PI, 0, 0] });
  const tag = o.text ? K.label(k, o.text, { h: 0.28, color: o.color === PAL.blue ? CSS.ink : CSS.red, onTop: true, face: true, minPx: 48 }) : null;
  const g = K.group(ptr, tag); if (tag) tag.position.set(0, 0.75, 0);
  arr.group.add(g);
  const at = (i) => { const p = arr.pos(i); return [p[0], arr.size * 0.7 + 0.95, p[2]]; };
  g.position.set(...at(steps[0][1]));
  K.pop(k, g, steps[0][0], { sfx: 'click' });
  steps.slice(1).forEach(([t, i], j, rest) => { K.move(k, g, t, t + 0.35, at(i), 'out'); if (j === rest.length - 1) k.sfx('click', t + 0.3, { v: 0.4 }); }); // click only where the pointer settles
  K.bob(k, ptr, 0.06, 5);
  return g;
}

// ── stacks, queues, linked lists ──
/** A stack of labelled plates growing upward at `at`. push/pop with the returned helpers. */
export function stackDS(k, at, o = {}) {
  const items = []; const w = o.w ?? 2.2;
  K.put(k, K.box(w + 0.4, 0.1, 1.6, PAL.dark), at);
  return {
    items,
    push(v, t, color = PAL.teal) { const p = K.props.block(k, String(v), color, w, 0.5, 1.4); K.put(k, p, [at[0], at[1] + 0.1 + items.length * 0.52, at[2]]); K.drop(k, p, t, { height: 3 }); items.push(p); return p; },
    pop(t) { const p = items.pop(); if (!p) return; const q = p.position.toArray(); K.move(k, p, t, t + 0.4, [q[0], q[1] + 3, q[2]], 'in'); K.hide(k, p, t + 0.35); k.sfx('whoosh', t, { v: 0.4 }); return p; },
  };
}
/** A queue on a conveyor belt along +x: enqueue at the back (right), dequeue from the front (left). */
export function queue(k, at, o = {}) {
  const len = o.len ?? 8, items = [];
  const belt = K.put(k, K.group(K.box(len, 0.25, 1.4, PAL.dark), ...Array.from({ length: Math.round(len / 0.5) }, (_, i) => K.box(0.08, 0.02, 1.38, 0x4a515b, { at: [-len / 2 + 0.25 + i * 0.5, 0.25, 0], ink: 0 }))), at);
  const slot = (n) => [at[0] - len / 2 + 0.8 + n * 1.1, at[1] + 0.25, at[2]];
  return {
    belt, items,
    enqueue(v, t, color = PAL.orange) { const c = K.put(k, K.props.block(k, String(v), color, 0.9, 0.8, 1.0), [at[0] + len / 2 + 1, at[1] + 0.25, at[2]]); K.pop(k, c, t - 0.01, { sfx: false }); K.move(k, c, t, t + 0.6, slot(items.length), 'out'); k.sfx('clack', t + 0.55, { v: 0.6 }); items.push(c); return c; },
    dequeue(t) { const c = items.shift(); if (!c) return; K.move(k, c, t, t + 0.5, [at[0] - len / 2 - 1.2, at[1] + 0.25, at[2]], 'in'); K.hide(k, c, t + 0.5); items.forEach((it, n) => K.move(k, it, t + 0.2, t + 0.7, slot(n), 'out')); k.sfx('whoosh', t, { v: 0.4 }); return c; },
  };
}
/** A linked list: labelled blocks left to right with arrows between (next pointers). Returns { nodes, arrows }. */
export function linkedList(k, values, at, o = {}) {
  const step = o.step ?? 2.0, x0 = at[0] - ((values.length - 1) * step) / 2;
  const nodes = values.map((v, i) => K.put(k, K.props.block(k, String(v), o.color ?? PAL.teal, 1.2, 0.7, 1.0), [x0 + i * step, at[1], at[2]]));
  const arrows = values.slice(1).map((_, i) => { const a = K.arrow([x0 + i * step + 0.65, at[1] + 0.35, at[2]], [x0 + (i + 1) * step - 0.65, at[1] + 0.35, at[2]], PAL.dark, { r: 0.05 }); k.scene.add(a); return a; });
  return { nodes, arrows };
}

// ── trees and graphs ──
/** A labelled node: a ball (o.shape 'ball') or a rounded block, with its value on top. */
export function node(k, text, at, o = {}) {
  const color = o.color ?? PAL.sky;
  const body = o.shape === 'block' ? K.box(1.0, 0.6, 1.0, color) : K.sphere(0.5, color, { base: true });
  const l = K.label(k, String(text), { h: 0.34, onTop: true, face: true, minPx: 56, id: `node:${text}@${at}` });
  l.position.set(0, o.shape === 'block' ? 0.95 : 1.35, 0);
  const g = K.put(k, K.group(body, l), at); g.userData.h = o.shape === 'block' ? 0.6 : 1.0;
  return g;
}
/** A rod (edge) between two nodes' centres, dark, thin. */
export function edge(k, a, b, o = {}) {
  const ca = a.position.clone().add(new THREE.Vector3(0, 0.5, 0)), cb = b.position.clone().add(new THREE.Vector3(0, 0.5, 0));
  const d = cb.clone().sub(ca), len = d.length();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(o.r ?? 0.06, o.r ?? 0.06, len, 10).translate(0, len / 2, 0), K.toon(o.color ?? PAL.dark));
  rod.position.copy(ca); rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); rod.castShadow = true;
  k.scene.add(rod); return rod;
}
/**
 * A binary tree from a level-order array (null for gaps): nodes laid out by depth on the desk plane (x across,
 * z back to front by depth) or upright (o.upright: y by depth). Returns { nodes: [node|null], edges, depthOf }.
 */
export function tree(k, values, at, o = {}) {
  const depth = Math.floor(Math.log2(values.length)) + 1, W = o.width ?? 8, dz = o.dz ?? 1.8;
  const nodes = [], edges = [];
  values.forEach((v, i) => {
    if (v == null) { nodes.push(null); return; }
    const d = Math.floor(Math.log2(i + 1)), idx = i + 1 - 2 ** d, slots = 2 ** d;
    const x = at[0] - W / 2 + (W * (idx + 0.5)) / slots;
    const p = o.upright ? [x, at[1] + (depth - 1 - d) * dz, at[2]] : [x, at[1], at[2] - (depth - 1) * dz / 2 + d * dz];
    nodes.push(node(k, v, p, o));
  });
  nodes.forEach((n, i) => { if (!n) return; for (const c of [2 * i + 1, 2 * i + 2]) if (nodes[c]) edges.push({ from: i, to: c, rod: edge(k, n, nodes[c]) }); });
  return { nodes, edges };
}
/** A graph: nodes { id: [x, z] } on the desk at height y, edges [[a, b], …]. Returns { nodes: {id: node}, edges }. */
export function graph(k, nodesAt, edgesList, y, o = {}) {
  const nodes = {};
  for (const [id, [x, z]] of Object.entries(nodesAt)) nodes[id] = node(k, id, [x, y, z], o);
  const edges = edgesList.map(([a, b]) => ({ a, b, rod: edge(k, nodes[a], nodes[b]) }));
  return { nodes, edges };
}
/** Visit nodes in order (BFS/DFS/search path): each flashes `color` and stays coloured, `step` seconds apart. */
export function visit(k, nodesInOrder, t, step = 0.6, color = PAL.lime) { nodesInOrder.forEach((n, i) => { if (n) { mark(k, n, t + i * step, color); k.sfx('pop', t + i * step, { v: 0.5, pitch: 1 + i * 0.05 }); } }); }

// ── system design ──
/**
 * A system component on the desk, with its name on a card above it (onTop). kind: client | phone | server |
 * db | cache | lb | queue | cdn | gateway | worker | storage | user | cloud. Returns the group (userData.h = height).
 */
export function component(k, kind, name, at, o = {}) {
  const P = K.props, c = o.color;
  const parts = {
    client: () => { const l = P.laptop(k); l.scale.setScalar(0.62); return K.group(l); }, phone: () => P.phone(k), user: () => { const p = P.person(k, c ?? PAL.blue); p.scale.setScalar(0.7); return K.group(p); },
    db: () => K.group(K.cyl(0.9, 0.5, c ?? PAL.blue), K.cyl(0.9, 0.5, c ?? PAL.blue, { at: [0, 0.6, 0] }), K.cyl(0.9, 0.5, c ?? PAL.blue, { at: [0, 1.2, 0] }), K.dome(0.9, c ?? PAL.blue, { at: [0, 1.7, 0] })),
    cache: () => K.group(K.box(1.6, 0.9, 1.2, c ?? PAL.lime), K.box(0.25, 0.5, 0.06, PAL.dark, { at: [0, 0.2, 0.62], rot: [0, 0, 0.5], ink: 0 })),
    lb: () => K.group(K.box(2.4, 0.5, 1.2, c ?? PAL.purple), ...[-0.6, 0, 0.6].map((x) => K.cone(0.15, 0.35, PAL.white, { at: [x, 0.5, 0], ink: 0.01 }))),
    queue: () => K.group(K.box(2.6, 0.3, 1.0, PAL.dark), ...[0, 1, 2].map((i) => K.box(0.6, 0.6, 0.7, c ?? PAL.orange, { at: [-0.8 + i * 0.8, 0.3, 0] }))),
    cdn: () => K.group(K.sphere(0.9, c ?? PAL.sky, { base: true }), K.ring(1.05, 0.05, PAL.gold, { at: [0, 0.9, 0], rot: [0.5, 0, 0] })),
    gateway: () => K.group(K.box(0.4, 1.8, 0.8, c ?? PAL.teal, { at: [-0.9, 0, 0] }), K.box(0.4, 1.8, 0.8, c ?? PAL.teal, { at: [0.9, 0, 0] }), K.box(2.2, 0.4, 0.9, c ?? PAL.teal, { at: [0, 1.8, 0] })),
    worker: () => K.group(P.gear(k, 0.8, c ?? PAL.steel)).translateY(0.1),
    storage: () => K.group(K.box(1.8, 1.2, 1.4, c ?? PAL.yellow), K.box(1.82, 0.12, 1.42, PAL.dark, { at: [0, 0.8, 0], ink: 0 })),
    cloud: () => K.group(K.sphere(0.8, PAL.white, { at: [0, 0.8, 0] }), K.sphere(0.6, PAL.white, { at: [-0.8, 0.6, 0] }), K.sphere(0.6, PAL.white, { at: [0.8, 0.6, 0] })),
  };
  let body;
  if (kind === 'server') { body = P.server(k); body.scale.setScalar(0.55); }
  else body = (parts[kind] ?? parts.server)();
  const h = new THREE.Box3().setFromObject(body).max.y;
  const card = name ? K.label(k, name, { h: o.h ?? 0.26, bg: '#ffffff', onTop: true, face: true, minPx: o.minPx ?? 58, id: `comp:${name}` }) : null;
  if (card) card.position.set(0, h + 0.55, 0);
  const g = K.put(k, K.group(body, card), at); g.userData.h = h; g.userData.kind = kind;
  return g;
}
/**
 * A pipe (connection) between two components: a tube along the desk at mid-height, bending once (L-shape) unless
 * o.straight. Returns { mesh, path: [[x,y,z]…] } for packets. o: { color, r, y (height) }.
 */
export function pipe(k, a, b, o = {}) {
  const y = o.y ?? (a.position.y + 0.35);
  const A = [a.position.x, y, a.position.z], B = [b.position.x, y, b.position.z];
  const pts = o.straight || A[0] === B[0] || A[2] === B[2] ? [A, B] : [A, [B[0], y, A[2]], B];
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.05);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, o.r ?? 0.09, 10, false), K.toon(o.color ?? 0xb9c3cf));
  mesh.castShadow = true; mesh.receiveShadow = true; k.scene.add(mesh);
  return { mesh, path: pts, curve };
}
/** One packet (a glowing ball) travelling along a pipe's path between t0 and t1 (o.back = the reply direction). */
export function packet(k, p, t0, t1, o = {}) {
  const ball = K.sphere(o.r ?? 0.16, o.color ?? PAL.lime, { emissive: 0x334400, ink: 0.015 });
  k.scene.add(ball);
  const pts = (o.back ? [...p.path].reverse() : p.path).map((q) => [q[0], q[1] + 0.02, q[2]]);
  K.showAt(k, ball, t0); K.hide(k, ball, t1, { dur: 0.08 });
  K.follow(k, ball, pts, t0, t1, { before: false });
  k.sfx('click', t1, { v: 0.35, pitch: o.back ? 0.8 : 1.3 });
  return ball;
}
/** A stream of n packets along a pipe from t0 to t1 (traffic, a request burst, replication). */
export function flow(k, p, t0, t1, n = 5, o = {}) {
  const travel = o.travel ?? 0.7;
  for (let i = 0; i < n; i++) { const s = t0 + ((t1 - t0 - travel) * i) / Math.max(1, n - 1); packet(k, p, s, s + travel, { ...o }); }
}
/** A request/response round trip: a packet out along the pipe, then a reply (o.reply colour) back. */
export function roundTrip(k, p, t, travel = 0.7, o = {}) {
  packet(k, p, t, t + travel, { color: o.color ?? PAL.lime });
  packet(k, p, t + travel + (o.wait ?? 0.2), t + 2 * travel + (o.wait ?? 0.2), { color: o.reply ?? PAL.sky, back: true });
}
/** A component going down: it turns red, shakes and tilts (a failure), from t. */
export function fail(k, comp, t) { mark(k, comp, t, PAL.red); K.shake(k, comp, t, 0.6, 0.12); K.turn(k, comp, t + 0.4, t + 0.9, [0, 0, 0.25], 'bounce'); }
