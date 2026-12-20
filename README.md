# Hollow Meridian

Sekiro-style posture combat in a Dota-style isometric arena — rebuilt from the
original single-file prototype into a properly organised, better-looking web
game.

## What changed

- **File organisation** — everything is split into modules instead of one
  monolithic HTML file:
  - `index.html` — page + DOM overlays (menu, HUD, game over, settings)
  - `css/style.css` — all styling
  - `js/main.js` — boot, game loop, state machine, pause, HUD updates
  - `js/world.js` — camera, waves, spawning, enemy AI, combat, stats, damage
    numbers, atmospheric leaves
  - `js/combat.js` — hit-testing & damage math
  - `js/entities.js` — Player, Enemy, Particle, FloatingText, constants
  - `js/render.js` — canvas rendering (world, figures, effects, post-process,
    minimap, tips, end stats)
  - `js/audio.js` — procedural sound (Web Audio API, no external files)
  - `js/assets.js` — procedurally painted background & effects canvases
  - `js/settings.js` — settings state with localStorage persistence
- **Better background** — a painted misty autumn Sengoku arena: sky gradient,
  horizon glow, distant mountains, torii gate, maple trees, stone lanterns,
  grass tufts, fallen leaves, arena boundary ring, animated fog and mist.
- **Better main screen** — atmospheric title menu with the "Hollow Meridian"
  seal, tagline, start / controls / settings / sound buttons, controls panel
  and an idle attractor scene behind it.
- **Better figures** — drawn player/enemy silhouettes with torsos, limbs,
  weapons, head shadows, posture-break auras and a lantern aura for the boss.
- **Settings panel** — master volume, camera zoom, screen shake, atmosphere,
  damage numbers and difficulty (Gentle / Standard / Brutal), persisted to
  `localStorage`. Pause with **Esc** or **P**.
- **Damage numbers** — floating hit/damage text toggled from settings.
- **Stats & end screen** — time, slain, deflects (perfect), deathblows,
  counters, dodges and accuracy shown on game over / victory.
- **Minimap** — bottom-right radar showing player, enemies and camera frame.
- **Tips** — rotating combat hints during the opening moments.
- **Better combat feel** — screen shake, hit flash, parry/clash sparks, blood,
  floating combat text ("Perfect Deflect", "Pierce Counter", "Hop",
  "Deathblow"), posture bars above enemies, boss health UI, vignette and
  low-health tint.
- **Camera states** — Open / Skirmish / Duel with dynamic zoom, pitch and
  duel yaw toward the enemy.
- **No external assets** — all graphics are painted to canvas at load time and
  all audio is synthesised, so the game runs by just opening `index.html`.

## Controls

| Input | Action |
|-------|--------|
| W A S D | Move (screen-relative) |
| Mouse | Aim your facing / strikes |
| Left Click | Strike • on a staggered foe: Deathblow |
| Right Click | Tap to Deflect • Hold to Guard |
| Space | Dodge-step • dodge **toward** a crimson thrust to Counter |
| Shift | Hop over amber sweeps |
| Q | Shockwave (2 Spirit Emblems) |
| Esc / P | Pause & open settings |
| R | Return to menu (after game over) |

- White outline = deflectable attack
- Crimson line = perilous thrust → dodge toward the enemy
- Amber ring = perilous sweep → hop
- Violet circle = perilous grab → dodge out, cannot be blocked

## Running the game

Open `index.html` in a modern browser.

Because the code uses ES modules, some browsers block module imports when the
page is opened directly from `file://`. If you see a blank screen or a CORS
error, serve the folder locally, e.g.:

```bash
# Python 3
python3 -m http.server 8000
# then open http://localhost:8000

# Node (if you have http-server)
npx http-server -p 8000
```

Sound is unlocked by clicking "Begin the hunt" (a user gesture).

## Design basis

The combat systems (posture, deflect windows, perilous tells, deathblows,
Ember Return, camera states) follow `HOLLOW MERIDIAN Game Concept Document.md`,
kept in the project root as the design reference. The old monolithic prototype
is archived under `archive/`.
