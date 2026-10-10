# Runtime Verification: refine-zone-administration-ui

**Scope:** runtime-relevant
**Status:** complete — runtime, visual and global validation passed
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current uncommitted implementation; central orchestrator runs runtime verification

## Preconditions and baseline

- GM: e2e-gm. Published actor/scene baseline is asserted before tests.
- Code/template/style edits require `node utils/foundry-lifecycle.mjs Restart` and `Status` before runtime. The orchestrator owns the shared server.
- API evidence: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) action callbacks/context/render; [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html); [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html); [FormDataExtended](https://foundryvtt.com/api/v14/classes/foundry.applications.ux.FormDataExtended.html); [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html); [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html); [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html); [wiki](https://foundryvtt.wiki/en/development/api).
- Current v14 runtime mapping was inspected: all five `CONFIG.ChatMessage.modes` entries are `{label,icon}` records, keys `public`, `gm`, `blind`, `self`, `ic`; English client is retained while system dialog labels are German.
- Console warnings/errors and page errors are recorded after world startup. No broad warning exemption.

## Applicability

GM zone window hierarchy, grammar and warnings change, so existing region actions must remain functional in the real world.

## Traceability and UI acceptance contract

| Case  | Requirement / task                         | Player-visible behavior                                                                                                           |
| ----- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Malformed/valid coexist; tasks 2.1/2.2/4.1 | One window title, scene context before toolbar, semantic warning list before valid list; 1 Mitglied and working valid-zone action |
| RV-02 | Multiple members summarized                | 0/1/many use grammatical Mitglied/Mitglieder                                                                                      |

Window title is sole main title; scene context → toolbar → malformed warnings → valid zones/empty state. Valid-zone action order and GM gating unchanged. Review E1–E4 is reference (no mockup). Both themes are already included by E2E-040; current warning/action colors are preserved.

## Cases

### RV-01 — Zone manager and valid actions

- **Status:** passed — corrected central E2E-040
- **Fixture/setup:** Existing E2E-040 tracked target/comparison/malformed Region IDs, target/comparison ActiveEffect IDs and target token; saved uiConfig. Fixtures own a unique recovery flag.
- **Visible player path:** scene Regions control → Ilaris zone administration tool; inspect one title, warning `ul > li`, one-member summary; select target zone on map; edit duration and save; reconcile; dismiss through confirmation.
- **Expected visible result:** grammatical summary, warning list; duration updates to 6; selected zone disappears and comparison remains.
- **Visual assertion/evidence:** E2E-040 testInfo.outputPath `zone-administration-light.png` / `zone-administration-dark.png`; check list/title/order/clipping.
- **State corroboration:** Region control state, duration, memberships and exact effect/region retention deltas.
- **page.evaluate use:** isolated fixture/setup, Region/effect state inspection, theme setup and teardown; central actions use visible controls.
- **Cleanup:** tracked created IDs; remove effects before Regions to avoid hook race; restore uiConfig; next-run recovery uses test-owned flag; unchanged comparison data asserted.
- **Console/page errors:** warnings/errors/pageerror after world startup were captured; the scenario and teardown collectors passed with no diagnostics.
- **Visual review:** root inspected the corrected dark screenshot; loading overlay is absent and heading/scene context are readable.

### RV-02 — Count grammar

- **Status:** passed for rendered one-member case; unit pass for 0/1/2 members
- **Evidence:** zone-administration-dialog unit test supplies registry membership values, asserts exact summaries and structured malformed name/reason data; E2E-040 renders 1 Mitglied and rejects Mitglied(er).

## Unit evidence

Three new count/warning tests failed before implementation and pass after. Existing GM restriction, map selection, native region editor and dismissal unit tests remain. Six focused suites pass (53 tests total).

## Teardown / final assessment

Root completed Restart/Status and the corrected E2E-006/019/040/056 batch: **7/7 passed in 1.7 minutes**. The final full Jest run passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review. Existing empty state and action colors are retained.

## Confirmed central runtime evidence

- E2E-040 passed one-title hierarchy, semantic malformed warning list, 1 Mitglied grammar and visible select/save/reconcile/dismiss actions. Duration became 6; comparison Region/effect survived; chosen Region/effect disappeared after confirmation.
- Passing cleanup removed owned effects before Regions and restored core uiConfig. No retained zone fixture was reported. Fixture recovery remains limited to the test-owned flag and tracked exact IDs.
- Screenshots: `test-results/ui-dialogs-corrected/e2e-040-zone-administratio-ba552-ismiss-only-the-chosen-Zone-chromium/zone-administration-light.png` and same directory `zone-administration-dark.png`.
- Root visually inspected the corrected dark screenshot and confirmed that the blue loading overlay no longer obscures the title/context. Both theme screenshot gates passed, and both files are retained.

## Initial central runtime attempt and evidence correction

The visible title/list/member assertions and zone actions passed. Initial diagnostics were collected during world startup and contained the existing numeric ActiveEffect.mode compatibility stack in item-target-effects.js:204/205 plus missing baseline Waffeneigenschaft Test. Scenario collection now begins after ready login. Initial screenshots were obscured by the specific `Loading Foundry Virtual Tabletop` and `Ilaris-Zonen wurden abgeglichen.` notifications. An initial gate scoped these to `.notification`, which did not locate the live v14 loading surface and passed on an empty selection. The final passing gate uses partial rendered loading text and exact reconciliation text, awaiting their hidden state immediately before each screenshot, independent of the toast's CSS class. After each theme update it first awaits documented [Canvas](https://foundryvtt.com/api/v14/classes/foundry.canvas.Canvas.html) initialization and checks `ready && !loading`, covering the actual scene redraw before checking the visible overlay. It never blanket hides notifications or uses fixed sleeps. The final root visual review confirms the overlay is absent.
