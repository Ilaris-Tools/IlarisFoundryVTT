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

**Decision: PASS** — No global Athletik penalty is substituted for the rule. The dependency is explicit; migration is unnecessary; API, UI ordering, rollback, and testing are covered.
