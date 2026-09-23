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

**Decision: PASS** — This is additive and distinct from next-attack effects; no data migration is needed. API, UI ordering, rollback, and test scope are stated.
