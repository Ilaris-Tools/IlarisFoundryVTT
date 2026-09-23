## Design

Extend the existing damage-type dispatcher with stable side-effect ids, shared target-owned countercheck plumbing, and typed timed outcomes/GM notices.

## API Surface

Uses [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor updates, existing `Ilaris.postSkillRoll`, and `foundry.utils.randomID`.

## Testing Strategy

Unit-test every default side effect and its countercheck; add deterministic E2E coverage.
