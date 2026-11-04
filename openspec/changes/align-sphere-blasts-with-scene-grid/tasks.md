## 1. Grid model and API verification

- [ ] 1.1 Trace current sphere target selection, damage falloff, transient Region creation, and preview geometry; document exact integration points and preserve current lifecycle behavior.
- [ ] 1.2 Verify `BaseGrid.measurePath`, `BaseGrid.getCircle`, `HexagonalGrid` overrides, token footprint/coordinate APIs, and `RegionDocument` geometry/testing against Foundry API docs (v14); record measured result semantics for square and both hex orientations.
- [ ] 1.3 Check foundryvtt.wiki for relevant foundry.utils.\* helpers and established grid-cell/Region patterns before introducing new helpers.
- [ ] 1.4 Define and implement one pure sphere blast-field model for gridded scenes, with a gridless Euclidean adapter preserving the current strict boundary behavior.
- [ ] 1.5 Adapt sphere targeting, damage-band calculation, transient Region geometry, and preview rendering to consume equivalent blast-field results.

## 2. Unit Tests

- [ ] 2.1 Add or update unit tests for square-grid bands, affected-cell cutoff, and the 4W6 0/1/2/3/4+ step mapping.
- [ ] 2.2 Add or update unit tests for row- and column-oriented hex grids, including cases where Euclidean center distance disagrees with grid inclusion.
- [ ] 2.3 Add or update unit tests for multi-cell origin and target footprints using the nearest occupied-cell rule.
- [ ] 2.4 Add or update unit tests proving preview field, target inclusion, damage bands, and transient Region geometry agree.
- [ ] 2.5 Preserve or add gridless regression tests for continuous Euclidean falloff and the strict radius boundary.

## 3. E2E Tests

- [ ] 3.1 Extend E2E-051 Ignisphaero sphere coverage to assert exact square-grid preview cells/bands and matching resolved damage.
- [ ] 3.2 Extend E2E-051 Ignisphaero sphere coverage with a hex-grid case, including a target whose center-distance result previously disagreed with grid inclusion.
- [ ] 3.3 Add or extend a gridless E2E regression when the existing fixture can support it; assert the continuous preview and damage behavior remain aligned.
- [ ] 3.4 Verify fixture setup and teardown remove only test-owned scene documents and do not rely on prior test order.

## 4. Validation and runtime review

- [ ] 4.1 Verify all changed Foundry API usage against the Foundry API docs (v14), including `measurePath` result semantics and Region grid-based inclusion.
- [ ] 4.2 Run the required unit tests and lint checks after `npm install`; resolve failures without weakening valid regression assertions.
- [ ] 4.3 Use the Foundry lifecycle helper to check/start the dedicated E2E world, run E2E-051, and inspect the square and hex preview/detonation outcomes.
- [ ] 4.4 Review the final diff for scope, preview/damage/Region agreement, gridless compatibility, lifecycle cleanup, and absence of persistent data changes.
