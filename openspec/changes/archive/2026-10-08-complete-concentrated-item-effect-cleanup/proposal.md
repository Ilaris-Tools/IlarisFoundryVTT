## Why

Item-target Pre-Effects persist concentration provenance on Active Effects embedded in an existing Item, but concentration discovery and interruption currently inspect Actor effects and Items without inspecting each Item's effects. A concentrated Item buff can therefore remain active after concentration ends, or be invisible to interruption when it is the cast's only artifact.

## What Changes

- **Modified behavior:** Treat Item-owned Active Effects carrying the exact caster/application concentration provenance as artifacts of that cast for discovery and cleanup.
- Remove only matching Item effects, including linked Item-only and transferred effects, while preserving the existing Item and effects from other applications.
- Reuse the existing interruption authority and event paths; add no spell-specific cleanup branch or new Foundry Hook.
- Extend unit and Foundry E2E coverage for Item-only concentration, mixed artifacts, repeated interruption, and cast isolation.
- This is an additive lifecycle correction. It does not migrate stored Item data or alter non-concentrated casts. The Breaking Changes notice remains a separate, deferred release task.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `concentration-lifecycle`: Discovery and interruption include Active Effects embedded in existing Items.
- `item-target-pre-effects`: A concentrated Item-target application participates in the established concentration lifecycle without deleting its Item.

## Impact

- Code: `scripts/effects/concentration-lifecycle.js`; potentially the existing Item-target Pre-Effect integration in `scripts/effects/pre-effects/item-target-effects.js` and `pre-effects-processor.js`; associated tests.
- Foundry v14 classes: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) are already traversed by concentration cleanup. Item/Actor embedded-document deletion is the relevant API.
- Hooks touched through the existing lifecycle: [updateActor](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) with `(actor, changed, options, userId)`, plus the system-owned `Ilaris.postSkillRoll` event. No new Hook is introduced.
- Utilities: existing [`foundry.utils.getProperty`](https://foundryvtt.com/api/v14/functions/foundry.utils.getProperty.html) for update payload lookup and [`foundry.utils.randomID`](https://foundryvtt.com/api/v14/functions/foundry.utils.randomID.html) for application provenance; no new helper is required by the proposal.
- No compendium source or UI change is planned.

## Testing Impact

- Unit: extend `scripts/effects/_spec/concentration-lifecycle.spec.js` with exact Item-effect application matching, Item-only discovery, mixed Actor/Item artifacts, two casts on one Item, repeated cleanup, and both `transfer` values. Keep assertions on observable deletion and preserved unrelated documents.
- Existing unit tests: retain sphere detonation order, Actor effect, summoned Item, Token, and Region cleanup cases. Update fixtures only to model real Item-owned effect collections and deletion behavior.
- E2E: add a concentrated Item-target fixture to `e2e/cases/e2e-048-concentration-lifecycle/` or a narrowly scoped adjacent case. Confirm an ordinary subsequent cast or failed disturbance removes the Item effect and restores the prepared Item value, without deleting the Item or another application's effect. Re-run E2E-049 and E2E-053 for Item-effect regressions.
- Environment: the dedicated `ilaris-e2e-world-v14363-r1` world, an active GM, one caster Actor with an owned eligible Item, and an active Scene for the chosen interruption flow. Reuse `e2e/shared/fixtures/foundry.ts` snapshots and cleanup helpers; promote a new shared helper only if multiple cases need it.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Exact concentrated Item-effect discovery and cleanup only; no new spell profile, migration, or release notice.
- **Affected requirements:** `concentration-lifecycle` gains exact Item-effect discovery/cleanup, and `item-target-pre-effects` gains concentration integration. Both deltas have observable cast-isolation and Item-preservation scenarios. The latter capability is introduced by the completed but unsynced `add-item-target-pre-effects` change; sync it before this delta is archived.
- **API evidence:** The linked Foundry v14 Actor, Item, ActiveEffect, Scene, TokenDocument, `updateActor`, and utility docs identify the required document and Hook surfaces. The design calls for direct verification of embedded deletion and effect collections during apply.
- **Testing impact:** Dedicated unit and E2E tasks cover Item-only and mixed artifacts, transfer variants, damage disturbance, repetition, and unrelated cast preservation. Existing sphere and Item-target tests stay as regression evidence.
- **Migration and rollback:** No stored-data rewrite. Existing Item effects begin participating in concentration cleanup; reverting the lifecycle edit restores previous behavior without changing Item source fields.
- **UI ordering:** Not applicable; there is no new selection or list ordering.
- **Notes:** Archive order depends on the Item-target base capability being synced first. This is an explicit task rather than an implementation blocker.
