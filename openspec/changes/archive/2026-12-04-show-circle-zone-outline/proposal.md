## Why

Pandämonium has a two-step radius, but on a square grid the highlighted cells and the rectangular selection frame can make the placed spell look like a rectangular Zone. Players and GMs should be able to see the authored circle and the cells Foundry counts at the same time.

## What Changes

- Show a circular outline for all Ilaris circle Zones during placement, after confirmation, and while selecting or dragging an existing Zone. Use the visual distinction between shape and cells familiar from cone spells.
- Keep Foundry's existing cell highlighting, including partially covered cells that Foundry currently counts. Keep editing handles usable and visually secondary to the circle.
- Update the outline and cell highlighting together as the Zone moves. On gridless scenes the outline is sufficient.
- This modifies presentation only. Casting range, radius scaling, containment, movement and effects keep their current rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-zone-lifecycle`: Display the circle outline alongside existing grid coverage.

## Impact

- Affects Ilaris Zone placement and canvas presentation. Reuse the [RegionLayer](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html) placement and drag previews and [Region](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Region.html) visibility as integration points. Read the circle from [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) shape data. Foundry's [RegionTemplateModeConfig](https://foundryvtt.com/api/v14/interfaces/foundry.types.RegionTemplateModeConfig.html) exposes a single highlight mode, so switching that mode alone does not provide both indications.
- The renderer listens to the [PlaceableObject lifecycle hooks](https://foundryvtt.com/api/v14/modules/hookEvents.html) as `drawRegion`, `refreshRegion` and `destroyRegion`. It reuses the [RegionPlacementOptions](https://foundryvtt.com/api/v14/interfaces/foundry.canvas.layers.types.RegionPlacementOptions.html) `onChange` callback for local placement previews. No new `foundry.utils.*` calls or saved data changes are needed. Rollback removes the outline renderer.

## Testing Impact

- Cover outline dimensions, preview position and visibility cleanup where testable. Preserve existing adapter assertions for native geometry and coverage.
- Use an isolated Foundry v14 world and one GM to verify a two-step Pandämonium circle on a square grid. Compare both indications through placement, selection, dragging and reload. Check hex and gridless display and use a cone as a regression comparison. Reuse Zone placement and showcase drag helpers where useful.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. The scope is visual and adds an outline requirement to `spell-zone-lifecycle`. The Foundry API documents the mutually exclusive highlight modes. Apply must confirm a supported draw integration for placement and drag previews. Unit and isolated v14 verification preserve native coverage and check cleanup. No migration is required, and rollback removes the renderer. UI ordering places the outline over the cell tint and preserves access to editor handles.
