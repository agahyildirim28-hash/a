# Adoyen Gayrimenkul & İnşaat — Kurumsal Site

Dark, engineering-driven corporate site for **Adoyen Gayrimenkul & İnşaat**
(Bulancak / Giresun), centred on a full-screen Three.js "smart apartment
building" hero. All copy is in Turkish. Vanilla JS + Vite — no frameworks.

## Features

- **Three.js smart-building hero** — a 14-floor tower assembled from 84
  discrete apartment-unit meshes, each with its own `ShaderMaterial` and a
  procedurally "lit window" (warm amber) that pulses like a smart-home sensor.
- **Custom GLSL shaders** (`src/shaders.js`) — concrete base colour, front-face
  window band, per-unit pulse phase, camera-distance depth fade. No
  postprocessing.
- **Lenis smooth scroll** as the sole scroll source; scroll velocity spins the
  tower, scroll progress drives the camera descent.
- **GSAP + ScrollTrigger** text reveals (fire once, `top 82%`) on everything
  below the hero — the hero itself is never touched by GSAP.
- **Mouse parallax** (desktop only) tilts the building subtly.
- Sticky hero with a `page-stack` that slides over it; film-grain overlay via
  inline SVG `feTurbulence`; engineering-report section numbering (01–06).
- Brand palette fixed by the logo: red `#E30613` for UI accents, charcoal
  `#3A3A3A`, and a separate warm amber `#F5A623` reserved for the window light
  so the building texture never collides with the red.

## Install & run

```bash
npm install
npm run dev      # http://localhost:5173/
npm run build    # production build to dist/
npm run preview  # serve the production build
```

## Project structure

```
adoyen-insaat/
├── index.html            # semantic markup, Turkish copy, sections 01–06
├── package.json
├── vite.config.js
├── public/
│   ├── logo/
│   │   ├── adoyen-logo.svg   # brand lockup used in the header (as-is, via <img>)
│   │   └── adoyen-logo.png   # high-res transparent fallback
│   └── images/
│       └── project1.jpg … project8.jpg   # placeholder project images
└── src/
    ├── script.js         # entry: CONFIG, Three.js hero, Lenis, GSAP reveals
    ├── shaders.js        # named exports: vertexShader, fragmentShader
    └── styles.css        # all styling (plain CSS)
```

## CONFIG explained (`src/script.js`)

| Key | What it controls |
| --- | --- |
| `floors` / `unitsPerFloor` | Tower size: 14 × 6 = 84 unit meshes |
| `floorHeight` | Vertical distance between floors (unit height = `floorHeight − unitGap`) |
| `unitWidth` / `unitDepth` / `unitGap` | Size of each apartment box and the seam between floors |
| `buildingRadius` | Radius of the circle each floor's units sit on |
| `cameraZ` | Camera distance (mobile adds +2.5) |
| `cameraSmoothing` | Lerp factor for camera Y and tilt easing (lower = floatier) |
| `baseRotationSpeed` | Idle rotation of the tower per frame |
| `scrollRotationMultiplier` × `scrollMultiplier` | How strongly Lenis scroll velocity kicks the spin |
| `rotationDecay` | Per-frame decay of the scroll-induced spin (0.9 = smooth stop) |
| `cameraYMultiplier` | How far the camera descends over the full page scroll |
| `parallaxStrength` | Mouse-parallax tilt amplitude (desktop only) |
| `buildingOffsetY` | Vertical placement of the whole tower |
| `activeWindowRatio` | Fraction of units whose window is lit (0–1) |
| `pulseSpeed` | Flicker speed of lit windows (mirrored by `PULSE_SPEED` in `shaders.js`) |

## How it works

### Geometry — units and floors

Each apartment is its own `THREE.Mesh` sharing one `BoxGeometry` built by
`createUnitGeometry()`. The box's **front face keeps its 0→1 UVs** while every
other face is collapsed to `uv(0,0)`, so the fragment shader's window band can
only appear on the front. For every floor (`floorIndex` 0 = top), six units are
placed on a circle:

```
angle = unitIndex * (2π / unitsPerFloor)
x = sin(angle) * radius,  z = cos(angle) * radius
y = baseY - floorIndex * floorHeight
rotation.y = angle          // front face points outward
```

The radius tapers from `buildingRadius` at the base to `buildingRadius × 0.94`
at the top, giving the silhouette a subtle modern-tower narrowing. All units
live in one `THREE.Group` (`building`) offset by `buildingOffsetY`.

### Scroll → camera

Lenis reports `scroll / limit` as `state.scrollProgress` (0–1). Each frame the
target camera height is `-progress × cameraYMultiplier × 10`, eased toward with
`cameraSmoothing`, and the camera looks at `(0, cameraY × 0.4, 0)` — so
scrolling the page descends the camera along the tower.

### Lenis velocity → rotation

Every Lenis scroll event adds
`velocity × scrollRotationMultiplier × scrollMultiplier` to
`state.spinVelocity`. The render loop applies
`building.rotation.y += baseRotationSpeed + spinVelocity` and then decays the
spin by `rotationDecay` (×0.9 per frame) — fast scrolling whips the tower
around, and it eases back to its idle drift.

### Mouse parallax

Desktop only: the pointer position is normalised to −1…1 and mapped to target
tilt angles (`mouseY × parallaxStrength` on X, `mouseX × parallaxStrength ×
−0.5` on Z). The render loop lerps current tilt toward the target with
`cameraSmoothing` and applies it to the building group. On mobile/resize under
768 px the targets are zeroed.

### Replacing project images

Drop your photos into `public/images/` as `project1.jpg` … `project8.jpg`
(3:2 ratio recommended, ~1200×800). They are referenced from the Projects
section in `index.html`; swap the files or edit the `<img src>` paths there.
The header logo lives at `public/logo/adoyen-logo.svg` and is referenced as-is.

### Tuning the look

- Denser/livelier facade: raise `activeWindowRatio`, lower `pulseSpeed`.
- Slimmer/taller tower: raise `floors`, lower `buildingRadius` or `unitWidth`.
- Calmer scroll feel: lower `scrollRotationMultiplier` or raise `rotationDecay`
  toward 0.95; lower `cameraYMultiplier` for a shallower descent.
- Wider framing: raise `cameraZ`; move the tower with `buildingOffsetY`.
- Window colour lives in `src/shaders.js` (`vec3(0.96, 0.65, 0.14)` — the
  amber `--accent-warm`); the brand red stays in the UI only.
