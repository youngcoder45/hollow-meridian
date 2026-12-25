# Graph Report - game  (2026-12-25)

## Corpus Check
- 29 files · ~29,965 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 390 nodes · 639 edges · 21 communities (19 shown, 2 thin omitted)
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 61 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `38b29818`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Renderer
- world.js
- HOLLOW MERIDIAN
- deploy
- World
- check.mjs
- Game
- prepare_sprites.py
- Hollow Meridian — Project Audit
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
- Unreleased
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `Renderer` - 30 edges
2. `World` - 29 edges
3. `Assets` - 15 edges
4. `Game` - 13 edges
5. `deploy` - 8 edges
6. `Particle` - 8 edges
7. `attributes` - 7 edges
8. `Player` - 7 edges
9. `with` - 6 edges
10. `steps` - 6 edges

## Surprising Connections (you probably didn't know these)
- `P0-7. Player fallback is double-transformed` --references--> `Player`  [INFERRED]
  audit.md → js/entities.js
- `Sounds that exist` --references--> `perfect()`  [INFERRED]
  audit.md → tests/smoke.mjs
- `Sounds that exist` --references--> `deflect()`  [INFERRED]
  audit.md → tests/smoke.mjs
- `Sounds that exist` --references--> `hit()`  [INFERRED]
  audit.md → tests/smoke.mjs
- `Sounds that exist` --references--> `hurt()`  [INFERRED]
  audit.md → tests/smoke.mjs

## Import Cycles
- None detected.

## Communities (21 total, 2 thin omitted)

### Community 0 - "Renderer"
Cohesion: 0.08
Nodes (24): 3. Critical startup and rendering blockers (P0), 4. Gameplay bugs (P1, after startup is fixed), 8. Recommended fix order, P0-1. `js/main.js` has code outside the constructor, P0-3. `Renderer.resize()` does not exist, P0-4. Renderer calls three methods that are not defined, P0-5. Hero fallback references `cam` out of scope, P0-6. Enemy fallback drawing is unfinished (+16 more)

### Community 1 - "world.js"
Cohesion: 0.08
Nodes (25): TINTS, addPosture(), DEFLECT_WINDOW, enemyHitbox(), HIT, hitTest(), PERFECT_FRAMES, playerHitbox() (+17 more)

### Community 2 - "HOLLOW MERIDIAN"
Cohesion: 0.06
Nodes (33): 0.1 The Redundancy Rule, 0.2 Telegraph Redesign, 0.3 Camera Zoom and Dynamic Framing, 0.4 Perilous Attack UI, 0.5 Attack Token Budget (Readability by Design, Not by UI), 0.6 Validation Targets (Playtest Gates), 0. The Central Design Risk: Readability From a Top-Down Isometric Camera, 1. Core Pillars (+25 more)

### Community 3 - "deploy"
Cohesion: 0.09
Nodes (29): name, runs-on, steps, environment, if, name, needs, permissions (+21 more)

### Community 5 - "check.mjs"
Cohesion: 0.07
Nodes (29): 6. Audio audit, Sounds that are missing or unwired, Sounds that exist, audioDefs, audioSrc, errors, exportNames(), exportsCache (+21 more)

### Community 6 - "Game"
Cohesion: 0.16
Nodes (11): P1-12. World/test mode assumptions, Audio, Input, Game, clamp(), DEFAULTS, LIMITS, loadSettings() (+3 more)

### Community 7 - "prepare_sprites.py"
Cohesion: 0.11
Nodes (12): name, on, pull_request, push, permissions, contents, branches, main() (+4 more)

### Community 8 - "Hollow Meridian — Project Audit"
Cohesion: 0.12
Nodes (16): 1. Executive summary, 2. What I tested, 5. Art and animation audit, 7. Repository, CI/CD, templates and documentation, 9. Verification limits, Asset weight and cleanup, Concept document vs implementation gap, Environment and method (+8 more)

### Community 9 - "attributes"
Cohesion: 0.12
Nodes (16): description, label, options, placeholder, render, value, body, attributes (+8 more)

### Community 10 - "Assets"
Cohesion: 0.30
Nodes (3): Asset pipeline is not connected, P0-2. `Assets.loadSprites()` does not exist, Assets

### Community 11 - "feature_request.yml"
Cohesion: 0.14
Nodes (13): label, options, placeholder, body, attributes, id, type, validations (+5 more)

### Community 12 - "package.json"
Cohesion: 0.17
Nodes (12): description, devDependencies, playwright@^1.55.0, name, private, scripts, serve, test (+4 more)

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

### Community 19 - "Unreleased"
Cohesion: 0.50
Nodes (3): Added, Changelog, Unreleased

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Sounds that are missing or unwired` connect `check.mjs` to `Game`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Renderer` (e.g. with `P0-3. `Renderer.resize()` does not exist` and `P0-4. Renderer calls three methods that are not defined`) actually correct?**
  _`Renderer` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Renderer` be split into smaller, more focused modules?**
  _Cohesion score 0.07653061224489796 - nodes in this community are weakly interconnected._
- **Why does `Hollow Meridian — Project Audit` connect `Hollow Meridian — Project Audit` to `Renderer`, `check.mjs`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **Should `world.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08130081300813008 - nodes in this community are weakly interconnected._
- **Should `HOLLOW MERIDIAN` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._
- **Should `deploy` be split into smaller, more focused modules?**
  _Cohesion score 0.08866995073891626 - nodes in this community are weakly interconnected._