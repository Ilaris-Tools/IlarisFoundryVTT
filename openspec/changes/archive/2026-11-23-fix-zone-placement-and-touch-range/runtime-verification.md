# Runtime verification — fix-zone-placement-and-touch-range

**Scope** Runtime-relevant
**Status** Complete
**World** isolated `ilaris-e2e-world-v14363-r1` baseline
**Server** `http://127.0.0.1:30001`
**Source revision** Working tree

## Applicability

The change affects map placement, persistent Region geometry, range validation and notifications in the casting dialog. The directly created Regions in E2E-047 and E2E-048 continue to cover target filtering and wall traversal. E2E-066 exercises the player-facing placement path in temporary scenes.

## Preconditions and baseline

- Check the published test-world baseline. Enable `useTargetSelection` for each case and restore its original value.
- E2E-066 copies the authored spell and creates an isolated scene, caster and token. The player cast grants ownership only on the temporary caster and restores the active Scene and pause state.
- Run `Status` and `Restart` for code changes. Compendium source data was preserved.
- Consulted the Foundry v14 API for [Region placement options](https://foundryvtt.com/api/v14/interfaces/foundry.canvas.layers.types.RegionPlacementOptions.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [grid measurement and adjacency](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html) and [document update hooks](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), plus the [community development checklist](https://foundryvtt.wiki/en/development/guides/package-best-practices). Inspected the corresponding installed Foundry 14.363 Region and grid behavior.

## UI acceptance

The casting dialog shows the placement action and confirmation above the roll actions. The map preview moves and rotates in the native Region layer. An invalid click displays a warning and leaves the preview open. Invalidating the draft clears the confirmation. A rejected delegated cast displays a failure notification. The verification uses the configured world theme.

## Cases

| Case  | Scenario                         | Player path and corroboration                                                                                                                                                                                                                                                   | Status |
| ----- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| RV-01 | Edited wall as GM                | Open the spell, rotate and confirm its preview, visibly select and move the resulting draft with Region controls, and cast. Compare the edited draft to the active and reloaded Region.                                                                                         | `pass` |
| RV-02 | Placed wall as player            | Place and cast as the actor owner while the GM authorizes it; compare confirmed, active and reloaded geometry.                                                                                                                                                                  | `pass` |
| RV-03 | Berührung and Reichweite erhöhen | On square and hex grids, reject a pivot two Schritte away before the maneuver and accept an adjacent pivot. Select `Reichweite erhöhen (M)`, reject three Schritte and accept a two-Schritt pivot.                                                                              | `pass` |
| RV-04 | Invalidated or rejected draft    | E2E-066 `SQUARE_FORM_GM` changes the form after placing a draft and verifies the notice, cleared confirmation and removed draft. `SQUARE_REJECT_PLAYER` uses the player casting dialog and an active GM, asserts the rejection notice and verifies no active Region is created. | `pass` |

The browser cases use `page.evaluate` for fixture setup, map coordinate calculations, Region inspection and cleanup. Placement, rotation, maneuver selection and casting use the rendered controls and canvas. Console and page errors are collected. The out-of-range warnings are expected in the boundary cases.

## Initial evidence

- The checked-in Schutzkreis is a free circle with range zero and a radius of four Schritte. The original adapter rejected adjacent cells. Neither standard supernatural range maneuver had a placement range modifier.
- A focused regression test passed different positions to the dialog's cached preview and the Scene's confirmed draft. Before the fix, the GM finalized the cached coordinates `(100, 100)` instead of the draft's `(500, 600)` and 45° rotation. Before the fix, the player finalization used the stored draft but cleared its local placement immediately after submission, with no result observation.
- The direct regression tests reproduced those code paths in Jest. E2E-066 then passed RV-01 through RV-03 on 2026-11-19 in the isolated world, including the original post-placement GM edit. Foundry hex coordinates exhibited a sub-pixel rounding discrepancy at the range boundary; a regression-tested tolerance of at most one pixel in scene units handles it. During test development, Foundry's Shift-plus-wheel rotation, an existing world warning and the required second browser context were accounted for explicitly.

## Teardown and final assessment

The E2E teardown closes fixture applications, restores the previous Scene and pause state, deletes the temporary Scene and caster, removes chat messages from the temporary caster and verifies the published baseline. Both portions of RV-04 passed on 2026-11-19. To deterministically exercise GM rejection, fixture setup changes the GM client's in-memory draft identity using `updateSource` after the player confirms placement; the real player then casts through the visible dialog and the actual GM request handler rejects the mismatch. The test asserts exactly the expected rejection diagnostic and checks other diagnostics individually against the existing baseline classifier. This controlled divergent state tests the rejection path; it is not evidence of a naturally occurring race. Screenshots of these temporary test runs may be cleared by later Playwright runs.
