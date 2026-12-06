// "Where Your Message Goes" — 3D Miniature Explainer style demo (20 s, 1080x1920).
// A toy-town diorama: a phone, a cell tower, a data centre and a friend's house, with one message travelling between.
// Look: ?look=toy|clay|plastic|glass|lowpoly|night (default toy) — the same scene in every look of the kit.
import * as M from '../kit/mini3d.js';

const look = new URLSearchParams(location.search).get('look') || 'toy';
const m = await M.stage({ look, handle: '@reelforge' });
const { props } = M;
export const DUR = 20;
const VO = { v1: 0.3, v2: 4.2, v3: 8.4, v4: 12.6, v5: 16.2 };

// ── the world: three islands joined by a cable route ──
const home = M.put(m, M.island(m, 5, 4), [-6, 0, 0]);
const hub = M.put(m, M.island(m, 5, 4.5, { top: 'cream' }), [0, 0, -1]);
const dest = M.put(m, M.island(m, 5, 4), [6, 0, 0.5]);
const top = home.userData.top;

const phone = M.put(m, props.phone(m, { accent: 'sky', s: 1.2 }), [-6.6, top, 0.6], [0, 0.35, 0]);
const sender = M.put(m, props.person(m, { color: 'coral', s: 1.4 }), [-5.4, top, 0.9]);
M.put(m, props.house(m, { s: 1.3 }), [-6.8, top, -1.1], [0, 0.3, 0]);
M.put(m, props.tree(m, { s: 1.2 }), [-4.4, top, -1.2]);
M.put(m, props.tree(m, { kind: 'pine', s: 1.1 }), [-7.8, top, 1.2]);

const tower = M.put(m, props.tower(m, { s: 1.3 }), [-1.6, top, -1.8]);
const racks = [0, 1, 2].map((i) => M.put(m, props.server(m, { s: 1.1, accent: i === 1 ? 'sky' : 'lime' }), [-0.4 + i * 1.0, top, -0.8]));
const db = M.put(m, props.database(m, { color: 'blue', s: 1.0 }), [1.5, top, 0.8]);
M.put(m, props.tree(m, { s: 0.9 }), [-2.0, top, 0.9]);

const friendHouse = M.put(m, props.house(m, { s: 1.4, accent: 'blue', color: 'white' }), [6.4, top, -0.4], [0, -0.4, 0]);
const friend = M.put(m, props.person(m, { color: 'teal', s: 1.4 }), [5.2, top, 1.3]);
const phone2 = M.put(m, props.phone(m, { accent: 'lime', s: 1.0 }), [4.6, top, 1.6], [0, -0.3, 0]);
M.put(m, props.tree(m, { s: 1.1 }), [7.8, top, 1.5]);
M.put(m, props.car(m, { color: 'yellow' }), [4.4, top, -1.3], [0, 0.6, 0]);

// The world around the islands: a full diorama, never islands floating on empty floor.
const rnd = M.rng(21);
for (let i = 0; i < 70; i++) {
  const x = (rnd() - 0.5) * 44, z = (rnd() - 0.5) * 34;
  if (Math.abs(x) < 9.8 && Math.abs(z) < 3.4) continue;
  const r = rnd();
  const obj = r < 0.55 ? props.tree(m, { kind: r < 0.25 ? 'pine' : 'round', s: 1 + rnd() * 0.6 })
    : r < 0.8 ? props.house(m, { s: 1.1 + rnd() * 0.4, accent: ['red', 'blue', 'orange', 'teal'][i % 4] })
    : props.building(m, { floors: 3 + Math.floor(rnd() * 4), color: ['white', 'cream', 'sky'][i % 3] });
  M.put(m, obj, [x, 0, z], [0, rnd() * Math.PI * 2, 0]);
}
M.put(m, M.road(m, 44), [0, 0, 4.4]);
M.put(m, M.road(m, 44), [0, 0, -4.6]);
M.put(m, props.car(m, { color: 'blue' }), [-3, 0.05, 4.1]);
M.put(m, props.truck(m, { color: 'orange' }), [7, 0.05, -4.9], [0, Math.PI, 0]);

const route = M.path(m, [[-6.6, top + 1.3, 0.6], [-3.5, top + 2.6, -0.6], [-1.6, top + 2.9, -1.8], [0.5, top + 2.0, -0.8], [3.0, top + 2.4, 0.2], [4.6, top + 1.3, 1.6]], { r: 0.035, color: 'white', shadow: false });
M.pop(m, route.mesh, 4.0, { dur: 0.6 });
M.packet(m, route.curve, 4.4, 15.6, { r: 0.16, color: 'glow' });
const env = M.put(m, props.envelope(m, { s: 0.45 }), [0, 0, 0]);
m.each((t) => { const u = M.ease.inOut(M.clamp((t - 4.4) / 11.2)); env.position.copy(route.curve.getPointAt(u)); env.position.y += 0.25; env.rotation.y = t * 1.5; });
M.pop(m, env, 4.3);
M.hide(m, env, 15.6);

// ── beats ──
M.pop(m, phone, 0.6); M.pop(m, sender, 0.4);
M.stagger(racks, 8.6, 0.15, (r, tt) => M.drop(m, r, tt, { h: 2.5 }));
M.rise(m, db, 9.4);
M.wobble(m, phone2, 15.8);
M.pop(m, friend, 15.4);

const lbl1 = M.label(m, 'YOU', { on: sender, dy: 0.3 }); M.pop(m, lbl1, 1.0); M.hide(m, lbl1, 3.8);
const lbl2 = M.label(m, 'CELL TOWER', { on: tower, dy: 0.2 }); M.pop(m, lbl2, 5.6); M.hide(m, lbl2, 8.2);
const lbl3 = M.label(m, 'DATA CENTRE', { on: racks[1], dy: 0.3 }); M.pop(m, lbl3, 9.2); M.hide(m, lbl3, 12.3);
const lbl4 = M.label(m, '0.2 SECONDS', { at: [0, top + 3.6, -1] }); M.pop(m, lbl4, 12.8); M.hide(m, lbl4, 15.4);
const lbl5 = M.label(m, 'DELIVERED', { on: phone2, dy: 0.3, accent: '#2fa54a' }); M.pop(m, lbl5, 16.3);

// ── camera: the model-maker's eye, high three-quarter, gliding island to island ──
M.fit(m, 0, [home], { dir: [0.35, 0.8, 1], cut: true });
M.fit(m, 2.6, [phone, sender], { dir: [0.5, 0.6, 1], dur: 1.4 });
M.fit(m, 5.0, [tower, phone], { dir: [0.2, 0.9, 1], dur: 1.6, whoosh: true });
M.fit(m, 8.4, [hub], { dir: [-0.3, 0.75, 1], dur: 1.5, whoosh: true });
M.orbit(m, 12.4, 15.0, [0, top + 0.6, -0.5], [19, 21], [11, 12], -20, 20);
M.fit(m, 15.2, [dest], { dir: [-0.4, 0.75, 1], dur: 1.4, whoosh: true });
M.endCard(m, 18.6, 'follow for more');

M.captions(m, [
  { t: 0.3, text: 'you hit send', hi: ['send'] },
  { t: 4.2, text: 'it jumps to a tower', hi: ['tower'] },
  { t: 8.4, text: 'races through servers', hi: ['servers'] },
  { t: 12.6, text: 'across the whole city', hi: ['city'] },
  { t: 16.2, text: 'delivered', hi: ['delivered'] },
]);

M.publish(m, DUR, VO, 9.5);
