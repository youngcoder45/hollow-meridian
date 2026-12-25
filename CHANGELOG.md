# Changelog

## Unreleased

### Fixed

- Fixed the `js/main.js` syntax error that stopped the game from loading.
- Connected `Assets.load()` and fixed missing `Renderer.resize()`, `drawMark()`, `drawBars()` and `drawAtmosphere()`.
- Fixed background offset, entity/particle transform mismatch and duplicate game loop.
- Fixed missing enemy fallback art and hero fallback scope/transform errors.
- Made deflect, dodge invulnerability and guard timers expire correctly.
- Fixed keyboard/mouse edge detection so Space, Shift, Q and right-click taps work reliably.
- Fixed Shift hop key handling (`ShiftLeft`/`ShiftRight`).
- Fixed the R key after game over and victory.
- Made boss fire hazards visible and audible.
- Matched telegraph decals to combat hitboxes.
- Made grabs unblockable as documented.
- Fixed the first-wave HUD showing "Wave 0 of 4".
- Added end-of-run stats to the game-over panel and enemy/camera markers to the minimap.

### Added

- Animated compact sprite sheets, tinted enemy variants, portraits and procedural fallbacks for missing action poses.
- Visible hazards, perilous marks with shape+colour, enemy health/posture bars, guard and attack overlays.
- Footstep, enemy death, fire ignite/burn, UI click, pause/resume sounds and a sparse taiko pulse.
- Static checks, asset checks, Firefox smoke test, GitHub Actions CI and Pages deploy workflow.
- Issue templates, PR template, license, `.gitignore`, contributing guide, code of conduct and security policy.
