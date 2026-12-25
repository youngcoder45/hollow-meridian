# Getting Started

## Prerequisites

- **Node.js 18+** (recommended: Node.js 22) and **npm**
- A modern browser with HTML5 Canvas, ES modules, and Web Audio API support
- **Optional (only for regenerating sprites):** Python 3 with Pillow (`pip install pillow`)

## Running Locally

Install dependencies and start the Express static server:

```bash
npm ci
npm run dev
```

The server listens on `http://0.0.0.0:3000` (port configurable via the `PORT` environment variable). Open `http://localhost:3000` in your browser.

> **Why a server?** Hollow Meridian uses native ES module imports (`<script type="module" src="js/main.js">`). Opening `index.html` directly over `file://` triggers browser CORS restrictions and prevents loading modules and canvas `getImageData()` tinting.

## npm Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `node server.js` | Starts the Express server on port 3000 |
| `npm start` | `node server.js` | Production start command (same static server) |
| `npm run build` | Syntax check | Runs `node --check` on `server.js` and every file in `js/` |
| `npm run lint` | Syntax check | Runs `node --check` on `server.js` and every file in `js/` |

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move (screen-relative) |
| Mouse / arrow keys | Aim facing direction and sword strikes |
| Left Click / `F` | Strike (hold to chain swings) • on a staggered foe: **Deathblow** |
| Right Click / `E` | Tap to **Deflect** • hold to **Guard** |
| `Space` | Dodge-step with brief i-frames • dodge **toward** a crimson thrust for a **Pierce Counter** |
| `Shift` (`ShiftLeft` / `ShiftRight`) | Hop into the air to clear amber sweeps |
| `Q` | **Shockwave** (costs 2 Spirit Emblems; also clickable on HUD) |
| `Esc` / `P` | Pause and open the Settings dialog during active play |
| `R` | Return to the main menu after Game Over or Victory |

### Touch and gamepad

On a touch-first device, use the on-screen directions and combat buttons. Tap the arena to aim. With a standard gamepad, use the left stick or D-pad to move, the right stick to aim, south button to dodge, east to hop, west to strike, north to Shockwave, left bumper to guard or deflect, and Start to pause or resume. The usual keyboard and mouse controls remain available.

## Settings (`localStorage` key: `hm_set`)

Settings are saved automatically in the browser:

| Key | Setting | Range / Options | Default |
| --- | --- | --- | --- |
| `vol` | Master volume | `0` – `1` (0% – 100%) | `0.9` |
| `musicVol` | Music and ambience volume | 0% – 100% | 55% |
| `sfxVol` | Combat and interface volume | 0% – 100% | 95% |
| `moveSpeed` | Walk speed | 10% – 150% | 100% |
| `particles` | Particle density | 35% – 125% | 100% |
| `reducedMotion` / `reducedFlash` | Reduced motion and flashing | On / Off | Off |
| `zoom` | Camera zoom multiplier | `0.7` – `1.3` (70% – 130%) | `1` |
| `shake` | Screen shake | `1` (On) / `0` (Off) | `1` |
| `atm` | Mist and falling maple leaves | `1` (On) / `0` (Off) | `1` |
| `dmg` | Floating damage numbers | `1` (On) / `0` (Off) | `1` |
| `diff` | Difficulty damage multiplier | `0.6` (Gentle), `1` (Standard), `1.5` (Brutal) | `1` |

Walk speed applies to ordinary movement, including while guarding or attacking. Dodge and strike lunge have their own combat timings. Records, achievements and tutorial completion are saved separately from settings.

## Audio Unlock

Start a run, click **Sound**, or select **Settings → Audio → Test Sound** to give the browser permission to start or resume audio. Test Sound enables the mute toggle and plays a tone on an enabled bus. If Settings says **Volume at zero**, raise Master and at least one of Music or SFX. A blocked or suspended context can be retried from the Sound control.

The title has ambience after audio is enabled. Combat has music and ambience, with a stronger arrangement during boss fights. The music pauses with the game and stops on an end screen. Effects cover movement, swings, impacts, deflections, deaths, fire, and pause/resume.

## Verify a release locally

```bash
npm ci
npm test
python3 -m pip install -r requirements.txt
python3 scripts/check_assets.py
npx playwright install firefox chromium
npm run package:site
GAME_TEST_ROOT=dist npm run test:browser
GAME_TEST_ROOT=dist npm run test:browser -- chromium
```
