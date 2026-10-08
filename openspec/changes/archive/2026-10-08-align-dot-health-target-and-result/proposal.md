## Why

A DOT change may name an exhaustion health path while the shared damage function applies its configured damage type to wounds, and the supplemental chat line can claim a number of exhaustion points that was never awarded. The current spec also uses a plural exhaustion path although the Actor health model stores `system.gesundheit.erschoepfung`.

## What Changes

- **Modified behavior:** Discover both wound and exhaustion DOT keys. Make the configured damage type the authority for the shared damage calculation and require the DOT target path to agree with its health-pool behavior. Invalid or unavailable types and inconsistent paths must warn and leave health unchanged.
- Use the singular Actor-system exhaustion path for newly authored DOTs; recognize the documented plural spelling from saved data only as a legacy alias rather than as a distinct health field.
- Correct the source-identifying DOT message so it reports the rolled damage and configured type without claiming that the roll total equals the number of wounds or exhaustion points applied.
- Preserve current Pandämonium wound DOT timing and damage behavior; add tests for typed exhaustion, mismatches, invalid types, and both finite and infinite tick paths.
- This corrects existing behavior and clarifies the data contract. It is not a new damage engine or a compendium-wide source rewrite.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `active-effects`: DOT discovery, canonical/legacy health keys, type/path validation, and truthful chat output.
- `supernatural-pre-effects`: authored DOT changes must preserve a valid health key and damage type pairing when materialized from an Item source.

## Impact

- Code: `scripts/effects/active-effect.js`, the shared damage-type resolver in `scripts/combat/dialogs/shared-dialog-helpers.js` (reuse rather than duplicate), and Pre-Effect authoring/materialization where DOT data is accepted.
- Foundry v14 classes: [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) for source Pre-Effects, [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), and [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) for owner-turn ticks.
- Existing Hooks touched: [combatTurn](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html), [combatRound](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html), and [updateCombat](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html). No new Hook is proposed. The first two receive `(combat, updateData, updateOptions)`; `updateCombat` receives `(combat, changed, options, userId)`.
- Utilities: no new `foundry.utils.*` function is required by the proposal. Check the official utility docs and community wiki before adding a helper during implementation.
- UI: only the DOT-specific warning and source-identifying chat wording may change. Preserve German-facing text. No compendium `_source/` change is planned.

## Testing Impact

- Unit: add direct `applyDotDamage` coverage in `scripts/effects/_spec/active-effect-timing.test.js` or a focused adjacent spec. Assert actual health-pool updates through a boundary spy on the shared damage helper, no update on invalid/mismatched data, canonical and legacy exhaustion paths, and a truthful chat label.
- Existing unit tests: extend `scripts/effects/_spec/combat-turn-hooks.spec.js` for finite and infinite dispatch without weakening timing assertions; extend `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` for DOT source validation/materialization.
- E2E: add a configured exhaustion DOT in a deterministic test fixture and verify that a forward owner turn changes exhaustion, not wounds, and identifies the source in chat. Re-run E2E-041 Pandämonium and relevant zone timing tests to preserve wound DOT behavior.
- Environment: one GM and an Actor in a started Encounter in `ilaris-e2e-world-v14363-r1`; use a test-owned temporary effect rather than modifying Pandämonium source. Restore health, Combat, effects, settings, and chat through existing `e2e/shared/` fixtures.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** DOT key discovery, key/type validation, and source chat accuracy. Owner-turn timing and shared damage computation remain in their existing pipeline.
- **Affected requirements:** The full `DOT (Damage Over Time) effects` and `Pre-effect schema` requirements are copied into delta specs and extended with canonical/legacy exhaustion, valid type pairing, invalid-data handling, and observable result wording.
- **API evidence:** The linked Foundry v14 ActiveEffect, Actor, Item, Roll, ChatMessage, Combat, and Hook pages identify the current tick surfaces. The existing system `resolveDamageType` remains the behavior source; API and wiki checks are explicit apply tasks.
- **Testing impact:** Unit and E2E tasks cover actual pool changes, finite/infinite timing, invalid configurations, threshold-dependent chat wording, and Pandämonium wound regression without weakening current tests.
- **Migration and rollback:** No bulk source rewrite. Existing plural exhaustion keys are accepted as an alias, while invalid key/type pairs warn without health mutation. Code and spec can be rolled back together.
- **UI ordering:** Not applicable; only German warning and chat wording change, with no control ordering.
- **Notes:** The runtime E2E fixture must provide a configured exhaustion-targeting damage type. A missing world type is a setup diagnostic, not grounds to skip the test.
