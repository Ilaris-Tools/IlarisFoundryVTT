## Context

Native grid-based Region shapes are continuous grid-metric polygons, not unions of grid cells. TokenDocument.testInsideRegion uses Foundry containment test points, and movement uses native Region segmentation. The user accepted these semantics including unsnapped and unusually shaped Tokens.

## Decisions

1. Ordinary Zones keep native Region geometry, containment, membership and movement. Set the documented `RegionDocument.highlightMode` to `coverage` for circle, cone and rectangle. Foundry renders the grid spaces containing its aligned one-cell Token containment test points, including its native tolerance, during placement and on committed Regions. A gridless scene retains continuous Region rendering. The cell indication represents aligned one-cell Tokens on free grids; it is not a general overlap or movement-boundary guarantee. No global Token override is introduced.
2. On a gridded sphere, use the same native circular Region for containment. Measure planar paths in scene units between origin and target occupied grid spaces; use the nearest distance for damage falloff. On a gridless scene retain the existing Euclidean strict-radius calculation.
3. The preview enumerates grid cells covered by the native circle under Foundry’s aligned one-cell containment test and whose grid-path band has positive dice. Draw and label their bands. These cells describe aligned one-cell Tokens on unobstructed grids; a whole displayed cell is not a guarantee of containment for unsnapped or unusual Tokens. Native containment remains authoritative.
4. Preserve existing transient preview and one-shot detonation cleanup. Do not alter stored Zone geometry. An authoritative GM idempotently updates only the display mode of existing flagged Ilaris Zone and draft Regions when viewing their scene.

## API Surface

Use [BaseGrid.measurePath, getOffsetRange, getCenterPoint, getVertices](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [TokenDocument.getOccupiedGridSpaceOffsets and testInsideRegion](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument.testPoint](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), and the existing [RegionLayer.placeRegion](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html). The existing [canvasReady Hook](https://foundryvtt.com/api/v14/functions/hookEvents.canvasReady.html) triggers idempotent display reconciliation; no new foundry.utils helper is introduced.

## Testing Strategy

Unit tests cover path bands, scene scale, nearest occupied space, gridless strict radius, native containment, preview and lifecycle. Unit and isolated-world E2E tests must verify cell indications for all three ordinary Zone shapes in placement and committed Regions on square and both hex orientations. E2E also verifies aligned one-cell targets on square and both hex orientations, especially the reported 2W6 and 1W6 outer bands, and checks ordinary Zone behavior. Verify the native Region and movement behavior without changing persistent user data.

## Migration / Rollback

Existing flagged Ilaris Regions are updated through their document API, changing only `highlightMode` to `coverage`. Foreign Regions, geometry, flags and ownership remain unchanged. Rollback restores the previous highlight mode if desired and reverts sphere targeting and preview.
