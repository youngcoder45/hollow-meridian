# Hollow Meridian Documentation

Welcome to the documentation for **Hollow Meridian**, a posture-driven isometric sword-duel game set in a misty autumn arena.

## Documentation Index

| Document | Contents |
| --- | --- |
| [Getting Started](./getting-started.md) | Requirements, running the Node.js/Express server, npm scripts, controls, and saved settings |
| [Gameplay & Combat](./gameplay-and-combat.md) | Posture, deflects, guard jam, perilous tells, hitboxes, Shockwave, Ember Return lives, and scoring |
| [Enemies & Waves](./enemies-and-waves.md) | All four waves, enemy archetype stats, Lantern Revenant revival, and Matsuri's two-phase boss fight |
| [Architecture](./architecture.md) | File layout, ES module overview, game loop, camera state machine, renderer pipeline, and Web Audio |
| [Assets & Sprites](./assets-and-sprites.md) | Sprite sheets, manifest schema, luminance tinting, portraits, `prepare_sprites.py`, and fallbacks |
| [UI & HUD](./ui-and-hud.md) | Main menu, in-game HUD layout (hearts, scoreboard, combat tally, boss bar), settings, and end screen |

## Quick Overview

- **Genre:** Isometric posture-based melee action (4-wave gauntlet + boss duel)
- **Tech Stack:** HTML5 Canvas 2D, vanilla ES Modules, CSS, Web Audio API, served by Express (`server.js`)
- **Controls:** Keyboard (`W A S D`, `Space`, `Shift`, `Q`, `Esc`/`P`, `R`) and Mouse (aim, Left Click strike/deathblow, Right Click deflect/guard)
- **Persistence:** Browser `localStorage` for user settings (`hm_set`) and personal best score (`hm_best_score`)
