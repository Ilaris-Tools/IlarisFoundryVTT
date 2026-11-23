## Why

Placement edits can appear to be lost, and touch-range circles reject placement. The user's observed behavior is supported by source inspection; actual reproduction and validation are required during implementation.

## What Changes

Preserve the actually confirmed position and rotation through casting; diagnose preview invalidation separately. Make touch-range zone placement usable with an explicit caster-adjacent rule and preserve correct range-increase behavior.

## Capabilities

### New Capabilities

- `fix-zone-placement-and-touch-range`: Correct and verify the behavior described above.

### Modified Capabilities

None; existing requirements remain binding and the new capability clarifies this regression.

## Impact

Region placement, range validation and potentially protective-circle source data. Foundry [Region](https://foundryvtt.com/api/classes/foundry.documents.RegionDocument.html), [RegionLayer](https://foundryvtt.com/api/classes/foundry.canvas.layers.RegionLayer.html), [grid](https://foundryvtt.com/api/classes/foundry.grid.BaseGrid.html). Check existing helpers and the v14 API before implementation; do not introduce an undocumented workaround. No migration is anticipated unless source-data investigation establishes a need.

## Testing Impact

Unit: grid placement, reach, preview lifecycle; E2E: visible edited wall placement followed by cast/reload, protective-circle range boundaries on square and hex grids. Use isolated Foundry worlds, preserve existing regression assertions, and inspect unexpected console errors. If source compendium data changes, pack and restart before E2E.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope and affected behavior are described above; existing rules and related specs remain applicable. API entry points are linked, and implementation must verify exact v14 signatures and community helpers. Unit and real multi-client/runtime verification are planned. No migration or rollback beyond reverting the change is assumed; review compendium/world data implications if discovered. UI ordering is not applicable unless the design describes a visible presentation. Observed symptoms are distinguished from causes pending runtime reproduction.
