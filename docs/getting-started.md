# Getting Started

## Prerequisites

- **Node.js 18+** (recommended: Node.js 22) and **npm**
- A modern browser with HTML5 Canvas, ES modules, and Web Audio API support
- **Optional (only for regenerating sprites):** Python 3 with Pillow (`pip install pillow`)

## Running Locally

Install dependencies and start the Express static server:

```bash
npm install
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
| Mouse Move | Aim facing direction and sword strikes |
| Left Click (`LMB`) | Strike (hold to chain swings) • on a staggered foe: **Deathblow** |
| Right Click (`RMB`) | Tap to **Deflect** • hold to **Guard** |
| `Space` | Dodge-step with brief i-frames • dodge **toward** a crimson thrust for a **Pierce Counter** |
| `Shift` (`ShiftLeft` / `ShiftRight`) | Hop into the air to clear amber sweeps |
| `Q` | **Shockwave** (costs 2 Spirit Emblems; also clickable on HUD) |
| `Esc` / `P` | Pause and open the Settings dialog during active play |
| `R` | Return to the main menu after Game Over or Victory |

## Settings (`localStorage` key: `hm_set`)

Settings are saved automatically in the browser:

| Key | Setting | Range / Options | Default |
| --- | --- | --- | --- |
| `vol` | Master volume | `0` – `1` (0% – 100%) | `0.9` |
| `zoom` | Camera zoom multiplier | `0.7` – `1.3` (70% – 130%) | `1` |
| `shake` | Screen shake | `1` (On) / `0` (Off) | `1` |
| `atm` | Mist and falling maple leaves | `1` (On) / `0` (Off) | `1` |
| `dmg` | Floating damage numbers | `1` (On) / `0` (Off) | `1` |
| `diff` | Difficulty damage multiplier | `0.6` (Gentle), `1` (Standard), `1.5` (Brutal) | `1` |

Your high score is stored separately in `localStorage` under `hm_best_score`.

## Audio Unlock

Web Audio is initialized on the first click of **Begin the hunt** (a required browser user gesture). Use the **Sound** button in the title menu or top-right HUD to mute or unmute audio and ambience at any time.
