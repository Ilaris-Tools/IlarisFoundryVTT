## Why

The spell sphere preview and targeting use Euclidean center distances while Foundry Regions use the scene grid metric. Hex scenes can therefore omit valid outer damage bands.

## What Changes

- Show grid-cell indications for ordinary circle, cone, and rectangle Zones during placement and on the committed Region. Preserve native Foundry Region geometry, Token containment points, and movement segmentation.
- Use grid path distances between occupied Token spaces for gridded sphere falloff, and show labeled positive-damage cells covered by the native circle under Foundry’s aligned one-cell containment test.
- Preserve gridless Euclidean falloff, Zone effects, placement, filtering, ownership, and cleanup.
- Native Region polygons are continuous, not unions of cells. Cell indications represent aligned one-cell Tokens on free grids; they do not promise arbitrary cell overlap or unsnapped and multi-cell Token equivalence.

## Capabilities

### Modified Capabilities

- spell-zone-lifecycle: preserve native Region and Token movement semantics.
- detonatable-spell-spheres: apply scene-grid path measurement to gridded falloff.
- spell-sphere-blast-preview: show labeled bands for aligned cell centers.

## Impact

Uses Foundry v14 [BaseGrid](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionLayer.placeRegion](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html). Existing Ilaris Zone Regions are updated idempotently to native coverage highlighting when an authoritative GM views their scene. No geometry, ownership, flags, schema, or compendium change.

## Testing Impact

Test square and both hex orientations, 4W6/3W6/2W6/1W6 bands, scale conversion, native Region containment, multi-cell nearest occupied space, gridless regression, lifecycle and preview cleanup. E2E covers representative ordinary Zones and the reported free-hex sphere case in the isolated world.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Grid-cell indications for all Zone shapes, sphere grid bands and native Region behavior; no arbitrary Token overlap guarantee.
- **Affected requirements:** Sphere targeting/preview and Zone lifecycle.
- **API evidence:** Native Region circles use grid metric polygons. Foundry Token containment uses test points and movement segmentation, rather than arbitrary occupied-cell overlap. APIs are linked above.
- **Testing impact:** Unit and isolated-world E2E tests are required, including the 1W6 and 2W6 hex bands.
- **Migration / rollback:** Existing Ilaris Zone and draft Regions receive only `highlightMode: coverage`; foreign Regions, geometry, flags and ownership remain unchanged. Reverting the display mode on those Regions restores the previous display, and reverting code restores the previous sphere calculation and preview.
- **UI ordering:** Existing preview control remains before detonation; labels are drawn on its transient overlay.
