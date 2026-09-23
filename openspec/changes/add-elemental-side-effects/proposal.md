## Why

Only _Nachbrennen_ is resolved from configured damage types. The remaining default element effects are missing despite the existing `elementalSideEffect` registry field.

## What Changes

- Add target-owned countercheck dispatchers for Erfrieren, Ertränken, Fesseln, Niederschmettern, and Zurückstoßen.
- Bind default damage types to those stable effect ids while retaining GM-configurable mappings.
- Use timed effects/markers and GM notices where combat-action or Token movement automation is unavailable.

## Capabilities

### New Capabilities

- `elemental-side-effects`: Configured damage-type side effects and their outcomes.

### Modified Capabilities

_None._

## Impact

Touches [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor updates, existing post-skill-roll Hooks, damage settings, direct damage helper, unit tests, and elemental E2E coverage. No schema migration.

## Testing Impact

Unit-test each difficulty/outcome and no-op unknown id; add deterministic owner-client E2E coverage for representative effects.

## Proposal Self-Review

**Decision: PASS** — Side effects remain data-selected; action denial and automatic Token relocation are excluded. Existing APIs/Hooks, rollback, UI ordering, and testing are covered.
