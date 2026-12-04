## Context

`scripts/effects/combat-turn-hooks.js` currently handles one Encounter transition through pre-update `combatTurn`/`combatRound` and post-update `updateCombat` callbacks. Each owner-turn-end effect receives a persisted pending flag and then a separate remaining-duration update. Both loops await individual `ActiveEffect#update` calls. `processPendingTurnEndEffects` scans every combatant and runs turn-end condition-source reduction for each, even when that combatant's turn did not end. Existing tests generally call these helpers sequentially; Foundry does not await Hook callbacks, so that test setup does not establish runtime ordering. The Effects tab renders prepared rows from `Actor#appliedEffects` and can display each intermediate document state.

The change must preserve duration, DOT, exhaustion, condition, concentration, summoned-object, and sphere rules while reducing ordinary document writes. Development-world documents may still contain `_pendingExpiry` or `_pendingDurationChange` from the current timing schema.

## Goals / Non-Goals

**Goals:**

- One deterministic processing attempt for each forward Encounter transition, with exactly the eligible owner start/end phases.
- Collect ordinary counter changes and submit them in grouped parent-document updates rather than await a network operation for each effect.
- Remove persisted pending markers and retain the ordering needed for damage, exhaustion, expiry, and linked cleanup.
- Prove the outcome with rule-based tests and before/after runtime observations on an isolated world.

**Non-Goals:**

- Guarantee that Foundry calls `Actor#prepareData` exactly once per batch; the public update API does not promise that.
- Alter visual layout or invent a timer outside Encounters.
- Change spell, condition, or DOT rule durations to make tests pass.
- Optimize unrelated Actor calculations unless measurements show they dominate after write batching; such work needs its own scope review.

## Decisions

### Build an explicit transition plan

Use the documented post-update `combatTurnChange(combat, prior, current)` payload as the preferred source of the prior and current owner. Verify in the target Foundry v14 build that start, `nextTurn`, round wrap, direct turn changes, and single-combatant Encounters reach this path; add one deduplicated post-update fallback only for a proven gap. A per-Combat promise queue serializes async work that Foundry Hooks do not await. A transition identity containing Combat ID and prior/current round, turn, and combatant IDs prevents duplicate delivery without suppressing a later valid phase. Backward or unchanged transitions do not tick.

The planner must distinguish the previous combatant's completed owner-turn end from the current combatant's entering owner-turn start. Define exact first-turn, same-combatant round-wrap, and self-cast behavior in tests before removing the old hooks. The old pending flags are neither read nor written by the new runtime. For each phase, snapshot eligible Actor-owned and Item-owned effects and condition sources once, then produce ordinary updates, ordinary deletions, and ordered consequences. A current Actor's physical-exertion phase must resolve before any expiry of an effect that grants its final eligible phase; DOT and Nachbrennen must occur exactly once at their specified phase.

Alternative considered: retain the two pre/post hooks and batch each pass. That would still persist two states for every owner-turn-end effect and leave a Hook ordering assumption. Alternative considered: update all effects concurrently. That would reduce elapsed time at the cost of nondeterministic expiry and damage ordering.

### Group persistence by parent and preserve exceptional cleanup

Use [Actor#updateEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#updateEmbeddedDocuments) for Actor-owned ActiveEffects and [Item#updateEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html#updateEmbeddedDocuments) for Item-owned ActiveEffects. Include source-ledger changes for a canonical condition effect in its Actor batch. A surviving ordinary effect contributes one final differential update; never write an intermediate pending state. Group ordinary deletions with the corresponding parent `deleteEmbeddedDocuments`. Keep `expireEffect`'s linked Token/Item deletion and spell-sphere detonation in explicit order, using existing Document APIs. Weapon enchantment entries are fields on weapon Items, so group or serialize their Item updates according to the measured Foundry behavior without pretending they are ActiveEffects.

Do not introduce `foundry.documents.modifyBatch` by default. Its single-request cross-parent transaction can help if separate parents dominate, but it aborts the entire batch on one cancelled operation and still runs per-document workflows. Evaluate it only after the simpler parent-grouped implementation is measured.

### Observe writes and renders instead of enforcing a clock threshold

In an isolated Foundry world, profile equivalent fixtures with 1, 10, and 30 ordinary timed effects, plus a separate mixed fixture. Record transition-to-stable-counter time, number of Document write calls, Actor `prepareData` calls, and open-sheet renders on GM and player clients. Repeat each case and report median/range with environment details. The deterministic acceptance criterion is correct counters and bounded grouped writes; elapsed time is comparative evidence, not a flaky E2E assertion.

## API Surface

- Classes: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) and [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) for turn identity; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) for applied effect snapshots and embedded updates/deletions; existing [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) cleanup paths remain in use. Verify documented method signatures against Foundry v14 before implementation.
- Hooks: [combatTurnChange](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurnChange.html) has `(combat, prior, current)` and fires after the Combat update. The existing [combatTurn](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [combatRound](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) fire before it; existing generic `updateCombat` handling must be audited for migration and duplicate processing. [Hooks are not awaited](https://foundryvtt.com/api/v14/modules/hookEvents.html), which requires the explicit queue.
- Utilities: no new `foundry.utils.*` helper is required by the design. Check the [community wiki](https://foundryvtt.wiki/en/development/api) and the installed v14 API for existing collection and cloning helpers before writing any custom helper. `foundry.documents.modifyBatch` remains a measured alternative, not the default path.

## Testing Strategy

Write requirement-derived unit tests first in `scripts/effects/_spec/combat-turn-hooks.spec.js` and `scripts/effects/_spec/status-conditions.spec.js`. Use the real module and boundary mocks for Foundry Documents/Hooks; avoid `jest.mock` for system-internal modules when `jest.spyOn` or real functions suffice. Cover two combatants, single-combatant round wrap, rewind, duplicate delivery, failing write/retry, owner start/end, Actor/Item parent grouping, condition-source ownership, DOT, Corpofesso, Nachbrennen, summoned cleanup, and sphere expiry. Assert observable duration and side-effect order along with grouped Document call counts.

Add E2E-063 with a deterministic, self-contained Encounter and restore all created documents/settings. Validate GM and player views after each transition and capture a performance trace separately. Re-run the existing E2E cases identified in `proposal.md`. When a prior test fails, compare the requirement, implementation, and assertion before changing either; record the specific behavioral reason for any changed assertion and retain equivalent coverage. Do not add waits, retries, skips, or broad assertions to obtain green runs.

## Risks / Trade-offs

- **Lifecycle order changes at round wrap** → Establish the owner-phase truth table and test it before replacing old hooks; retain final-phase side effects.
- **Multiple parents still produce multiple updates** → Group by parent first, measure real Actor preparation and renders, then consider a broader API only if justified.
- **Duplicate or overlapping async Hook deliveries** → Serialize transitions per Combat and deduplicate by explicit phase identity; test rapid consecutive advances.
- **One failing cleanup blocks later transitions** → Surface the failure, preserve retryability, and avoid marking the phase complete before required writes and consequences succeed.
- **Current E2E behavior may encode a timing bug** → Keep existing assertions initially; alter one only with rule evidence and a replacement regression scenario.

## Migration Plan

Before removing pending fields from the ActiveEffect type schema, inventory and back up affected development/test-world Actor- and Item-owned effects through Foundry Document APIs. In an isolated world, clear only `_pendingExpiry` and `_pendingDurationChange` and verify unaffected effect data and timing. Apply the same targeted migration to the development world only after checking its current user changes; do not edit LevelDB. Rollback restores the backed-up documents and prior code/schema revision. No compendium `_source/` data change is planned.

## Open Questions

- Confirm with runtime instrumentation whether one `updateEmbeddedDocuments` call yields one or multiple Actor preparations and sheet renders in the pinned v14 build.
- Verify whether direct Combat turn edits emit `combatTurnChange`; if not, document the minimal deduplicated post-update fallback.
