## Why

_Armatrutz_ needs temporary RS, but RS is derived from worn armor and is not an editable actor path.

## What Changes

- Add semantic armor-protection modifiers to the derived WS\*/damage calculation.
- Author Armatrutz's four-minute `+1 RS` and `+1` per two Mächtige-Magie QS.
- Defer hit-zone-only Körperschild unless its targeting boundary is separately modeled.

## Capabilities

### New Capabilities

- `armor-protection-modifiers`: Rule-aware temporary RS contributions.

### Modified Capabilities

- `spell-pre-effect-data`: Add Armatrutz base source data.

## Impact

Touches Actor derived data and damage resolution, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), compendium source, unit tests, and an Armatrutz E2E. No migration.

## Testing Impact

Test stacking/expiry and resulting damage thresholds; verify a selected target gains and loses protection in the local E2E world.

## Proposal Self-Review

**Decision: PASS** — This adds a narrow semantic component rather than writing a nonexistent RS path. API impact, rollback, tests, migration, and no new UI ordering are covered.
