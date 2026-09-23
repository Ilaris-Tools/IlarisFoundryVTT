## Design

Resolve a multiplicative GS component before derived display and emit a `bewegung` situation tag only from movement-classified rolls; author the source after elemental effects exist.

## API Surface

Uses [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), existing roll dialogs/Hooks, and `foundry.utils.deepClone`.

## Testing Strategy

Unit-test QS fractions and movement selectors; E2E the MR-gated spell.
