## Why

Spell sphere damage currently measures Euclidean distance between token centers, while the transient blast Region follows the scene grid. On hex scenes this can make a token visibly inside the blast receive no damage, and a token farther away receive damage. The preview also cannot reliably communicate actual targets or damage bands.

## What Changes

- Use a single scene-grid-aware inclusion and distance model for spell sphere target selection, damage falloff, and blast preview on square and hex scenes.
- Show the exact affected grid cells and their damage bands before detonation.
- Preserve the continuous Euclidean model on gridless scenes.
- Preserve detonation, one-shot resolution, and existing sphere/Region cleanup lifecycle; scope the behavior change to spherical spell blasts.

This modifies existing spell sphere behavior. It does not change authored sphere data or require a migration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detonatable-spell-spheres`: Define consistent grid-aware inclusion, falloff, and preview behavior for sphere detonations.
- `spell-sphere-blast-preview`: Change preview from an approximate radius cue to the exact affected cells and damage bands used by detonation.

## Impact

- Affected areas: sphere target selection and damage calculation, transient blast Region geometry, and sphere preview graphics.
- Foundry API surface to verify: [`BaseGrid.measurePath`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [`BaseGrid.getCircle`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [`HexagonalGrid.getCircle`](https://foundryvtt.com/api/v14/classes/foundry.grid.HexagonalGrid.html), [`TokenDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). No new hook is intended; existing detonation and transient graphics lifecycle integrations remain in place.
- No compendium or persistent document data changes. No new dependencies.

## Testing Impact

- New unit scenarios: square and hex grid-cell distance, grid inclusion at the outer boundary, the 4W6 bands (0/1/2/3 grid steps yield 4/3/2/1W6; 4 or more yields 0), multi-cell token handling, and agreement between preview and resolved target damage. Preserve and test the gridless Euclidean path.
- Existing unit tests to update: sphere target selection, falloff, and preview geometry tests where present; retain coverage for the strict gridless radius boundary.
- New E2E cases: extend E2E-051 for square and hex scenes; verify visible affected cells/bands and that damage resolution matches them. Include a gridless regression case if the fixture supports it.
- Existing E2E cases affected: E2E-051 Ignisphaero sphere detonation and preview.
- E2E environment: local `ilaris-e2e-world-v14363-r1`; GM session only unless existing ownership flow requires the sphere owner; create or reuse square, hex, and gridless scenes in the fixture, then remove only documents created by the test. Promote helpers to `e2e/shared/` only if the same grid setup/assertion is reused.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Align sphere target inclusion, damage steps, and preview for square and hex grids, while retaining continuous behavior on gridless scenes. Other zone shapes and zone lifecycle semantics are not broadly redesigned.
- **Affected requirements:** Modifies `detonatable-spell-spheres` and `spell-sphere-blast-preview`; delta specs define the observable grid and preview contract. Existing sphere lifecycle and cleanup requirements remain in force.
- **API evidence:** Foundry v14 documents `BaseGrid.measurePath(waypoints, options?)` and `BaseGrid.getCircle(center, radius)` with radius in grid units; `HexagonalGrid` overrides both path measurement and circle geometry. `TokenDocument` and `RegionDocument` remain the existing document abstractions. Implementation tasks must verify actual result semantics, cell enumeration, token occupancy, and Region integration against v14 docs/runtime. Community wiki API guidance was consulted; it offers general API orientation but no higher-level helper that replaces the grid methods.
- **Testing impact:** Add focused unit coverage and extend E2E-051 across square and hex layouts, preserving gridless regression coverage. Runtime verification should use the dedicated fixture world and avoid concurrent use.
- **Migration / rollback:** No migration or persistent data changes. Rollback restores the prior sphere targeting, falloff, and approximate preview calculation.
- **UI ordering:** Within the sphere sheet, blast summary remains before controls; `Vorschau` precedes `Detonieren`. The preview displays cells and their damage bands. No unrelated UI is affected.

Note: The chosen 4W6 step mapping is an explicit change requirement. Its translation to Foundry grid path measurements, center cell origin, and token-footprint policy must be settled and verified during implementation without weakening preview/damage agreement.
