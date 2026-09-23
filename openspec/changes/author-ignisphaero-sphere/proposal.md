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

**Decision: PASS** — Dependencies and the intentional manual sight decision are explicit; no automatic projectile movement is implied. API, rollback, UI ordering, migration, and tests are covered.
