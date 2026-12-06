// "Binary search, then one web request" — Workbench 3D demo for DSA and system-design explainers (22 s, 1080x1920).
// Shows kit/dsa.js: an array with a pointer, comparisons and halves greying out; then components on the desk,
// pipes, request packets, a cache hit, a server failing and the load balancer rerouting.
import * as K from '../kit/kit3d.js';
import * as D from '../kit/dsa.js';
const { PAL } = K;

export const DUR = 22;
const k = await K.stage({ handle: '@reelforge' });
const set = K.workbench(k, { lamp: false });
const Y = set.top;

// ── Part 1: binary search for 23 ──
const arr = D.array(k, [3, 8, 12, 17, 23, 31, 42, 56], { at: [0, Y, 0.6], size: 1.0, cols: 4 });
K.pop(k, arr.group, 0.3, { sfx: 'whoosh' });
const ptr = D.pointer(k, arr, [[1.4, 3], [4.6, 5], [6.6, 4]]);
D.compare(k, arr, 3, 3, 2.2, 0.9);                       // 17 < 23 → right half
[0, 1, 2, 3].forEach((i) => D.mark(k, arr.cells[i], 3.4, PAL.silver, 10.8));
D.compare(k, arr, 5, 5, 5.2, 0.9);                       // 31 > 23 → left
[5, 6, 7].forEach((i) => D.mark(k, arr.cells[i], 6.2, PAL.silver, 10.8));
D.mark(k, arr.cells[4], 7.2, PAL.lime, 10.8);            // found
K.shake(k, arr.cells[4], 7.2, 0.3, 0.04);
const steps = K.label(k, '3 steps, 8 items', { h: 0.34, bg: '#ffffff', onTop: true, id: 'steps' });
steps.position.set(0, Y + 1.2, -1.9); k.scene.add(steps);
K.pop(k, steps, 8.4);
K.hide(k, arr.group, 10.6); K.hide(k, ptr, 10.6); K.hide(k, steps, 10.6);

K.fit(k, 0, arr.group, { dir: [0.2, 1.4, 1], cut: true });
K.fit(k, 1.2, [arr.cells[2], arr.cells[5]], { dir: [0.3, 1, 1.1], dur: 1.2 });
K.fit(k, 4.4, [arr.cells[4], arr.cells[7]], { dir: [0.4, 1, 1], dur: 1.0 });
K.fit(k, 7.0, [arr.cells[3], arr.cells[5]], { dir: [0.1, 1, 1.1], dur: 0.9 });
K.fit(k, 8.3, [arr.group, steps], { dir: [0.1, 1.3, 1], dur: 1.0 });

// ── Part 2: one request through a system ──
const user = D.component(k, 'client', 'YOU', [0, Y, 4.2]);
const lb = D.component(k, 'lb', 'LOAD BALANCER', [0, Y, 1.9]);
const s1 = D.component(k, 'server', 'API 1', [-1.9, Y, -0.6]);
const s2 = D.component(k, 'server', 'API 2', [1.9, Y, -0.6]);
const cache = D.component(k, 'cache', 'CACHE', [-3.0, Y, -3.6]);
const db = D.component(k, 'db', 'DATABASE', [3.0, Y, -3.6]);
const parts = [user, lb, s1, s2, cache, db];
// Revealed as the story reaches them, so a close shot never has other cards crowding in.
[[user, 11.0], [lb, 11.2], [s1, 13.1], [s2, 13.3], [cache, 13.9], [db, 14.1]].forEach(([c, t]) => K.pop(k, c, t));
const pUL = D.pipe(k, user, lb), pL1 = D.pipe(k, lb, s1), pL2 = D.pipe(k, lb, s2), p1C = D.pipe(k, s1, cache), p2D = D.pipe(k, s2, db);
K.pop(k, pUL.mesh, 11.6, { sfx: false });
for (const p of [pL1, pL2]) K.pop(k, p.mesh, 13.3, { sfx: false });
for (const p of [p1C, p2D]) K.pop(k, p.mesh, 14.1, { sfx: false });

D.packet(k, pUL, 12.6, 13.2);                             // request in
D.packet(k, pL1, 13.2, 13.8);                             // to API 1
D.roundTrip(k, p1C, 13.8, 0.5);                           // cache hit
K.flash(k, cache, 14.3, 0.8);
D.packet(k, pL1, 15.0, 15.6, { back: true, color: PAL.sky });
D.packet(k, pUL, 15.6, 16.2, { back: true, color: PAL.sky });
D.fail(k, s1, 16.6);                                      // API 1 goes down
D.flow(k, pUL, 17.6, 19.6, 4);                            // traffic keeps coming…
D.flow(k, pL2, 18.2, 20.2, 4);                            // …rerouted to API 2
D.roundTrip(k, p2D, 18.6, 0.55);

// Medium shots on the one or two parts the request is at; wide only for the reroute pay-off.
K.fit(k, 10.8, [user, lb], { dir: [0.2, 1.3, 1.1], dur: 1.0, whoosh: true });
K.fit(k, 12.9, [lb, s1, s2], { dir: [0.1, 1.5, 1.1], dur: 0.9 });
K.fit(k, 13.9, [s1, cache], { dir: [0.3, 1.3, 1.1], dur: 0.8 });
K.fit(k, 16.3, [s1, s2], { dir: [0.1, 1.3, 1.1], dur: 0.8 });
K.fit(k, 17.6, parts, { dir: [0, 3, 0.55], dur: 1.1, pad: 1.12 });
K.endCard(k, 20.6);

K.captions(k, [
  { t: 0.3, text: 'find 23' },
  { t: 1.4, text: 'check the middle' },
  { t: 2.4, text: 'too small', red: ['small'] },
  { t: 3.4, text: 'drop the left half' },
  { t: 5.2, text: 'too big', red: ['big'] },
  { t: 7.2, text: 'found it' },
  { t: 8.4, text: 'log n steps', red: ['log'] },
  { t: 11.0, text: 'one web request' },
  { t: 12.6, text: 'load balancer' },
  { t: 14.0, text: 'cache hit', red: ['hit'] },
  { t: 16.6, text: 'server down', red: ['down'] },
  { t: 17.8, text: 'traffic reroutes' },
]);

window.render = (t) => k.render(t);
window.DUR = DUR;
window.EV = k.ev.sort((a, b) => a.t - b.t);
window.TEXTS = () => k.texts();
k.render(parseFloat(new URLSearchParams(location.search).get('t') ?? '5'));
window.READY = true;
