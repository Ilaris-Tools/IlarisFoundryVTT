## Why

_Ignisphaero_ needs a caster-owned sphere with controlled detonation and distance-scaled damage; its concentration cleanup depends on the concentration lifecycle.

## What Changes

- Author an Ignisphaero sphere Actor/Item with a Detonieren action owned by the caster.
- Resolve a circular zone with distance-based damage reduction and Feuer/Nachbrennen behavior.
- Require the completed concentration lifecycle; leave sight contact to player/GM management.

## Capabilities

### New Capabilities

- `detonatable-spell-spheres`: Caster-owned, controlled spell projectile actors.

### Modified Capabilities

- `spell-pre-effect-data`: Add Ignisphaero source data.

## Impact

Touches [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), Token/Region placement, controlled Item actions, damage resolution, compendium source, and E2E. It depends on concentration-lifecycle and elemental-side-effects.

## Testing Impact

Test owner-only detonation, radial reductions, cleanup, and deterministic E2E detonation in a Scene/Combat world.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Authors a caster-owned sphere and explicit Detonieren action; it
  does not automate flight, sight contact, or forced movement.
- **Affected requirements:** The new capability defines ownership, detonation,
  radial falloff, and cleanup; spell data supplies Ignisphaero's values.
- **API evidence:** Actor/Token/Region documents and existing damage paths are
  the boundary, with no bespoke canvas projectile simulation.
- **Testing impact:** Ownership, authorization, center-distance calculation,
  one-time detonation, cleanup, and elemental behavior all require coverage.
- **Migration and rollback:** New summoned documents are additive and
  provenance-owned. Removing them does not affect ordinary Actors or Regions.
- **UI ordering:** Detonieren is an explicit owner action after placement; sight
  is a player/GM responsibility outside the dialog.

**Note:** This relies on `add-concentration-lifecycle` for cleanup and
`add-elemental-side-effects` for configured fire behavior. It must not recreate
either mechanism locally.
