## Why

The B03 review confirmed a separate overlap defect: a supernatural +1 on a general `probe` and +10 on `talent` both apply to the same Zähigkeit roll because the skill dialog resolves the two targets independently. The Ilaris strongest-effect rule should compare all matching supernatural components that contribute to that one roll; the user's actual ordinary-source +11 example remains valid.

## What Changes

- Resolve all semantic targets eligible for one skill or attribute roll in a single comparison group, so the strongest positive and negative supernatural components win across `probe`, `talent`, and applicable attribute targets.
- Keep ordinary and Vorteil components additive and keep Foundry stack mode additive.
- Keep the selected/suppressed ledger accurate, including the effect source, for the roll preview and result.
- This changes existing behavior for overlapping supernatural roll modifiers; persisted ActiveEffect data stays unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rule-aware-active-effect-modifiers`: Compare eligible semantic targets for a single roll together under the Ilaris strongest-supernatural policy.

## Impact

- Code: `scripts/effects/utils/ilaris-modifier-resolver.js` and `scripts/skills/dialogs/fertigkeit.js`; focused resolver and skill-dialog tests. No template, compendium, migration, or setting change.
- Foundry v14 API: [Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects) supplies applicable ActiveEffects. No Hook event, Document write, or `foundry.utils.*` helper changes.
- Roll calculations change only when multiple supernatural `strongest-supernatural` components match different semantic targets of the same roll. Ordinary/Vorteil contributions and Foundry stack mode retain their behavior.

## Testing Impact

- Unit: selected/suppressed ledger and total for +1 `probe` plus +10 `talent` in Ilaris mode; ordinary +1 control; no selected talent; opposite-sign components; Foundry stack mode; unchanged single-target callers.
- E2E: existing profane skill-roll case gains a visible Zähigkeit check with two temporary supernatural effects, asserting the preview/result and suppression details. Recheck the existing effect-config and skill-dialog flows.
- Environment: dedicated `r1` test world, one GM, a configured Selbstbeherrschung/Zähigkeit pair, temporary effects restored by exact IDs. Existing user-authored B03 fixture drift must be preserved and cannot be treated as disposable test data.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** One roll comparison group across eligible semantic targets; no general rewrite of effect stacking.
- **Affected requirements:** Modifies the existing resolver requirement and adds explicit overlapping-roll scenarios.
- **API evidence:** Official v14 `Actor#allApplicableEffects` API is linked; the resolver already consumes it. No new Foundry API assumptions.
- **Testing impact:** Unit controls distinguish supernatural suppression from ordinary additivity and Foundry mode; E2E verifies the visible skill roll.
- **Migration/rollback:** No persisted data migration. Rollback restores per-target comparison, though that would reintroduce the confirmed +11 supernatural overlap.
- **UI ordering:** Not applicable; existing roll preview and suppression rows remain in place.
- **Note:** The current E2E world contains user-authored B03 data, so runtime validation needs a safely restored canonical baseline before completion.
