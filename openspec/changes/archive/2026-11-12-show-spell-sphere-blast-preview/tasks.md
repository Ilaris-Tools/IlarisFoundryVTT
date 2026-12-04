## 1. API and design verification

- [x] 1.1 Verify Canvas, InterfaceCanvasGroup, TokenDocument, Hooks, and ApplicationV2 usage against Foundry API docs (v14); confirm PIXI.Graphics calls against the bundled runtime.
- [x] 1.2 Check foundryvtt.wiki for relevant canvas and foundry.utils.\* helpers and record whether an existing helper applies.

## 2. Unit Tests

- [x] 2.1 Add focused pure geometry tests in `scripts/actors/sheets/_spec/spell-sphere-preview.spec.js` for profile-to-pixel-radius conversion, token-center preservation, and invalid/missing grid scale.

## 3. Implementation

- [x] 3.1 Implement a pure spell sphere preview geometry helper and make scene matching and valid geometry determine preview availability.
- [x] 3.2 Add a visible, accessible `Vorschau` toggle before `Detonieren` in the sphere sheet, using the existing compact sheet action area.
- [x] 3.3 Draw and refresh one transient noninteractive PIXI.Graphics circle in `canvas.interface`; keep it synchronized with linked token movement.
- [x] 3.4 Clean preview graphics and remove listeners on toggle-off, Token deletion, sheet close, and canvas teardown; keep detonation logic unchanged.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` to assert the visible preview toggle, circle appearance, updated center after token movement, and cleanup after toggle-off and sheet close; retain all concentration and damage cases.
- [x] 4.2 Run the required E2E-051 runtime case in the isolated clone world after parent coordination; capture screenshot and console/page-error evidence, and verify exact fixture cleanup.

## 5. Validation

- [x] 5.1 Run `npm install`, then the focused unit test, `npm test`, and `npm run lint`.
- [x] 5.2 Complete `runtime-verification.md` with E2E evidence and confirm no persistent Region or MeasuredTemplate was created.
