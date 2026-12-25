# Architecture

Hollow Meridian is a dependency-free frontend game built with native ES modules, Canvas 2D, and Web Audio, served by a minimal Express server (`server.js`).

## Directory Structure

```text
/
├── index.html                 # Entry document + DOM overlays (menu, HUD, boss bar, end screen, settings)
├── server.js                  # Express static server on 0.0.0.0:3000
├── package.json               # Scripts (dev, start, build, lint) and express dependency
├── css/
│   └── style.css              # Menu, upgraded HUD, boss bar, end screen, settings, and responsive rules
├── js/
│   ├── main.js                # Game bootstrap, loop, pause/end flow, DOM HUD controller
│   ├── world.js               # World simulation, Camera, waves, AI, hazards, combat, scoring
│   ├── entities.js            # Constants (ATK, COL, TYPES, PAL) + Player, Enemy, Particle, FloatingText
│   ├── combat.js              # Pure hitbox geometry (HIT, playerHitbox, enemyHitbox, hitTest)
│   ├── render.js              # Canvas 2D renderer (world, decals, props, animated sprites, FX, minimap)
│   ├── assets.js              # Arena painter, tree sprite baker, props generator, WebP loader & tinter
│   ├── sprite-manifest.js     # Generated frame dimensions and asset paths
│   ├── audio.js               # Web Audio API procedural SFX, stereo perilous cues, wind & drone bed
│   ├── input.js               # Keyboard/mouse state with pressed/released edge detection
│   └── settings.js            # Settings state persisted to localStorage (hm_set)
├── assets/                    # Raw source PNGs + optimized WebP sheets/portraits in assets/sprites/
├── tools/
│   └── prepare_sprites.py     # Python/Pillow script that slices, crops, de-watermarks, and exports WebP sheets
├── docs/                      # Project documentation
└── archive/                   # Original single-file prototype HTML archives
```

## Module Data Flow

1. **`js/main.js` (`Game`)** creates `Assets`, `Renderer`, and `World`, binds UI buttons/settings, loads sprites asynchronously via `assets.load()`, and runs `requestAnimationFrame`.
2. **Each frame inside `loop(now)`:**
   - In `MENU`: drifts `menuCam` and calls `renderer.drawAttractor(...)`.
   - In `PLAYING` / end state: runs `world.update(Input, Audio)` in fixed 60 Hz steps, then draws the world and updates the HUD once per animation frame.
   - Calls `Input.update()` after each simulation step, or once per menu frame, so a press is available to the next simulation step and gets counted once.
3. **`js/world.js`** updates timers, hit-stop, player actions, enemies, separation, fire hazards, particles/text/damage numbers, wave transitions, Ember Return, scoring, and `Camera`.
4. **`js/render.js`** renders in distinct passes:
   - **World-space pass:** painted arena (`assets.world`), fire hazards, and ground telegraph decals (`drawDecal`).
   - **Screen-space depth-sorted pass:** props (`tree`, `o` torii, `l` lanterns, `b` banners) + player + enemies sorted by world `y`, followed by particles, damage numbers, and floating combat text.
   - **Post-process & overlay pass:** vignette, low-HP tint, hit flash, mist & falling maple leaves, wave banner, minimap, and opening combat tips.

## Camera State Machine (`Camera` in `js/world.js`)

| State | Trigger | Target Zoom (`base`) | Pitch (`ky`) | Hysteresis |
| --- | --- | --- | --- | --- |
| `o` (Open) | Default / enemies far away | `0.92 × SET.zoom` | `0.72` | `70` frames |
| `s` (Skirmish) | Enemy within `430` units | `1.04 × SET.zoom` | `0.68` | `70` frames |
| `d` (Duel) | Boss within `430` units, or 1 foe within `330` | `1.36 × SET.zoom` | `0.60` | `26` frames |

The camera also biases gently toward the nearest duel partner (`22%`) and cursor (`12%`, clamped), and adds a short zoom `punch` on heavy impacts, deflects, and counters.

## Audio Grammar (`js/audio.js`)

All audio is synthesized via the Web Audio API with no external audio files:
- **Perilous tell cues** use stereo panning (`createStereoPanner`) proportional to `(enemy.x - player.x) / 520`:
  - `thr`: rising metallic ring
  - `swp`: descending low bell
  - `grab`: detuned sawtooth hum
  - `std`: soft filtered breath
- **Ambience:** subtle `55 Hz` low-pass sine drone paired with LFO-modulated bandpass wind noise.
- **SFX:** `swing`, `hit`, `hurt`, `block`, `clash`, `deflect`, `perfect`, `dodge`, `hop`, `hopLand`, `shock`, `deathblow`, `revive`, `postureBreak`, `emblem`, `waveStart`, `bossAppear`, `victory`, and `death`.

## Server (`server.js`)

`server.js` creates an Express app serving static files from the project root with `dotfiles: 'ignore'` and `index: 'index.html'`, listening on `0.0.0.0` and `process.env.PORT || 3000`, with a wildcard fallback sending `index.html`.
