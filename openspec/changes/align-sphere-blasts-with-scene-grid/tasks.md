## 1. Common Zone geometry and API verification

- [ ] 1.1 Trace circle, cone, and rectangle Zone profile materialization, Region placement preview, committed Region data, instant targets, persistent and passive membership, wall traversal, and sphere blast/preview paths.
- [ ] 1.2 Verify Foundry v14 BaseGrid measurement, square and both hex shape rasterization, RegionLayer.placeRegion, RegionDocument geometry, TokenDocument.testInsideRegion, Region membership, and segmentizeRegionMovementPath against the official API docs. Record cell/footprint and boundary semantics on actual scenes.
- [ ] 1.3 Check the Foundry community wiki and foundry.utils.\* for existing grid, Region, and geometry helpers before adding a system utility.
- [ ] 1.4 Define the shared affected-cell/Token-occupancy contract for all three shapes and verify native gridBased Region behavior against it. Reuse native Region behavior when it agrees; implement a focused adapter correction where it does not.
- [ ] 1.5 Ensure transient placement preview, created Region, target selection, passive membership, entry/re-entry, and movement crossing use the same effective area without changing Zone effect, filter, timing, ownership, or cleanup semantics.
- [ ] 1.6 Preserve authored and QS-materialized scene distances, placement range, caster pivots, and gridless continuous geometry.
- [ ] 1.7 Align sphere affected cells, transient Region, nearest occupied-cell distance, damage bands, and dedicated preview with the common circular Zone boundary; preserve gridless Euclidean behavior and detonation lifecycle.

## 2. Unit Tests

- [ ] 2.1 Test circle, cone, and rectangle affected cells on square, row-hex, and column-hex scenes, including outer-boundary cells and a one-cell Token.
- [ ] 2.2 Test multi-cell Token overlap and agreement between preview, committed Region, instant targets, persistent membership, and passive application for representative shapes.
- [ ] 2.3 Test wall ENTER/EXIT versus displayed Region boundary while retaining teleport, MOVE-only, duplicate movement, and stop-inside behavior.
- [ ] 2.4 Test scene-unit dimensions, purchased-QS scaling, placement range, and a scene where one cell differs from one Schritt; retain gridless Zone geometry tests.
- [ ] 2.5 Test the 4W6 sphere 0/1/2/3/4+ mapping when one damage step equals one grid cell, another scene scale, both hex orientations, preview/Region/target/damage agreement, and gridless strict-radius regression.
- [ ] 2.6 Diagnose existing test failures against the new boundary contract; change only intentionally obsolete geometry expectations and retain Zone trigger/lifecycle assertions.

## 3. E2E Tests

- [ ] 3.1 Extend E2E-051 to compare the sphere's shown hex and square cells/bands with actual detonation targets and damage, plus gridless behavior where supported.
- [ ] 3.2 Extend representative Zone E2E cases for a circle, cone, and rectangle/wall on square and hex scenes; assert placement preview agrees with committed Region and an instant target or persistent member.
- [ ] 3.3 Verify wall traversal ENTER/EXIT at the shown boundary and preserve movement/resistance/trigger outcomes; use existing E2E-038/040/047/048 suites as applicable.
- [ ] 3.4 Use deterministic scene setup and teardown in the isolated E2E world, removing only test-owned documents and not relying on test order.

## 4. Validation and runtime review

- [ ] 4.1 Recheck every touched Foundry API and Hook signature against official v14 docs, including grid measurement units, Region rasterization, Token footprint, and movement boundary.
- [ ] 4.2 Run npm install before focused/full unit tests and lint; resolve failures without weakening valid regression assertions.
- [ ] 4.3 Use the Foundry lifecycle helper for the dedicated E2E world and inspect square, both hex orientations, and gridless runtime outcomes.
- [ ] 4.4 Inspect representative already persisted Zone Regions. If stored geometry violates the new contract, implement and test narrow idempotent Region-geometry reconciliation through Foundry document APIs; preserve IDs, flags, ownership, and effect provenance.
- [ ] 4.5 Review the final diff for all-Zone geometry coverage, sphere damage consistency, unchanged trigger/filter/ownership/cleanup behavior, and absence of compendium or persistent data changes.
