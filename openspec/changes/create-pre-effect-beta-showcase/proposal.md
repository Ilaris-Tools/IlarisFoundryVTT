## Why

The Pre-Effects beta needs a concise, appealing introduction that shows players and game masters what the feature does in actual play. A short showcase complements the separately proposed illustrated tutorials; it does not attempt to teach every configuration step.

## What Changes

- Produce a roughly 35–45 second, lightly cinematic showcase using genuine Ilaris Foundry footage, short German text overlays, readable pacing, and restrained transitions or reframing.
- Show a targeted spell and its resulting actor effect, a zone or Ignisphaero sphere as the visual highlight, and a short glimpse of configuring an effect in the editor.
- Identify the feature as beta and communicate that some mechanics remain manual; do not imply comprehensive automation.
- Capture repeatable scenes in an isolated test world, preserve a reproducible editing plan and sources, and deliver a playable video and a link to the detailed beta guidance.
- Keep publication, soundtrack and voiceover outside the required scope; no automatic upload or public release is authorized by this proposal.

## Capabilities

### New Capabilities

- `pre-effect-beta-showcase`: A truthful, reproducible short video introducing the beta through real gameplay and authoring scenes.

### Modified Capabilities

None.

## Impact

- Deliverable: a local video and supporting capture/edit instructions; final repository location and encoding depend on size and available tools.
- Capture uses the existing isolated Foundry test workflow and Playwright video recording. Relevant Foundry APIs are [Actor](https://foundryvtt.com/api/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/classes/foundry.documents.Item.html), and [MeasuredTemplate](https://foundryvtt.com/api/classes/foundry.documents.MeasuredTemplate.html), only as needed for preparing actual scenes; no new Hooks or system runtime behavior are planned.
- No compendium or product-code changes are planned. Verify footage against the current beta guidance and runtime; do not alter tests merely for recording.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is a video rather than the illustrated tutorial or publication. The new requirements cover real footage, beta limitations, readability, and reproducibility. API evidence is linked above; actual scene setup will verify applicable v14 APIs and existing helpers. Existing tests remain intact, and the rendered video requires visual and factual review. No data migration is planned; discard or regenerate isolated capture data to roll back. UI ordering is not applicable because no product UI changes are proposed. Final format and storage remain subject to available encoders and artifact size.
