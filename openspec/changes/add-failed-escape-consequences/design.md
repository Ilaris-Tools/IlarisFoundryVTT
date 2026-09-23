## Design

Persist `ilarisEnding.failureDamage` on the created effect. On a failed opposed countercheck, evaluate and apply it before marking the attempt resolved; a successful escape still deletes the effect.

## API Surface

Uses existing [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor embedded-document deletion, `Roll`, and `foundry.utils.deepClone`; no new Hook.

## Testing Strategy

Extend opposed-escape unit tests and E2E-045 for failed damage and successful non-damage escape.
