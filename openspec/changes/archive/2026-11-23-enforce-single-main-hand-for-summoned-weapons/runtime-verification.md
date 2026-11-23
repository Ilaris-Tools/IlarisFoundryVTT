# Runtime verification

**Status:** Passed in an isolated copy of `ilaris-e2e-world-v14363-r1` on port 30149. All seven E2E-034 cases passed after correcting a missing maneuver-compensation default reported in the first run.

## Player cases

| Case                          | Visible actions and expected result                                                                                                     | Status |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Melee followed by ranged      | Cast Segen der Heiligen Ardare and Phexens Sternenwurf, verify one main hand, then throw the Wurfstern and inspect both linked markers. | Pass   |
| Ranged followed by melee      | Cast both in reverse order; verify Armalion remains main hand after throwing the retained Wurfstern.                                    | Pass   |
| Independent owner-turn expiry | Advance combat until one of two same-source markers expires in each stacking mode; verify the second remains.                           | Pass   |

The visible cases use a temporary actor and restore their settings and dice. Existing E2E-034 cases restore the baseline actor's hand flags. Screenshots and diagnostics are in `.tmp/e2e-261120-a7c3/test-results-034-rerun`; a screenshot was inspected. The user's world was not modified.

## Unit evidence and API audit

The pre-fix run had seven failing tests and 72 passing tests. It reproduced both cross-type ordering failures, failed-marker handling, two-handed selection, and overlapping summons. A subsequent red case reproduced missing two-handed handling for creature recipients. The final focused run passed all 185 tests across the actor weapon, summoned item, pre-effect processor, combat-turn and armed-combat suites. These tests cover independent marker expiry, same-type recasts, creation failure, marker and equipment vetoes, and concurrent selections on an actor document in one JavaScript runtime. Separate browser clients have not been verified.

The hero sheet reads prepared `system.computed.handsRequired` on owned documents. The shared selection also resolves the owned item's wielding properties through the system's cache, which covers creatures and heroes whose asynchronous preparation is in progress. A newly selected two-handed weapon occupies both hands. A displaced two-handed ranged weapon releases both slots. A two-handed melee weapon can remain in the other hand under the existing one-handed handling rule. The new clone starts unequipped until its own marker exists. Selection writes use an atomic batch with explicit slot values to cover simultaneous updates.

Foundry v14 documents the parent operations, owned item data, effect creation, batch cancellation and update diff behavior. See [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [modifyBatch](https://foundryvtt.com/api/v14/functions/foundry.documents.modifyBatch.html), [DatabaseUpdateOperation](https://foundryvtt.com/api/v14/interfaces/foundry.abstract.types.DatabaseUpdateOperation.html) and the [community wiki document guide](https://foundryvtt.wiki/en/development/api/document).
