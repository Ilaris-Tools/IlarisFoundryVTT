## Why

Manual beta review found that charged attack effects and spell spheres hide essential state in their sheets, while a Falkenauge variant may fail to affect its next ranged attack. Corpofesso's exhaustion clock also currently runs at turn start although the intended rule is turn end.

## What Changes

- Make Pre-Effect accordion headers visibly expandable.
- Show the resolved armed attack bonus, scope, trigger, and remaining charges on the generated ActiveEffect sheet; reproduce and fix Falkenauge Meisterschuss (Tiergeist) if the ranged attack path does not apply or consume it.
- Give spell spheres a compact, dedicated presentation within the existing creature Actor type, with Detonieren and a tooltip/summary of current Token-centered radius and damage. No new Actor type or migration is needed.
- Advance physical-exertion progress at the affected Combatant's completed owner turn, before natural expiry; preserve existing rewind, deduplication, and batching guarantees.
- Verify Ignisphaero concentration end to end. The screenshot's checkbox, compendium source, and owned test-world spell already have `requiresConcentration: true`; treat a runtime mismatch as a separate diagnosed bug rather than changing valid source data.

This change modifies existing UI and physical-exertion behavior. It adds no release breaking change; the beta has not shipped.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pre-effect-item-sheet-base`: Pre-Effect accordion affordance.
- `armed-combat-effects`: Generated effect visibility and eligible ranged attack consumption.
- `detonatable-spell-spheres`: Compact sphere presentation and blast information.
- `physical-exertion-effects`: End-of-owner-turn exhaustion clock.

## Impact

The affected code is the shared Item Pre-Effect template/CSS, `IlarisActiveEffectConfig`, ranged attack handling, creature sphere sheet, and combat transition processor. Foundry APIs: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [`Hooks.on('combatTurnChange')`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurnChange.html). Reuse `foundry.utils.deepClone`, `foundry.utils.getProperty`, and `foundry.utils.randomID` only where current paths already require them; check the [community helper reference](https://foundryvtt.wiki/en/development/api).

## Testing Impact

- Unit: update physical-exertion transition expectations to turn end and prove final-phase ordering; cover visible armed summary context and radius derivation if implemented as pure helpers.
- E2E: add the `(Tiergeist)` Falkenauge variant to the actual ranged attack flow, including visible bonus and charge consumption, and verify settlement with separately owned attacker and defender. Verify the sphere sheet and tooltip, Ignisphaero concentration interruption, and Corpofesso turn-end timing.
- Existing E2E: adjust E2E-047/052 only where the specified owner-phase boundary changes; retain all other assertions. Re-run E2E-033 and E2E-051.
- Environment: isolated Foundry v14 test world with GM and player, ranged weapon and target, started Encounter, and temporary spell/sphere fixtures. Reuse existing `e2e/shared/` fixtures and restore all created documents and settings.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope covers four observed changes and one concentration verification. Requirements: existing capabilities above, with explicit phase-boundary and separate-owner attack deltas. API evidence: Foundry v14 Actor/ActiveEffect/Combat/TokenDocument and AppV2 sheet docs linked above; `combatTurnChange(combat, prior, current)` verified in the official hook reference. Testing impact: named unit/E2E cases and isolated environment above, including the attacker/defender permission boundary. Migration/rollback: no data schema migration; revert templates, sheet context, and phase hook to restore previous behavior if necessary. UI ordering: Pre-Effect header affordance stays above card body; ActiveEffect summary precedes modifier controls; sphere title/status, blast summary, then Detonieren. Note: runtime diagnosed missing charge settlement after Akrobatik defense; implementation must resolve on the attacker's authorized client and preserve the compendium/owned-item test boundary.
