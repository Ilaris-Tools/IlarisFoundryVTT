## Context

`opposedEscape` already creates a persistent effect, lets the affected actor
choose GE or KK, and resolves its countercheck against the origin. Its failure
branch currently has no rule payload. _Dornenfessel_ needs precisely one extra
outcome: after a failed escape, the thorns inflict `2W6` damage while the
restraint remains in place.

## Goals / Non-Goals

**Goals:** make a failure consequence declarative in source data, apply it once
per resolved failed attempt, and author _Dornenfessel_ without a spell-specific
resolver.

**Non-Goals:** generic scripted effects, an action-economy system, a new kind of
escape roll, or changing the existing success/delete behavior.

## Decisions

### Keep the payload on the ending that owns the trigger

The effect stores an optional `ilarisEnding.failureDamage` payload beside the
existing `opposedEscape` data. This makes the consequence inspectable on the
created effect and keeps it bound to the failed countercheck rather than to the
casting workflow. The payload uses the system's ordinary declarative damage
shape (`formula`, damage type, and source label as appropriate), not JavaScript
or arbitrary chat commands.

### Resolve failure before completing the attempt

The existing escape resolver determines the countercheck result first. On a
failure it evaluates `failureDamage`, delegates to the normal damage path once,
and marks that concrete escape attempt resolved. On success it keeps the current
behavior: delete the restraint and do not resolve any failure payload. Guards
already used by the ending prevent duplicate clicks or repeated hook delivery
from dealing damage twice.

### Author only the thorn variant

_Dornenfessel_ supplies the `2W6` payload; ordinary _Fesselranken_ and future
escapes omit it and therefore retain their present behavior. Damage is handled
through the shared path so armor, wound calculation, chat output, and any
configured damage hooks stay consistent with normal damage.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  stores the ending metadata and remains the lifecycle owner.
- [Actor embedded-document APIs](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  remove a successfully escaped effect using the existing documented deletion
  flow.
- [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html) evaluates
  the declared formula; no ad-hoc random-number implementation is introduced.
- `foundry.utils.deepClone` continues to protect source-derived metadata before
  it is attached to an embedded effect.

No new Foundry Hook is required; the existing `Ilaris.postSkillRoll` escape
integration remains the event boundary.

## Testing Strategy

- Extend the opposed-escape unit suite with a failed countercheck that applies
  `2W6` once and leaves the effect active.
- Keep an explicit successful-countercheck regression that deletes the effect
  and never invokes the damage helper.
- Validate malformed or absent payloads as the legacy no-consequence path.
- Extend E2E-045 with a GM/target escape attempt and inspect both damage and
  remaining-effect state.

## Risks / Trade-offs

Putting the payload on a general ending deliberately makes it reusable. Its
schema must nevertheless stay narrow: accepting arbitrary operations here would
turn a predictable declarative resolver into an execution surface. Reusing the
damage helper is slightly less isolated but avoids divergent armor/wound rules.

## Migration Plan

The feature is additive and unreleased. Pack the edited source data with
`npm run pack-all`, restart the E2E world, and roll back by removing the one
payload and resolver branch; existing effects without the payload remain valid.

## Open Questions

None. The agreed consequence is `2W6` damage after a failed countercheck.
