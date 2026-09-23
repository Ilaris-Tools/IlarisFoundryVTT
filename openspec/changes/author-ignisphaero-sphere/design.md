## Design

Summon a caster-owned sphere carrying a controlled detonation action; detonation resolves radial source damage and inherits concentration cleanup.

## API Surface

Uses [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), Token placement, and `foundry.utils.deepClone`.

## Testing Strategy

Test ownership, radial formula, detonation, and concentration cleanup in E2E.
