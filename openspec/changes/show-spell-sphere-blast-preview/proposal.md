## Why

The Ignisphaero sphere sheet reports a numeric center and radius, but those values are difficult to relate to tokens on the map. A visible, temporary blast outline lets players assess the affected area before choosing whether to detonate.

## What Changes

- Add a preview toggle to the spell sphere sheet that draws the blast radius around the linked token on the active canvas.
- Keep the outline synchronized with token movement and remove it when toggled off, the sheet closes, the token is removed, or the canvas tears down.
- Derive radius from the persisted dice count and step distance using the scene grid scale; do not change detonation or damage boundaries.
- Render only transient canvas graphics. Do not create or update Regions, MeasuredTemplates, or other persistent documents.

This is additive to the sphere sheet and leaves existing detonation behavior unchanged.

## Capabilities

### New Capabilities

- `spell-sphere-blast-preview`: Toggle and lifecycle behavior for visualizing a spell sphere blast on the canvas.

### Modified Capabilities

None.

## Impact

- Affected code: `scripts/actors/sheets/kreatur.js`, `scripts/actors/sheets/spell-sphere-presentation.js`, the compact sphere section in `scripts/actors/templates/kreatur.hbs`, and its styles.
- Tests: pure radius/geometry unit coverage and the existing E2E-051 Ignisphaero scenario.
- Foundry APIs: `foundry.canvas.Canvas` and its `interface` (`InterfaceCanvasGroup`), `PIXI.Graphics` transient display object, `Hooks.on/off` for `updateToken`, `deleteToken`, and `canvasTearDown`; the sheet uses its existing AppV2 `_onRender` and `_onClose` lifecycle. API references: [Canvas](https://foundryvtt.com/api/v14/classes/foundry.canvas.Canvas.html), [InterfaceCanvasGroup](https://foundryvtt.com/api/v14/classes/foundry.canvas.groups.InterfaceCanvasGroup.html), [Hooks](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html), and [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html). Graphics drawing/removal uses the documented PIXI display-object API; no Foundry utility is needed for geometry.

## Testing Impact

- New unit scenarios: convert dice count × step distance to scene pixels, reject invalid/unavailable grid inputs, and confirm the blast circle uses the token center and scaled radius.
- Existing unit tests to update: `scripts/actors/sheets/_spec/spell-sphere-presentation.spec.js` if preview eligibility or radius projection is included in presentation data; otherwise add a focused preview-geometry spec.
- New E2E cases: none; extend `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` to toggle the preview, assert visible canvas graphics, track a moved token, and verify cleanup.
- E2E environment: existing local `ilaris-e2e-world-v14363-r1`, existing E2E-051 actors and scene, GM session only; no additional players or persistent fixture documents. Promote shared helpers only if an existing reusable canvas assertion pattern is needed; avoid modifying shared state helpers absent a demonstrated need.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Add a sheet-owned preview toggle and transient canvas circle for spell spheres. Existing detonation behavior and ordinary creature sheets remain outside the change.
- **Affected requirements:** Introduces only the `spell-sphere-blast-preview` capability; the existing sphere damage and target requirements remain unchanged.
- **API evidence:** Foundry v14 API confirms `Canvas.interface`, `InterfaceCanvasGroup`, `Hooks.on/off`, `TokenDocument.getCenterPoint`, AppV2 sheet lifecycle, and canvas teardown event. Community wiki API guidance was checked. PIXI drawing uses the runtime PIXI Graphics API and will be verified against the project's Foundry v14 runtime before acceptance.
- **Testing impact:** Add pure geometry unit coverage and extend E2E-051 with visible toggle, movement, and cleanup assertions. Parent coordinates browser runtime execution to avoid concurrent use of the dedicated world.
- **Migration / rollback:** No migration or persistent data changes. Rollback removes the new control and transient overlay implementation.
- **UI ordering:** The blast summary remains first; the visible `Vorschau` toggle is placed before `Detonieren` in the action area. Only the sphere sheet receives the control.

Note: The PIXI.Graphics method signatures are tied to the PIXI version bundled with Foundry v14 and must be confirmed in the running runtime during implementation/runtime validation.
