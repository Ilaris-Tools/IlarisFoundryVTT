## Context

The compact spell sphere sheet currently displays damage, numeric radius, scene, and token-center coordinates. `KreaturSheet` already listens for `updateToken` while open and derives the new center from changed document coordinates because the document may still expose its old coordinates during that hook. The sphere profile persists `diceCount` and `profile.stepDistance`; the combat implementation independently owns the strict damage boundary in `sphereTargets`.

## Goals / Non-Goals

**Goals:**

- Let a user toggle a visual circle centered on the linked sphere token.
- Scale its radius as `diceCount * stepDistance * scene.grid.size / scene.grid.distance` pixels.
- Keep its position current when the linked token moves and clean it up across every owning lifecycle.
- Disable the toggle when the scene, canvas, token, or valid grid scale is unavailable.
- Preserve existing detonation, target selection, damage falloff, and strict boundary behavior.

**Non-Goals:**

- Creating or persisting a Region, MeasuredTemplate, Drawing, or other scene document.
- Changing `sphereTargets`, its strict boundary, target inclusion, or damage calculation.
- Showing previews for non-sphere actors or allowing players to move the sphere from the preview.

## Decisions

1. **Use one transient `PIXI.Graphics` child of the active canvas `interface` group.** This group is documented as the display container for interface elements above other canvas groups. The preview is noninteractive (`eventMode = 'none'`) and owned by the sheet instance. A persistent Region/Template would create world state for a view-only affordance and require document cleanup and permissions.

2. **Keep pure geometry separate from rendering.** Add a small helper that validates the scene grid and returns the center and pixel radius from the sphere profile plus a supplied token center. It must not read global Foundry state, making scaling and invalid input directly unit-testable. Rendering consumes this geometry and the existing `scene.grid` and `token.getCenterPoint()` values.

3. **Render controls in the existing action area.** Keep the existing `Detonieren` control, and place a `Vorschau` toggle immediately before it in DOM/tab order. The toggle has visible on/off text and an accessible pressed state; it is disabled when preview geometry cannot be produced. Numeric center and radius remain informational.

4. **Refresh in place on `updateToken`.** Reuse the sheet’s existing hook listener. When the linked token changes x/y, update both the center label and active graphics using the `changed` coordinates for center calculation. A preview never changes document values or detonation state.

5. **Destroy by explicit ownership.** Toggling off, missing/deleted linked Token (`deleteToken`), sheet `_onClose`, and `canvasTearDown` all remove the graphics from the interface group and destroy the display object. Hook registrations are removed on close. Re-rendering retains a single preview instance and restores button state.

### UI Acceptance Contract

Within the spell sphere sheet, the blast summary precedes the action controls. In the action area, `Vorschau` appears before `Detonieren`. The preview toggle is visibly enabled/disabled and reports its pressed state; turning it on shows a circle on the active scene canvas, and turning it off removes the circle. No preview control is added to ordinary creature sheets.

## API Surface

- `foundry.canvas.Canvas` (`canvas.ready`, `canvas.scene`, and `canvas.interface`): [v14 API](https://foundryvtt.com/api/v14/classes/foundry.canvas.Canvas.html).
- `foundry.canvas.groups.InterfaceCanvasGroup`, used as the transient graphics parent: [v14 API](https://foundryvtt.com/api/v14/classes/foundry.canvas.groups.InterfaceCanvasGroup.html). Add/remove the child through inherited PIXI container methods.
- `PIXI.Graphics`, used only as an ephemeral display object: [PIXI v7.4.3 Graphics API](https://pixijs.download/v7.4.3/docs/PIXI.Graphics.html). Foundry v14.363.0's installed `resources/app/package.json` pins PIXI 7.4.3. `clear`, `lineStyle`, `beginFill`, `drawCircle`, `endFill`, and `destroy` are used for drawing and cleanup; disable pointer handling.
- `Hooks.on/off`: [Foundry Hooks API](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html). `updateToken(document, changed, options, userId)` refreshes geometry; `deleteToken(tokenDocument, options, userId)` removes a preview whose linked token was deleted; `canvasTearDown()` cleans the display child before its parent is destroyed, and `canvasReady()` refreshes control availability after scene activation. `KreaturSheet._onRender` and `_onClose` use the existing AppV2 lifecycle.
- `TokenDocument.getCenterPoint(position?)`: [TokenDocument API](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Use the supplied position on `updateToken` so the preview reflects the new center immediately.
- `foundry.utils.*`: none required; geometry is simple arithmetic and existing application helpers already provide access to the relevant document state.

Community wiki guidance was checked at [Foundry VTT Community Wiki API development](https://foundryvtt.wiki/en/development/api). It did not identify a higher-level helper for this transient, sheet-owned overlay, so the documented canvas interface group and PIXI display object are used directly.

## Risks / Trade-offs

- [The canvas may be unavailable or switch scenes while the sheet remains open] → Disable preview until the matching scene and interface group are active; listen for canvas teardown and remove the display object.
- [Graphics could linger after an unusual close/delete path] → Use idempotent cleanup from toggle-off, token deletion, close, and canvas teardown, with one owner reference on the sheet.
- [Circle outline differs slightly from strict radial target inclusion at the boundary] → Treat the graphic as a visual radius cue only; retain the existing `distance < radius` damage logic without modification.

## Migration Plan

No data migration is required. Rollback removes the preview control, geometry helper, and transient rendering code. No persisted scene or actor data is created by the feature.

## Testing Strategy

- Unit test the pure geometry helper for radius scaling, center preservation, and invalid scene-grid/profile inputs before implementation.
- Extend E2E-051 through the actual sheet button: verify a visible canvas circle, confirm its center follows the linked token after movement, and confirm the circle disappears after toggle-off and sheet close. The test must use the E2E fixture world and remove only its own fixture documents; preview graphics are transient.
- Attach console/page-error diagnostics and inspect a screenshot of the visible sphere sheet and canvas state. Parent coordinates runtime execution and avoids concurrent use of the world.

## Open Questions

None.
