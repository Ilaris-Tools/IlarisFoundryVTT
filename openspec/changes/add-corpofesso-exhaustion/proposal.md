## Why

_Corpofesso Gliederschmerz_ requires fatigue at an effect-owned DH\* interval after physical skills and combat rolls; no shared event classification exists.

## What Changes

- Add a `körperlich` skill category and common completed-roll event for skill and combat dialogs.
- Track a separate DH\* interval/counter per causing ActiveEffect and apply exhaustion when it matures.
- Author Corpofesso only after the shared event capability exists.

## Capabilities

### New Capabilities

- `physical-exertion-effects`: Effect-owned physical-roll intervals and exhaustion outcomes.

### Modified Capabilities

- `spell-pre-effect-data`: Add Corpofesso source data.

## Impact

Touches skill data, combat and skill dialog completion Hooks, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), health updates, source data, and E2E. No migration is required.

## Testing Impact

Unit-test category matching, independent intervals, combat/skill event parity, and expiry; E2E deterministic physical and nonphysical rolls.

## Proposal Self-Review

**Decision: PASS** — It creates an explicit event boundary instead of inferring activity from UI. API/Hooks, testing, rollback, no new UI ordering, and migration are covered.
