# Runtime Verification: show-spell-sphere-blast-preview

**Scope:** `runtime-relevant`
**Status:** `verified`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30005` (isolated clone)
**Source revision:** working tree

## Applicability

This change adds a visible control and transient rendered graphics to the spell sphere sheet and canvas. Runtime verification must exercise the real sheet controls and confirm visual behavior, movement updates, lifecycle cleanup, and unchanged persisted scene state.

## Traceability

| Case  | Requirement scenario / task                    | Player-visible behavior                                                     |
| ----- | ---------------------------------------------- | --------------------------------------------------------------------------- |
| RV-01 | Toggle blast preview on and off; E2E task 4.1  | The circle appears around the sphere token and disappears when toggled off. |
| RV-02 | Preview follows the linked token; E2E task 4.1 | The active circle recenters after the linked token moves.                   |
| RV-03 | Preview graphics are cleaned up; E2E task 4.1  | The circle disappears when the sphere sheet closes or token is removed.     |

## Preconditions and baseline

- **World / user / scene:** Dedicated E2E world; active GM; use the existing E2E-051 scene and fixture.
- **Actors, items, packs, and settings:** Existing E2E-051 prerequisites and settings.
- **Baseline IDs/state to restore:** E2E-051-owned actors, tokens, effects, items, combat, chat messages, and dice random source; retain the existing test cleanup and baseline assertion.
- **Restart action:** `Restart`, because the change affects JavaScript, template, and styles.
- **Foundry v14 API / wiki references consulted:** Canvas, InterfaceCanvasGroup, Hooks, TokenDocument, and AppV2 API docs; community wiki API guidance.

## UI acceptance contract

- **Affected surface(s):** Compact Zauberkugel actor sheet and active scene canvas.
- **Required order / placement:** Blast summary then action area; `Vorschau` immediately before `Detonieren`.
- **Must remain visible / unchanged:** Existing damage/radius summary and Detonieren control remain visible; ordinary creature sheets do not gain the preview control.
- **Shared vs. concrete ownership:** Geometry and lifecycle are sphere-specific; only the concrete sphere sheet owns the control and graphics.
- **Theme scope:** `light`; dark theme was not inspected and is not part of this verification contract.
- **Visual reference:** Written acceptance contract in `design.md`; screenshot of the real sphere sheet and canvas after enabling preview.

## Cases

### RV-01 — Toggle blast preview on and off

- **Trace:** Toggle blast preview on and off; E2E task 4.1
- **Status:** `pass`
- **Fixture/setup:** Existing E2E-051 temporary sphere with a valid linked token and active grid scene.
- **Visible player path:** Open the sphere sheet, verify the `Vorschau` control precedes `Detonieren`, then activate and deactivate `Vorschau`.
- **Expected visible result:** Circle is centered on the linked token while pressed; no circle remains after deactivation.
- **Visual assertion:** Check control order, visibility, clipping, and canvas circle in screenshot artifacts produced by E2E.
- **State corroboration:** Inspect exact temporary Region/MeasuredTemplate counts and confirm no preview document was persisted.
- **`page.evaluate` use:** Inspection and fixture setup/cleanup only; button activation remains visible UI interaction.
- **Console/page errors:** E2E-051 console/page-error assertion passed; no unexpected diagnostics were reported.
- **Evidence:** E2E-051 passed in the isolated clone world on port 30005 as part of `npx playwright test e2e-033 ... e2e-051 --workers=1` (8/8 passed). Screenshot: `test-results/e2e-051-ignisphaero-preview.png`; visually inspected: circle visible on map, `Vorschau ausblenden` precedes `Detonieren`, and controls are not clipped. Playwright console diagnostic assertion passed.
- **Cleanup:** Existing E2E-051 `finally` cleanup and canonical baseline assertion.
- **Result / unverified boundary:** Pass. Screenshot verifies the light theme only; dark theme remains unverified.

### RV-02 — Preview follows linked token movement

- **Trace:** Preview follows the linked token; E2E task 4.1
- **Status:** `pass`
- **Fixture/setup:** RV-01 sphere fixture with preview enabled.
- **Visible player path:** Move the linked token through the existing E2E scene fixture while the preview is active.
- **Expected visible result:** Circle center follows the moved token and radius stays aligned with the persisted profile.
- **Visual assertion:** Assert graphic position from rendered canvas state and include the updated view in screenshot evidence.
- **State corroboration:** Compare preview center to `TokenDocument.getCenterPoint()` and confirm sphere profile is unchanged.
- **`page.evaluate` use:** Token movement may use the existing fixture setup path; inspect only to corroborate the visible circle update.
- **Console/page errors:** E2E-051 console/page-error assertion passed; no unexpected diagnostics were reported.
- **Evidence:** Same E2E-051 run; assertion verified preview geometry recenters after linked-token movement and remains aligned.
- **Cleanup:** Existing E2E-051 cleanup removes exact fixture IDs and restores actor snapshots.
- **Result / unverified boundary:** Pass. No separate post-movement screenshot was captured.

### RV-03 — Preview cleans up on sheet close

- **Trace:** Preview graphics are cleaned up; E2E task 4.1
- **Status:** `pass`
- **Fixture/setup:** RV-01 sphere fixture with preview enabled.
- **Visible player path:** Close the sphere sheet using its visible close control.
- **Expected visible result:** The transient circle disappears from the canvas.
- **Visual assertion:** Confirm no circle is visible after close and no display child remains for the sheet.
- **State corroboration:** Confirm no persistent Region or MeasuredTemplate was created.
- **`page.evaluate` use:** Canvas graphics inspection only.
- **Console/page errors:** E2E-051 console/page-error assertion passed; no unexpected diagnostics were reported.
- **Evidence:** Same E2E-051 run; assertions verified toggle-off, sheet-close cleanup, token-deletion cleanup, and absence of preview Region/MeasuredTemplate documents.
- **Cleanup:** Existing E2E-051 `finally` cleanup and canonical baseline assertion.
- **Result / unverified boundary:** Pass.

## Teardown record

- **Created IDs removed:** E2E-051 cleanup removed its fixture IDs.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-051 canonical baseline assertion passed.
- **Termination/failure cleanup verified:** E2E-051 `finally` cleanup and baseline assertion passed.

## Manual confirmation

| Tester | Verified behavior | Result | Remaining automated or unverified boundary |
| ------ | ----------------- | ------ | ------------------------------------------ |
|        |                   |        |                                            |

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** Playwright console diagnostic assertion passed; no unexpected diagnostics were reported.
- **Runtime validation conclusion:** E2E-051 passed in the isolated clone world; original user world was untouched. Screenshot coverage is light theme only.
