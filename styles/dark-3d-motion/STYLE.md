# Dark 3D Motion Graphics — Style Prompt

> High-retention viral 3D motion graphics on a pitch-black studio void: obsidian glass slabs, glowing 3D networks, extruded data arcs, volumetric 3D charts, and floating depth motes — filmed in one continuous 3D moving camera flow.

## 1. Essence, and what it is not

- **Pure black studio void (`#03050a` / `#000000`)**: absolute darkness forces glowing neon accents, rim highlights, and 3D glass edges to punch off mobile OLED screens.
- **Always in 3D moving flow**: the camera never freezes on a flat 2D slide. Every beat is an eased 3D orbit, push-in, crane, lateral fly-through, or pull-back, layered with continuous subtle 3D parallax drift.
- **Real 3D geometry for every concept**: networks are 3D spheres with glowing Bezier arcs and travelling data packets; systems are dark obsidian slabs that stack and explode; numbers are 3D extruded pillars or volumetric counters; globes are 3D wireframe spheres.
- **Not**: pastel backgrounds, flat 2D vector slides, static text cards, hand-drawn sketch pads, or cluttered stock HUDs.

## 2. Materials & rendering

- **Three.js r170 WebGL (`kit/motion3d.js`)** with `ACESFilmicToneMapping`, exponential black fog (`FogExp2`), and dual colored rim lights (`#38bdf8` cyan + `#818cf8` indigo) plus a crisp white top key.
- **Obsidian & smoked-glass surfaces**: dark metallic/ceramic bodies (`#0c111d`, metalness ~0.72, roughness ~0.24) framed by crisp glowing `EdgesGeometry` neon outlines.
- **Emissive light & additive halos**: glowing cores, indicator LEDs, Bezier data streams (`M.arc` + `M.flowPacket`), and expanding 3D shockwave rings (`M.pulseRing`).
- **Spatial depth anchors**: a subtle dark floor grid (`M.voidGrid`) with faint concentric radar rings and drifting 3D depth particles (`M.dustMotes`) so every camera movement has palpable 3D parallax.

## 3. Colour logic

- **Background**: pitch-black `#03050a`.
- **Surfaces**: obsidian `#0c111d` and dark slate `#161f33`.
- **Primary data / system glow**: electric cyan `#38bdf8` or indigo `#818cf8`.
- **Success / active flow**: emerald `#10b981`.
- **Alert / failure / bottleneck**: signal crimson `#ef4444` or warm amber `#f59e0b`.
- Keep 80%+ of the stage dark/neutral so the 1–2 active glowing colors command instant eye focus.

## 4. Type & captions

- **Faces (bundled in `kit/fonts`)**: `Inter Tight` 800 for kinetic top captions and headlines; `JetBrains Mono` 500 for technical 3D callout tags and counters.
- **Kinetic top captions (`M.captions`)**: 1–4 punchy spoken keywords near `y ≈ 14.5%`, crisp white with a single glowing accent keyword (`cyan` or `red`) and dark drop halo. Revealed word-by-word on the spoken words.
- **3D world callouts (`M.label`)**: dark-glass pill badges (`rgba(11,16,29,0.9)` + 1 px cyan border) pinned to 3D objects, auto-facing the camera and fading cleanly before frame edges or the bottom 20% platform UI zone.

## 5. Motion quality

- **Continuous 3D flow**: camera moves (`M.shot`, `M.fit`, `M.orbit`) use cubic `inOut` / `out` easing with `1.0–1.8 s` glides, plus `m.drift` parallax so even held beats breathe in 3D space.
- **Snappy object choreography**: modules `M.pop` with `back` overshoot, `M.explode` vertically along assembly axes, `M.flowPacket` orbs race along 3D Bezier arcs, `M.pulseRing` shockwaves radiate on impacts, and `M.bars3D` extrude upward on beats.
- Never hold a dead frame longer than ~1.5 s.

## 6. Camera grammar

- **Opening hook (0–3 s)**: start mid-motion — an orbital sweep or push-in toward a glowing 3D globe, network, or hero assembly already alive with moving particles.
- **Dive inside**: smooth 3D dolly push-in (`M.fit`) into an exploded 3D stack or node hub as the key mechanism triggers.
- **Lateral glide**: track smoothly across 3D volumetric bars or sequential modules without hard cuts.
- **Recap pull-back**: crane up and pull back (`M.orbit`) to reveal the whole 3D system glowing against the black void.
- Keep subjects inside the middle 55% of a 9:16 vertical frame (above the bottom 20% UI zone and below the top 18% caption band).

## 7. Sound palette

- **Score**: modern dark electronic / synthwave pulse (115–128 BPM) with sub-bass weight, crisp arpeggios, and filtered pads ducked cleanly under narration.
- **Foley**: deep sub-bass impacts on shockwaves, crystalline digital clicks on node locks, clean air whooshes on camera sweeps, and subtle rising synth swells on 3D extrusions.
- **Voice**: confident, brisk explainer delivery (~175–190 WPM), −14 LUFS master.

## 8. Engine (`kit/motion3d.js`)

Copy the kit into the film folder first:

```sh
cp -r styles/dark-3d-motion/kit films/<name>/kit
```

Minimal `index.html`:

```html
<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#03050a;overflow:hidden}#stage{position:absolute;inset:0}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>
</head><body><div id="stage"></div><canvas id="ov"></canvas><script type="module" src="main.js"></script></body></html>
```

Key kit helpers: `M.stage`, `M.slab`, `M.node`, `M.arc`, `M.flowPacket`, `M.pulseRing`, `M.globe`, `M.bars3D`, `M.label`, `M.pop`, `M.hide`, `M.grow`, `M.explode`, `M.move`, `M.spin`, `M.bob`, `M.counter`, `M.shot`, `M.orbit`, `M.fit`, `M.captions`, `M.endCard`, `M.voTimes`, `M.loadWords`.

## 9. Pitfalls of the medium

- **Deterministic only**: never use `Math.random()` or `Date.now()` inside `render(t)` (use `M.rng(seed)` at setup time).
- **Avoid flat dark voids**: always keep `M.voidGrid` and `M.dustMotes` enabled and frame subjects with `M.fit` so the hero 3D geometry fills the safe box.
- **Do not edit `kit/`**: customize via `M.stage` options and `main.js`.
