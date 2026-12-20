# HOLLOW MERIDIAN

### Game Concept Document: Sekiro-Style Posture Combat in a Dota-Style Isometric World

*Working title. \[GAME NAME\] was left as a placeholder in the brief, so “Hollow Meridian” stands in; swap it freely. Note: the brief was cut off mid-line at Section 6 (Boss Design). This document covers everything specified through Section 6 and ends with a list of sections I’d add once I see the rest of your outline.*

---

## 0. The Central Design Risk: Readability From a Top-Down Isometric Camera

**The problem, stated precisely.** Sekiro’s deflect loop works because the player reads three things from a close third-person frame: (1) the enemy’s full-body pose change (wind-up silhouette), (2) the weapon’s arc and distance to the player, and (3) a large, centered perilous glyph. At Dota 2’s camera distance (roughly 55-60 degree pitch, character \~70-90 px tall at 1080p), pose detail shrinks by about 4-5x, the player’s own body occludes the enemy’s weapon arm at a top-down angle, and a 150 ms deflect window becomes unfair because the information arrives later and smaller. If we do nothing, parry timing becomes guesswork and the game collapses into dodge-spam. We solve this with **five stacked systems**, so that no single cue has to carry the load.

### 0.1 The Redundancy Rule

Every damaging enemy attack must communicate **three independent channels**: **shape** (ground decal), **motion** (exaggerated pose + weapon trail), and **sound** (positional, pitch-coded cue). Color is a fourth, redundant channel, never the only one, which keeps the game playable for colorblind players. *Design reason: at iso distance any single channel can be missed (occlusion, VFX clutter, audio mix), but missing all three at once is rare.*

### 0.2 Telegraph Redesign

**A. Ground decals (the Dota lesson).** Dota readably communicates area-of-effect via ground-projected shapes. We borrow it, but the decal is a *tell*, not a warning-and-forget zone:

| Attack class | Decal shape | Color | Player answer |
| --- | --- | --- | --- |
| Standard slash/strike | Thin white outline of the hit area only (no fill) | White | Deflect or dodge |
| **Thrust (Perilous)** | Narrow rectangle with arrowhead, filled from the enemy outward | Crimson | **Pierce-Counter** (dodge toward the enemy) |
| **Sweep (Perilous)** | Wide arc band, low and flat | Amber | **Hop** over it (Jump) |
| **Grab (Perilous)** | Circle with hexagon inset, pulses inward | Violet | Dodge out of radius only; cannot be deflected |

The decal **fills over the telegraph duration** and the attack lands exactly when the fill completes. This converts a pose-reading skill into a **fill-completion timing skill** the player can read peripherally. *Design reason: Sekiro rewards recognizing animation; at iso distance, recognition of a fill bar is faster and more precise than recognition of a 12-frame limb movement.* Perilous fills are slightly *faster* in the last 20 percent, so the player must commit to the tell rather than react to a fully filled shape; this preserves skill expression.

**B. Silhouette exaggeration.** Every enemy gets an “iso silhouette pass”: wind-ups push the weapon **outside** the body outline by at least 40 percent of body width, and the weapon carries an emissive trail the moment the attack becomes active. Minimum on-screen enemy height at default zoom is 90 px. *Design reason: top-down view hides vertical motion, so we exaggerate horizontal motion, which the camera does show.*

**C. Audio.** All tells use a fixed audio grammar, mixed as a priority bus that ducks music and ambience by 6 dB:

- Standard attack: single low breath/cloth sound at wind-up start.
- **Perilous**: a rising two-tone chime (0.35 s) that **resolves on the beat the damage lands**. The player can time the deflect by ear alone.
- Perilous *type* by timbre: thrust = high metallic ring, sweep = low bell, grab = detuned hum.
- Positional audio is hard-panned so off-screen or occluded attacks still localize.

**D. Timing compensation.** Because information is lossier, we **widen the deflect window** and tighten the reward structure so the skill ceiling survives (Section 3.2): base window 12 frames (200 ms) vs. Sekiro’s \~8, with a **Perfect Deflect** sub-window of the first 5 frames that does bonus posture damage.

### 0.3 Camera Zoom and Dynamic Framing

The camera runs a **four-state machine** with authored blend times:

| State | Trigger | Zoom / Pitch | Blend |
| --- | --- | --- | --- |
| **Open (default)** | No enemy within 20 m is hostile-aware | 100% zoom, 58 degrees pitch | n/a |
| **Skirmish** | 2-4 aware enemies within 15 m | 90% zoom, 55 degrees | 0.8 s ease-in-out |
| **Duel** | Exactly 1 aware enemy within 9 m **and** no other aware enemy within 20 m, or any boss flagged `Duel` | **65% zoom, 42 degrees pitch**, up to 15 degrees yaw swing so the player-enemy axis stays perpendicular to the view | 0.6 s |
| **Colossus** | Boss flagged `Scale` (arena-scale enemies) | 130% zoom, 62 degrees | 1.2 s |

Rules that keep this from feeling like camera fighting the player:

- **Hysteresis.** Entering Duel requires 0.5 s of stable conditions; leaving requires 1.5 s. No flicker when a third enemy wanders at the edge.
- **No yaw during active deflect windows.** The yaw swing freezes while a perilous tell is filling, so the screen never rotates under the player mid-parry.
- **Hit-stop camera punch.** A successful deflect triggers a 3 percent zoom pulse for 80 ms plus 4-frame hit-stop. It reinforces timing feedback without obscuring the next tell.
- **Occlusion handling.** Geometry between camera and player/enemy dither-fades within a 6 m radius of the combatants, and walls tagged `Cutaway` fade fully. *Design reason: the Duel state gives us 1.5x apparent character size exactly where reading precision matters most, while Open state preserves the arena scale that makes the game feel like Dota rather than a standard ARPG.*

### 0.4 Perilous Attack UI

Four layers, each independently useful:

1. **Mark (above enemy head)**: a crimson diamond ringed by a contracting circle; the ring closes at the moment of impact. Scales up 25 percent at iso zoom so it equals Sekiro’s glyph visually.
2. **Ground decal** (see 0.2A).
3. **Player ring**: a thin ring around the player’s feet flashes the decal color for 120 ms at impact minus 12 frames, which is the cue “deflect now.”
4. **Edge chevrons**: if the attacker is off-screen or hidden behind geometry, a color-coded chevron appears on the screen edge pointing toward it, with a pulse that accelerates until impact.

### 0.5 Attack Token Budget (Readability by Design, Not by UI)

In multi-enemy fights, a **token system** allows at most **2 enemies to attack concurrently** and **only 1 perilous tell active at a time** (global perilous cooldown of 2.5 s). *Design reason: Dota-scale arenas invite visual noise; the cleanest fix is to guarantee that at any moment the player has at most one “must-answer” mark on screen.*

### 0.6 Validation Targets (Playtest Gates)

- Blind-read test: 80 percent of first-time players correctly identify perilous *type* from decal alone within 1 s.
- Deflect success rate for a new player on the first standard enemy should reach 60 percent within 10 minutes.
- Accessibility: all cues pass a deuteranopia/protanopia simulation using shape-only identification.

---

## 1. Core Pillars

1. **Posture Is the Fight.** Health is the fail state; posture is the game. Every system exists to make the player attack into pressure and deflect rather than hide behind dodges. *Reason: preserves Sekiro’s aggressive rhythm.*
2. **Read the Arena, Not Just the Enemy.** The isometric view gives the player Dota-style spatial information (flanks, high ground, ambushers) that Sekiro cannot. Positioning, vision, and verticality are combat tools. *Reason: this is the genuine upside of the new camera and must be exploited, not just endured.*
3. **Every Tell Has Three Voices.** Shape, motion, and sound, per Section 0. No attack is learnable by only one sense. *Reason: readability is the core promise of the project.*
4. **Death Is a Tool.** Resurrection is a resource that creates tactical decisions, such as baiting an enemy into a second-wind or using a revive for an ambush. *Reason: retains Sekiro’s tension without punishing the player to the point of quitting.*
5. **Precision Over Automation.** No lock-on, no auto-aim, no click-to-move. The player aims every strike. *Reason: deliberate skill expression separates this from a MOBA-style ARPG.*

---

## 2. Camera & Control Scheme Adaptation

**Why not click-to-move?** Click-to-move (Dota) has input latency by design (pathing, turn time), which is incompatible with 200 ms deflect windows. We use **direct control**.

### 2.1 KBM Scheme

| Input | Action |
| --- | --- |
| W A S D | Move, **camera-relative** (up = screen-up) |
| Mouse cursor | Aim/facing (character faces cursor; strikes go toward cursor) |
| LMB | Attack (direction = cursor facing at swing start) |
| RMB (hold) | Guard; **tap** within the window = deflect |
| Space | Dodge-step (2.5 m, 14 frames, 6 frames of i-frames) |
| Left Ctrl | Jump/Hop (for sweeps and gap clears) |
| F | Tether (grapple) toward highlighted anchor |
| Q W E R | Ability bar: **Combat Arts / Prosthetics** (4 slots) |
| Shift (hold) | Hush (crouch-stealth) |
| Tab (hold) | Tactical Pause-less Overview: temporary 140% zoom-out, character slowed to 60 percent speed, no attacking |

**Gamepad:** left stick move, right stick facing (with 20-degree soft magnetism on the nearest attack target within a 45-degree cone, *only* for facing, never for hit confirm), triggers for guard/attack, face buttons for abilities. *Reason: twin-stick is the standard for precise iso action games, and the soft facing assist compensates for stick imprecision without becoming lock-on.*

### 2.2 Ability Bar (Dota-Style UI Layout)

Bottom-center HUD: portrait + health ring, a **horizontal posture bar** directly under it, then four ability slots (Q W E R), then three item slots. Abilities consume **Spirit Emblems** (max 6, gained by deflects and deathblows), not cooldowns, so aggression funds options. *Reason: cooldowns encourage waiting; emblem economy encourages the Sekiro pressure loop.*

### 2.3 Targeting Clarity

The cursor snaps a **soft highlight ring** under the enemy nearest to the cursor within 2 m. This is purely informational: it shows who your strike will most likely hit, without moving your character.

---

## 3. Combat Loop

### 3.1 Posture System

Both player and enemies have **Health** and **Posture** (0-100 percent).

- Posture fills when attacks are **blocked** (not deflected), when hit, or when attacks are **deflected** (by the *attacker*).
- **Player posture regeneration:** 12 percent/s when not blocking, 6 percent/s while guarding, paused for 1 s after taking damage.
- **Low-health penalty:** below 40 percent health, posture regen halves, matching Sekiro’s design of increasing risk with injury.
- **Posture break (player):** vulnerable for 1.6 s, taking 2x damage; enemy gets a free hit.
- **Posture break (enemy):** staggered 2.2 s, exposing a **Deathblow prompt**.

### 3.2 Deflect Windows

- **Deflect:** tap RMB during the **12-frame** window before impact (200 ms). Deflect adds posture to the *attacker* (standard: +18 percent; Perfect: +30 percent) and **none to the player**.
- **Perfect Deflect:** the first 5 frames of the window. Grants +1 Spirit Emblem, 4-frame hit-stop, and a visible shockwave decal so it reads at iso scale.
- **Block (holding RMB without tap):** reduces damage by 70 percent but adds posture damage to you (standard attacks +15 percent). *Reason: holding guard is safe short-term but unsustainable, which pushes players toward tap-timing.*
- **Spam penalty:** tapping deflect more than 3 times in 1 s imposes a 0.4 s guard cooldown. *Reason: prevents mashing from replacing timing.*

### 3.3 Perilous Attacks

- **Thrust:** Pierce-Counter (dodge toward the enemy within the last 14 frames). Result: staggers the enemy, +40 percent posture, opens a free strike.
- **Sweep:** Hop (Jump) over; mid-air attack deals plunge damage and +25 percent posture. Fail = full damage, cannot be blocked.
- **Grab:** cannot be deflected or hopped; dodge perpendicular. Fail = massive damage plus a short posture break. *Reason: three distinct answers prevent “one button solves everything” and map each shape to a physical motion.*

### 3.4 Execution Finishers

- **Deathblow:** a prompt appears above the staggered enemy; press LMB+RMB to execute. Mid-boss and boss enemies have 2 or 3 **posture pips**: filling the bar once removes one pip and the boss recovers.
- **Stealth execution (Hush):** from behind, within 1.5 m, from an unaware state: instant kill on standard enemies, 50 percent health on elites.
- **Aerial execution (Tether-drop):** from an elevated anchor onto an unaware enemy, **silent** kill. *Reason: ties verticality to stealth and rewards scouting the high ground.*
- Executions give a **Resurrection Charge** (see 3.5) every 2 kills.

### 3.5 Death & Resurrection (“Ember Return”)

- On lethal damage, the player may **Ember Return** if holding a charge: revive at 50 percent health after a 1.2 s down state during which nearby enemies are **repelled** by a 5 m shockwave.
- Capacity: 1 charge baseline (upgradable to 3). Recharges via execution kills (2 per charge) and refilled at checkpoints.
- **Tactical use:** Ember Return can be triggered *voluntarily* (hold G for 1 s while below 25 percent) to reset a duel at a cost of the charge. Some enemies, such as **Lantern Revenants**, can also resurrect once and require a second deathblow.
- **No charge:** death returns the player to the last checkpoint with a **Hollow** debuff: -15 percent max Spirit Emblems until the next boss or checkpoint rest. *Reason: a soft penalty keeps tension without destroying progress.*

---

## 4. Movement & Traversal

### 4.1 Base Movement

Walk 4.5 m/s, sprint 6.5 m/s (drains no resource but prevents guarding for 0.3 s after stopping), dodge-step as above. Player collision capsule is deliberately small (0.4 m radius) so dodges feel precise at iso scale.

### 4.2 Tether (Grappling Equivalent)

- **Range:** 14 m. **Anchor points** show as a glowing ring when in range and within a 35-degree cone toward the cursor.
- **Selection:** the anchor nearest the cursor within range gets a solid ring; others show faint rings. *Reason: iso view shows many anchors; clear selection prevents grappling the wrong one.*
- **Predicted arc:** a thin line previews the Tether path before commit (holding F displays it, release to fire).
- **Uses:** reach high ground, cross gaps, pull to **Tethered enemies** (small and medium only) to close distance, or **Rope Drop** on a tethered ledge for an aerial execution.
- **Cooldown:** 1.5 s, no resource cost outside combat, 1 Spirit Emblem in combat. *Reason: traversal stays free, but combat use is a decision.*

### 4.3 Verticality in Isometric Space

The classic iso problem is **ambiguous height**. Our solutions:

- **Elevation steps of exactly 3 m** and a maximum of **3 stacked layers** visible in one screen region.
- **Ground-contact rings** and soft drop shadows on all characters so players read the platform they stand on.
- **Cliff-face shading:** vertical surfaces are darkened 25 percent and carry a distinct edge highlight so depth is unmistakable.
- **Height combat modifiers:** attacking downward grants **+15 percent posture damage**; attackers on high ground are 10 percent harder to hit with projectiles. Enemies on high ground telegraph with a **longer fill (+0.15 s)** because they are partially occluded by the cliff edge.
- **Vision rules (Dota-borrowed):** high ground reveals fog-of-war in a wide cone; low ground sees only line-of-sight. Enemy vision cones render as faint decals within 14 m, so stealth is readable.

---

## 5. Enemy Design

### 5.1 Readability Rules for Every Enemy

1. **Minimum tell time:** 18 frames pose + decal for standard attacks; 30 frames for perilous.
2. **No unreadable chains:** no standard enemy chains more than 3 attacks, and each link has its own decal reset.
3. **Silhouette uniqueness:** each archetype has a unique silhouette at 90 px height, tested as black-fill thumbnails.
4. **Perilous caps:** at most 1 perilous attack per enemy per 4 s.

### 5.2 Archetypes

| Enemy | Role | Telegraph at iso distance | Counterplay |
| --- | --- | --- | --- |
| **Ashen Footman** | Basic melee | White outline decal, wide overhead wind-up with the blade extended behind the head | Deflect or sidestep |
| **Lantern Revenant** | Resurrects once; tests patience | Lantern glows and swings in a visible arc before each strike; revival is marked by a pulsing circle on the corpse | Second deathblow or destroy the lantern with a Tether pull |
| **Hook-Spear Lancer** | Thrust specialist | Crimson line decal extends the full thrust length; spear tip glows | Pierce-Counter; punish from the side |
| **Hollow Reaver** | Sweep specialist (large) | Amber arc; the whole body rotates 270 degrees visibly before the swing | Hop; plunge attack |
| **Veiled Archer** | Ranged | Narrow line decal toward the player, held for 0.6 s | Deflect arrow back (Perfect Deflect only) or break line of sight |
| **Grave Grappler** | Grab elite | Violet circle expands while the body crouches low | Dodge out of the circle; never block |

### 5.3 Group Behavior

Groups follow the **token system** (Section 0.5). Archers and lancers hold distance and pre-mark their lines early, so even though the player only deflects one at a time the arena is still *readable at a glance*.

---

## 6. Boss Design

### Boss A: **Matsuri, the Lantern Duelist** (Duel Camera)

**Arena:** a 22 m circular platform ringed by hanging lanterns. **Camera:** Duel state from the start. **Role:** the “tutorial exam” that proves the readability systems.

**Phase 1 (100-60 percent health):**

- *Three-hit combo:* each hit has a visible white decal; the third is delayed by 10 frames to punish early deflects.
- *Lantern Thrust (Perilous):* crimson line decal, 36-frame tell. Answer: Pierce-Counter.
- Posture: 2 pips.

**Phase 2 (60-0 percent):** lanterns ignite, leaving brief **fire decals** that limit safe positions.

- *Spiral Sweep (Perilous):* amber ring that expands outward in two waves; the second wave is 14 frames after the first, so the player must Hop twice.
- *Feint:* the decal begins to fill, then retracts; the real attack follows 8 frames later. It only appears after the player demonstrably masters Phase 1, to test not mashing deflect.

**Design reason:** Matsuri teaches fill-timing, perilous types, and feints in escalating order within a single readable duel.

### Boss B: **The Choir of Nine Masks** (Full Isometric Arena Boss)

**Arena:** a 40 m amphitheater with 3 elevation tiers. **Camera:** Open state, zoomed out 110 percent because this is the game’s Dota-style team-fight moment.

**Concept:** nine masked fighters, **eight are illusions** that each deal full damage but have 10 percent health and no posture. The real **Conductor** is marked only by a subtle glow, **visible from high ground**.

**Mechanics:**

- Only **one perilous tell at a time** (token system) but coming from different masks, so the player must track the mark rather than a single boss.
- **Chant phases:** every 25 percent health the Choir sings; masks move into a ring, and a **ground circle** shows where an unblockable AoE (violet) will land in 5 s. Players must Tether to the high ground or break the chant by killing the Conductor.
- **Resolution:** killing the Conductor makes illusions vanish, then a 2-pip duel against the Conductor begins in Skirmish camera.

**Design reason:** this boss makes the **isometric view the advantage**: the best strategy (finding the Conductor, scouting from high ground, managing space) is something third-person Sekiro cannot deliver.

### Boss C: **The Iron Stag** (Colossus Camera)

**Arena:** a 70 m ruined plaza. **Camera:** Colossus state, 130 percent zoom.

**Mechanics:**

- **Stomp Chain (Perilous Sweep):** four amber arc rings, 0.8 s apart, spreading from each foot; the player Hops each ring or Tethers to a pillar.
- **Antler Charge (Perilous Thrust):** a crimson corridor 30 m long fills over 1.4 s. Pierce-Counter at the last frame deals a posture break and brings the stag to its knees.
- **Weak points:** three leg joints glow gold when exposed; striking them depletes the posture of the boss and **opens a Tether anchor on its back**, enabling a mounted deathblow phase.
- **Phase 2:** the arena floor cracks, creating hazard decals that persist for 6 s.

**Design reason:** a boss that is physically too large to read from a close camera is the natural showcase for the wide view, and its decals do the heavy lifting.

---

## Open Items (Sections I’d Add Once I See the Full Outline)

Your brief was truncated after Section 6, so I haven’t written anything for sections 7 onward. Common next sections for a concept document like this include **Progression & Skill Trees, Level/World Structure, Narrative Framing, Art & Audio Direction, Accessibility Options, Technical Constraints, and Production Risk/Prototype Plan**. Paste the remainder of your section list and I’ll complete them in the same format, and let me know the real game name to swap in.
