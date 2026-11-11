## 1. Geometry and implementation

- [x] 1.1 Trace native Zone and sphere placement, containment, movement and falloff paths.
- [x] 1.2 Verify Foundry v14 grid measurement, Region geometry, Token test points and movement segmentation on actual square, both hex and gridless scenes.
- [x] 1.3 Check Foundry API, installed implementation, community wiki and foundry.utils for existing helpers.
- [x] 1.4 Implement cell indications for all three Zone shapes while retaining native Region and Token containment/movement semantics; do not claim arbitrary occupied-cell overlap.
- [x] 1.5 Show and update cell indications during ordinary Zone placement and committed Region rendering; keep membership and movement on native paths.
- [x] 1.6 Verify authored/QS distances and placement range in scenes with different grid distances.
- [x] 1.7 Implement native Region sphere containment, nearest occupied-space path distance and labeled preview bands; verify runtime behavior.

## 2. Unit Tests

- [x] 2.1 Keep unit coverage focused on the coverage helpers; verify actual circle, cone and rectangle cell geometry on square and both hex orientations, including placement/committed Region agreement, in E2E-064/066. Orientation-specific unit doubles would only restate mock geometry and cannot validate Foundry's grid implementation.
- [x] 2.2 Verify Token containment and movement remain native, including multi-cell and unsnapped cases.
- [x] 2.3 Preserve wall trigger, teleport, MOVE-only, duplicate movement and stop-inside regression coverage.
- [x] 2.4 Verify scene-unit dimensions, QS scaling, placement range and gridless geometry.
- [x] 2.5 Cover 4W6 bands, scene-unit scale and native containment contracts in sphere-grid unit tests; verify real square/both-hex orientation behavior in E2E-064 and gridless strict-radius behavior in E2E-065. Orientation-specific unit doubles would duplicate E2E without exercising Foundry's native grid metric.
- [x] 2.6 Diagnose existing failures without weakening valid regression assertions.

## 3. E2E Tests

- [x] 3.1 Verify sphere preview and damage for aligned one-cell targets on square and both hex orientations; specifically 2W6 and 1W6 outer bands, plus gridless behavior.
- [x] 3.2 Verify representative circle, cone and rectangle/wall cell indications during placement and on committed Regions against aligned one-cell targets on square and both hex orientations.
- [x] 3.3 Verify native wall traversal and preserve movement/resistance outcomes.
- [x] 3.4 Use deterministic isolated-world fixtures and cleanup.

## 4. Validation and runtime review

- [x] 4.1 Recheck touched v14 APIs and Hooks.
- [x] 4.2 Run npm install, focused/full tests and lint.
- [x] 4.3 Inspect square, both hex orientations and gridless runtime outcomes with the lifecycle helper.
- [x] 4.4 Inspect persisted Regions and verify idempotent Ilaris-only coverage display reconciliation preserves geometry, identity, flags and ownership.
- [x] 4.5 Review diff, lifecycle and the narrowly scoped persistent Region coverage-display updates.
