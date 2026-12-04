## Context

Concentration provenance already identifies one cast by `casterUuid` and `applicationId`. The existing lifecycle traverses world and Scene-token Actors, Actor effects, owned Items, Tokens, and Regions. Item-target Pre-Effects now create an ActiveEffect embedded in an existing owned Item and retain the same provenance there. The discovery and cleanup traversals stop at the Item, so an Item-only concentrated cast is invisible.

The `add-item-target-pre-effects` change is implemented but its new capability has not yet been synced to main specs. Sync that change before this delta is archived; this change adds the concentration integration requirement to its capability.

## Goals / Non-Goals

**Goals:** Discover an application from an Item-owned effect, delete only effects bearing the exact application provenance when concentration ends, and preserve all other Item and cast artifacts. Exercise ordinary interruption and damage disturbance in Foundry.

**Non-Goals:** Rework concentration authority, change ordinary Item-effect expiry, migrate stored Items, or author new spell data. The release Breaking Changes notice is deferred.

## Decisions

1. Extend the current Actor traversal with each owned Item's effect collection. Use the existing exact provenance predicate, rather than Item name, spell name, or effect origin. This follows the lifecycle's current isolation contract and covers synthetic Actors reached through Scene Tokens.
2. During cleanup, delete matching Item-owned ActiveEffects through the owning Item's `deleteEmbeddedDocuments('ActiveEffect', ids)`. Do this before deleting summoned Items carrying the same cast provenance; deletion of a whole existing target Item is never implied by an effect match. Avoid creating another cleanup registry or spell-specific branch.
3. Keep the existing interruption entry points, in-flight guard, and sphere detonation order. An Item-only application must be discoverable for the same subsequent-cast, skill-roll, and disturbance triggers as other concentrated applications. A repeated interruption must remain harmless.

## API Surface

- Documents used: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Confirm Item embedded-document deletion and effect collections against v14 before applying.
- Existing Foundry Hook: [`updateActor`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) receives `(actor, changed, options, userId)` through the generic updateDocument contract. The existing `Ilaris.postSkillRoll` is a system event with `(dialog, payload)`, not a Foundry API Hook; no new Hook is needed.
- Existing helpers: [`foundry.utils.getProperty`](https://foundryvtt.com/api/v14/functions/foundry.utils.getProperty.html) and [`foundry.utils.randomID`](https://foundryvtt.com/api/v14/functions/foundry.utils.randomID.html). Collection traversal can reuse the local `entries()` helper. The [community wiki API guide](https://foundryvtt.wiki/en/development/api) was checked for helper patterns; the official v14 API remains the signature authority.

## Testing Strategy

- Unit tests should create realistic Item effect collections and observe exact IDs passed to Item embedded-document deletion. Cover Item-only discovery; mixed Actor/Item artifacts; two applications on one Item; both `transfer` values; repeated interruption; and unchanged unrelated effects and Items. Preserve sphere and non-Item regression cases.
- E2E should create a test-owned concentrated Item-target application on an existing weapon or armor, then exercise a normal subsequent cast and a failed damage disturbance. Assert the embedded effect disappears, the Item remains, prepared values revert, and another application's effect survives. Re-run the existing concentration and Item-target cases after lifecycle changes.
- Foundry lifecycle checks use the repository helper and runtime verification record. No compendium packing is needed because `_source/` data is unchanged.

## Risks / Trade-offs

- [An Item is deleted during the same cleanup pass] → Delete effect IDs before Item IDs, and distinguish an existing target Item from a summoned Item by provenance on the Item itself.
- [Transferred effect has a different Actor-facing representation] → Assert cleanup against the owned Item's source effect for both `transfer` values and verify the Actor's prepared result after deletion.
- [Stale or synthetic Actor reference] → Reuse the existing `allActors()` traversal and exact application match; test a Token-backed Actor path.

## Migration Plan

No stored-data migration. Existing concentrated Item effects start participating once the lifecycle is updated. Roll back the lifecycle edit if necessary; it does not rewrite Item source data. Sync the parent Item-target capability before archiving this dependent delta.

## UI Ordering

Not applicable: no UI selection or ordering changes.

## Open Questions

None blocking. Confirm the exact Item effect collection and embedded deletion behavior in the target Foundry v14 runtime during apply.
