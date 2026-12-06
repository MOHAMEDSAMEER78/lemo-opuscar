# Workbench 3D Explainer — Style Prompt

A Reelforge style. Viral vertical explainers ("why can't anyone just copy X?", "what's really inside Y?") told with
toy-like low-poly 3D objects on a maker's workbench: every claim becomes a physical object you can see, take apart,
stack, pour, weigh against a bus. Modeled on a 132-second reference reel analysed frame by frame and sound by sound;
take its recipe, never its subject.

## 1. Essence, and what it is not

- One persistent, cosy 3D world: a wooden desk, a blue grid cutting mat, a pegboard of tools, a monitor, a lamp, a mug.
  The story leaves it only for a bigger stage (a factory floor next to a school bus, a close-up of a machine's inside)
  and comes back.
- Objects carry the argument. A number is a pile, a stack, a counter, a comparison prop. A comparison is two objects
  side by side. A process is an object that opens up, pours, grows or gets hit by a beam.
- Something new happens every 1–2 seconds, and the camera never stops moving.
- Not: stock 3D, realistic PBR, glowing sci-fi HUDs, floating text cards, slides, talking heads, dark moody palettes.

## 2. Materials & rendering

- Toon shading (3-step gradient), flat saturated colours, soft key-light shadows on the desk, black ink outlines on
  every prop (the kit does all of this: `kit/kit3d.js`).
- Props are built from boxes, cylinders, spheres, cones and domes — chunky, rounded proportions, slightly toy-like.
  Real silhouettes and proportions (a graphics card has a long PCB, a shroud, three fans), simplified, never wrong.
- No textures except the grid mat, labels and the occasional printed word on a block ("CUDA", "SINCE 2006").

## 3. Colour logic

- World: mint wall `#cfe9dd`, warm wood `#e8c08a`, blue mat `#8fc3e3`, pegboard `#f3dcb4`, cream floor.
- Props in clean saturated colours (`PAL` in the kit): PCB green, silver, copper, yellow, blue, red, purple, teal.
- **Lime `#d6f23a` is the "look at this" colour**: one object at a time flashes lime when the voice names it
  (`K.flash`). **Red `#e5383b` is the alarm/keyword colour**: wrong, impossible, millions, nobody.
- Never more than one flashing object at once.

## 4. Type & captions

- Captions, not subtitles: 1–4 words at the top of the frame (y ≈ 14%), bold rounded sans (Rubik ExtraBold, shipped in
  `kit/fonts`), black with a thin white edge, **one keyword in red** when it carries the punch ("**millions**",
  "not even **close**"). They reveal word by word on the spoken words (`K.captions` with `voices/words.json`).
- A caption is the beat's key phrase, never the whole sentence: "just copy it?", "hundreds of parts",
  "608 mm²", "a 3D city", "taste ≠ recipe", "180 tons", "only 1 company on Earth".
- 3D labels (`K.label`) only for names and numbers that belong ON an object: a chip's name, a block's word, a counter.
- Burned-in full-sentence subtitles are NOT used. Deliver subtitles_<lang>.srt anyway (full sentences).

## 5. Motion quality

- Snappy and physical: objects drop and bounce (`K.drop`), pop in with overshoot (`K.pop`), fly apart in exploded
  views (`K.explode`), stack (`K.stack`), grow (`K.grow`), pour into piles (`K.pour`), shake on "wrong" (`K.shake`).
- Every voice line gets at least two actions; most get three. Idle time on screen never exceeds ~1.5 s.
- Exits are as quick as entrances (`K.hide`, 0.3 s). Clear the desk between ideas — the next idea needs room.

## 6. Camera grammar

- Always moving: every beat is a new `K.shot` (1–1.5 s eased move), and the kit adds a slow drift on top so even a
  "held" frame breathes. Hard cuts (`cut: true`) only between stages (desk → factory) and on big reveals.
- High three-quarter angle onto the desk for setup (pos ≈ [6, 15, 17], look at the desk), push in to a close
  three-quarter for detail (≈ [3, 9, 8]), dive straight down for "inside" moments, pull back wide for scale and for
  the ending.
- Vertical frame: the subject sits in the middle 55% of the height; the top 18% is the caption's; keep the bottom 20%
  free of anything important (platform UI).
- Shot sizes: most shots frame one or two objects (`K.fit` on them) so they are big on a phone; whole-system wide
  shots only for the opening, one scale moment and the recap (the layout check fails a film that is more than half
  wide). Reveal objects as the story reaches them, so medium shots stay clean.
- The set stays in the picture: the object sits ON the desk with the mat, the desk edge and the wall around it
  (`look/*.jpg` shows how it should read). The kit keeps the camera at least `K.MIN_SHOT` (7) units from what it
  looks at and pulls nearer shots back; a real close-up needs `close: true` (`K.fit(..., { close: true })`), at most
  three in a film. A frame where one flat colour fills the picture is a mistake, not a close-up.

## 7. Sound palette

- **Voice** (the spine): one male narrator, confident, curious, fast: about **190 words per minute**, sentences of
  2–3 seconds, 0.3–0.4 s of air between them, a wide expressive pitch (questions rise, punchlines land). Kokoro
  `am_puck` (lively) or `am_michael` (warm) at speed 1.1–1.15; check the pace with the durations in voices/dur.json.
- **Music**: a continuous, light, driving bed (pizzicato / marimba / plucked synth / soft beat, 110–125 BPM) sitting
  about 7–9 dB under the voice the whole way, never silent. It lifts at the turn of each level and drops out for one
  beat before the twist.
- **Sound effects** on every action, from `window.EV` (the kit records them: pop, clack, whoosh, crash, thump, ding,
  click): tactile and small — pops, clicks, whooshes, a thud for a brick, a zap for a beam. Two to three per second
  at the busiest.
- Mix to −14 LUFS; the voice always on top.

## 8. Native moves (the reference's devices — reuse them on any topic)

1. **The naive question hook (0–3 s)**: the object on the desk, the question on screen ("just copy it?").
2. **Scale comparison**: the subject next to things people know (tank, plane, bus, building, a pile of coins),
   numbers as piles of parts or stacks.
3. **Exploded view**: the subject flies apart in layers (`K.explode(..., { up: true })`), the key part flashes lime.
4. **Dive inside**: the camera pushes into one part; it grows to fill the desk (a die becomes a city of layers,
   `K.layerStack`).
5. **The audience interrupt (~30%)**: "so just draw the blueprint, right?" → "not even close" (red), a shake.
6. **Physical metaphor**: an everyday object stands in for the abstract claim (burger + "RECIPE ???" for
   reverse-engineering, a railway gauge for lock-in, a brick for a ruined chip).
7. **Escalating levels**: the story climbs 3–4 levels, each harder than the last (design → manufacturing machine →
   ecosystem); each level gets a stage change or a big prop.
8. **Extreme physics close-up**: beams (`K.beam`), droplets, glowing points, numbers counting up (`K.counter`).
9. **The recap pull-back**: the camera pulls back over everything built so far; three words name the three parts.
10. **CTA end card**: "follow for more" (`K.endCard`).

## 8b. DSA and system-design explainers (`kit/dsa.js`)

The same world works for algorithms and architecture: abstract things become toys on the desk.

- **Data structures**: `D.array(k, values, { at, cols })` (numbered blocks; `cols: 4` wraps 8+ cells into rows so they
  stay readable in a vertical frame), `D.compare`, `D.swap` (cells arc over each other), `D.mark` (sorted/visited/
  found colours), `D.pointer` (a red marker hopping between cells), `D.stackDS` (push/pop plates), `D.queue`
  (enqueue/dequeue on a conveyor), `D.linkedList`, `D.tree` (level-order array → balls on rods), `D.graph`,
  `D.visit` (BFS/DFS order lights up).
- **System design**: `D.component(k, kind, name, at)` with kind client, phone, user, server, db, cache, lb, queue,
  cdn, gateway, worker, storage, cloud — each with a name card that faces the camera and never gets too small to
  read. `D.pipe(k, a, b)` connects two components; `D.packet`, `D.flow` (a stream), `D.roundTrip` (request out,
  reply back) send glowing packets through it; `D.fail` takes a component down (red, shake, tilt).
- **Composition for vertical**: lay a system out front to back (the client at the front of the desk, storage at the
  back), so a request travels down the screen and the layout fills the tall frame; at most 2–3 components across.
  Wide shots of the whole system look down steeply (`K.fit(k, t, parts, { dir: [0, 3, 0.55] })`); detail shots
  frame 2–4 components at a lower angle.
- **Algorithm pacing**: one step per beat of the voice (compare → move → mark); show the invariant visually (the
  discarded half greys out, the sorted part turns green); end each algorithm on its complexity as a caption
  ("log n steps", "O(n²) swaps").
- `styles/workbench-3d/demo-systems/` is a complete example: binary search, then one web request through a load
  balancer, two APIs, a cache and a database, with a server failing and traffic rerouting.

## 9. Pitfalls of the medium

- A prop not added to the scene doesn't show: use `K.put(k, obj, at)` for every top-level object.
- Never put text in the 3D world that isn't on an object; captions do the talking.
- Do not hand-type a TEXTS list: `window.TEXTS = () => k.texts()` reports captions and labels as they are drawn.
- Keep props a few dozen primitives each; the CPU fallback renders WebGL in software.
- Deterministic only: no Math.random (use `K.rng(seed)`), no Date, no state carried from frame to frame.
- Don't let the camera sit on the empty mat between ideas: the next object is already dropping as the move lands.

## 10. Engine

Copy the kit into your film folder first, so the film carries everything it needs (a Colab GPU render unpacks only
the film folder):

```sh
cp -r styles/workbench-3d/kit films/<name>/kit
```

`index.html` (vertical) — the import map points at the library's three.js:

```html
<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#cfe9dd;overflow:hidden}#stage{position:absolute;inset:0}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>
</head><body><div id="stage"></div><canvas id="ov"></canvas><script type="module" src="main.js"></script></body></html>
```

`main.js` skeleton:

```js
import * as K from './kit/kit3d.js';
const { PAL } = K;
const { VO, end } = await K.voTimes();            // line starts from lines.json + voices/dur.json
const words = await K.loadWords();                // voices/words.json (after asr_check.py)
const k = await K.stage({ handle: '@yourchannel' });
const set = K.workbench(k); const Y = set.top;    // desk surface height
const gpu = K.put(k, K.props.gpu(k), [0, Y, 0.4]);
K.drop(k, gpu, VO.l1);                             // actions take the time they start
K.explode(k, gpu, VO.l2 + 0.4, 0.9, { up: true });
K.flash(k, gpu.getObjectByName('die'), VO.l2 + 1.6);
K.fit(k, 0, [gpu], { dir: [0.4, 1.3, 1.1], cut: true });   // frame the GPU from a high three-quarter
K.fit(k, VO.l2, [gpu], { dir: [0.3, 0.9, 1], pad: 1.1 });  // closer and lower as it opens
K.captions(k, [{ t: VO.l1, text: 'just copy it?', red: ['copy'] }, …], words, VO);
K.endCard(k, end - 1.5);
export const DUR = end + 2;
window.render = (t) => k.render(t); window.DUR = DUR;
window.EV = [...k.ev, ...Object.entries(VO).map(([id, t]) => ({ type: 'vo', id, t }))].sort((a, b) => a.t - b.t);
window.TEXTS = () => k.texts(); k.render(1); window.READY = true;
```

Kit reference (all in `kit/kit3d.js`, documented at each function):

- Stage and sets: `stage`, `workbench` (returns `top`, `spots`), `factory`, `studio`.
- Building: `box`, `cyl`, `sphere`, `cone`, `dome`, `ring`, `group`, `place`, `put`, `label` (options: bg, onTop, face,
  minPx, fit, pass), `arrow`, `layerStack`,
  and `props.*`: gpu, chip, board, monitor, laptop, phone, battery, server, bus, car, truck, tank, plane, rocket,
  building, house, tree, globe, coin, coins, moneyBag, bulb, gear, robotArm, microscope, magnifier, burger, book,
  person, block (labelled), bars, crate, droplet, flame, machine, toyTrain, sheet. Compose new props from the
  primitives the same way (a group of 5–30 primitives with real proportions).
- Actions (time-based, record sound events): `pop`, `hide`, `showAt`, `drop`, `move`, `turn`, `scaleTo`, `explode`,
  `assemble`, `stack`, `grow`, `pour`, `spin`, `shake`, `bob`, `flash`, `follow`, `beam`, `counter`, low-level `key`.
- Camera: `fit(k, t, targets, { dir, pad, dur, lift, close })` frames objects automatically — use it for almost every
  shot; `shot(k, t, { pos, look, dur, ease, fov, cut, whoosh, close })` only for a deliberate, hand-placed move.
  Both stay at least `MIN_SHOT` units away unless `close: true`.
- Captions and end: `captions(k, cues, words, VO, { plate })` (`plate: true` puts a white plate behind the words
  for busy backgrounds; it grows with the words shown), `endCard(k, t, text)`.
- Framing helpers built in: name cards that reach the frame edge (or the platform-UI zone at the bottom of a
  vertical frame) fade out instead of being cut; `workbench(k, { front })` extends the desk towards the camera
  (7 units by default in vertical) so the bottom of the frame is desk, not floor. Don't edit the kit: change what
  you need through these options in main.js.
- Timing: `voTimes`, `loadWords`, `ease`, `rng`.

The demo (`styles/workbench-3d/demo/`) is a complete small film built this way.

## 11. Variation space

- Stages: desk (default), factory floor, a pastel studio, a city street of `building`s, a kitchen counter
  (a desk with different props).
- Palette swaps per topic: keep mint/wood/blue for tech; warmer cream/terracotta for food and history; cooler
  grey-blue for industry. The lime highlight and red keyword stay.
- Length: 45–90 s for most topics; longer only with more levels, never slower pacing.
