## Why

Attributo now uses radio-style form choices but initially selects none, causing an avoidable required-choice error. Its +2 attribute and +1 related-skill modifiers can also compete or add in the wrong roll context.

## What Changes

- **Modifies existing behavior:** Preselect an explicitly configured Attributo default attribute form when the cast dialog opens; preserve a deliberate user choice and do not change unrelated required form groups.
- **Modifies existing behavior:** Give +2 to direct checks of the selected attribute and +1 to _all_ skills whose base attributes include it, without applying both to the same check. Apply the same rule in Ilaris and Foundry stacking modes and for every Attributo variant.
- Show the scope of the +1 effect in the authoring/preview UI as the set of matching skills or a clear dynamically derived summary; preserve the existing configured modifier semantics outside Attributo.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `structured-spell-modifications`: Deterministic initial selection for this radio-style spell form.
- `supported-spell-pre-effects`: Correct Attributo +2/+1 outcomes and explanatory presentation.
- `rule-aware-active-effect-modifiers`: Distinguish direct attribute and related skill roll contexts when matching semantic modifiers.

## Impact

The supernatural cast dialog, shared roll-context builder/resolver, Attributo `_source/` data if needed, and form preview change. Foundry APIs touched: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). Hook events: none added or changed. Reuse existing skill attribute metadata and `Actor.allApplicableEffects`; inspect `foundry.utils.deepClone` before copying form state.

## Testing Impact

Unit scenarios: direct MU check +2, every MU-based skill +1, unrelated skill 0, all eight forms and Mächtige scaling, both stacking modes, and preservation of other modifiers. E2E: extend `e2e-037` beyond data-shape assertions to actual direct-attribute and skill rolls, automatic initial selection, user override, and save/reopen of the form. World: `ilaris-e2e-world-v14363-r1`, GM and player actor with relevant skills; reuse shared roll/dialog helpers. Run `npm run pack-all` if Attributo source data changes.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is C10's automatic default and non-overlapping +2/+1 bonuses; deltas cover form selection, shipped Attributo, and optional roll-kind selection without changing unrestricted modifiers. Item/Actor/ActiveEffect API evidence is linked and no Hooks change. Unit/E2E tasks require actual rolls in both stacking modes, not only data-shape checks. Attributo pack update/reimport is required, with world backup for rollback. UI order is default radio selection before casting and a read-only related-skill scope in authoring. A separate reviewer should confirm the new selector does not alter unrelated attribute buffs.
