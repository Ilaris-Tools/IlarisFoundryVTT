## Why

Concentrated effects cannot reliably end when the caster begins another spell, makes another skill check, or fails the damage disturbance check.

## What Changes

- Link concentration-required effects, summons, items, and zones by caster and application id.
- End the whole application when interrupted; on damage request the documented target-owned Willenskraft check at 16 plus four per new wound.
- Do not model the per-phase full-concentration action or free-action/reaction restrictions.

## Capabilities

### New Capabilities

- `concentration-lifecycle`: Shared lifecycle and cleanup for concentrated applications.

### Modified Capabilities

_None._

## Impact

Touches [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor embedded documents, [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), spell/skill Hooks, and future summon cleanup. No migration.

## Testing Impact

Unit-test interruption and atomic cleanup by application id; E2E cast, interrupt via spell/skill, and fail/succeed damage disturbance in the local owner/GM world.

## Proposal Self-Review

**Decision: PASS**

- **Scope:** Models the agreed interruption boundary and cleanup ownership for
  concentration-required applications only; it intentionally does not model the
  per-initiative full-concentration action, free actions, or reactions.
- **Affected requirements:** The new lifecycle capability covers new casts,
  non-concentration skill checks, damage-triggered Willenskraft checks, and all
  artifacts belonging to one application id.
- **API evidence:** Active Effects, embedded documents, Regions, and the
  established roll/damage event boundaries provide the required lifecycle
  hooks; no undocumented document traversal is assumed.
- **Testing impact:** Each interruption source and both outcomes of the damage
  check must prove targeted, complete cleanup without deleting an unrelated
  application.
- **Migration and rollback:** Metadata is additive. Removing the lifecycle
  resolver leaves pre-existing documents valid and stops only new automation.
- **UI ordering:** Damage prompts follow existing target-owned roll order; no
  turn UI is added.
