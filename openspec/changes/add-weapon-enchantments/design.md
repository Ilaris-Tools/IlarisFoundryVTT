## Design

Store enchantment provenance on a selected embedded weapon Item and resolve its magic and banishing metadata in weapon/combat consumers.

## API Surface

Uses [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), Actor embedded Item APIs, and `foundry.utils.deepClone`.

## Testing Strategy

Test selection, lifecycle, classification and bonus; add a selected-weapon E2E.
