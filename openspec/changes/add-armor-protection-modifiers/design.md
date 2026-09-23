## Design

Resolve semantic RS contributions in the existing derived armor/WS\* path; source effects never write a nonexistent `system.abgeleitete.rs` field.

## API Surface

Uses [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor preparation, and `foundry.utils.deepClone`.

## Testing Strategy

Test derived thresholds, QS, stacking and expiry; add Armatrutz E2E.
