## Why

The Ignisphaero report exposes a general Zone geometry requirement. Its blast preview is a Euclidean circle, its damage uses Token-center distance, and its transient Region uses grid-based containment. Ordinary Ilaris Zones use grid-based Foundry Regions for placement and targeting, but there is no explicit contract that preview, Region membership, movement crossings, and distance-dependent consequences agree on square and hex scenes. A visible affected cell should mean the same thing wherever a Zone is placed or resolved.

## What Changes

- Apply one scene-grid-aware geometry and Token-occupancy contract to **every Ilaris Zone**: circles, cones, rectangles/walls, instant and persistent Zones, and detonatable spell spheres. Use it consistently for placement preview, created Region, current target selection, passive membership, and movement-based entry or traversal detection.
- On square and hex scenes, show the exact affected cells for a Zone. Zone-specific distance bands, such as sphere damage falloff, SHALL use the same affected-cell model and appear where a dedicated damage preview exists. Zones without distance falloff SHALL show affected area without invented damage bands.
- Preserve continuous Foundry Region geometry and existing sphere falloff on gridless scenes. Preserve authored dimensions, QS scaling, target filters, effect timing, resistance, trigger rules, ownership, and document cleanup.
- Use the existing Foundry grid-based Region pathway as the starting point for ordinary Zones. Align the sphere's separate target, damage, and preview calculations with the shared geometry contract.

This changes the observable boundaries of gridded Zones where preview, Region, or effect targeting currently disagree. It does not change authored Zone profiles or their schema. The apply phase must check whether already placed Regions need geometry reconciliation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- spell-zone-lifecycle: Define the common square, hex, and gridless geometry contract for all Ilaris Zone shapes, previews, Region containment, and movement boundaries.
- detonatable-spell-spheres: Apply that contract to sphere inclusion and distance-dependent damage.
- spell-sphere-blast-preview: Show the exact sphere cells and damage bands used at detonation.

## Impact

- Affected areas: Zone Region adapter, Zone placement preview, Region-backed targeting and membership, movement/traversal boundary processing, sphere targeting/falloff, and sphere preview. Materialized Zone profile dimensions remain the inputs.
- Foundry API surface to verify: [BaseGrid.measurePath](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [BaseGrid.getCircle](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [HexagonalGrid.getCircle](https://foundryvtt.com/api/v14/classes/foundry.grid.HexagonalGrid.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionLayer.placeRegion](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html). Existing movement and document Hooks remain; no new Hook is planned.
- No compendium or persistent schema changes are planned. Existing persisted Region geometry must be checked and reconciled if it would violate the new contract. No new dependency.

## Testing Impact

- Unit tests: square and both hex orientations for circle, cone, and rectangle; placement preview versus created Region; occupied-cell and boundary behavior for small and multi-cell Tokens; Zone target and membership agreement; entry/traversal detection at the same boundary; dimension and QS-scaled distances; gridless regressions.
- Sphere-specific unit tests: inclusion, 4W6 falloff bands when one damage step equals one scene grid cell, and exact agreement of preview, Region, selected target, and resolved damage.
- E2E: extend E2E-051 for sphere preview/damage; exercise representative ordinary circle, cone, and wall Zones on square and hex scenes using the existing Zone suites, including E2E-038/040/047/048 as applicable. Verify an instant target, persistent membership or entry, and wall traversal at the displayed boundary. Keep gridless regression coverage.
- Environment: the isolated ilaris-e2e-world-v14363-r1; use deterministic fixtures and remove only test-created documents. Do not use the user's active world.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** The geometry contract covers every Ilaris Zone shape and lifecycle, including sphere blasts. Zone consequences retain their existing rules; only distance-dependent consequences receive bands.
- **Affected requirements:** Adds a common requirement and updates successful instant-Zone resolution under spell-zone-lifecycle; also modifies detonatable-spell-spheres and spell-sphere-blast-preview. Existing Zone timing, filters, resistance, persistence, and cleanup requirements continue to apply.
- **API evidence:** Existing ordinary Zones create grid-based Foundry Region shapes and use TokenDocument.testInsideRegion or Region membership. Foundry v14 grid and Region APIs are linked above; tasks must verify exact cell inclusion, path, Token footprint, and movement-boundary semantics at runtime before choosing an adapter. The community wiki was checked for helpers; no higher-level replacement for these APIs was identified.
- **Testing impact:** Extend unit and E2E coverage across all three Zone shapes, square and hex layouts, and sphere-specific damage bands. Correct only assertions whose boundary expectation intentionally changes; retain trigger and lifecycle regression coverage.
- **Migration / rollback:** No authored-profile or schema migration is planned. Apply must test already placed Regions and, if needed, reconcile their stored geometry without changing Zone ownership or effects. Rollback must restore the previous adapter and any affected Region geometry safely.
- **UI ordering:** Existing Zone platzieren and Region placement flow remain. A gridded placement preview must visibly match affected cells; the sphere sheet keeps Vorschau before Detonieren and shows damage bands there. No new controls are required for ordinary Zones.

Note: Foundry's native grid-based Region behavior should be reused where it satisfies the common contract. Implementation must first verify exact geometry and Token/movement semantics; a separate Ilaris calculation must not silently redefine ordinary Zone effects.
