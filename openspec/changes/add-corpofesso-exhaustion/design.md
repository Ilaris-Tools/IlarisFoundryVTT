## Design

Publish one completed-roll event from skill and combat dialogs with physical classification. Each effect stores independent DH\* progress and applies exhaustion when its interval matures.

## API Surface

Uses existing roll Hooks, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor updates, and `foundry.utils.deepClone`.

## Testing Strategy

Test classification, independent counters, expiry, and combat/skill parity; add deterministic E2E.
