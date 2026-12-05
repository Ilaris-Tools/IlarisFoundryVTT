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

**Decision: PASS**

- **Scope:** Adds temporary rule-aware protection before the existing WS\*/damage
  calculation; it does not mutate worn equipment or model body locations.
- **Affected requirements:** Covers Armatrutz's base duration and scalable RS
  contribution while explicitly deferring Körperschild's hit-zone boundary.
- **API evidence:** Actor preparation, ActiveEffect lifecycle, and the shared
  damage path are existing documented boundaries.
- **Testing impact:** Derived values and actual incoming-damage thresholds must
  be checked through stacking and expiry, not just effect metadata.
- **Migration and rollback:** Semantic fields are additive and only affect
  Actors with the new effect. Reverting them restores equipment-derived values.
- **UI ordering:** Not applicable. The existing effect display and damage dialog
  ordering remain unchanged.
