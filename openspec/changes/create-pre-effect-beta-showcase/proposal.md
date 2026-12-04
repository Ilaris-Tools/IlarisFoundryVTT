## Why

The Pre-Effects beta needs a concise, appealing introduction that shows players and game masters what the feature does in actual play. A short showcase complements the separately proposed illustrated tutorials; it does not attempt to teach every configuration step.

## What Changes

- Replace the first draft with a coherent, lightly cinematic encounter between two characters, using genuine Ilaris Foundry footage and brief German captions. Let the sequence breathe; adjust the previous 35–45 second target if necessary for legibility.
- Prepare a dedicated, attractive showcase world with an appropriate scene background and two distinct character portraits and tokens. Reuse suitable existing or created assets with documented provenance; preserve user worlds.
- Show the first actor casting **Tlalucs Odem Pestgestank**, placing and rotating the cone toward the second actor, the resulting resistance prompt in chat, a failed Zähigkeit check, and the resulting effect in the target's Effects tab.
- Then place **Pandämonium**, visibly reposition the placed zone, and move a token in relation to it. Show the actual movement-related prompt and clearly communicate which movement and rule consequences remain manual.
- Identify the feature as beta and communicate that some mechanics remain manual; do not imply comprehensive automation.
- Capture repeatable scenes in the dedicated isolated showcase world, preserve a reproducible editing plan, image provenance and source clips, and deliver a playable local video and a link to the detailed beta guidance.
- Keep publication, soundtrack and voiceover outside the required scope; no automatic upload or public release is authorized by this proposal.

## Capabilities

### New Capabilities

- `pre-effect-beta-showcase`: A truthful, reproducible short video introducing the beta through real gameplay and authoring scenes.

### Modified Capabilities

None.

## Impact

- Deliverable: a revised local video, a separate showcase world, two actor/token images, a background and supporting capture/edit instructions. The previous draft is evidence, not the requested final video.
- Capture uses the existing isolated Foundry test workflow and Playwright video recording. Relevant Foundry APIs are [Actor](https://foundryvtt.com/api/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/classes/foundry.documents.Item.html), and [MeasuredTemplate](https://foundryvtt.com/api/classes/foundry.documents.MeasuredTemplate.html), only as needed for preparing actual scenes; no new Hooks or system runtime behavior are planned.
- No compendium or product-code changes are planned. Verify footage against the current beta guidance and runtime; do not alter tests merely for recording.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is a revised video and its dedicated showcase world, not product mechanics, publication or the illustrated tutorial. Requirements cover the two specified spells, failed resistance, Effects tab, movement, manual boundaries, scene assets and reproducibility. Foundry API evidence is linked above; confirm the actual region and scene APIs during implementation. Existing E2E assertions remain intact; verify both depicted sequences and review the complete export. The previous draft and its tests remain historical evidence and do not satisfy the revised scenes. No migration of user worlds is needed; remove or regenerate only the dedicated showcase world to roll back. UI ordering is not changed; capture the real dialogs and Effects tab in their current order. Public reuse of visual assets requires a rights check.
