## Context

The existing sphere blast has three geometries: a Euclidean circle for `sphereTargets`, a transient grid-based Foundry Region, and a Euclidean preview circle. On hex grids these can disagree. The current preview change (`show-spell-sphere-blast-preview`) explicitly left detonation boundaries unchanged; this change supersedes that behavior for grid scenes while preserving its transient lifecycle and UI placement.

The source profile supplies dice count and step distance in scene distance units. For a 4W6 sphere, the 0/1/2/3/4+ grid-cell mapping (4W6/3W6/2W6/1W6/0W6) applies when the configured step distance equals one scene grid cell, i.e. `profile.stepDistance === scene.grid.distance`. For other grid scales, convert the measured grid-path distance to scene distance using the documented grid measurement result and `scene.grid.distance`, then compute each falloff band as `floor(pathDistanceInSceneUnits / profile.stepDistance)`. Equivalently, one damage step spans `profile.stepDistance / scene.grid.distance` cells when that ratio is integral. The positive-damage field ends before the first distance band that reduces the dice count to zero. Verify the exact v14 path measurement units and conversion at implementation time. Gridless scenes retain the current continuous distance/falloff behavior.

## Goals / Non-Goals

**Goals:**

- Use one grid-cell distance and inclusion result for sphere damage and the blast preview on square and hex scenes.
- Make the preview show precisely the affected cells and damage band used for each target.
- Preserve gridless Euclidean behavior and existing sphere detonation/cleanup lifecycle.

**Non-Goals:**

- General redesign of all zone shapes, region lifecycle, or non-sphere spells.
- Persistent preview documents, data migration, or compendium changes.
- Changing damage dice authored by a sphere, aside from applying the already intended distance falloff consistently on gridded scenes.

## Decisions

1. **Define one pure blast-field model, then adapt it to each scene type.** Inputs are sphere profile, scene grid interface/configuration, origin token footprint, and target token footprint. For square and hex grids, resolve the origin and target occupied cells and obtain shortest-path distance using the documented grid measurement behavior. Convert that path distance to scene distance units using the grid's configured distance per cell, then compute dice loss as `floor(pathDistanceInSceneUnits / profile.stepDistance)` and clamp remaining dice at zero. A target is included when its nearest occupied cell is within a positive-damage band. When `profile.stepDistance` equals one grid cell (`scene.grid.distance`), the specified 4W6 example produces exactly the 0/1/2/3/4+ cell bands and excludes step 4+. Other step distances scale in scene units rather than assuming every cell equals one Schritt. Before finalizing implementation, confirm `BaseGrid.measurePath` result fields and units, the conversion, and consistent coordinate construction on both orientations of hex grid. For gridless scenes, retain current Euclidean center distance and strict-radius/falloff semantics.

    **Alternative considered:** retain Euclidean target selection and only make the preview grid-shaped. Rejected because the reported mismatch would persist and the preview would not show the actual affected targets.

2. **Use Foundry's grid geometry for the shared cell field.** Enumerate candidate cells around the blast origin, then use grid offsets/centers and `measurePath` to classify them. Draw the preview from the classified cell polygons. The transient Region used during detonation SHALL receive geometry derived from the same positive-damage cell set, or the equivalent documented grid-based shape, so region point tests and target selection agree. Avoid constructing a visually circular polygon that implies cell inclusion rules not used by damage.

    `BaseGrid.getCircle(center, radius)` returns a grid-aware polygon with radius in grid units; it may be useful for candidate bounds or compatible Region geometry, but it is not itself a cell enumeration/distance result. Do not treat its outline as the affected-cell contract.

    **Alternative considered:** change only `sphereTargets` and leave the Region/preview geometry independent. Rejected because that preserves divergent inclusion semantics.

3. **Make token footprint semantics explicit and consistent.** A token is affected when any occupied grid cell belongs to a positive-damage band; use the minimum measured distance from origin footprint to target footprint to select its damage band. The origin footprint is the linked sphere token's occupied cells. This avoids center-point artifacts and applies uniformly to square/hex grids. Tests must cover a token spanning multiple cells and verify the preview highlights the cells determining its target band.

4. **Keep the preview transient and reuse existing ownership/lifecycle.** Retain the sphere-sheet preview control before `Detonieren`, existing hooks/close cleanup, and current Region create/destroy flow. The preview field is recomputed from current documents and active scene; it creates no persistent documents. Existing cleanup must remain idempotent.

5. **Share geometry where the current zone implementation supports it without broadening scope.** Implement the blast field in a reusable pure helper near sphere targeting/presentation code. Adapt the existing transient Region input and preview renderer to consume that helper. Do not alter unrelated region spells; isolate any shared zone utility extraction and prove no behavior changes outside spheres.

## API Surface

- [`foundry.grid.BaseGrid.measurePath`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html): shortest/direct grid path measurement; confirm the result's step/cost fields and waypoint shape against v14 before use.
- [`foundry.grid.BaseGrid.getCircle`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html): candidate geometry only; radius is in grid units.
- [`foundry.grid.HexagonalGrid.getCircle`](https://foundryvtt.com/api/v14/classes/foundry.grid.HexagonalGrid.html): hex-specific circle polygon; use grid APIs instead of Euclidean pixel assumptions.
- [`foundry.documents.TokenDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html): current linked token position and footprint.
- [`foundry.documents.RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html): existing transient grid-based blast Region lifecycle and geometry.
- Hooks: no new hook is proposed. Preserve the current token-movement/deletion, canvas teardown, and detonation lifecycle integrations already established by sphere preview and zone code; implementation must verify exact signatures from the referenced API docs.
- `foundry.utils.*`: none required by this design. Use existing system helpers if the codebase already provides the needed cell iteration or geometry conversion.

Community wiki API guidance was consulted. It provides general API orientation; the documented `BaseGrid` APIs are the relevant geometry helpers. A focused implementation task will check the wiki for existing helpers/patterns before adding utilities.

## Risks / Trade-offs

- **Grid path result may express scene units rather than integer cell steps, and cells may represent more or less than one Schritt** → Verify v14 result semantics and units, convert using the scene grid distance and configured profile step distance, and add square, row-hex, and column-hex unit cases at multiple scene scales.
- **Large or irregular token footprints may have more than one plausible distance** → Adopt minimum distance across occupied cells as the contract for both target damage and preview; assert it with multi-cell tests.
- **Foundry Region point testing may not express a union of arbitrary cell polygons directly** → Verify Region shape support and grid-based behavior first; if necessary use the documented grid Region geometry that covers exactly the positive-damage cells. Do not accept a preview/Region mismatch.
- **Existing damage tests expect strict Euclidean boundaries on grid scenes** → Update those expectations only where the new grid requirement intentionally changes behavior; retain regression coverage for gridless strict-radius behavior.

## Migration Plan

No migration is needed. No persisted documents or compendium data are changed. Rollback restores the previous Euclidean target selection/falloff and preview geometry; the existing transient Region lifecycle remains available.

## Testing Strategy

- Unit-test pure field generation for square, both hex orientations, integer grid-step bands, inclusion cutoff, multi-cell footprints, and gridless Euclidean fallback. Include the stated 4W6 mapping explicitly.
- Test that target selection, damage-band selection, preview cells, and transient Region geometry all consume equivalent field results.
- Extend E2E-051 with square and hex scenes and a gridless regression. Assert both highlighted cell bands and actual damage after detonation, including a target whose center would have disagreed with hex-grid inclusion.
- Run the required unit/lint checks and Foundry runtime verification for the changed sphere behavior; use the lifecycle helper and dedicated E2E fixture procedures.
- Keep E2E fixtures deterministic and clean up only test-owned documents.

## Open Questions

- Implementation must confirm `measurePath`'s distance units and discrete path semantics, especially diagonal movement settings, and confirm `profile.stepDistance` and `scene.grid.distance` use compatible scene distance units. The required 4W6 mapping is fixed when the configured step distance equals one grid cell; at other scales, apply the same scene-distance falloff formula rather than assuming one cell per step.
- Verify how Region grid-based tests represent occupied multi-cell tokens and what supported Region shapes can express an exact union of affected cells in v14.
