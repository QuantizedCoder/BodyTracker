# Body3D — Measurement-Driven 3D Body Viewer

A self-contained, dependency-light 3D body visualization that renders a stylized
mannequin whose shape is **driven directly by real anthropometric measurements**
(tape circumferences in cm, bone breadths, height, body-fat %, muscle %). When the
measurements change, the body **morphs smoothly on the GPU** (650 ms crossfade)
instead of snapping.

No Blender, no GLB assets, no model downloads: the mesh is generated procedurally
in ~650 lines of JavaScript, and cross-section perimeters are solved numerically so
the rendered waist/hip/thigh sections *actually measure* what the tape did.

This guide explains how to drop it into **any** web project.

---

## 1. What you need to copy

| File | Size | Purpose |
|---|---|---|
| `body3d.js` | ~28 KB | The entire viewer (geometry, morphing, camera, labels, bootstrap) |
| `vendor/three.module.min.js` | ~670 KB | Three.js r160.1 as a vendored ES module |

`body3d.js` imports Three.js with a **relative path**:

```js
import * as THREE from './vendor/three.module.min.js';
```

Adjust this import to wherever you place Three.js. If your project already bundles
Three.js (npm), replace it with `import * as THREE from 'three';` — the code uses
only stable core APIs (`BufferGeometry`, `Mesh`, `MeshPhysicalMaterial`,
`PMREMGenerator`, `DirectionalLight`, `Matrix4`, `Vector3`) and works on any recent
Three.js release (r150+).

> **Why vendored?** The original app has a same-origin CSP (`script-src 'self'`),
> so CDN imports are forbidden. Vendoring keeps the viewer CSP-safe and
> offline-capable. If your project allows CDNs you may import from unpkg/jsdelivr
> instead, but self-hosting is recommended.

---

## 2. Quick start (any framework, 3 steps)

**Step 1 — load the script** (it's an ES module):

```html
<script type="module" src="./body3d.js"></script>
```

**Step 2 — render a mount div** wherever you want the viewer to appear:

```html
<div id="body3dMount" style="position:relative; width:100%; height:520px"></div>
```

The script polls for `#body3dMount` every 300 ms and attaches/detaches itself
automatically. This means it works with React/Vue/Svelte conditional rendering
**without any lifecycle wiring** — mount the div, the canvas appears; unmount it,
rendering stops. The div must be `position:relative` (or absolute/fixed) because
the canvas and label overlay are absolutely positioned inside it.

**Step 3 — push data** whenever your state changes:

```js
window.Body3D.update({
  sex: 'F',                       // 'F' | 'M' — affects estimated sections & proportions
  measurements: {
    estaturaCm: 165,              // height (drives global scale)
    pesoKg: 67.5,
    grasaPct: 31.8,               // body fat %  (roundness, belly/glute/bust factors)
    musculoPct: 33.6,             // muscle %    (deltoids, shoulders, neck)
    circ: {                       // tape circumferences, cm — all optional
      brazo: 29.8,                //   relaxed upper arm
      cintura: 79.5,              //   waist
      abdomen: 88.0,              //   abdomen (navel)
      cadera: 102.0,              //   hip
      musloSuperior: 61.0,        //   upper thigh
      musloInferior: 56.0,        //   lower thigh
      pantorrilla: 35.2,          //   calf
    },
    diametros: {
      bioestiloideo: 4.8,         // wrist (bi-styloid) breadth, cm — optional
    },
  },
  labels: [ /* see §4 — optional */ ],
  ui:     { /* see §5 — optional */ },
});
```

Calling `update()` on **every** render is fine and intended — it deduplicates
internally (`JSON.stringify` of sex+measurements) and is a no-op unless the shape
actually changed. When it *has* changed, the body crossfades to the new shape.

**Change the camera view programmatically:**

```js
window.Body3D.setView('front');   // 'front' | 'side' | 'back'
```

The camera glides to the requested angle (shortest path around the circle). Users
can also orbit freely: pointer-drag rotates, wheel/pinch zooms, and the model
auto-rotates slowly until the first interaction.

---

## 3. The measurement contract in detail

Every field is **optional**. Missing values get plausible fallbacks scaled from
height, BMI and sex, so a subject with partial data still renders a believable
body — but the more you provide, the more literal the model becomes.

| Field | Unit | Effect on the body |
|---|---|---|
| `sex` | `'F'`/`'M'` | Bust vs. chest construction, hip/shoulder ratios, default proportions |
| `estaturaCm` | cm | Global scale; every landmark is a fraction of height |
| `pesoKg` | kg | BMI, used only for fallback estimation of missing girths |
| `grasaPct` | % | Cross-section roundness, belly/glute/bust forward-back offsets |
| `musculoPct` | % | Deltoid size, shoulder width, neck girth |
| `circ.cintura` | cm | Waist section — perimeter solved to match exactly |
| `circ.abdomen` | cm | Abdomen section + belly protrusion (depth vs. waist) |
| `circ.cadera` | cm | Hip section + glute protrusion + leg spacing + A-pose arm angle |
| `circ.brazo` | cm | Mid-bicep, forearm and elbow sections |
| `circ.musloSuperior` | cm | Upper thigh section |
| `circ.musloInferior` | cm | Lower thigh + knee sections |
| `circ.pantorrilla` | cm | Calf + ankle sections |
| `diametros.bioestiloideo` | cm | Wrist and hand size |

Sections the app doesn't measure (bust/chest, underbust, neck, shoulders, head,
feet) are **estimated** from sex, height, fat % and muscle % — see
`deriveShape()` in `body3d.js`, all in one place and easy to re-tune.

### Adapting different key names

If your data model uses different keys (e.g. English names), just map them at the
call site — the viewer never reads your store directly:

```js
window.Body3D.update({
  sex: user.gender === 'male' ? 'M' : 'F',
  measurements: {
    estaturaCm: user.heightCm,
    pesoKg:     session.weightKg,
    grasaPct:   session.bodyFatPct,
    musculoPct: session.musclePct,
    circ: {
      brazo:          session.armCm,
      cintura:        session.waistCm,
      abdomen:        session.abdomenCm,
      cadera:         session.hipCm,
      musloSuperior:  session.upperThighCm,
      musloInferior:  session.lowerThighCm,
      pantorrilla:    session.calfCm,
    },
    diametros: { bioestiloideo: session.wristCm },
  },
});
```

---

## 4. Measurement labels (HTML chips with leader lines)

Pass `labels` to show floating measurement chips anchored to 3D points on the
body. Each chip renders `text · valueText · deltaText` and draws an SVG leader
line to its anchor; chips auto-arrange on the left/right edges and never overlap.

```js
labels: [
  {
    key: 'cintura',            // must be one of the anchor keys below
    text: 'Cintura',           // label name
    valueText: '79.5 cm',      // formatted value
    deltaText: '▼ 2.0',        // optional trend vs. previous session
    deltaColor: '#34c759',     // optional color for the delta
  },
  // ...
]
```

**Available anchor keys** (world-space points computed from the shape itself, so
they track the body during morphs):

- *Circumferences*: `brazo` (mid-bicep, right arm), `brazoContraido` (deltoid,
  right arm), `cintura` (waist, left), `abdomen` (right front), `cadera` (hip,
  left), `musloSuperior` (right thigh), `musloInferior` (left lower thigh),
  `pantorrilla` (left calf).
- *Skinfold caliper sites*: `tricep` (back of right arm), `bicep` (front of
  left arm), `subescapular` (left upper back), `crestaIliaca` (right side,
  above the hip bone), `supraespinal` (right front, above the iliac crest),
  `abdominal` (beside the navel), `muslo` (front of right thigh).
- *Bone breadths*: `bioestiloideo` (right wrist), `humeral` (left elbow),
  `femoral` (right knee).

A label may also carry an `anchor` field naming which anchor to point at,
letting several chips share one body point while keeping distinct identities:

```js
{ key: 'tricep', anchor: 'brazo', text: 'Tricep', valueText: '12.0 mm' }
```

When `anchor` is omitted, `key` doubles as the anchor name (the original
behavior).

To add a new anchor, extend the `anchors` object at the end of `deriveShape()` —
each is just a `THREE.Vector3` at a landmark height/radius, optionally transformed
by a limb matrix.

---

## 5. Theming (`ui` object)

The viewer has no hardcoded theme; pass your app's palette on every update so it
follows light/dark switches instantly:

```js
ui: {
  isDark: false,        // switches mannequin tint, env intensity, shadow opacity
  textStrong: '#111',   // chip value color
  subtext: '#888',      // chip label color
  line: '#aaa',         // leader-line + dot color
  chipBg: 'rgba(255,255,255,.85)',  // chip background
  border: 'rgba(0,0,0,.08)',        // chip border + floor ring color
}
```

Mannequin material: warm off-white `#f1efe9` in light mode, cool `#d8dade` in
dark mode (`_applyUi()` — change the two `material.color.set(...)` lines to
re-tint). The canvas clear color is transparent, so your page background shows
through.

---

## 6. Framework integration recipes

### Vanilla / server-rendered

Just include the script and the div; call `update()` after fetching data.

### React

```jsx
function BodyViewer({ sex, measurements, labels, ui }) {
  useEffect(() => {
    window.Body3D?.update({ sex, measurements, labels, ui });
  }); // every render — dedupe is internal
  return <div id="body3dMount" style={{ position: 'relative', flex: 1, minHeight: 300 }} />;
}
```

### Vue 3

```vue
<template><div id="body3dMount" style="position:relative;height:520px"/></template>
<script setup>
import { watchEffect } from 'vue';
const props = defineProps(['payload']);
watchEffect(() => window.Body3D?.update(props.payload));
</script>
```

### Svelte

```svelte
$: window.Body3D?.update(payload);
<div id="body3dMount" style="position:relative;height:520px"></div>
```

In all cases the 300 ms mount-poller handles attach/detach when the component
mounts/unmounts — no `onMounted`/`useEffect` cleanup needed. If you prefer an
explicit lifecycle instead of polling, delete the `setInterval` block at the
bottom of `body3d.js` and call `Body3D._viewer.attach(el)` / `.detach()` yourself.

---

## 7. How it works (architecture)

Understanding this makes the file easy to modify.

```
measurements (cm) ──► deriveShape() ──► control sections ──► Loft.fill() ──► Float32Array
                                                                       │
                              GPU morph crossfade (650 ms) ◄── Part.retarget()
```

1. **Circumference → cross-section solver.** Each body ring is a *superellipse*
   (n=2 circle → higher n boxier, since torsos aren't round). `solveAB(Ccm, k, n)`
   finds semi-axes with aspect ratio `k = depth/width` whose perimeter equals the
   measured circumference: Ramanujan's ellipse approximation seeds it, one numeric
   rescale against the sampled superellipse perimeter makes it exact. **The
   rendered waist truly measures the tape value.**

2. **Control sections → silhouette.** `deriveShape()` outputs ~10–16 control
   sections per body part (`{ t: height, a, b, n, ox, oy }` — `oy` is the
   front/back offset that creates belly, glutes and bust from measured depth
   differences). A **monotone cubic spline** (Fritsch–Carlson) interpolates
   between sections — it never overshoots, so the silhouette passes exactly
   through each measured girth without ripples.

3. **Fixed-topology lofts.** Seven parts: torso (110 rings × 48), two arms
   (48×28), two legs (64×36), two feet (26×28). The index buffer never changes —
   only vertex positions — which is what makes GPU morphing possible.

4. **GPU morph crossfade.** Each `Part` keeps the current body in `position` and
   the *next* body in `morphAttributes.position[0]` (plus matching normals,
   `morphTargetsRelative = false`). A new measurement set calls `retarget()` and
   animates `mesh.morphTargetInfluences[0]` 0→1 over 650 ms with cubic ease, then
   `commit()` swaps buffers. If an update lands mid-transition, `snapMix(e)` bakes
   the on-screen blend into `position` so the new morph starts from exactly what
   the user sees. Label anchors lerp in sync.

5. **Studio look without assets.** `buildEnvironment()` builds a tiny emissive
   "room" (softbox panels) and runs it through `PMREMGenerator` — an HDRI-quality
   environment map with zero file downloads. Add a key light with PCF-soft
   shadows, a rim light, `MeshPhysicalMaterial` with slight clearcoat/sheen,
   ACES filmic tone mapping, and a shadow-catcher disc + floor ring.

6. **Orbit camera.** Hand-rolled (no OrbitControls import needed): pointer drag =
   yaw/pitch, wheel/pinch = zoom, exponential damping, gentle auto-rotate until
   first interaction, `setView()` glides via shortest arc.

---

## 8. Tuning knobs (all in `body3d.js`)

| What | Where |
|---|---|
| Morph duration | `const TRANSITION_MS = 650` |
| Landmark heights (hip 0.53·H, waist 0.64·H, abdomen 0.60·H, bust 0.725·H, shoulder 0.815·H…) | the `torso` array in `deriveShape()` |
| Fat/muscle sensitivity | `fat`/`musc` normalization near the top of `deriveShape()` |
| Belly/glute/bust protrusion strength | `zAbd`, `zHip`, `zBust` factors |
| Mesh resolution | `Loft(rings, radial)` constructors in `Viewer.ensureRenderer()` |
| Camera FOV / default distance | `PerspectiveCamera(26, …)` and `distT = H * 2.6` |
| Lights & material | `ensureRenderer()` / `_applyUi()` |
| Mount poll id / rate | `getElementById('body3dMount')`, `setInterval(…, 300)` |

Mesh cost: ~13 k vertices / ~26 k triangles total — smooth on phones; a single
draw-call material shared by all parts.

---

## 9. Gotchas & requirements

- **ES module.** Load with `type="module"`. It touches `document`/`window`, so
  in SSR frameworks import it client-side only (e.g. Next.js `dynamic(…, { ssr:false })`
  or a plain `<script type="module">` tag).
- **Mount div sizing.** The viewer fills its mount via `ResizeObserver`. If the
  mount has zero height (common flexbox pitfall), you'll see nothing — give it
  `flex:1; min-height:300px` or an explicit height.
- **WebGL fallback.** If context creation fails, a "WebGL unavailable" message is
  shown in the mount instead of crashing.
- **Battery.** The RAF loop pauses automatically on `visibilitychange` (hidden
  tab) and when the mount div is removed.
- **CSP.** Fully same-origin-safe: no external fetches, no eval, fonts fall back
  to the system stack. (Three.js itself may need `'unsafe-eval'` absent in some
  minified builds — r160 module build does **not**.)
- **One instance.** The bootstrap creates a single global viewer for a single
  `#body3dMount`. For multiple simultaneous viewers, instantiate
  `new Viewer()` per mount and skip the global bootstrap.

---

## 10. Headless verification (optional but recommended)

The viewer renders fine in headless Chromium with SwiftShader — useful for CI
screenshots:

```js
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
// …navigate, open the tab containing #body3dMount, then:
const state = await page.evaluate(() => ({
  hasViewer: !!window.Body3D?._viewer?.renderer,
  chips: window.Body3D._viewer.chipEls.size,
}));
```

Screenshot after `setView('front'|'side'|'back')` + ~1.3 s settle time to let the
camera glide finish.

---

## 11. Minimal complete example

```html
<div id="body3dMount" style="position:relative;width:420px;height:640px"></div>
<script type="module">
  import './body3d.js';
  window.Body3D.update({
    sex: 'F',
    measurements: {
      estaturaCm: 165, pesoKg: 67.5, grasaPct: 31.8, musculoPct: 33.6,
      circ: { brazo: 29.8, cintura: 79.5, abdomen: 88, cadera: 102,
              musloSuperior: 61, musloInferior: 56, pantorrilla: 35.2 },
      diametros: { bioestiloideo: 4.8 },
    },
    labels: [
      { key: 'cintura', text: 'Waist', valueText: '79.5 cm', deltaText: '▼2.0', deltaColor: '#34c759' },
      { key: 'cadera',  text: 'Hip',   valueText: '102 cm' },
    ],
    ui: { isDark: false, textStrong: '#111', subtext: '#777',
          line: '#aaa', chipBg: 'rgba(255,255,255,.9)', border: 'rgba(0,0,0,.08)' },
  });
  // later, on new data: call update() again → the body morphs.
</script>
```
