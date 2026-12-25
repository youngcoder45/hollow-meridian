# Gameplay & Combat

Hollow Meridian centers on **posture-breaking duels**: filling an enemy's posture meter staggers them and opens them up to a lethal **Deathblow**, while mistiming defenses breaks your own posture.

## Attack Types & Telegraph Grammar

All enemy attacks share exact geometry between simulation (`js/combat.js`) and ground telegraphs (`js/render.js`).

| ID | Name | Duration (frames) | Damage | Posture Dmg | Perilous | Ground Color (`COL`) | Best Counter |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `std` | Standard Strike | `34` | `12` | `15` | No | Warm white (`255,236,214`) | Tap `RMB` to Deflect or sidestep |
| `thr` | Perilous Thrust | `54` | `26` | `30` | Yes (`危`) | Crimson (`255,74,62`) | Dodge (`Space`) **toward** the foe for a **Pierce Counter** |
| `swp` | Perilous Sweep | `56` | `26` | `30` | Yes (`危`) | Amber (`255,178,48`) | Press `Shift` to **Hop Over** |
| `grab` | Perilous Grab | `66` | `38` | `42` | Yes (`危`) | Violet (`190,104,232`) | Dodge **out**; cannot be deflected |

### Shared Hitbox Geometry (`HIT` in `js/combat.js`)

| Hitbox | Shape | Dimensions (world units) |
| --- | --- | --- |
| Player Strike | Facing arc | radius `78`, half-angle `1.15 rad` |
| `std` | Facing arc | radius `94`, half-angle `1.00 rad` |
| `swp` | Wide arc (~270°) | radius `132`, half-angle `2.35 rad` |
| `thr` | Corridor line | length `166`, half-width `30` |
| `grab` | Circle | radius `94` |

Perilous attacks share a global cooldown (`perilousCd = 170` frames) so multiple enemies do not stack unblockable attacks on the same beat.

## Defensive Mechanics

### Deflect, Perfect Deflect & Guard
- Tapping `RMB` opens a **12-frame** deflect window (`DEFLECT_WINDOW = 12`).
- The first **5 frames** (`P.def > 7`) count as a **Perfect Deflect**: deals **32** posture damage to the attacker, restores **4** of your posture, grants **+1 Spirit Emblem**, triggers hit-stop, camera punch, sparks, and awards bonus score.
- Frames 6–12 count as a normal **Deflect**: deals **18** posture damage to the attacker.
- Holding `RMB` raises a **Guard**: reduces incoming non-grab HP damage to **30%** and posture damage to **55%**. Grabs ignore deflects and holding guard only softens them to **80%**.

### Guard Jam (Spam Protection)
- Tapping `RMB` more than **3 times** within a **60-frame** window triggers **Guard Jam** for **42 frames**, temporarily locking both deflects and guard.

### Dodge & Pierce Counter (`Space`)
- Dodge-step grants **14** dash frames and **9** invulnerability frames (`P.iv`).
- Dodging into a crimson thrust (`dot > 0.35` toward the attacker) triggers a **Pierce Counter**: deals **45** posture damage, grants **+1 Spirit Emblem**, and sparks a hit-stop flash.

### Hop (`Shift`)
- Hop lifts the hero into the air for **22 frames** (`lift` peaks at `40` world units).
- Hopping through an amber sweep (`swp`) avoids all damage and deals **28** posture damage to the attacker.

## Offense, Posture & Deathblows

- **Normal Strike (`LMB`):** Deals **8** HP damage and **12** posture damage (`9` against the boss). Hold `LMB` to auto-chain swings.
- **Posture Break (Stagger):** When an enemy reaches `100` posture, they enter the staggered state (`st === 's'`) for **150 frames** (**170** for the boss).
- **Deathblow:** Striking a staggered foe removes **1 Deathblow pip**, restores **+1 Spirit Emblem**, triggers blood/spark bursts and a 7-frame hit-stop. Regular enemies have **1 pip**; Matsuri has **2 pips**.
- **Player Posture Break:** Reaching `100` posture stuns you for **95 frames**, during which damage taken is doubled (`mult = 2 * SET.diff`).
- **Spirit Shockwave (`Q`):** Costs **2 Spirit Emblems** (max **6**). Knocks back foes within `210` units, deals **4** HP damage and **24** posture damage to each hit foe.

## Lives (Ember Return)

- You start each run with **1** Ember Return life (displayed as filled **heart icons** in the top-left HUD, max **3**).
- Every **2 kills** restores **+1 life** (up to 3 hearts).
- When HP hits `0` with at least 1 heart remaining, **Ember Return** triggers: revives you at **50 HP**, clears posture/stun, grants **60 i-frames**, clears fire hazards, and knocks nearby foes back.

## Scoring & Combo Streak

The HUD tracks live score, a persistent best score (`hm_best_score`), and a combo streak counter. Consecutive offensive/defensive plays build a combo multiplier up to **2.0×** (`1 + floor(combo / 3) * 0.25`, capped at `2`). Taking unblocked damage resets your streak to `0×`.

| Action | Base Points | Increments Streak |
| --- | --- | --- |
| Normal Strike | `25` | Yes |
| Shockwave Hit (per foe) | `40` | Yes |
| Deflect | `60` | Yes |
| Hop Over (sweep) | `120` | Yes |
| Perfect Deflect | `150` | Yes |
| Pierce Counter (thrust) | `220` | Yes |
| Deathblow / Pip Break | `300` | Yes |
| Kill — Ashen Footman | `150` | Yes |
| Kill — Hook-Spear Lancer | `200` | Yes |
| Kill — Lantern Revenant | `250` | Yes |
| Kill — Hollow Reaver | `300` | Yes |
| Kill — Matsuri (Boss) | `1500` | Yes |
| Wave Cleared | `400` | No |
| Victory Bonus | `500` | No |

## End-of-run accuracy

Each sword swing or Shockwave that reaches its active step counts as one attempt. Hitting one or more foes counts as one successful attempt. A sword hit that lands a deathblow also counts. Cancelling a windup before the active step consumes no attempt.
