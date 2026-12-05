## Why

_Ignisphaero_ creates a caster-owned Kugel with a two-owner-turn marker and a `Detonieren` action. The first implementation phase, commit `55f202c3` (`feat: detonate spell spheres at duration end`), made normal duration expiry explode. The authored [Ignisphaero source](../../../../comp_packs/zauberspruche-und-rituale/_source/Ignisphaero_ZnouAzs7EYK1n6GY.json) and five elemental Sphaero siblings also require explosion when concentration is lost. The current concentration lifecycle instead deletes their markers and Tokens without a blast.

## What Changes

- Preserve the completed natural-expiry behavior: the sphere detonates once through the GM-authoritative explosion path before cleanup.
- On an existing concentration interruption, detonate each linked, undetonated sphere once at its current Token position before deleting that cast's artifacts. This includes ordinary skill interruption, a new cast that ends concentration, and failed Willenskraft disturbance.
- Keep deliberate detonation available and prevent duplicate blasts when deliberate, duration-end, and concentration-loss requests overlap. A missing Token or already-spent sphere cleans up without another blast.
- Leave automatic movement, Blickkontakt detection, and _Vorgegebene Bewegung_ for later scope. No new UI or explicit manual-release control is introduced.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detonatable-spell-spheres`: Require one authored blast on normal duration end or concentration interruption, in addition to deliberate detonation.

## Impact

- Code: the completed `scripts/effects/combat-turn-hooks.js` expiry integration plus `scripts/effects/concentration-lifecycle.js` and `scripts/effects/pre-effects/spell-spheres.js` interruption/detonation integration. Existing spell data already states the desired rule; no source-data migration or dependency change.
- Foundry v14 APIs touched: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html). Hooks: `updateCombat(combat, changed, options, userId)`, `updateActor(actor, changed, options, userId)`, `combatTurn(combat, updateData, updateOptions)`, and `combatRound(combat, updateData, updateOptions)`. `Ilaris.postSkillRoll` is a system hook that triggers existing concentration interruption. Global `fromUuid` and `foundry.utils.getProperty`/`deepClone`/`randomID` remain available; no new helper is assumed.

## Testing Impact

- Unit: preserve completed duration-end coverage; extend `concentration-lifecycle.spec.js` for blast-before-cleanup, one radial damage application, authenticated player-to-GM requests, missing/spent sphere fallback, concurrent interruption/manual requests, and cleanup of unrelated concentration artifacts. Rerun existing `spell-spheres.spec.js` and timing coverage for duration-end and deliberate behavior.
- E2E: revise `e2e-051-ignisphaero-sphere` to assert a real blast after visible ordinary-skill concentration interruption and a failed Willenskraft disturbance where the fixture supports it. Retain deliberate and duration-end paths and exact cleanup checks. One GM, caster owner, target Actor/Token, and active combat in the baseline world are required; the same service covers elemental siblings.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**.

- **Scope:** Duration-end behavior from commit `55f202c3` stays in scope; this revision adds detonation for existing concentration-loss flows. Automatic movement, Blickkontakt detection, and _Vorgegebene Bewegung_ remain outside this change.
- **Affected requirements:** The modified `detonatable-spell-spheres` requirement now covers deliberate, duration-end, and concentration-loss triggers with one-blast semantics and idempotent cleanup.
- **API evidence:** The Foundry v14 classes and Hook signatures are linked above; application tasks require rechecking document methods, the authenticated `updateActor` user ID, and community helper guidance before implementation. The six authored Sphaero records state the concentration-loss rule.
- **Testing impact:** New unit and E2E tasks cover player and GM initiation, interruption before deletion, race handling, radial damage, and surviving artifact cleanup while preserving prior duration-end tests.
- **Migration/rollback:** No schema or compendium migration. Rollback of the new phase restores pre-revision concentration cleanup while retaining the committed duration-end behavior.
- **UI ordering:** Not applicable; no rendered UI or control changes.
- **Note:** GM authority and request completion ordering are implementation gates. A player-originated interruption must not delete the sphere Token before the GM resolves its blast.
