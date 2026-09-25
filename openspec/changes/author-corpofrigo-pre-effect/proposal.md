## Why

_Corpofrigo Kälteschock_ retains only target MR. Its GS fraction and movement-only Athletik penalty require semantics unavailable in source data.

## What Changes

- Add a multiplicative GS modifier, a stable movement situation tag emitted by
  applicable skill dialogs, and refresh an MR-resolved casting summary so its
  cast action becomes available.
- Author Corpofrigo's eight-phase halving and Mächtige-Magie progression plus movement-scoped Athletik malus.

## Capabilities

### New Capabilities

- `movement-aware-speed-modifiers`: Multiplicative speed and movement-context roll modifiers.

### Modified Capabilities

- `spell-pre-effect-data`: Add the reviewed Corpofrigo source behavior.

## Impact

Touches [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), semantic modifier resolution, skill/combat dialog context, source pack, and E2E target-MR flow.

## Testing Impact

Unit-test exponentiated GS and selector scope; E2E a successful MR-gated cast and one movement-labeled Athletik roll.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Adds a composable GS multiplier, one explicit movement roll
  situation, and an MR-summary refresh; it does not turn all Athletik checks
  or combat rolls into movement.
- **Affected requirements:** Covers Corpofrigo's MR-gated duration, repeated GS
  fraction, Mächtige-Magie progression, and movement-only Athletik modifier.
- **API evidence:** Existing ActiveEffect metadata, derived modifier resolution,
  and dialog-provided roll situations are the intended boundaries.
- **Testing impact:** Exponentiation, expiry, stacking composition, selector
  scope, and a target-owned MR cast all require regression coverage.
- **Migration and rollback:** The semantic multiplier is opt-in; effects
  without it retain their current GS. Removing the resolver and pack data is
  safe before the feature is released.
- **UI ordering:** The existing roll-situation selection is extended in place;
  no new action ordering or automatic movement UI is introduced.

**Note:** Corpofrigo has no damage roll, so configured elemental side effects
do not apply to this change.
