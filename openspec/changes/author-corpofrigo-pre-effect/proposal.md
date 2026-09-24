## Why

_Corpofrigo Kälteschock_ retains only target MR. Its GS fraction and movement-only Athletik penalty require semantics unavailable in source data.

## What Changes

- Add a multiplicative GS modifier and a stable movement situation tag emitted by applicable skill/combat dialogs.
- Author Corpofrigo's eight-phase halving and Mächtige-Magie progression plus movement-scoped Athletik malus.
- Integrate Erfrieren only through the separately proposed elemental-side-effects capability.

## Capabilities

### New Capabilities

- `movement-aware-speed-modifiers`: Multiplicative speed and movement-context roll modifiers.

### Modified Capabilities

- `spell-pre-effect-data`: Add the reviewed Corpofrigo source behavior.

## Impact

Touches [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), semantic modifier resolution, skill/combat dialog context, source pack, and E2E target-MR flow. It depends on elemental-side-effects for full Erfrieren coverage.

## Testing Impact

Unit-test exponentiated GS and selector scope; E2E a successful MR-gated cast and one movement-labeled Athletik roll.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Adds a composable GS multiplier and one explicit movement roll
  situation; it does not turn all Athletik checks or combat rolls into movement.
- **Affected requirements:** Covers Corpofrigo's MR-gated duration, repeated GS
  fraction, Mächtige-Magie progression, and movement-only Athletik modifier.
- **API evidence:** Existing ActiveEffect metadata, derived modifier resolution,
  and dialog-provided roll situations are the intended boundaries.
- **Testing impact:** Exponentiation, expiry, stacking composition, selector
  scope, and a target-owned MR cast all require regression coverage.
- **Migration and rollback:** The semantic modifier is additive and effects
  without it retain current GS. Removing the resolver and pack data is safe.
- **UI ordering:** The existing roll-situation selection is extended in place;
  no new action ordering or automatic movement UI is introduced.

**Note:** _Erfrieren_ is intentionally not duplicated here. Full spell behavior
is completed only after `add-elemental-side-effects` supplies that shared
outcome.
