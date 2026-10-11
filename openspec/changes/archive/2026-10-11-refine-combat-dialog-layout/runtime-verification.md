# Runtime Verification: refine-combat-dialog-layout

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

All three combat dialog templates and shared result action markup change. Live screenshots and completed rolls are required.

## Traceability and UI acceptance contract

| Case  | Requirement / task                                                            | Player-visible behavior                                                                                                                         |
| ----- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Roll mode and maneuver inspected; result actions activated; tasks 2.1/2.2/4.1 | All five German labels retain mode keys; separate Bannung fieldset and hint; heading plus semantic disclosure; melee action button creates chat |
| RV-02 | Ranged size and spell summary shown                                           | Ranged sizes have their own Größenklasse row, spell card uses spell-summary and retains violet accent                                           |
| RV-03 | Target selection changes                                                      | Disabling target automation preserves visible MR guidance and completed manual spell roll                                                       |
| RV-04 | Automatic MR regression                                                       | Existing targeted owner W20 request/resolved difficulty remains unchanged                                                                       |

Inputs left; cards right. Bannung uses its own labeled group with guidance; Manöver heading precedes its button/disclosure grid. MR is outside target selection. Shared summaries own result actions; concrete dialogs retain settings order. Approved reference: mockup 05 and review D1–D8. All original attack/defense/damage/energy/spell accents, backgrounds and borders remain; both themes are covered by central visual inspection if current client theme changes. No new palette.

## Cases

### RV-01 / RV-02 / RV-03 — Visible combat controls and submitted rolls

- **Status:** passed — corrected central E2E-056
- **Fixture/setup:** E2E-056 snapshots HatAlles source/embedded Item IDs and target-selection setting; copies a harmless test spell with no pre-effects/zone/ballistic automation. Setting is false for the manual path.
- **Visible player path:** open actor sheet, combat tab, melee roll icon; inspect German modes/Bannung; open and close maneuver disclosure; click attack card; assert chat result. Open ranged roll icon; choose size; inspect labeled size row. Open supernatural tab/test spell icon; inspect MR manual rule outside target container; click spell result button; assert spell chat.
- **Expected visible result:** working semantic buttons, unchanged dice outcome path, readable two columns at default 900px dialog width.
- **Visual assertion/evidence:** E2E-056 testInfo.outputPath screenshots `combat-melee.png`, `combat-ranged.png`, `combat-spell-manual-mr.png`; central reviewer records actual paths/inspection.
- **State corroboration:** spell submission creates exactly two messages: the casting Roll with fixture name/speaker and a separate cost result. Both visible message elements must carry those exact newly created message IDs. The casting message formula contains d20; the live fixture ID resolves to the named test spell; target automation remains false after manual roll. The visible casting message names the spell, and the visible completed result states success/failure and 0 Energie.
- **page.evaluate use:** fixture/setup, document inspection and teardown only; player opens and rolls through visible UI.
- **Cleanup:** close apps; restore source/embedded IDs through actor snapshot; restore setting; delete exact message delta IDs; assert published baseline. Cases use teardown on pass/fail.
- **Console/page errors:** collector passed: no unexpected warnings, console errors or page errors. Only precisely classified existing console warnings can be accepted; error channels always fail.
- **Visual review:** root inspected corrected melee and manual-MR screenshots; German modes, semantic controls, preserved accents and independent manual guidance are readable.

### RV-04 — Automatic MR and combat result regressions

- **Status:** passed — central combat regressions (25/25)
- **Evidence:** run E2E-039 target-magic-resistance plus E2E-001 melee, E2E-008 ranged, E2E-009 supernatural and E2E-017 maneuver-disclosure regressions.
- **Player path/result:** existing target-owner request and 1W20 flow; unchanged MR+die difficulty and attack outcomes.
- **Manual distinction:** `_isAutomaticMagicResistance` remains gated by useTargetSelection. When disabled, the UI shows manual MR guidance without enabling automatic checks or adding a new difficulty model. This preserves the main combat specification's manual path.

## Unit evidence

Test-first additions failed on initial warning state, unnamed quality read, count grammar, missing German mode map and nested MR; implementation passed all six focused suites (53 tests). V14 structured labels and unknown `{label,icon}` fallback are tested, as are unchanged action dispatch and disabled-automation MR behavior.

## Teardown / final assessment

Shared-world orchestrator completed lifecycle, screenshots and execution. The final full Jest run passed 1,127/1,127 tests and the central lint run passed. The diff passed whitespace review.

## Confirmed central runtime evidence

- Corrected focused batch: E2E-006/019/040/056, **7/7 passed in 1.7 minutes**.
- Combat regressions: E2E-001/008/009/017/039, **25/25 passed in 3.7 minutes**, including automatic MR owner request/resolved difficulty and existing attack outcomes.
- Execution occurred after root's successful Restart/Status. Passing teardown restored the HatAlles source and exact embedded IDs, restored target-selection setting, removed the exact new-message delta, and checked the published actor/scene baseline. No retained test fixture was reported.
- Default-width screenshots: `test-results/ui-dialogs-corrected/e2e-056-ui-dialogs-e2e-056-c988c-ßenklasse-bleiben-eindeutig-chromium/combat-melee.png`, same directory `combat-ranged.png`; `test-results/ui-dialogs-corrected/e2e-056-ui-dialogs-e2e-056-2d346-e-Schaltfläche-ein-Ergebnis-chromium/combat-spell-manual-mr.png`.
- Root visually inspected melee and manual-MR images. Ranged label/action correctness also passed the rendered assertions; its screenshot is retained for review.

## Initial central runtime attempt and diagnosed fixes

- Initial focused batch: 2 passed / 5 failed. First melee and skill chat assertions were scoped to a hidden chat sidebar; corrected tests explicitly open chat and assert the rendered global `.chat-message`, preserving formula/flavor checks.
- Melee emitted `The specified value "false" cannot be parsed, or is out of range.`. Diagnosis: baseline weapon modifier is false and empty NUMBER maneuver parsing also produced false. Root captured the behavioral regression red (expected numeric 0, received false). Numeric maneuver parsing and displayed numeric modifier/reaction/maneuver values now default to zero, preserving empty SELECTOR state and roll math. The corrected runtime batch passed without this warning.
- Harmless spell fixture copied a baseline spell with cost1 but no available resource. Fixture now explicitly costs0, keeping the manual roll valid without resource warning or effects.
- Baseline capture also shows exactly `Waffeneigenschaft "Test" not found - skipping`, and v14 `numeric #mode` compatibility warnings whose stack is `item-target-effects.js:204/205`. These are pre-existing actor data preparation diagnostics. E2E preserves each diagnostic channel and records these exact console warnings as a JSON attachment when observed; console errors/page errors always fail even when their text matches a known warning. Every other warning still fails. No general warning exemption or production change to unrelated effect processing.
- Intermediate corrected central batch: 6 passed; final spell case reached its casting and energy-result chat messages, then failed because the last message is the cost result and does not contain the spell name or Roll. The final passing test visibly asserts both the spell-named casting card and the completed success/failure cost card, then corroborates exactly two new messages, both rendered message IDs, the casting formula, actor speaker and named fixture ID. This follows `postRollToChat` plus `applyEnergyCost` semantics; the incorrect last-message assumption was removed without relaxing outcome or identity coverage.
