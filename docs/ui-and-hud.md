# UI & HUD

Hollow Meridian uses a warm obsidian, antique gold, vermilion, and parchment visual language layered cleanly over the full-viewport canvas (`#game`).

## Main Menu (`#menu`)

- Displays over a live idle attractor scene (`renderer.drawAttractor`) featuring the hero, Matsuri, and swaying autumn props.
- Actions: **Begin the hunt**, **How to fight** (toggles the controls & telegraph legend), **Settings** (opens `#pm`), and **Sound: On/Off**.

## In-Game HUD (`#hud`)

The HUD is arranged in a three-zone top bar plus unobtrusive edge overlays so the center duel arena stays unobstructed.

### 1. Top-Left — Hero Status (`.hud-hero`)
- **Portrait Frame:** Crisp pixelated `assets/sprites/portrait_hero.webp`.
- **Lives as Hearts (`#resurrect`):** 3 inline SVG hearts representing Ember Return charges (crimson/gold filled heart for active lives, muted outline for spent lives, plus a scale-pop animation on change) accompanied by a numeric count (`1/3`).
- **Health Bar:** Gradient crimson bar with numeric `HP/maxHP` readout and a pulsing highlight when HP drops below `30`.
- **Posture Bar:** Gold-to-ivory bar with numeric percentage; label switches to `Posture Broken` / `STUN` while staggered.
- **Spirit Emblems (`#emblems`):** 6 rotated diamond pips + `0/6` count.
- **Shockwave Button (`#abilityQ`):** Clickable `Q Wave` control that highlights gold when `em >= 2`.

### 2. Top-Center — Scoreboard & Wave Progress (`.hud-center`)
- **Score (`#scoreVal`) & Best (`#bestVal`):** Zero-padded 5-digit tabular numerals (`hm_best_score` persists in `localStorage`).
- **Wave Meta:** Current wave (`Wave 1 / 4`), 4 rotated diamond progress pips (gold = cleared, crimson = active, hollow = upcoming), elapsed run clock (`MM:SS`), and active foe count.

### 3. Top-Right — Combat Tally & Quick Actions (`.hud-right`)
- **Quick Controls:** Working **Sound / Muted** and **Pause** buttons.
- **Live Tally:** Tabular counts for `Slain`, `Deflect`, `Perfect`, `Counter`, and active `Streak` (`0×`).

### 4. Boss Bar (`#boss`)
- Appears tucked cleanly beneath the top scoreboard during Wave 4 while Matsuri is alive.
- Includes `assets/sprites/portrait_boss.webp`, name, **Phase I / Phase II** label, HP bar with numeric `HP/maxHP`, posture bar, and **2 deathblow pips**.

### 5. Score / Chain Toast (`#scoreToast`)
- Transient feedback readout displaying the most recent point gain, action label (e.g. `Perfect Deflect`), and chain multiplier once `combo >= 3`. Automatically shifts below `#boss` during the boss fight.

### 6. Bottom-Left — Keybind Strip (`.hud-keys`)
- Subtle horizontal legend showing `WASD Move · LMB Strike · RMB Deflect · Space Dodge · Shift Hop · Q Wave` (hidden automatically on narrow mobile screens).

## Settings Dialog (`#pm`)

Accessible from the main menu, top-right **Pause** button, or `Esc` / `P` during play. Controls master volume, camera zoom, screen shake, mist/leaves, damage numbers, and difficulty (`Gentle`, `Standard`, `Brutal`). During active play it also offers **Resume**, **Restart run**, and **Quit to title**.

## Game Over & Victory Screen (`#gameover`)

- Displays the seal glyph (`死` on defeat, `勝` on victory), subtitle, **Final Score**, **Best Score**, and a **New Personal Best** notice when beaten.
- Includes a 9-stat breakdown grid: **Time**, **Wave**, **Slain**, **Deflects**, **Perfect**, **Deathblows**, **Counters**, **Best Streak**, and **Accuracy**.
- Actions: **Play again** (instant reset) and **Return to the menu** (also bound to `R`).

## Responsive Breakpoints

- **`<= 980px`:** Reflows the top scoreboard into a full-width header row above the hero and telemetry panels and shifts the boss bar / score toast down to avoid overlap.
- **`<= 640px`:** Shrinks the hero portrait and score type, hides the keybind strip and combat tally, and switches the end-screen stats grid to 2 columns.
