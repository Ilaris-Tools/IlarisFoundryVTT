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

**Decision: PASS**

- **Scope:** Limited to a declarative consequence on an existing `opposedEscape`
  ending. It neither changes who may attempt an escape nor creates a generic
  reaction/action framework.
- **Affected requirements:** The new capability specifies failed-escape damage;
  _Fesselranken_ remains covered by the existing pre-effect and countercheck
  requirements.
- **API evidence:** The implementation extends the established ActiveEffect
  ending lifecycle and uses documented embedded-document and roll APIs only.
- **Testing impact:** Unit coverage must prove both branches: failed resistance
  applies damage exactly once, while successful resistance deletes the effect
  without damage. E2E-045 covers the player-facing flow.
- **Migration and rollback:** The payload is additive and this unreleased pack
  data has no user migration. Removing the payload and its resolver restores the
  prior behavior.
- **UI ordering:** Not applicable; the existing escape interaction retains its
  current ordering.
