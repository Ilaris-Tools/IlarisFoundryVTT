## Why

The summon Item editor stores a stable compendium UUID, but it prints that UUID in the source field. Authors should be able to find and recognise a weapon or item by name.

## What Changes

- Search configured compendiums by name in the existing source autocomplete. The settled field shows the selected Item's name.
- Store the selected name and UUID together. Distinguish duplicate names in the list by pack and type. Keep UUID-based summoning and legacy sources working.
- Reject unrecognised input without replacing a valid selection. Clear incompatible sources when changing the source kind.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `summoned-item-source-data`: Named source authoring with an internal stable reference.

## Impact

Changes authoring presentation and adds optional `sourceName` to the stored configuration. The existing [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) submit pipeline and [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) supply results. Reuses `foundry.utils.expandObject` and the existing partial form merge. No new hooks. No data migration is needed. Rollback restores the old input while existing UUIDs remain usable.

## Testing Impact

Check exact and duplicate names, invalid and unavailable sources, switching kind and preserving a UUID-only configuration. Update the existing E2E source-selection path because the displayed field intentionally changes. Verify the input in the tutorial copy and capture the new named source. A single GM and the isolated baseline suffice.

## Proposal Self-Review

Decision: **PASS**. The scope is the summon Item source editor on base effects and structured forms. Native compendium indexes and existing submit behavior remain authoritative. Tests cover lookup and saved data. No migration is required. Rollback preserves the same UUID contract. The source control remains below Art.
