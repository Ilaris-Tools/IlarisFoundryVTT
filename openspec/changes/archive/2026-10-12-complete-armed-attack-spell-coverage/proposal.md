## Why

Falkenauge Meisterschuss and Neun Streiche in einem already arm attacks, but their stated Mächtige Magie/Liturgie attack bonus is absent. The editor calls their trigger a successful attack even though the charge is consumed on the next matching attack, and existing E2E coverage invokes internal functions instead of the player flow.

## What Changes

- Add declarative +2 attack bonus per purchased Mächtige QS to both spells; retain their base bonuses, target selection, scope, manual prior-hit input, hit-only damage, and single charge.
- Correct the Mächtige Liturgie maneuver data so its purchased QS reaches the same pre-effect input already used by Mächtige Magie.
- Make Neun Streiche's stored `W6` damage contribution evaluable by Foundry's v14 Roll when its charged attack hits.
- Clarify the visible armed-effect trigger as the next matching attack. Retain the persisted `nextSuccessfulAttack` key for compatibility; no stored effect migration is needed.
- Add requirement-based unit and visible Foundry E2E coverage for casting, the displayed charge, and consumption by a matching attack.
- This **modifies existing behavior** for Mächtige variants and editor wording; it removes no functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `armed-combat-effects`: Support declarative amplification of the armed attack bonus independently from charge amplification and describe the trigger by its actual resolution semantics.
- `supported-spell-pre-effects`: Cover the two spells' Mächtige bonus, target, input, and charge behavior with explicit scenarios.

## Impact

- Armed effect materialization, pre-effect editor and summary, the two spell `_source/` Items and Mächtige Liturgie maneuver `_source/` Item, and their unit and E2E tests.
- Foundry v14 API used: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) embedded-document creation, updates, and deletion; [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source and owned documents; [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html) for the existing item-sheet form. No new Hook events or `foundry.utils.*` calls are introduced.
- No new dependency. Existing legacy trigger data stays readable. Rollback is a revert plus repacking the three compendium Items; already created effects keep their materialized bonus until removed or recast. For this beta, only existing owned copies in the dedicated test world need refreshing to receive the changed source data.

## Testing Impact

- Unit: extend `scripts/effects/pre-effects/_spec/armed-combat-effects.spec.js` for base and multiple-QS bonuses while preserving charge count and hit/miss semantics; extend source-data tests for authored spells and the Mächtige Liturgie maneuver; cover editor normalization or summary where needed.
- E2E: extend `e2e-033-armed-combat-effects` with visible casting and matching attack controls, `Ladungen: 1` before and effect removal after. Keep existing low-level regression evidence until a visible test covers its behavior.
- Environment: one GM in `ilaris-e2e-world-v14363-r1`, a prepared actor with melee/ranged weapons, the two packed source Items, clean initial effects and chat. Reuse `e2e/shared/fixtures/foundry` session, snapshot, and cleanup helpers; add shared code only if a second case benefits.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is limited to the two armed spells, their Mächtige Liturgie maneuver input, and reusable armed attack materialization and damage normalization. The affected requirements are `armed-combat-effects` and `supported-spell-pre-effects`. Actor/Item/ActiveEffect embedded-document methods and the existing AppV2 Handlebars sheet are documented above; no Hook or new utility is needed. Unit and UI-first E2E coverage are required, including a real damage roll. Legacy trigger data needs no migration; existing owned copies require refreshing only in the dedicated test world for this beta, and rollback requires repacking source Items. UI ordering: retain the armed section and existing control order, place the attack-bonus amplification controls next to `AT-Bonus`, and replace only the misleading trigger caption. A separate reviewer should confirm the E2E path and test assertions before completion.
