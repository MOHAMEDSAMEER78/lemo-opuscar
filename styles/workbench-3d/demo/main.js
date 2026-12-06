// "Why your phone battery gets worse" — Workbench 3D Explainer style demo (26 s, 1080x1920).
// Everything is built once, every move is a key or an action on the kit timeline, and render(t) is pure.
// In a real film, VO comes from voices/dur.json + the line order, and words from voices/words.json (asr_check).
import * as K from '../kit/kit3d.js';
const { THREE, PAL } = K;

export const DUR = 26;
// Voice line starts (seconds). Lines follow each other with ~0.35 s air, as in the reference's 190 wpm delivery.
export const VO = { v1: 0.3, v2: 3.2, v3: 6.4, v4: 10.2, v5: 13.2, v6: 16.6, v7: 19.6 };
let words = null;
try { words = await (await fetch('voices/words.json')).json(); } catch { /* demo: reveal by stagger */ }

const k = await K.stage({ handle: '@reelforge' });
const set = K.workbench(k);
const Y = set.top;

// ── props ──
// The phone as layers, so it can open up like an exploded view.
const phone = K.group(
  K.box(2.2, 0.14, 4.2, PAL.dark),                                  // back
  K.box(1.8, 0.16, 2.6, PAL.silver, { at: [0, 0.14, -0.4] }),       // battery pouch
  K.box(1.9, 0.08, 1.1, PAL.pcb, { at: [0, 0.14, 1.4] }),           // board
  K.box(2.2, 0.08, 4.2, 0x3b4a5e, { at: [0, 0.3, 0] }),             // screen
);
K.put(k, phone, [-0.4, Y, 0.6]);
const battery = phone.children[1];

// The cell, cut open: cathode (red), separator (white), anode (dark) — three plates.
const cell = K.group(
  K.box(3.6, 0.5, 2.6, PAL.red, { at: [0, 0, 0] }),
  K.box(3.6, 0.12, 2.6, PAL.white, { at: [0, 0.5, 0] }),
  K.box(3.6, 0.5, 2.6, PAL.dark, { at: [0, 0.62, 0] }),
);
K.put(k, cell, [3.4, Y, 0.4]);
const plus = K.label(k, '+', { h: 0.5, color: K.CSS.red }); plus.position.set(5.6, Y + 0.3, 0.4);
const minus = K.label(k, '−', { h: 0.5 }); minus.position.set(5.6, Y + 0.95, 0.4);
k.scene.add(plus, minus);

const cycles = K.label(k, '0 cycles', { h: 0.55, bg: '#ffffff', id: 'cycles', fit: '500 cycles', onTop: true });
cycles.position.set(-2.4, Y + 2.4, 2.2);
const bars = K.put(k, K.props.bars(k, [1, 0.94, 0.89, 0.84, 0.8], PAL.green), [-3.4, Y, 0.6], null, 0.55);
const burger = K.put(k, K.props.burger(k), [3.2, Y, 1.0], null, 0.75);
const range = K.label(k, '20–80%', { h: 0.5, bg: '#ffffff', id: 'range', onTop: true }); range.position.set(0.8, Y + 2.1, 1.6);
k.scene.add(cycles, range);

// ── timeline ──
// 1. Hook: the phone lands on the mat as the question is asked.
K.drop(k, phone, 0.2, { height: 3 });
K.shot(k, 0, { pos: [7, 15, 17], look: [0, Y + 0.4, 0.4] });
K.shot(k, 0.4, { pos: [4.2, 11, 11.5], look: [-0.2, Y + 0.6, 0.4], dur: 2.6, ease: 'out' });

// 2. Open it up: the layers lift apart, the battery lights up.
K.explode(k, phone, 3.3, 0.9, { up: true, dur: 0.9 });
K.flash(k, battery, 4.6, 1.4);
K.shot(k, 3.2, { pos: [2.6, 10.5, 8.5], look: [-0.3, Y + 1.2, 0.4], dur: 1.0 });

// 3. Inside the cell: plates grow, ions stream from the red side to the dark side.
K.grow(k, cell, 6.4, 0.7);
K.pop(k, plus, 6.8); K.pop(k, minus, 6.9);
K.pour(k, 70, [3.4, Y + 4.5, 0.4], [3.4, Y + 1.2, 0.4], 7.4, 2.4, { r: 1.2, size: 0.14, colors: [PAL.yellow, PAL.lime, PAL.orange], until: 13.3 });
K.shot(k, 6.3, { pos: [8.5, 9.2, 8.5], look: [3.4, Y + 0.9, 0.4], dur: 1.1, whoosh: true });

// 4. Some get stuck: the anode shakes and flashes red.
K.shake(k, cell, 10.4, 0.5, 0.08);
K.flash(k, cell.children[2], 10.6, 1.6, { color: PAL.red });
K.shot(k, 10.2, { pos: [6.2, 8.4, 5.8], look: [3.4, Y + 1.0, 0.4], dur: 1.6 });

// 5. 500 cycles later: a counter runs and the capacity bars fall away.
K.pop(k, cycles, 13.2); K.counter(k, cycles, 13.3, 15.6, 0, 500, (n) => `${Math.round(n)} cycles`);
K.hide(k, cell, 13.0); K.hide(k, plus, 13.0); K.hide(k, minus, 13.0);
bars.children.forEach((b, i) => K.grow(k, b, 13.5 + i * 0.35, 0.5));
K.shot(k, 13.0, { pos: [-0.6, 11.2, 13.5], look: [-2.6, Y + 1.5, 0.9], dur: 1.2, whoosh: true });

// 6. Dies by lunch: the phone closes up, a burger lands beside it.
K.assemble(k, phone, 16.4);
K.drop(k, burger, 17.4, { height: 3 });
K.flash(k, phone.children[3], 18.0, 1.2, { color: PAL.red });
K.hide(k, cycles, 16.4); K.hide(k, bars, 16.4);
K.shot(k, 16.4, { pos: [5.2, 11.5, 12], look: [1.2, Y + 0.6, 0.8], dur: 1.2 });

// 7. The fix: keep it between 20 and 80 percent.
K.hide(k, burger, 19.5);
K.pop(k, range, 19.8);
K.flash(k, phone.children[3], 20.6, 2.0, { color: PAL.green });
K.shot(k, 19.6, { pos: [2.5, 12.5, 12.5], look: [0, Y + 1.4, 0.7], dur: 1.4 });

// 8. Pull back, end card.
K.shot(k, 23.0, { pos: [12, 17, 22], look: [0, Y + 1.2, 0], dur: 2.5, ease: 'out' });
K.hide(k, range, 23.2);
K.endCard(k, 23.6);

// ── captions: 1-4 words, keyword in red, at the spoken words ──
K.captions(k, [
  { t: 0.3, text: 'worse every year?', red: ['worse'] },
  { t: 3.2, text: 'open it up' },
  { t: 4.6, text: 'thin layers' },
  { t: 6.4, text: 'lithium ions', red: ['lithium'] },
  { t: 8.4, text: 'red side to black' },
  { t: 10.2, text: 'stuck for good', red: ['stuck'] },
  { t: 13.2, text: '500 cycles' },
  { t: 15.0, text: 'a fifth gone', red: ['gone'] },
  { t: 16.6, text: 'dies by lunch', red: ['dies'] },
  { t: 19.6, text: '20 to 80%' },
  { t: 21.6, text: 'lasts longer', red: ['longer'] },
], words, VO);

window.render = (t) => k.render(t);
window.DUR = DUR;
window.EV = [...k.ev, ...Object.entries(VO).map(([id, t]) => ({ type: 'vo', id, t }))].sort((a, b) => a.t - b.t);
window.TEXTS = () => k.texts();
k.render(parseFloat(new URLSearchParams(location.search).get('t') ?? '5'));
window.READY = true;
