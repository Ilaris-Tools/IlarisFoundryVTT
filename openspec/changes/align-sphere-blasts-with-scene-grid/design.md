## Context

Ilaris Zone profiles support circle, cone, and rectangle shapes, with instant or persistent lifecycles and triggered or passive effects. Zone dimensions may scale with purchased QS. The Zone adapter creates Foundry Region shapes with gridBased geometry; the placement preview is a transient Region, successful casts reuse its Region data, and target selection uses TokenDocument.testInsideRegion or Region membership. Wall traversal uses Foundry movement segments across a Region boundary. These are already a useful common pathway, but their visible and effective cell semantics have not been verified together on hex grids.

Detonatable spell spheres use a different pathway: a Euclidean center-distance target prefilter, a transient grid-based Region, distance-based dice reduction, and a separate Euclidean circle preview. This change broadens the existing sphere-only proposal into a geometry contract for **all** Ilaris Zones while retaining each Zone's authored effect and trigger rules. It supersedes the active show-spell-sphere-blast-preview requirement that left sphere detonation boundaries unchanged on grids.

## Goals / Non-Goals

**Goals:**

- Make affected area, placement preview, created Region, target/membership decisions, and movement-boundary events agree for circle, cone, and rectangle Zones on square and hex scenes.
- Use the same grid-aware area contract for sphere blast inclusion and its distance-dependent damage bands.
- Preserve continuous geometry on gridless scenes, existing Zone profiles, and all trigger, filter, ownership, resistance, and cleanup behavior.

**Non-Goals:**

- Add damage falloff to Zones that have none, or change a Zone's configured effect.
- Change authored shapes, dimensions, scaling, duration, or lifecycle modes.
- Add persistent preview documents or a new placement UI.

## Decisions

1. **Treat the materialized Zone profile and Foundry Region as the normal geometry pathway.** Verify Foundry v14 gridBased circle, cone, and rectangle rasterization on square, row-hex, and column-hex scenes. The draft placement Region, committed Region, displayed area, current target containment, persistent membership, and movement crossing must describe one affected cell set. Reuse the native Region implementation where it satisfies this contract; make a focused adapter correction only where runtime evidence shows a mismatch. Do not build a parallel Ilaris target geometry for normal Zones merely to draw a preview.

2. **Define boundary and Token footprint behavior once.** On a gridded scene, a Zone's visible affected cells define its area. A Token is in the Zone when its occupied footprint meets the same boundary/occupancy rule used by current Region target and membership evaluation. Define the exact rule from Foundry v14 behavior and verify it for one-cell and multi-cell Tokens, including a cell that touches the outer boundary. Apply that same rule to instant targeting, persistent effects, and entry/re-entry. Wall traversal remains based on Foundry's processed Region movement path; its ENTER/EXIT boundary must coincide with the displayed cells, without changing teleport, MOVE-only, or deduplication semantics.

3. **Use scene distance units for Zone dimensions.** Convert normalized and QS-materialized circle radius, cone length and angle, rectangle length and width, and placement range using the scene grid's documented measurement. Keep existing caster-centered circle placement, outward-boundary cone/rectangle pivot, and free placement/range behavior. A cell representing multiple Schritt must not silently become one Schritt. On gridless scenes, retain continuous Region shape geometry.

4. **Bring spheres into the common area contract, with separate falloff metadata.** Derive the sphere's affected cells and transient Region from the same grid-aware area contract used by ordinary circular Zones. Calculate damage distance from the sphere origin footprint to the nearest occupied target cell using the documented grid path measure and scene units. Classify each affected cell into the sphere's positive-damage bands and draw the same cells/bands in its dedicated preview. For a 4W6 sphere whose configured damage step equals one scene grid cell, grid distances 0, 1, 2, 3, and 4+ yield 4W6, 3W6, 2W6, 1W6, and 0W6. At another scene scale, use floor(pathDistanceInSceneUnits / profile.stepDistance). The sphere and ordinary circle Region must not disagree about the outer positive-damage boundary. Preserve existing Euclidean sphere center-distance and strict-radius behavior on gridless scenes.

5. **Keep previews and lifecycle stable.** Ordinary Zones continue to use transient RegionLayer.placeRegion placement previews and existing draft/committed Region flow. Sphere sheets keep Vorschau before Detonieren and transient graphics with existing close/move/delete cleanup. All persistent Zone documents, application IDs, target filters, passive/periodic effects, resistance prompts, movement deduplication, and one-shot detonation/cleanup remain on their existing lifecycle paths.

**Alternative considered:** Update only the Ignisphaero circle preview. Rejected because it would leave sphere inclusion inconsistent and would not establish the same visible/effective geometry guarantee for other Zones.

## API Surface

- [BaseGrid.measurePath](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html): distance and placement measurement; verify options, result units, and diagonal rules.
- [BaseGrid.getCircle](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html) and [HexagonalGrid.getCircle](https://foundryvtt.com/api/v14/classes/foundry.grid.HexagonalGrid.html): possible grid-aware candidate geometry; do not assume their outline alone defines Token membership.
- [RegionLayer.placeRegion](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html): existing preview, persisted area, Token containment, and movement-path abstractions. Verify exact v14 APIs and shape semantics before modifying the adapter.
- Hooks: preserve the existing document, movement, scene, and canvas lifecycle integrations; no new Hook is proposed. Verify signatures of any touched existing Hooks against v14 documentation.
- foundry.utils.\*: check existing helpers before introducing any geometry utility. The [community API wiki](https://foundryvtt.wiki/en/development/api) offers guidance, but the documented Foundry grid and Region APIs take precedence.

## Risks / Trade-offs

- **Foundry Region shape and Token containment may differ from a hand-enumerated cell set:** Verify both with runtime fixtures first. Prefer native Region behavior and derive the preview from its actual grid geometry; do not make the preview authoritative while leaving effects on another boundary.
- **Hex orientation, square diagonals, and scene scale change distances:** Test each orientation and multiple grid distances. Convert measured paths into scene units before sphere falloff.
- **A thin wall may trigger from a movement segment that does not match final membership:** Compare displayed boundary with processed ENTER/EXIT segments, retain the existing path-based traversal contract, and test stop-inside and cross-through cases.
- **Existing persisted Regions may have old shape data:** Avoid a schema change; inspect representative existing Regions and add a narrow, idempotent geometry reconciliation if their stored shapes violate the contract. Preserve Region IDs, flags, ownership, membership provenance, and effects.
- **Some old tests encode center-based sphere behavior:** Update only intentionally changed gridded expectations; retain gridless and lifecycle regression coverage.

## Migration Plan

No authored profile, compendium, or persistent schema migration is planned. Existing Region documents remain in place. Apply-phase runtime verification must confirm how their stored shapes render and contain Tokens under the revised adapter. If stored geometry differs, update it through Foundry document APIs with an idempotent reconciliation that preserves Region IDs and flags; test rollback of that update. Rollback also restores the previous geometry adapter and sphere preview/target calculations.

## Testing Strategy

- Unit-test each shape on square and both hex orientations, materialized dimensions, multi-cell Tokens, outer-boundary cells, draft versus committed Region data, instant targets, passive membership, and wall ENTER/EXIT. Verify gridless behavior separately.
- Unit-test sphere grid-cell inclusion and damage bands, including the conditional 4W6 one-cell step mapping and another scene scale. Prove preview, transient Region, selected targets, and damage agree.
- Extend representative Zone E2E suites for circle, cone, and wall shapes and E2E-051 for Ignisphaero. Assert visible cells against actual targets, entry/membership, traversal, and sphere damage; use the isolated world and deterministic cleanup.
- Run required unit/lint checks after npm install and Foundry lifecycle verification before accepting implementation. Preserve unrelated regression assertions.

## Open Questions

- Confirm the exact v14 gridBased Region cell rasterization, Token footprint containment, and movement-segment boundary on both hex orientations. If Foundry cannot expose an exact affected-cell preview for a supported shape, choose a documented Region-compatible representation rather than allowing two effective boundaries.
- Confirm BaseGrid path result units and their conversion to scene distance for each grid type before implementing sphere damage bands.
