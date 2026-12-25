# Hollow Meridian — Re-Audit

Date: 2026-12-25  
Repository: `~/Documents/game`  
Previous audit: the repository did not start in Firefox and had no CI or project safeguards.

## 1. Current status

**The game now runs and is playable in Firefox.** All critical startup blockers and the combat/input bugs from the first audit are fixed. Missing animation actions are covered by compact sprite-sheet animation, overlays and completed procedural fallback figures. Missing audio cues were added. CI, templates, license, checks, tests and docs are now in the repository.

A second pass also found and fixed a hidden input bug: edge detection cleared `pressed()` / `btnPressed()` before gameplay read it, so Space dodge, Shift hop, Q shockwave and right-click deflect taps were unreliable.

## 2. Verification performed

### Static checks

```text
node scripts/check.mjs       -> all checks passed
python3 scripts/check_assets.py -> all checks passed
```

Checked:

- syntax of all 10 JS modules,
- local ES module imports against exports,
- 40 HTML ids used by JS,
- 5 compact sprite sheets and 2 portraits,
- all asset references exist,
- audio helpers called by gameplay exist,
- runtime code does not request the large source PNG strips.

### Browser checks

Tested in **Mozilla Firefox 162.0.2** (headless, local HTTP server) and **Playwright Firefox 162.0.1**.

`npm run test:browser` passed. It checks:

- no page errors or console errors,
- compact sprite sheets loaded,
- canvas resized to the viewport (1366×682 in the manual test),
- menu controls toggle and `aria-expanded` updates,
- Begin the hunt hides the menu and starts the run,
- HUD shows **Wave 1 of 4**,
- ShiftLeft starts a hop,
- dodge i-frames and deflect frames expire,
- front deflect succeeds, attacks from behind are not deflected, grab ignores guard,
- Escape pauses and Resume continues,
- end screen shows stats,
- R returns to the menu.

Manual Firefox checks additionally confirmed:

- menu attractor scene renders with painted arena and both characters,
- HUD portraits, health, posture, emblems, revive charges and Q indicator render,
- minimap shows player, enemy markers and camera frame,
- boss phase two creates visible fire hazard circles and boss HUD with portrait and pips,
- pause/resume, game-over stats and R-to-menu work with zero runtime errors.

### Not verified

- Audio output was not listened to in headless mode. Audio functions execute without errors, but subjective sound quality needs a human listen.
- A full human playthrough of all four waves was not completed. Boss phase two was triggered through the debug handle for rendering verification; wave/deflect/deathblow logic was checked through code and targeted assertions.
- The GitHub Actions workflow was not run on GitHub from this environment. The same static checks and browser smoke test passed locally.
- Safari, Chromium and mobile/touch devices were not tested.

## 3. First-audit issues and fixes

| ID | Issue | Status |
| --- | --- | --- |
| P0-1 | `js/main.js` syntax error / stray constructor code | **Fixed.** Constructor and methods are valid; `node --check` passes. |
| P0-2 | Missing `Assets.loadSprites()` | **Fixed.** `Game.init()` awaits `Assets.load()`; alias kept. |
| P0-3 | Missing `Renderer.resize()` | **Fixed.** Resizes backing canvas with DPR and stores CSS dimensions. |
| P0-4 | Missing `drawMark`, `drawBars`, `drawAtmosphere` | **Fixed.** Implemented; perilous mark uses shape + colour, enemies show health/posture bars. |
| P0-5 | Hero fallback used `cam` out of scope | **Fixed.** Fallback no longer uses `cam` and uses one transform. |
| P0-6 | Enemy fallback was truncated | **Fixed.** Complete body, legs, armour, weapon, boss lantern and stagger drawing. |
| P0-7 | Double fallback transform / `NaN` player bar | **Fixed.** One fallback transform; enemy bars are separate and use valid values. |
| P0-8 | Double loop and double UI binding | **Fixed.** One `init()` path, one `bindUI()` call and one `requestAnimationFrame` loop. |
| P0-9 | Background offset from arena | **Fixed.** Background draws centered at `-worldW/2, -worldH/2`. |
| P1-1 | Deflect timer never expired | **Fixed.** `P.def` decreases each simulation frame. |
| P1-2 | Dodge i-frames never expired | **Fixed.** `P.iv` decreases each simulation frame. |
| P1-3 | Shift hop never fired | **Fixed.** Checks `ShiftLeft` and `ShiftRight`. |
| P1-4 | R key missing after end screen | **Fixed.** R returns to menu from death or victory; hint and controls agree. |
| P1-5 | Boss hazards were invisible | **Fixed.** `drawHazards()` draws warning rings and active fire; ignite/burn sounds added. |
| P1-6 | Telegraphs did not match hitboxes | **Fixed.** Decals now use shared `HIT` dimensions for thrust, sweep, grab and standard arcs. |
| P1-7 | Accuracy could exceed 100% | **Fixed.** Q counts as a swing and display caps accuracy at 100%. |
| P1-8 | Guard/deflect rule mismatches | **Fixed.** Grab ignores guard; deflect requires facing the attacker; window constants are used. Holding guard still starts with a short deflect window, then continues as guard. |
| P1-9 | End stats hidden under overlay | **Fixed.** Stats are in the game-over DOM panel and use bounded numeric values. |
| P1-10 | Minimap missing enemies and camera | **Fixed.** Enemy markers and camera frame are drawn. |
| P1-11 | Attractor health bar `NaN` | **Fixed.** Attractor entities have valid values; bars only render for live enemies. |
| P1-12 | Settings/stale state assumptions | **Fixed.** Settings loaded with limits, mute persisted, `World.toMenu()` clears transient state. |
| — | Input edge detection cleared before use | **Fixed (new finding).** `Input.update()` now runs at the end of the frame. |
| — | World-space draw loop applied camera twice to screen-space entities/effects | **Fixed (new finding).** World layer and screen layer now use separate transforms. |
| — | First wave HUD showed `Wave 0 of 4` | **Fixed.** Displays `world.wave + 1`. |
| — | Wave/boss HUD could overlap left HUD | **Fixed.** Wave is top-right; boss panel sits below top HUD; wave hides during boss. |

## 4. Asset and animation re-check

- Runtime uses the compact WebP sheets in `assets/sprites/`: hero idle/walk, villain idle/attack, revenant attack and two portraits.
- Enemy archetypes use tinted sheet variants: steel footman, crimson lancer, ember reaver, ghost revenant. Boss uses the raw gold sheet.
- Frames animate from `SPRITE_SHEETS`; idle, walk, attack, and revenant frames advance by state.
- Missing dedicated action strips are covered in code:
  - hero attack/dodge uses faster walk frames plus slash arc or dodge motion,
  - guard/deflect uses a visible guard arc and tinted/flash state,
  - hop raises the sprite and shrinks/lightens its ground shadow,
  - enemy walk uses faster idle frames with bobbing,
  - stagger tilts the sprite and draws an aura,
  - death topples and fades over 26 frames,
  - revenant revival pulses and glows.
- Large source PNGs (~18 MB) remain in `assets/` as source art for `tools/prepare_sprites.py`, but runtime code is checked not to load them.
- Runtime assets are ~680 KB.

### Remaining asset notes

- Dedicated source strips for hero attack/guard/dodge/hop/hurt/death, enemy walk/hurt/death, and boss phase-two actions are still absent. Current actions use shared frames plus overlays/procedural fallback. Adding unique source strips later would improve visual fidelity but is not a blocker.
- `assets/character_attack.webp` and `assets/sprites/character_attack.png` are legacy duplicate assets. They are no longer referenced by runtime code. They were left in place rather than deleted without permission.

## 5. Audio re-check

Added and wired:

- footsteps,
- normal enemy death sound,
- fire ignite and burning ticks,
- menu/button UI click,
- pause and resume,
- sparse procedural taiko pulse/music bed,
- panned noise components for danger cues.

A static check confirms every `audio.*` / `Audio.*` call has a definition. Headless browser runs produced no audio errors. Subjective mix/volume quality was not judged by ear.

## 6. Repository, CI/CD and docs re-check

Added:

- `.github/workflows/ci.yml`: static checks, Playwright Firefox smoke test, and GitHub Pages deploy job on `main` (needs Pages configured to use GitHub Actions).
- Bug report and feature request issue templates, issue config, PR template.
- `LICENSE` (MIT), `.gitignore`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`.
- `package.json` + `package-lock.json`, `requirements.txt`.
- `scripts/check.mjs`, `scripts/check_assets.py`, `tests/smoke.mjs`.
- `graphify-out/graph.json` and `GRAPH_REPORT.md` updated per project instructions.
- README rewritten to match actual behavior, controls, layout, asset pipeline, checks and limitations.
- `AGENTS.md` kept as project instructions.

### Remaining repository notes

- GitHub Actions has not run on GitHub yet. The deploy job needs Pages enabled for the repository.
- The raw source PNG strips still add ~18 MB to Git history. Moving them to Git LFS or an external art source is a reasonable future cleanup.
- The concept document describes unimplemented roadmap features (Tether, stealth, elevation, W/E/R arts, extra enemies/bosses). README now labels these as roadmap rather than current features.

## 7. Verdict

**Pass for the issues found in the first audit.** The project now loads, runs in Firefox, wires its compact sprites and audio, fixes combat/input correctness, and has project safeguards, CI, tests, templates and accurate documentation. Remaining items are non-blocking polish and human checks listed in Sections 2, 4, 5 and 6.
