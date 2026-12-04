## 1. Confirm the rendering integration

- [x] 1.1 Verify against Foundry API docs (v14). Check `RegionLayer`, `Region` and `RegionDocument` in the installed runtime for the placement, drag and visibility lifecycle.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and canvas rendering patterns. Identify a supported integration that reuses the current preview and visibility handling.

## 2. Circle Zone display

- [x] 2.1 Draw the authored circle outline over native coverage for visible Ilaris circle Zones. Preserve existing controls and all targeting behavior.
- [x] 2.2 Drive the outline from the live preview during placement and dragging. Clean up after cancellation, deletion, scene changes and visibility changes.

## 3. Unit Tests

- [x] 3.1 Cover any new outline state or geometry adapter in `scripts/combat/zones/_spec/zone-circle-outline.spec.js`. Verify position, radius and visibility, and preserve the existing `zone-region-adapter.spec.js` expectations.

## 4. E2E Tests

- [x] 4.1 Extend the Pandämonium coverage in `e2e/cases/e2e-041-pandemonium-zone/e2e-041-pandemonium-zone.spec.ts` or add a focused companion spec. Verify square-grid placement, selection, drag, cancel and reload with both the circle and native coverage, including a partially covered cell that Foundry counts and an excluded cell.
- [x] 4.2 Verify hex and gridless display, visibility cleanup and cone regression in the isolated v14 world. Capture the selected two-step Pandämonium Zone for visual review.
- [x] 4.3 Run applicable checks and record the result. The separate showcase change can use the corrected appearance when recapturing Pandämonium.
