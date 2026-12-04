## Why

Removing a summoned Item's timing marker from the Actor's effect tab currently leaves the Item on the Actor indefinitely. The normal expiration path already removes its linked Item, so manually ending the effect should produce the same visible result.

## What Changes

- Modify the effect-tab deletion behavior for a `summonItemMarker`: remove only the exact linked, provenance-matching summoned Item, then remove its marker.
- Preserve independent summons, unrelated effects and Items, the existing natural-expiry, charge-consumption, concentration and manually deleted Item behavior. Safely handle missing or inconsistent provenance, permission failures, cancellation, repeated calls, and concurrent clients.
- Reuse the existing summon-expiry lifecycle rather than duplicating deletion logic. Explain failures to the acting user and retain enough state to retry when cleanup cannot be completed.

This modifies existing manual effect deletion; it does not change ordinary effects or require a compendium migration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `summoned-items`: ending a summon using the effect-tab marker safely removes its linked Item.

## Impact

Actor sheet deletion handling in `scripts/actors/sheets/actor.js`, the existing expiry helper in `scripts/effects/combat-turn-hooks.js`, summoned-item provenance and related tests. Consult [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html), and [document Hooks](https://foundryvtt.com/api/v14/modules/hookEvents.html) if hooks are required. Evaluate [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [modifyBatch](https://foundryvtt.com/api/v14/functions/foundry.documents.modifyBatch.html) without assuming cross-operation atomicity. No compendium source changes are planned.

## Testing Impact

Extend unit coverage for actor-sheet deletion and summon expiry: correct linked Item, missing Item, provenance mismatch, duplicate/concurrent requests, failure or permission veto, unrelated effects, and lifecycle regressions. Extend `e2e/cases/e2e-034-summoned-items/` with real effect-tab trash actions for GM and player owners, independent simultaneous copies, and cleanup; retain existing expiry and Wurfstern cases. Run in an isolated published baseline world with a GM and player, using existing actor-sheet and teardown helpers in `e2e/shared/`; capture console diagnostics and screenshots of visible outcomes.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is the supported manual marker action and existing summon lifecycle; ordinary effects, manually removed Items, charged weapons and concentration remain covered by their current requirements. Existing ActiveEffect, Actor and Item APIs are linked; exact v14 operation semantics, hooks if introduced, and wiki helpers must be verified during implementation. Unit and isolated GM/player E2E coverage are specified, including preservation of existing tests. No migration is required; legacy missing or mismatched provenance is reported without deleting unrelated documents. UI ordering is not applicable: the existing effect-tab trash control stays in place, with a clear error if cleanup fails. Multi-client deletion and partial failure require particular validation.
