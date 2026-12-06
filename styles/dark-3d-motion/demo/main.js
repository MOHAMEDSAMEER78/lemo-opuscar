// "One File Froze the Sky" — Dark 3D Motion Graphics style demo (24 s, 1080x1920).
// Pure deterministic render(t) with continuous 3D camera flow on a pitch-black void.
import * as M from '../kit/motion3d.js';
const { PAL, CSS } = M;

export const DUR = 24;
export const VO = { v1: 0.3, v2: 3.4, v3: 6.4, v4: 9.8, v5: 13.0, v6: 16.5, v7: 19.6 };

const m = await M.stage({ handle: '@reelforge', accent: CSS.cyan });

// ── Scene 1: 3D Globe & High-Arching Glowing Flight Arcs (center: [0, 3.0, 0]) ──
const globe = M.put(m, M.globe(2.3, { accent: PAL.cyan }), [0, 3.0, 0]);
M.spin(m, globe, 0.28, 'y');

const hubCoords = [
  [-1.6, 3.8, 1.5],
  [1.5, 4.1, 1.4],
  [0.2, 2.2, 2.2],
  [1.9, 2.5, -1.3],
  [-1.5, 3.9, -1.2],
];
const hubs = hubCoords.map((pos) => M.put(m, M.node(0.16, PAL.emerald), pos));
const arcs = [
  M.arc(m, hubCoords[0], hubCoords[1], { height: 2.0, color: PAL.emerald, radius: 0.05 }),
  M.arc(m, hubCoords[1], hubCoords[2], { height: 1.8, color: PAL.cyan, radius: 0.05 }),
  M.arc(m, hubCoords[2], hubCoords[0], { height: 1.9, color: PAL.emerald, radius: 0.05 }),
  M.arc(m, hubCoords[1], hubCoords[3], { height: 2.1, color: PAL.cyan, radius: 0.05 }),
  M.arc(m, hubCoords[0], hubCoords[4], { height: 1.9, color: PAL.cyan, radius: 0.05 }),
];
arcs.forEach((a, i) => M.flowPacket(m, a.curve, 0.2 + i * 0.25, 3.4 + i * 0.25, { color: PAL.white, size: 0.13, loop: true }));

m.each((t) => {
  const red = t >= 3.5;
  arcs.forEach((a) => a.setColor(red ? PAL.red : PAL.cyan));
  hubs.forEach((h) => {
    h.userData.core.material.color.setHex(red ? PAL.red : PAL.emerald);
    h.userData.ring.material.color.setHex(red ? PAL.red : PAL.emerald);
    h.userData.halo.material.color.setHex(red ? PAL.red : PAL.emerald);
  });
});
M.pulseRing(m, [0, 0.05, 0], 3.5, 1.8, { color: PAL.red, maxR: 8.0 });
const netLbl = M.put(m, M.label(m, '11,000+ FLIGHTS HALTED', { h: 0.38, color: CSS.red, border: CSS.red, id: 'net' }), [0, 0.9, 2.5]);
M.pop(m, netLbl, 3.6);
M.hide(m, netLbl, 6.1);

// ── Scene 2: Exploded 3D Obsidian Server Stack (center: [12, 1.5, 0]) ──
const stack = M.group(
  M.slab(3.6, 0.55, 2.5, { accent: PAL.cyan }),
  M.slab(3.6, 0.55, 2.5, { accent: PAL.indigo, at: [0, 0.72, 0] }),
  M.slab(3.6, 0.55, 2.5, { accent: PAL.cyan, at: [0, 1.44, 0] }),
);
M.put(m, stack, [12, 0.6, 0]);
M.bob(m, stack, 0.08, 1.6);
M.explode(m, stack, 6.6, 1.05, { dur: 0.85 });

const corruptBlock = M.put(
  m,
  M.box(1.15, 0.78, 1.15, PAL.amber, {
    mat: M.obsidian(0x2a1804, { emissive: PAL.amber, emissiveIntensity: 0.65 }),
    edgeColor: PAL.amber,
    edgeOpacity: 0.95,
  }),
  [12, 5.2, 0],
);
M.pop(m, corruptBlock, 8.0);
M.move(m, corruptBlock, [12, 2.05, 0], 8.3, 0.65, 'in');
M.pulseRing(m, [12, 0.08, 0], 8.95, 1.6, { color: PAL.red, maxR: 6.5 });

const dbLbl = M.put(m, M.label(m, 'CORRUPT SYNC FILE', { h: 0.36, color: CSS.amber, border: CSS.amber, id: 'db', mono: true }), [12, 4.35, 0.6]);
M.pop(m, dbLbl, 8.2);
M.hide(m, dbLbl, 12.6);

m.each((t) => {
  if (t >= 8.95) {
    stack.children.forEach((s) => {
      s.userData.trim.material.color.setHex(PAL.red);
      s.userData.led.material.color.setHex(PAL.red);
      s.userData.halo.material.color.setHex(PAL.red);
    });
  } else {
    stack.children.forEach((s, idx) => {
      const c = idx === 1 ? PAL.indigo : PAL.cyan;
      s.userData.trim.material.color.setHex(c);
      s.userData.led.material.color.setHex(c);
      s.userData.halo.material.color.setHex(c);
    });
  }
});

// ── Scene 3: 3D Volumetric Bar Chart & Live Counter (center: [24, 1.8, 0]) ──
const chart = M.put(
  m,
  M.bars3D(m, [
    { value: 22, color: PAL.cyan },
    { value: 48, color: PAL.indigo },
    { value: 76, color: PAL.amber },
    { value: 100, color: PAL.red },
  ]),
  [24, 0.2, 0],
);
chart.userData.bars.forEach((b, i) => M.grow(m, b, 13.0 + i * 0.38, 0.55));
const delayLbl = M.put(m, M.label(m, '0 DELAYS', { h: 0.4, fit: '11,400 DELAYS', color: CSS.red, border: CSS.red, id: 'delays' }), [24, 4.75, 0.5]);
M.pop(m, delayLbl, 13.2);
M.counter(m, delayLbl, 13.3, 17.2, 0, 11400, (n) => `${Math.round(n).toLocaleString()} DELAYS`);
M.hide(m, delayLbl, 18.9);

// ── Continuous 3D Moving Camera Choreography ──
M.orbit(m, 0, 6.1, [0, 3.0, 0], [13.0, 10.6], [3.0, 1.6], -25, 35);
M.fit(m, 6.1, [stack], { dir: [0.5, 0.55, 1.15], pad: 1.45, dur: 1.3, whoosh: true });
M.shot(m, 8.8, { pos: [9.2, 3.8, 8.8], look: [12, 2.2, 0], dur: 3.0, ease: 'inOut' });
M.fit(m, 12.6, [chart], { dir: [-0.35, 0.55, 1.2], pad: 1.45, dur: 1.3, whoosh: true });
M.shot(m, 15.0, { pos: [27.5, 4.0, 9.8], look: [24, 2.3, 0], dur: 3.4, ease: 'inOut' });
M.shot(m, 18.8, { pos: [14.5, 8.5, 16.5], look: [12, 2.2, 0], dur: 2.8, ease: 'out', whoosh: true });

M.endCard(m, 21.6, 'follow for more');

// ── Kinetic Captions ──
M.captions(m, [
  { t: 0.3, text: 'one corrupted file', accent: ['corrupted'], color: CSS.red },
  { t: 3.4, text: 'froze every plane', accent: ['froze'], color: CSS.red },
  { t: 6.4, text: 'inside the core', accent: ['core'] },
  { t: 9.8, text: 'instant cascade', accent: ['cascade'], color: CSS.red },
  { t: 13.0, text: 'thousands grounded', accent: ['grounded'], color: CSS.red },
  { t: 16.5, text: 'one weak link', accent: ['weak'], color: CSS.amber },
]);

window.render = (t) => m.render(t);
window.DUR = DUR;
window.EV = [...m.ev, ...Object.entries(VO).map(([id, t]) => ({ type: 'vo', id, t }))].sort((a, b) => a.t - b.t);
window.TEXTS = () => m.texts();
m.render(parseFloat(new URLSearchParams(location.search).get('t') ?? '4'));
window.READY = true;
