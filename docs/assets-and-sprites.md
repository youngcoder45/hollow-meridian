# Assets and sprites

The runtime uses the WebP sheets and portraits declared in [sprite-manifest.js](../js/sprite-manifest.js). The build packages those files. Canvas paints the courtyard, trees, gate, lanterns and weather locally.

## Sources and use

| Runtime art | Tracked source | In-game use |
| --- | --- | --- |
| `hero_idle.webp`, `hero_walk.webp` | [Hero idle PNG](../assets/hero.idle.png), [hero walk PNG](../assets/hero_walk.png) | Eight frames each. The walk advances by distance travelled. |
| `hero_attack.webp`, `hero_poses.webp` | [Hero attack JPEG](../src/assets/images/hero_attack_sheet_1797765148034.jpg), [hero poses JPEG](../src/assets/images/hero_poses_sheet_1797765148656.jpg) | Five sword frames and four guard, dodge, hop and stagger poses. Deathblow, Shockwave, hurt, revive and defeat use selected poses with in-game effects. |
| `footman.webp`, `footman_walk.webp` | [Footman JPEG](../src/assets/images/footman_sprite_sheet_1797765150453.jpg) | Four combat poses and six generated gait frames. |
| `lancer.webp`, `lancer_walk.webp` | [Lancer JPEG](../src/assets/images/lancer_sprite_sheet_1797765151533.jpg) | Four combat poses and six generated gait frames. |
| `reaver_heavy.webp`, `reaver_heavy_walk.webp` | [Reaver JPEG](../src/assets/images/reaver_sprite_sheet_1797765151525.jpg) | Bespoke idle, overhead windup, cleave contact, recovery and six generated gait frames. |
| `boss_matsuri.webp`, `boss_matsuri_walk.webp` | [Matsuri JPEG](../src/assets/images/boss_matsuri_sheet_1797765152915.jpg) | Six combat poses for idle, standard windup, slash contact, lantern raise, sweep windup and grab reach. Six generated gait frames. |
| `revenant_attack.webp` | [Revenant source PNG](../assets/sprites/character_attack.png) | Eight frames. Early frames cover its idle and movement. The game renders its resurrection effect. |
| `villain_idle.webp`, `villain_attack.webp` | [Villain idle PNG](../assets/villain_idle.png), [villain attack PNG](../assets/villian_attack.png) | Shared fallback animation. |
| `portrait_hero.webp`, `portrait_boss.webp` | Hero and villain idle PNGs | 256 × 256 HUD portraits. |
| Music, ambience and sound effects | [audio.js](../js/audio.js) | Generated in the browser using Web Audio. No audio files ship. |

The source art listed here is tracked in the repository. There is no per-image author or license metadata in the source files. The repository-level license is in [LICENSE](../LICENSE). The old animated Revenant WebP and unused source drafts stay in the art archive and are excluded from the package manifest.

## Regenerate and check

```bash
python3 -m pip install -r requirements.txt
python3 tools/prepare_sprites.py
python3 scripts/check_assets.py
npm run package:site
```

The generator crops the source PNGs, slices the generated JPEGs and stages all outputs before replacing any checked-in sheet or the manifest. It uses Pillow. The walk strips apply a small alternating foot offset to existing poses. Each pose uses its ground-contact baseline, and combat contact frames are timed against the simulation. The renderer mirrors side-facing art horizontally and uses procedural silhouettes when a sheet fails. The title screen reports failed art loads and the console names the files.
