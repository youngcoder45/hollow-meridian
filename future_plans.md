# Hollow Meridian future plans

## Campaign goal

Turn **Begin the hunt** into a journey through connected maps. On each map, the player explores a short route, learns a combat pattern from smaller encounters, and defeats a boss. Defeating the boss opens a visible exit. The player walks through it to reach the next map, where the next boss builds on what they have learned. The final boss ends the campaign and shows a campaign summary.

Keep the four-wave arena available as **Arena Challenge** with its existing records. The tutorial and practice dojo remain available from the title screen. This gives players a way to learn, replay a fight, or retry the campaign.

## Proposed route

| Map | Route and encounters | Boss and onward path |
| --- | --- | --- |
| **Autumn Shrine** | Reuse the current arena's autumn art. Add a short approach and one footman/lancer encounter that teaches deflect, thrust counter, and sweep hop. Rest at a lantern before the duel. | **Matsuri, the Lantern Duelist.** Keep the two posture pips and Phase II fire pools. Victory opens the north torii gate and activates the checkpoint for the next map. |
| **Echoing Amphitheater** | A walkway and split approaches introduce flanking and well-separated telegraphs. Camera framing keeps both the active threat and a safe route visible. | **The Choir of Nine Masks.** Start with the Conductor and two decoys, one active perilous tell at a time, and a way to identify the Conductor using shape as well as sound. Interrupt the chant or reach marked safe ground, then finish the duel. Victory opens the passage to the Ironworks. Expand to nine masks after readability tests. |
| **Ruined Ironworks** | A larger arena with clear lanes teaches the player to read rolling sweeps and long charges. The checkpoint sits outside the arena, with a quiet approach before the fight. | **The Iron Stag.** Use staggered stomps, a telegraphed charge, visible weak points, and a final phase with persistent floor hazards. In the first version, breaking a weak point brings the Stag low for the deathblow. Defeating it unlocks the finale and records the completed campaign. |

Matsuri, the Choir and the Iron Stag come from the [original concept](HOLLOW%20MERIDIAN%20Game%20Concept%20Document.md#6-boss-design). The map names, routes and simplified second and third fights are proposed. Elevation and Tether can expand those encounters after the campaign plays cleanly on flat maps.

## Progression and checkpoints

- At map entry, save the campaign map and checkpoint. Activate the boss checkpoint when the player reaches its lantern. Resting restores health and clears posture. Keep a consistent emblem and Ember Return allowance at each checkpoint so a retry starts in a known state.
- On defeat, spend an available Ember Return as usual. With no charge left, offer **Retry from checkpoint**. Reset that encounter's enemies, hazards and timers, and keep earlier defeated bosses cleared.
- After a boss's final deathblow and recovery sequence, unlock the gate, mark the boss defeated, and save the clear. Use a distinct visual gate marker and a short cue. A reload before crossing the gate should return the player to a safe spot with the gate still open.
- When the player crosses, load the next map, place the player at its entrance, and save the destination checkpoint. A restart, a reload, or repeated contact with the exit should cause at most one transition.
- Add **Continue Journey** and **New Journey** when a save exists. Ask before replacing saved campaign progress. Leave the existing settings, tutorial completion, arena records and achievements on their existing storage keys. Track campaign clears and times separately.

## Build order

1. **Stabilize the current arena.** Address audio startup and recovery, dropped taps, and the asset generation and deployment issues from the [audit](audit.md). Add regression checks for final deathblows, save/reload, and the packaged build. Check audio with a fresh Firefox profile and with mute and zero-volume settings restored from storage.
2. **Build one walk-through exit to a second map.** Start with the current shrine and one small amphitheater encounter. Give each map a stable ID, background and props, bounds, entrance, checkpoint, encounter list, boss ID, and exit destination. Replace the campaign's hardcoded arena boundary and final-wave exit with map data. Reuse the fixed simulation loop, combat and camera. Clear old enemies, hazards, particles, input, camera state and music on transition. Test going through the gate, retrying, and reloading before and after crossing. This is the first playable campaign milestone.
3. **Complete the first two maps.** Tune the shrine approach and finish the Choir fight. Add the Choir and decoy sheets, boss portraits and phase cues, entry and exit sounds, checkpoint feedback, and an original ambience or music bed for each map. Keep the existing Music and SFX controls as the mix buses. Add a practice option for each defeated boss.
4. **Add the Ironworks and finish the campaign.** Implement the Stag, the large-arena camera framing, a final deathblow, and the end-of-campaign summary. Confirm the player sees the next objective and knows when the journey is complete. Verify that the original arena still works on its own.
5. **Polish after playtesting.** Prioritize movement, attack contact and stagger animation in each boss's camera view. Balance movement speed, telegraph timing and checkpoint retries using players on different hardware. Introduce elevation, Tether, more masks and alternate paths only when tests show the encounters stay readable. Keep touch and controller work as separate milestones.

## What counts as done

- A new player can go from the title through the shrine, defeat Matsuri, walk through the gate, and arrive in the amphitheater without a menu reset or page reload. The same sequence works for the next boss and the Ironworks.
- A boss gate stays closed through phase changes and opens once after the final deathblow. Reloading before and after crossing restores the correct encounter or destination. Defeated bosses stay defeated.
- Death, Ember Return, retry, pause, and return to title work on each map. Existing settings carry across the campaign and Arena Challenge. An old or malformed campaign save has a recoverable result.
- Every map and boss has readable boundaries, prompts, walk and combat poses, distinct attack tells, audible impact and phase cues, and an accessible exit indicator. Verify the lower walk speeds and the saved mute and volume settings.
- The published artifact loads every required asset. The browser suite verifies one full map transition, checkpoint restoration and the original arena entry. Finish with a full unassisted campaign run in installed Firefox and a second desktop browser.
