## Why

_Bannschwert_ must affect a chosen existing weapon, not merely the caster's next attack.

## What Changes

- Add selected-weapon enchantment state with temporary or persistent lifecycle.
- Expose the `magisch` weapon property and the +2 bonus for banning summoned entities.
- Author Bannschwert, including its range scaling; object-ritual release is the explicit persistent dismissal path.

## Capabilities

### New Capabilities

- `weapon-enchantments`: Persisted enchantments on existing weapon Items.

### Modified Capabilities

- `spell-pre-effect-data`: Add Bannschwert source data.

## Impact

Touches [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), Actor embedded Item updates, weapon/combat resolution, item selection UI, source data, unit tests, and E2E. Existing armed-combat charges remain unchanged.

## Testing Impact

Test selected Item provenance, permanent/temporary cleanup, magic classification, and a summoned-entity ban attempt in the local E2E world.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** This is an enchantment on a selected existing weapon Item, clearly
  distinct from the current caster/next-attack effects. It covers temporary and
  released persistent lifecycles.
- **Affected requirements:** `weapon-enchantments` specifies selection,
  provenance, magic classification, and the contextual summoned-entity bonus;
  Bannschwert source data supplies its scale and release semantics.
- **API evidence:** Item and Actor embedded-document APIs are the persistent
  boundary; combat reads their prepared metadata rather than patching attack
  chat messages after the fact.
- **Testing impact:** Item ownership/provenance, temporary expiry, manual
  dismissal, magic classification, and the context-specific +2 all require
  unit and E2E coverage.
- **Migration and rollback:** The fields are additive on embedded Items. A
  rollback removes only enchantment provenance and leaves the actual weapon
  untouched.
- **UI ordering:** The selection control sits in the supernatural dialog after
  armed inputs and before creature summoning; the release control sits in the
  affected weapon sheet after properties and before `Eigene Mod.`. The narrow
  combat checkbox is the only new attack-dialog control and defaults to off.

**Note:** The implementation must first identify the existing combat context
that classifies a banishment against a summoned entity. If no such structured
context exists, the change must add one explicitly rather than making the +2 a
global attack bonus.
