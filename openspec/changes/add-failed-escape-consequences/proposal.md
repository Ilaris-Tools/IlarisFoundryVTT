## Why

_Dornenfessel_ ist die letzte vereinbarte Regelwirkung von _Fesselranken_. Der bestehende GE/KK-Gegenprobenablauf kennt keinen deklarativen Fehlschlag-Effekt.

## What Changes

- Add a reusable failed-escape damage payload to `opposedEscape` endings and author _Dornenfessel_ as `2W6` damage after a failed countercheck.
- Preserve ordinary escape behavior and other spells.

## Capabilities

### New Capabilities

- `failed-escape-consequences`: Declarative consequences after a failed opposed escape.

### Modified Capabilities

_None._

## Impact

Touches the existing [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) escape flow, `Actor#update` damage flow, Fesselranken source data, unit tests, and E2E-045. No migration: unreleased compendium data is additive.

## Testing Impact

Unit-test failed counterchecks and unchanged successful escapes; extend E2E-045 in the local GM/target world.

## Proposal Self-Review

**Decision: PASS** — Scope is one ending payload; API use is established, no UI ordering change is required, rollback is a source/code revert, and tests cover the only new outcome.
