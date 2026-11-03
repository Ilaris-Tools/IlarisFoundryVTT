## Why

Advancing an Encounter currently persists one update per timed effect and persists a second pending-state update for effects expiring at owner-turn end. With many effects, this produces visibly staggered counters and repeated Actor preparation. The same turn-end sweep also advances timed condition sources on unrelated combatants; async Combat Hooks do not provide the ordering assumed by the current two-phase implementation.

## What Changes

- Plan each forward Encounter transition once, using its prior and current combatant, and process its owner-turn start/end consequences in a deterministic order. Do not persist transient `_pendingExpiry` or `_pendingDurationChange` markers.
- Collect ordinary duration and condition-source changes before writing them. Batch updates and deletions by owning Actor or Item where safe; retain explicit ordering for DOT, exhaustion, summoned objects, sphere detonation, chat, and other expiry side effects.
- Advance a condition source only at its owner's eligible phase. Preserve manual sources and other independent applications when one source expires.
- Measure document writes, Actor preparation, sheet renders, and visible completion time with small and effect-heavy isolated Encounter fixtures before and after implementation. A batched request is an optimization target, not a promise that Foundry prepares an Actor exactly once.
- Preserve the intended owner-turn timing and existing E2E regression coverage. Change an existing test expectation only after comparing it with the relevant specification and proving that it encodes an incorrect or intentionally changed behavior.

This modifies pre-release behavior and removes the persisted pending-marker mechanism. There is no released-data compatibility requirement, but existing development-world effects must be inventoried and migrated through Foundry Documents before the old fields are removed from the schema.

## Capabilities

### New Capabilities

- `owner-turn-effect-advancement`: Deterministic, batched owner-turn effect progression, expiry ordering, and observable performance evidence.

### Modified Capabilities

- `active-effects`: Replace the earlier two-phase pending-marker owner-turn timing requirement with direct, owner-scoped phase persistence.
- `status-condition-lifecycle`: A timed condition source advances only for its own combatant, including at owner-turn end.

## Impact

- Likely implementation: `scripts/effects/combat-turn-hooks.js`, `scripts/effects/status-conditions.js`, `scripts/effects/model-data/ilaris-effect-model.js`, and the existing expiry collaborators for DOT, Corpofesso, weapon enchantments, summoned objects, and spell spheres. Actor-sheet rendering is measured; no UI layout change is planned.
- Foundry v14 API surface: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), and [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html)/[TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) for linked expiry cleanup. Verify [combatTurnChange](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurnChange.html), existing `combatTurn`/`combatRound` and `updateCombat` hooks, `Actor#updateEmbeddedDocuments`, `Item#updateEmbeddedDocuments`, and `deleteEmbeddedDocuments` before choosing the final orchestration. Consider [`foundry.documents.modifyBatch`](https://foundryvtt.com/api/v14/functions/foundry.documents.modifyBatch.html) only if measurements justify cross-parent batching. No new `foundry.utils.*` helper is assumed.

## Testing Impact

- New unit scenarios in `scripts/effects/_spec/combat-turn-hooks.spec.js` and `scripts/effects/_spec/status-conditions.spec.js`: multiple timed effects, two combatants, start/end and round wrap, rewind, duplicate hook delivery, Actor- and Item-owned effects, independent condition sources, DOT/exertion before expiry, and ordered special cleanup. Assert the number and grouping of document writes without merely mirroring implementation.
- Existing unit tests that manually await phase helpers remain regression evidence. Update them only where the documented owner-turn rule disproves their prior expectation; preserve the equivalent behavior checks.
- Add `e2e/cases/e2e-063-owner-turn-advancement/e2e-063-owner-turn-advancement.spec.ts` for a GM-controlled isolated Encounter with at least two combatants, several ordinary timed effects, an Item effect, and separate timed/manual condition sources. A connected player is needed to confirm the visible effect counters and status on another client. Reuse or promote existing Encounter/effect setup in `e2e/shared/` only where it reduces duplication.
- Regression-run existing E2E-015, E2E-034, E2E-035, E2E-041, E2E-043, E2E-046, E2E-047, and E2E-049 where their fixtures exercise effects touched by the refactor. Diagnose any failure against the spec before modifying a test. Capture performance traces separately from deterministic pass/fail assertions; do not use arbitrary wall-clock thresholds or retries to make E2E green.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope covers owner-turn progression and the directly related condition-source bug; unrelated combat resolution is excluded. The new and modified requirements cover batching, phase ownership, special expiry, and regression evidence. The `active-effects` delta explicitly supersedes its older two-phase pending-marker requirement, avoiding a contradictory synced spec. API evidence is linked above, with final v14 method and hook checks required during apply. Testing impact specifies new and existing unit/E2E coverage without weakening prior assertions. Existing development-world pending fields require a backed-up Document migration and a reversible source revision; no compendium data change is proposed. UI ordering is not applicable because no layout changes are planned. The implementation should confirm the actual improvement with an isolated runtime trace before declaring the performance objective met.
