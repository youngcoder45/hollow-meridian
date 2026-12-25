# Graph Report - game  (2026-12-26)

## Corpus Check
- 40 files · ~43,180 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 518 nodes · 875 edges · 29 communities (28 shown, 1 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `50939082`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Renderer
- world.js
- HOLLOW MERIDIAN
- deploy
- World
- check.mjs
- main.js
- prepare_sprites.py
- Hollow Meridian — Re-Audit
- attributes
- Assets
- feature_request.yml
- package.json
- Hollow Meridian
- Code of Conduct
- contact_links
- Contributing to Hollow Meridian
- pull_request_template.md
- Security Policy
- Enemies & Waves
- AGENTS.md
- progression.js
- In-Game HUD (`#hud`)
- Gameplay & Combat
- Getting Started
- docs/README.md
- Architecture
- Defensive Mechanics
- UI & HUD

## God Nodes (most connected - your core abstractions)
1. `World` - 39 edges
2. `Renderer` - 29 edges
3. `Game` - 19 edges
4. `Assets` - 16 edges
5. `TutorialController` - 14 edges
6. `Particle` - 8 edges
7. `hitTest()` - 8 edges
8. `recordRun()` - 8 edges
9. `scripts` - 8 edges
10. `deploy` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Camera State Machine (`Camera` in `js/world.js`)` --references--> `Camera`  [INFERRED]
  docs/architecture.md → js/world.js
- `Module Data Flow` --references--> `Game`  [INFERRED]
  docs/architecture.md → js/main.js
- `Module Data Flow` --references--> `Camera`  [INFERRED]
  docs/architecture.md → js/world.js
- `Module Data Flow` --references--> `World`  [INFERRED]
  docs/architecture.md → js/world.js
- `Audio Grammar (`js/audio.js`)` --references--> `perfect()`  [INFERRED]
  docs/architecture.md → tests/smoke.mjs

## Import Cycles
- None detected.

## Communities (29 total, 1 thin omitted)

### Community 0 - "Renderer"
Cohesion: 0.13
Nodes (7): 3. First-audit issues and fixes, Added, Changelog, Fixed, Unreleased, isPerilous(), Renderer

### Community 1 - "world.js"
Cohesion: 0.08
Nodes (37): TINTS, addPosture(), angleDiff(), attackCue(), DEFLECT_JAM_FRAMES, DEFLECT_SPAM_MAX, DEFLECT_SPAM_WINDOW, DEFLECT_WINDOW (+29 more)

### Community 2 - "HOLLOW MERIDIAN"
Cohesion: 0.06
Nodes (33): 0.1 The Redundancy Rule, 0.2 Telegraph Redesign, 0.3 Camera Zoom and Dynamic Framing, 0.4 Perilous Attack UI, 0.5 Attack Token Budget (Readability by Design, Not by UI), 0.6 Validation Targets (Playtest Gates), 0. The Central Design Risk: Readability From a Top-Down Isometric Camera, 1. Core Pillars (+25 more)

### Community 3 - "deploy"
Cohesion: 0.09
Nodes (29): name, runs-on, steps, environment, if, name, needs, permissions (+21 more)

### Community 4 - "World"
Cohesion: 0.17
Nodes (3): Enemy, Particle, World

### Community 5 - "check.mjs"
Cohesion: 0.06
Nodes (29): Audio Grammar (`js/audio.js`), audioDefs, audioSrc, errors, exportNames(), exportsCache, html, htmlIds (+21 more)

### Community 6 - "main.js"
Cohesion: 0.10
Nodes (23): Audio, BOSS_PATTERN, MELODY_PATTERN, SCALE, CODE_LABELS, formatKey(), GAME_PREVENT_KEYS, Input (+15 more)

### Community 7 - "prepare_sprites.py"
Cohesion: 0.08
Nodes (18): name, on, pull_request, push, permissions, contents, branches, main() (+10 more)

### Community 8 - "Hollow Meridian — Re-Audit"
Cohesion: 0.15
Nodes (12): 1. Current status, 2. Verification performed, 4. Asset and animation re-check, 5. Audio re-check, 6. Repository, CI/CD and docs re-check, 7. Verdict, Browser checks, Hollow Meridian — Re-Audit (+4 more)

### Community 9 - "attributes"
Cohesion: 0.12
Nodes (16): description, label, options, placeholder, render, value, body, attributes (+8 more)

### Community 10 - "Assets"
Cohesion: 0.15
Nodes (10): Module Data Flow, Assets & Sprites, Enemy Archetype Tinting (`js/assets.js`), Orientation & Rendering, Portraits, Prepared Sprite Sheets (`js/sprite-manifest.js`), Procedural Environment (`js/assets.js`), Procedural Fallbacks (+2 more)

### Community 11 - "feature_request.yml"
Cohesion: 0.14
Nodes (13): label, options, placeholder, body, attributes, id, type, validations (+5 more)

### Community 12 - "package.json"
Cohesion: 0.10
Nodes (21): dependencies, express@^4.21.2, description, devDependencies, playwright@^1.55.0, engines, node, name (+13 more)

### Community 13 - "Hollow Meridian"
Cohesion: 0.18
Nodes (10): Asset pipeline, Controls, Design reference, Development checks, Features, Hollow Meridian, Known limitations, License (+2 more)

### Community 14 - "Code of Conduct"
Cohesion: 0.33
Nodes (5): Code of Conduct, Enforcement, Expected behavior, Our pledge, Unacceptable behavior

### Community 15 - "contact_links"
Cohesion: 0.33
Nodes (5): blank_issues_enabled, contact_links, about, name, url

### Community 16 - "Contributing to Hollow Meridian"
Cohesion: 0.40
Nodes (4): Before you open a pull request, Code style, Contributing to Hollow Meridian, Reporting bugs

### Community 17 - "pull_request_template.md"
Cohesion: 0.40
Nodes (4): Checks, Screenshots or notes, What changed, Why

### Community 18 - "Security Policy"
Cohesion: 0.40
Nodes (4): Good practices for contributors, Reporting a vulnerability, Security Policy, Supported versions

### Community 19 - "Enemies & Waves"
Cohesion: 0.25
Nodes (7): Arena Bounds & Separation, Enemies & Waves, Enemy Archetypes (`TYPES` in `js/entities.js`), Lantern Revenant (`revenant`), Matsuri, the Lantern Duelist (`boss`), Special Behaviors, Wave Progression

### Community 21 - "progression.js"
Cohesion: 0.10
Nodes (15): Player, computeGrade(), evaluateAchievements(), GRADE_RANK, isTutorialDone(), loadRecords(), loadUnlockedAchievements(), recordRun() (+7 more)

### Community 22 - "In-Game HUD (`#hud`)"
Cohesion: 0.29
Nodes (7): 1. Top-Left — Hero Status (`.hud-hero`), 2. Top-Center — Scoreboard & Wave Progress (`.hud-center`), 3. Top-Right — Combat Tally & Quick Actions (`.hud-right`), 4. Boss Bar (`#boss`), 5. Score / Chain Toast (`#scoreToast`), 6. Bottom-Left — Keybind Strip (`.hud-keys`), In-Game HUD (`#hud`)

### Community 23 - "Gameplay & Combat"
Cohesion: 0.29
Nodes (6): Attack Types & Telegraph Grammar, Gameplay & Combat, Lives (Ember Return), Offense, Posture & Deathblows, Scoring & Combo Streak, Shared Hitbox Geometry (`HIT` in `js/combat.js`)

### Community 24 - "Getting Started"
Cohesion: 0.29
Nodes (7): Audio Unlock, Controls, Getting Started, npm Scripts, Prerequisites, Running Locally, Settings (`localStorage` key: `hm_set`)

### Community 25 - "docs/README.md"
Cohesion: 0.33
Nodes (3): Documentation Index, Hollow Meridian Documentation, Quick Overview

### Community 26 - "Architecture"
Cohesion: 0.40
Nodes (4): Architecture, Camera State Machine (`Camera` in `js/world.js`), Directory Structure, Server (`server.js`)

### Community 27 - "Defensive Mechanics"
Cohesion: 0.40
Nodes (5): Defensive Mechanics, Deflect, Perfect Deflect & Guard, Dodge & Pierce Counter (`Space`), Guard Jam (Spam Protection), Hop (`Shift`)

### Community 28 - "UI & HUD"
Cohesion: 0.40
Nodes (5): Game Over & Victory Screen (`#gameover`), Main Menu (`#menu`), Responsive Breakpoints, Settings Dialog (`#pm`), UI & HUD

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Architecture` connect `Architecture` to `check.mjs`, `Assets`?**
  _High betweenness centrality (0.353) - this node is a cross-community bridge._
- **Should `Renderer` be split into smaller, more focused modules?**
  _Cohesion score 0.1268939393939394 - nodes in this community are weakly interconnected._
- **Why does `Module Data Flow` connect `Assets` to `Renderer`, `World`, `main.js`, `progression.js`, `Architecture`?**
  _High betweenness centrality (0.288) - this node is a cross-community bridge._
- **Should `world.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08181818181818182 - nodes in this community are weakly interconnected._
- **Why does `Audio Grammar (`js/audio.js`)` connect `check.mjs` to `Architecture`?**
  _High betweenness centrality (0.273) - this node is a cross-community bridge._
- **Should `HOLLOW MERIDIAN` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._
- **Should `deploy` be split into smaller, more focused modules?**
  _Cohesion score 0.08866995073891626 - nodes in this community are weakly interconnected._