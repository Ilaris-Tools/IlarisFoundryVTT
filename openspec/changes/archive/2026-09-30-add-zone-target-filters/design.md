## Context

Zone profiles currently resolve every contained Actor. That makes
_Pandämonium_ incorrectly affect an Actor carrying _Unheilig_ and leaves
Schutzkreis spells unable to select only their named creature kind. The game
data already carries the two facts needed for this first slice: embedded Items
and `system.kreaturentyp` on creature Actors.

## Goals / Non-Goals

**Goals:** provide reusable declarative zone eligibility, make comparisons
case-insensitive and whitespace-tolerant, treat a Held Actor as `humanoid`, and
apply the same decision in every zone dispatch path.

**Non-Goals:** a new `Beschwörungsschwierigkeit` schema, automatic Bannkreis
pulling/immunity, taxonomy aliases, movement blocking, or a generalized query
language.

## Decisions

### Use a small profile predicate

Zone source data gains an optional target-filter block with an item-name
exclusion list and a creature-type inclusion list. Empty or absent filters mean
"all targets", preserving existing zones. _Pandämonium_ declares _Unheilig_ as
an exclusion. Schutzkreis source data declares the canonical configured type
string found in creature data (for example `daemon` for Daimonide), rather than
introducing a translation table.

### Normalize one virtual creature type for Held Actors

Both configured values and inspected strings are trimmed and compared
case-insensitively. For `held` Actors, the effective creature type is exactly
`humanoid`; it does not depend on an optional system field. A non-Held Actor
without a string `system.kreaturentyp` cannot satisfy a type inclusion. This is
the agreed predictable string comparison, not an inferred biological category.

### Filter before every consequence is assembled

Eligibility is evaluated in the shared profile/lifecycle resolver before
passive effects, entry/traversal damage, or movement-resistance notifications
are created. Direct movement paths must call that resolver too; filtering only
the initial containment scan would leave an observable bypass.

### Preserve existing GM movement ownership

The filter only decides whether the zone reacts. It does not move tokens,
prevent them from crossing, or turn current GM notifications into automatic
creature control.

## API Surface

- [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html)
  remains the persistent source of the region-backed zone.
- [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html)
  containment checks continue through the system's `testInsideRegion` path.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  exposes the creature system data and embedded Items used by the predicate.
- `foundry.utils.deepClone` is used when source profile data is copied into a
  created zone, so the predicate never mutates compendium source objects.

No new Hook is necessary; the established zone lifecycle hook paths remain the
only event sources.

## Testing Strategy

- Unit-test absent filters, case/whitespace normalization, a Held Actor matching
  `humanoid`, a matching creature, and an Actor with missing type data.
- Test _Unheilig_ exclusion with an embedded Item name and ensure an unrelated
  Item does not exclude the target.
- Exercise passive containment, entry/traversal, and movement-resistance paths
  individually so no path can bypass the predicate.
- Extend E2E-041 and add a Schutzkreis scenario in the local Scene/Combat world.

## Risks / Trade-offs

Literal strings are intentionally simple and transparent but require pack data
to use the creature category actually stored on Actors. That is safer than a
premature alias registry; future aliases can be added deliberately if actual
compendium data requires them.

## Migration Plan

The profile fields are additive. Existing zones without them retain universal
targeting. Repack source data and restart Foundry for E2E; rollback removes the
predicate and the new source fields with no document migration.

## Open Questions

None for this slice. Beschwörungsschwierigkeit and full Bannkreis behavior are
explicit follow-up work, not implicit type-filter behavior.
