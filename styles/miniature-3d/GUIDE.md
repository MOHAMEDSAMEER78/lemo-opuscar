# 3D MOTION CRAFT — how a premium 3D miniature film is made

Read this before the treatment of any film in a **3D & Miniature** style. STYLE.md of the film's style owns the look
(palette, subject, signature moves); this guide owns the craft that makes 3D read as *designed* instead of *coded*.
The kit (`styles/miniature-3d/kit/mini3d.js`) already does the hard parts: start from it, never from bare
`THREE.BoxGeometry` and a default light.

## 1. Why coded 3D usually looks cheap, and what the kit does about it

| Cheap 3D | Premium 3D | In the kit |
|---|---|---|
| One flat light, no shadows | Image-based studio light, a soft sun, contact shadows under everything | `M.stage({ look })` — light, environment, shadows that follow the camera |
| Everything in focus | A real lens: the subject sharp, foreground and background falling off (the miniature feel) | Depth of field focused on what the camera looks at, automatically |
| Hard-edged cubes and spheres standing in for things | Bevelled, rounded toy forms; objects a viewer recognises in half a second | `M.rbox`, `M.cyl` (filleted), `M.props.*` (~30 things) |
| Linear or sine motion | Springs, overshoot, bounce, anticipation; things *land* | `M.pop`, `M.drop`, `M.rise`, `M.wobble`, `ease.spring` |
| A static camera, or one that cuts between dead frames | A camera that always breathes and glides with purpose | `M.fit`, `M.orbit`, `M.shot` + constant drift |
| Pure saturated RGB on black | A graded palette: tinted shadows, warm highlights, vignette | the look's grade (post) |
| Text glued onto 3D planes, blurred and tiny | Crisp screen-space cards with a stem to the thing they name | `M.label` |

Never switch these off and never write your own post-processing: the kit scales its quality to the machine (full on a
GPU, lighter on software WebGL) so the stills you check look like the final render.

## 2. Pick the look (one per film)

`M.stage({ look })`, chosen from the topic and STYLE.md:

| look | When | Feels like |
|---|---|---|
| `toy` | everyday tech, how things work, cities, travel, money, everyday science | tilt-shift photo of a model town on a sunny morning |
| `clay` | soft, friendly, health, food, education, kids, calm explainers | pastel plasticine in a seamless studio |
| `plastic` | building / assembling, products made of parts, games, playful energy | glossy brick toys under softboxes |
| `glass` | premium product, AI, security, finance, "inside the machine", dark-stage tech | glass and satin on a black studio floor |
| `lowpoly` | nature, geography, growth over time, maps, climate | faceted low-poly island in late sun |
| `night` | cyber, crime, dark facts, the internet at night, anything "while you sleep" | a lit miniature city at dusk, windows glowing |

Mapping for library styles drawn with this kit: tilt-shift → `toy`, brick-toy → `plastic`, memphis-diorama → `clay`
(hard three-tone faces: `mat(m, c, 'flat')`), glass-product → `glass`, lowpoly-island → `lowpoly`. Their STYLE.md wins
on everything it specifies.

## 3. Build a world, not objects on a floor

- **A diorama per idea.** Each screen's idea lives on its own island / set (`M.island`), with the hero object plus
  3–8 supporting props that tell where we are (trees, a road, people, a car). Neighbouring sets 8–14 units apart.
- **No empty floor.** Fill the space around the sets: scatter trees and houses, roads, water (see the demo). In a
  vertical frame at least 70% of the picture is *things*, not floor. The layout check fails a frame that is one flat
  colour.
- **Real proportions, toy finish.** A phone is taller than wide and thin; a server is a rack, not a cube. Compose new
  props from 5–30 rounded parts when `M.props` has nothing that fits — never let a plain sphere stand for a thing.
- **Scale tells the story.** Tiny people next to big objects make the object important; a giant chip in a small town
  says "this runs everything".
- **One hero per shot.** The thing the line is about is the largest, most saturated, most lit object in frame;
  everything else is calmer (white, cream, grey, the look's pastels).

## 4. Camera language

- **The model-maker's eye**: high three-quarter (`dir: [0.4, 0.85, 1]`), looking down 30–45°. This angle plus the lens
  blur is what makes a scene read as a miniature. Eye level only for one dramatic moment.
- **Every shot is framed with `M.fit`** on the one or two things it is about; hand-typed `M.shot` only for a planned
  move. Medium shots most of the film; wide only for the opening, one scale reveal and the ending.
- **Moves have purpose**, one per screen: push in (focus), pull out (reveal / scale), slide sideways (follow a thing
  that travels), orbit 20–40° (show it's real 3D), crane up (reveal the whole system). 1.2–1.8 s each, `inOut`.
  Never two moves at once, never a move onto empty ground.
- **Arrive before the line.** The camera lands 0.2–0.4 s before the voice names the thing; the thing pops as the
  word is said.
- **Hold the payoff.** The last screen holds a composed frame at least 3 s (an orbit of ≤ 25° is fine).

## 5. Motion: things have weight

- Entrances: `M.pop` (spring), `M.drop` (falls and bounces: heavy things), `M.rise` (grows from the ground:
  buildings, bars, trees). Exits: `M.hide`. Stagger groups 0.08–0.15 s apart (`M.stagger`), never all at once.
- Travel: `M.packet` / `M.move` along `M.path` — data, money, parcels, messages move along visible routes.
- Reactions: `M.wobble` on impact, `M.spin` for machines, `M.bob` for things that float. Something in frame is always
  moving a little; nothing moves randomly.
- Timing grid: big beats on the voice's key words; small motion every 0.5–1 s so no frame is static.

## 6. Colour and light

- Stay inside the look's palette (`m.pal.*`): 1 hero colour + 1 accent + neutrals per shot. Saturated colour only on
  the subject.
- Glow is for meaning: `mat(m, c, 'glow')` on screens, LEDs, the packet, the one thing that matters — it blooms.
- Night / glass looks: light the hero with its own glow; keep 60% of the frame dark.

## 7. Text

- Captions: `M.captions` — 1–4 spoken key words per beat, the key word in the accent colour.
- Names: `M.label(m, 'DATA CENTRE', { on: rack })` — at most two cards in frame, 1–3 words, uppercase, popped when
  named and hidden before the next screen. Numbers with `M.counter`.
- Signs in the world (`M.props.sign`) only for place names the viewer reads at a glance.

## 8. The bar, in numbers

- Hero object ≥ 35% of the frame width in medium shots; captions ≥ 64 px; labels ≥ 52 px.
- Lens: the subject sharp, the frame's top and bottom 15% visibly soft (the look's blur does it when the camera looks
  down at the set from a fit shot).
- ≥ 4 different sets / compositions in a 30 s film; no shot held still for more than 2.5 s without motion in it.
- Before the render: stills at 3 key times compared with `styles/miniature-3d/look/*.jpg` — same richness of world,
  same light, same softness — and `check.sh` passing.

## 9. Page skeleton

```js
import * as M from './kit/mini3d.js';
const m = await M.stage({ look: 'toy', handle: '@reelforge' });
const { props } = M;
const { VO } = await M.voTimes();            // lines.json + voices/dur.json
const words = await M.loadWords();
// … sets, props, beats, M.fit shots, M.captions(m, cues, words, VO), M.endCard …
M.publish(m, DUR, VO);                       // window.render / DUR / EV / TEXTS / READY
```
index.html needs the import map for `three` **and** `three/addons/` (copy the demo's index.html).
