# Enemies & Waves

Hollow Meridian is a **4-wave arena gauntlet** culminating in a two-phase boss duel against **Matsuri, the Lantern Duelist**.

## Wave Progression

Between waves, clearing all foes (including any reviving Lantern Revenant) triggers a **100-frame** pause, heals the player by **+30 HP**, lowers player posture by **30**, awards the **+400** wave-clear bonus, and spawns the next wave.

| Wave | Subtitle | Composition |
| --- | --- | --- |
| **1** | *Ashen footmen bar the path* | 2× Ashen Footman (`foot`) |
| **2** | *A hook-spear lancer joins the hunt* | 1× Ashen Footman (`foot`), 1× Hook-Spear Lancer (`lance`) |
| **3** | *The lantern revenant wakes* | 1× Lantern Revenant (`revenant`), 1× Hollow Reaver (`reav`) |
| **4** | *Keeper of the lanterns* | 1× Matsuri, the Lantern Duelist (`boss`) |

Clearing Wave 4 awards an additional **+500 Victory Bonus** and transitions to the Victory summary screen.

## Enemy Archetypes (`TYPES` in `js/entities.js`)

| Key | Display Name | HP | Reach (`rg`) | Speed (`s`) | Scale (`sc`) | Sprite Sheet / Tint | Pips | Base Cooldown |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `foot` | Ashen Footman | `42` | `112` | `1.25` | `1.00` | `villain_*` (`steel`) | `1` | `58` |
| `lance` | Hook-Spear Lancer | `50` | `166` | `1.45` | `1.00` | `villain_*` (`crimson`) | `1` | `66` |
| `reav` | Hollow Reaver | `96` | `106` | `0.82` | `1.42` | `villain_*` (`ember`) | `1` | `72` |
| `revenant` | Lantern Revenant | `58` | `122` | `1.18` | `1.04` | `revenant_attack` (`ghost`) | `1` | `62` |
| `boss` | Matsuri, the Lantern Duelist | `180` | `116` | `1.34` | `1.20` | `villain_*` (`gold`, original) | `2` | `66` (×`0.62` in Phase II) |

> Each cooldown adds a random `0`–`42` frame jitter so encounters remain unpredictable.

## Special Behaviors

### Lantern Revenant (`revenant`)
- Uses the pixel-art `revenant_attack.webp` sheet tinted ghostly teal (`ghost`).
- **One-Time Resurrection:** The first time the Revenant reaches `0` HP or loses its pip, it collapses into a glowing teal circle for **105 frames** (`Lantern Flickers`) and then rises again at **55% HP** (`Lantern Relit`) with a burst of sparks. The wave does not advance until it is defeated a second time.

### Matsuri, the Lantern Duelist (`boss`)
- **Two Deathblow Pips:** Reducing Matsuri's HP to `0` pins HP at `1` and fills posture to `100` so you must finish each phase with a Deathblow.
- **Phase I (100%–60% HP):** Standard, thrust, sweep, and grab tells with steady duel pacing and an ambient warm lantern aura.
- **Phase II (≤ 60% HP — *"The lanterns ignite"*):**
  - Triggers once at `hp <= mhp * 0.6` with a flash, screen shake, boss horn cue, and **4 lantern fire pools** spawned around Matsuri (`radius: 74`, `warn: 56`, `life: 270`).
  - Attack cooldown drops to **62%** and telegraph wind-ups tighten to **86%** of base duration.
  - Heavy tells (`swp` or `grab`) seed additional fire pools near the player (up to `6` active hazards).
  - Standing in an active fire pool (without i-frames) scorches the player for **7** HP and **12** posture damage every `38` frames.

## Arena Bounds & Separation

- Player movement is clamped to radius **`492`** (`ARENA_R`).
- Enemy movement is clamped to radius **`502`** (`ENEMY_R`).
- Soft separation pushes overlapping enemies apart and keeps active foes from standing directly inside the player.
