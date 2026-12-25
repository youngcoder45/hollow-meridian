# Hollow Meridian

Sekiro-style posture combat in a misty autumn isometric arena. Hollow Meridian is a browser game built with plain HTML, CSS, Canvas 2D and JavaScript modules. There is no build step.

## Play

ES modules need HTTP, so serve the folder locally:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly with `file://` may be blocked by the browser's module rules. Use a local server instead.

Play with a keyboard and mouse, keyboard alone, on-screen touch controls, or a standard-mapped gamepad during a run. Use the title menu to start and select modes.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move (screen-relative) |
| Mouse or arrow keys | Aim facing and strikes |
| Left click / F | Strike. On a staggered foe: Deathblow |
| Right click / E | Tap to Deflect. Hold to Guard |
| Space | Dodge-step. Dodge **toward** a crimson thrust to Counter |
| Shift | Hop over amber sweeps |
| Q | Shockwave (costs 2 Spirit Emblems) |
| Esc / P | Pause and open settings |
| R | Return to menu after death or victory |

Tell shapes:

- White arc = standard attack. Deflect it or dodge out.
- Crimson line = perilous thrust. Dodge toward the attacker to Pierce-Counter it, or dodge out.
- Amber arc = perilous sweep. Hop over it with Shift.
- Violet circle with a hexagon inset = perilous grab. Dodge out. It cannot be blocked or deflected.

Deflects must face the attacker. Holding Guard reduces normal damage but builds posture; a grab ignores Guard.

## Features

- Four waves, five enemy archetypes and a two-phase boss (Matsuri, the Lantern Duelist).
- Posture, perfect deflects, perilous tells, deathblows, Pierce-Counters, hop counters and Ember Return revives.
- Distance-based player and enemy walk frames, bespoke combat poses, and visible contact frames for enemy strikes.
- Painted autumn arena, tree and lantern props, particles, hit flash, screen shake, camera states and a dynamic Duel camera.
- Ground telegraph decals that match the combat hitboxes, plus shape-and-colour perilous marks.
- Boss phase-two fire hazards are visible and audible.
- Minimap with player, enemy and camera markers.
- Menu attractor scene, settings, pause menu, end-of-run stats and reload-safe settings.
- Procedural audio: combat sounds, danger cues, ambience, a sparse taiko pulse and UI sounds. No external sound files are needed.

## Project layout

```text
index.html                  page and DOM overlays (menu, HUD, game over, settings)
css/style.css               styling
js/main.js                  boot, game loop, state, HUD and overlays
js/world.js                 waves, enemy AI, combat, hazards, camera, particles
js/combat.js                shared hitboxes and damage helpers
js/entities.js              Player, Enemy, Particle, FloatingText and constants
js/assets.js                painted world, prop baking, sheet loading and tints
js/render.js                canvas renderer, animations, fallbacks and HUD canvas
js/audio.js                 procedural Web Audio sounds and music
js/input.js                 keyboard and mouse state
js/settings.js              validated localStorage settings
js/sprite-manifest.js       generated sheet layout (from tools/prepare_sprites.py)
assets/                     source art and compact runtime sheets
assets/sprites/             compact WebP sprites and portraits used at runtime
tools/prepare_sprites.py    crops and scales source art into runtime sheets
scripts/check.mjs           static checks (syntax, IDs, assets)
scripts/check_assets.py     Pillow checks for sheet sizes and frame counts
tests/smoke.mjs             Playwright Firefox smoke test
```

## Asset pipeline

Runtime sheets are compact WebP files in `assets/sprites/`. The four large PNG strips in `assets/` are source art only; the game does not download them.

Regenerate the compact sheets and `js/sprite-manifest.js` after changing source art. See the [asset guide](docs/assets-and-sprites.md) for every source file.

```bash
python3 -m pip install -r requirements.txt
python3 tools/prepare_sprites.py
```

The renderer loads the sheets listed in `js/sprite-manifest.js` and animates frames from them. When a sheet is missing, a procedural fallback figure is drawn instead.

## Development checks

```bash
node scripts/check.mjs          # JS syntax, DOM IDs, asset paths and manifest
python3 scripts/check_assets.py # image dimensions and frame counts
npm test                        # runs scripts/check.mjs
npm ci
npx playwright install firefox chromium
npm run package:site
GAME_TEST_ROOT=dist npm run test:browser
GAME_TEST_ROOT=dist npm run test:browser -- chromium
```

CI runs static checks and both browser suites on pushed and proposed changes. Its Pages job publishes the exact site artifact that passed the browser suites. See the [release checklist](CONTRIBUTING.md#releasing).

## Design reference

`HOLLOW MERIDIAN Game Concept Document.md` is the original design brief. The current game implements its core posture loop, tells, deflects, deathblows and one boss. Ideas such as Tether, stealth, elevation, W/E/R combat arts, extra enemy types and the other two bosses are still roadmap material.

## Known limitations

- Gamepads control active gameplay. The title, Settings and Records use the browser interface.
- Art uses mirrored side-facing frames and procedural effects for several reactions and finishers.
- Settings, tutorial completion and personal records are saved in your browser. Runs and records are local.

## License

MIT. See `LICENSE`.
