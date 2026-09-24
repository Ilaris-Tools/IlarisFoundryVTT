## Context

The zone engine can already create rotated rectangular Regions and report a
crossing to the GM; the present _Wand aus Flammen_ source only approximates its
damage once. The rule needs a persistent wall whose dimensions grow through
Mächtige Magie, `4W6` damage on a crossing, and a distinct nearby-target
KO-12 test that can start _Nachbrennen_. It explicitly does not stop movement.

## Goals / Non-Goals

**Goals:** materialize source-defined rectangle scaling before placement, retain
rotation, distinguish crossing damage from a proximity side effect, and author
the complete wall profile.

**Non-Goals:** collision or movement prevention, auto-moving tokens, a generic
wall renderer, or concentration enforcement (handled separately).

## Decisions

### Scale source geometry before creating the Region

The zone profile declares base rectangle dimensions and per-Mächtige-Magie
increments. The zone profile materializer calculates the final dimensions once
from the cast's resolved Mächtige-Magie level, then hands ordinary dimensions and
rotation to Region creation. The Region stays the single spatial authority.

Foundry Regions are two-dimensional. The profile retains the spell's height as
descriptive zone metadata for chat/inspection, while only length and width are
used for containment. This is preferable to pretending a 2D scene can enforce
vertical collision.

### Keep the two Wall triggers separate

Crossing the Region creates the normal `4W6` traversal damage outcome. A
separate entry/proximity trigger asks the affected target for the prescribed
KO-12 countercheck; failure dispatches the configured fire side effect
_Nachbrennen_. The traversal damage does not accidentally create a second,
generic fire-side-effect trigger when the spell text calls for the specific
proximity branch.

### Preserve GM ownership of movement

The zone records and announces a crossing; it never cancels a Token update.
This matches the existing GM-notification model and keeps the wall compatible
with terrain, teleportation, and manual table rulings.

## API Surface

- [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html)
  persists the final rectangular shape and rotation.
- [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html)
  is evaluated through the existing `testInsideRegion` containment path.
- Existing target-owned resistance hooks remain responsible for presenting the
  KO check rather than resolving a target roll on the GM client.
- `foundry.utils.deepClone` copies source profile metadata before a Region or
  associated lifecycle document is created.

## Testing Strategy

- Unit-test base and multiple Mächtige-Magie geometry calculations, including
  rotation-independent rectangle dimensions.
- Test that a crossing produces `4W6` once and never invokes the proximity
  _Nachbrennen_ branch merely because it is fire damage.
- Test KO-12 failure/success paths independently, including the absence of
  automatic Token movement prevention.
- Add a deterministic E2E using a rotated placed wall, a target crossing it,
  and a target-owned failed countercheck in the Scene/Combat world.

## Risks / Trade-offs

Separating the fire branches is more explicit than a simple damage-type mapping,
but prevents an incorrect duplicate _Nachbrennen_. Keeping vertical size as
metadata faithfully documents the rule without claiming unsupported 3D scene
physics.

## Migration Plan

No migration is needed: profile fields and compendium source are additive.
Repack with `npm run pack-all`, restart Foundry for E2E, and roll back by
removing the authored profile and resolver additions.

## Open Questions

None for this slice. _Nachbrennen_ resolution is an ordered dependency on
`add-elemental-side-effects`, not a second Wall-specific implementation.
