## Context

The effect-tab delete action deletes the Actor's ActiveEffect directly. `expireEffect` instead deletes `summonedItemId` before deleting the marker. Each marker and clone records an application ID and source UUID; the clone additionally records `flags.ilaris.summon`. Charged-weapon exhaustion and concentration interruption already have their own multi-document cleanup paths. The marker is a lifetime record, not the source weapon's transferred ActiveEffect.

## Goals / Non-Goals

**Goals:** End the exact Item summon when its marker is deliberately removed from the Actor sheet; retain retryable state on failure; preserve existing ending paths and every unrelated Item.

**Non-Goals:** A generic hook that treats every ActiveEffect deletion as a summon ending, automatic recovery of Items already orphaned by prior manual marker deletions, changing manual Item deletion, changing concentration semantics, or moving UI controls.

## Decisions

1. Identify only Actor-owned effects with `flags.ilaris.sourceType === 'summonItemMarker'` in the existing effect-tab delete handler. Route them through a shared lifecycle operation extracted from, or used by, `expireEffect`; ordinary effects and special condition sources keep their current handlers. This covers the reported player action without introducing an asynchronous global deletion hook for unrelated effect deletion. Native or module-driven deletions bypassing system actions remain outside this change.
2. Resolve `summonedItemId` in the marker's own Actor only. Before removing an existing Item, verify it is a summoned clone and its application ID and source provenance match the marker. Never identify an Item by name, source UUID alone, or an Item ID from another Actor. If the Item was already manually removed, remove only the marker. If an existing Item has absent or mismatched provenance, do not delete it or discard the marker: give a clear German, recoverable error.
3. Deleting an Item can fail, be vetoed or have insufficient permissions. Verify the real outcome before removing the marker; if it remains, leave the marker and report failure. Route the sheet action and natural expiry to the same active GM, or designated active Actor owner when no GM is present, through an authenticated `User.query`. The receiver rechecks the requesting user's ownership, Actor, marker and application ID before joining the same Actor/marker serialization used by natural expiry. This supports synthetic Token Actors by resolving their full Actor UUID. A change of designated writer reports a retryable failure. If the marker deletion is vetoed after its Item was successfully deleted, retain the surviving marker and make retry safe; no generic rollback may recreate an Item with incorrect ownership or data.
4. Do not route charged-weapon cleanup or concentration interruption through a new global delete hook: those paths remove their own related documents and must remain idempotent. Owner-turn expiry continues to preserve its behavior; reuse the common linked-Item validation/cleanup where safe and verify both natural and manual endings. Deleting an Item manually continues to leave its marker until the existing expiry or the user removes that marker.

## API Surface

Use [Actor#deleteEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#deleteEmbeddedDocuments), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html), and [User#query](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html#query) with the authenticated requesting user. The query is registered during the existing `init` hook, not in a global document deletion hook. `foundry.utils` helpers are not required; the [community document API guide](https://foundryvtt.wiki/en/development/api/document) was checked. A batch is not presumed atomic across documents.

## UI Acceptance Contract

Keep the existing Actor effect-tab row, ordering and trash action. Clicking that action for an authorized summon marker removes both the row and the linked inventory Item; independent summons remain visible. For a permission, veto or provenance error, retain the marker where applicable and show a readable German notification. No new settings, dialogs, or theme-specific styling are proposed.

## Testing Strategy

Write behavior-first unit cases in the Actor sheet and `scripts/effects/_spec/combat-turn-hooks.spec.js` or summon lifecycle tests using real lifecycle logic with document-boundary fakes. Verify exact calls and resulting documents, veto, mismatch, missing Item, retry, concurrency, unrelated effects, expiry, charge and concentration regressions. Add visible Actor effect-tab actions to `e2e/cases/e2e-034-summoned-items/` for GM and owner-player, with two independent copies, missing linked Item and denied operation where feasible; reuse baseline snapshots and isolate fixture IDs. Assert console diagnostics and exact teardown and inspect screenshots.

## Risks / Trade-offs

- [Legacy incomplete or misleading flags] → Preserve both the marker and any nonmatching Item; give a repairable error instead of guessing.
- [Cross-client race or partial deletion] → Verify actual document state, preserve retryability and test same-Actor overlapping requests; no presumed atomicity.
- [Existing cleanup path regressions] → Exercise expiry, charge consumption and concentration cleanup as separate regression cases.

## Migration / Rollback

No migration or compendium update. Existing matching active summons work through their provenance; previously orphaned Items remain manually reviewable. Rollback restores the previous manual deletion behavior without rewriting stored documents.
