## Context

The Zone adapter already creates native circle shapes with grid-based geometry and coverage highlighting. At a small radius the tinted area can look rectangular on a square grid, and the editor bounds reinforce that impression. Cone spells are the visual reference for making the spell shape apparent.

## Goals / Non-Goals

- Show the authored radius as a readable circle and retain Foundry's indication of affected cells.
- Preserve native placement, persistence, control, containment and movement behavior. Keep the change local to Ilaris-managed circle Zones.

## Decisions

1. Keep native coverage as the cell layer. Draw a lightweight, non-interactive circle outline from the current circle shape center and pixel radius. Switching the highlight mode to `shapes` alone would remove the cell indication, and computing overlap independently would introduce a second targeting rule.
2. Read the current preview position during placement and dragging, then use the committed position once confirmed. Draw the outline over the tinted cells. Preserve native handles, with the circle still apparent when Foundry also renders rectangular editing bounds.
3. Give the outline the same visibility and lifetime as the corresponding Zone or preview. Reuse an existing Ilaris canvas integration where practical. The outline is a visual reference for center and radius, while the tint represents Foundry's grid coverage. The two can differ along the edge.

## Risks / Trade-offs

- A stale outline could misrepresent the affected area. Verify drag, cancel, deletion, scene switch and reload using real previews and persisted Regions.
- A render integration could reveal a hidden Region or intercept input. Use the same visibility gate as the native representation and keep the outline non-interactive. Avoid private Foundry renderer overrides.

## API Surface

- [RegionLayer](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html) for the existing placement path. [Region](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Region.html) for placeable state, drawing lifecycle and visibility. [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) for persisted shape data. [RegionTemplateModeConfig](https://foundryvtt.com/api/v14/interfaces/foundry.types.RegionTemplateModeConfig.html) documents native coverage modes.
- The [PlaceableObject lifecycle hooks](https://foundryvtt.com/api/v14/modules/hookEvents.html) dispatch `drawRegion(region)`, `refreshRegion(region, flags)` and `destroyRegion(region)`, as confirmed in the installed runtime source. Only the Region argument is needed. The placement callback uses `onChange({ preview })` from [RegionPlacementOptions](https://foundryvtt.com/api/v14/interfaces/foundry.canvas.layers.types.RegionPlacementOptions.html). The renderer reads `Region.animationState.shapes`, which native coverage also uses. The [community wiki](https://foundryvtt.wiki/en/development/api) did not supply a utility for combining the two indicators. No new `foundry.utils.*` helper is needed.

## Testing Strategy

Unit-test any new outline state or geometry adapter with plain data and drawing calls at the boundary. Keep existing native Region data expectations intact. In Foundry, use the existing Pandämonium placement and showcase drag flows to verify the outline and cell tint simultaneously. Compare a boundary cell Foundry counts and one it excludes, then check hex, gridless, cancel and hidden Region behavior. Visually compare the two-step square-grid case before and after the change.

## Migration Plan

The renderer reads existing shape data. No document migration or compendium rebuild is needed. Reverting the renderer restores the previous appearance.
