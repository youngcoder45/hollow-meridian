# Graph Report - game  (2026-12-25)

## Corpus Check
- 29 files · ~27,720 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 359 nodes · 570 edges · 20 communities (17 shown, 3 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4a9f29b7`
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
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `World` - 29 edges
2. `Renderer` - 28 edges
3. `Assets` - 15 edges
4. `Game` - 13 edges
5. `Particle` - 8 edges
6. `deploy` - 8 edges
7. `attributes` - 7 edges
8. `Player` - 6 edges
9. `hitTest()` - 6 edges
10. `steps` - 6 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (20 total, 3 thin omitted)

### Community 0 - "Renderer"
Cohesion: 0.14
Nodes (5): Added, Changelog, Fixed, Unreleased, Renderer

### Community 1 - "world.js"
Cohesion: 0.08
Nodes (32): TINTS, Audio, addPosture(), DEFLECT_WINDOW, enemyHitbox(), HIT, hitTest(), PERFECT_FRAMES (+24 more)

### Community 2 - "HOLLOW MERIDIAN"
Cohesion: 0.06
Nodes (33): 0.1 The Redundancy Rule, 0.2 Telegraph Redesign, 0.3 Camera Zoom and Dynamic Framing, 0.4 Perilous Attack UI, 0.5 Attack Token Budget (Readability by Design, Not by UI), 0.6 Validation Targets (Playtest Gates), 0. The Central Design Risk: Readability From a Top-Down Isometric Camera, 1. Core Pillars (+25 more)

### Community 3 - "deploy"
Cohesion: 0.09
Nodes (29): name, runs-on, steps, environment, if, name, needs, permissions (+21 more)

### Community 5 - "check.mjs"
Cohesion: 0.06
Nodes (17): audioDefs, audioSrc, errors, exportNames(), exportsCache, html, htmlIds, jsFiles (+9 more)

### Community 6 - "Game"
Cohesion: 0.18
Nodes (4): 3. First-audit issues and fixes, Player, Game, Camera

### Community 7 - "prepare_sprites.py"
Cohesion: 0.11
Nodes (12): name, on, pull_request, push, permissions, contents, branches, main() (+4 more)

### Community 8 - "Hollow Meridian — Re-Audit"
Cohesion: 0.15
Nodes (12): 1. Current status, 2. Verification performed, 4. Asset and animation re-check, 5. Audio re-check, 6. Repository, CI/CD and docs re-check, 7. Verdict, Browser checks, Hollow Meridian — Re-Audit (+4 more)

### Community 9 - "attributes"
Cohesion: 0.12
Nodes (16): description, label, options, placeholder, render, value, body, attributes (+8 more)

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

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Renderer` connect `Renderer` to `world.js`, `Game`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `Renderer` be split into smaller, more focused modules?**
  _Cohesion score 0.13793103448275862 - nodes in this community are weakly interconnected._
- **Why does `World` connect `World` to `world.js`, `Game`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `world.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08115942028985507 - nodes in this community are weakly interconnected._
- **Why does `jobs` connect `deploy` to `prepare_sprites.py`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `HOLLOW MERIDIAN` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._
- **Should `deploy` be split into smaller, more focused modules?**
  _Cohesion score 0.08866995073891626 - nodes in this community are weakly interconnected._