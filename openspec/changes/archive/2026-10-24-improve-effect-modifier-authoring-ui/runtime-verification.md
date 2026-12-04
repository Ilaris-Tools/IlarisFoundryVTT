# Runtime Verification: improve-effect-modifier-authoring-ui

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** shared working tree after implementation, before commit

## Applicability

This change alters rendered settings and Active Effect editor surfaces and user input validation.

## Traceability

| Case  | Requirement scenario / task                         | Visible behavior                                                                           |
| ----- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| RV-01 | Validated selector scenarios; tasks 4.1, 4.3        | Pickers add known values, reject unknown values, and retain legacy unknowns until removal. |
| RV-02 | Source/target explanation scenarios; tasks 4.1, 4.3 | Profan and distinct Probe/Talent target labels are visible.                                |
| RV-03 | Wide/narrow settings scenarios; tasks 4.2, 4.3      | Descriptions fill row width and controls remain visible.                                   |

## Preconditions and baseline

- **World / user / scene:** Local E2E world, GM session; no scene dependency.
- **Actors, items, packs, and settings:** `HatAlles` fixture actor, configured skill and talent packs, registered situation definitions, unchanged settings.
- **Baseline IDs/state to restore:** Exact test-created Active Effect ID, actor snapshot, existing effect IDs. Settings case is read-only.
- **Restart action:** `Status` then `Restart` because code, template, and CSS changed.
- **Foundry v14 API / wiki references consulted:** [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex), community wiki helper guidance (no selector widget helper found).

## UI acceptance contract

- **Affected surfaces:** Active Effect Modifikatoren tab; Ilaris settings Automatisierung and Allgemein tabs.
- **Required order / placement:** Effect tabs Details, Dauer, Modifikatoren, Änderungen. Modifier card Phase, Ziel, Wert, Stapelung, Vergleichswert, Fertigkeiten, Talente, Situation. Settings tabs retain their order.
- **Must remain visible / unchanged:** Source selector, Core effect tabs, settings controls and footer.
- **Shared vs. concrete ownership:** Selector catalog helper is shared; Active Effect template owns its card layout; settings stylesheet owns row width.
- **Theme scope:** one current theme; the change uses Foundry theme variables and does not introduce fixed colors.
- **Visual reference:** design UI acceptance contract plus new E2E screenshots.

## Cases

### RV-01 — Validated selectors and legacy preservation

- **Trace:** validated selector scenarios; task 4.1.
- **Status:** passed.
- **Fixture/setup:** Create one test-owned Active Effect on `HatAlles` with a legacy unknown skill selector.
- **Visible player path:** Open actor sheet → effects → editor → Modifikatoren; search/add skill, talent, situation; try unknown text; save/reopen; remove legacy chip.
- **Expected visible result:** Known values become chips; unknown new text is rejected; old unknown chip is marked and can be removed.
- **Visual assertion:** Card order, chips, no clipping, screenshot `modifier-selectors-with-legacy.png`.
- **State corroboration:** Inspect `system.ilarisModifiers[0].selector` after save and after removal.
- **`page.evaluate` use:** Only fixture setup, state inspection, cleanup.
- **Console/page errors:** Captured and classified in E2E case.
- **Evidence:** `e2e-057-effect-config-ui.spec.ts` new case and output screenshot.
- **Cleanup:** Delete exact created ID; restore actor snapshot and verify original IDs.
- **Result / unverified boundary:** `e2e-057` passed. The intentionally invalid selector generated the expected warning, which the test asserts explicitly; saved and reopened selectors matched the requirement.

### RV-02 — Source and target explanation

- **Trace:** source/target scenarios; task 4.1.
- **Status:** passed.
- **Fixture/setup:** Same test-owned effect as RV-01.
- **Visible player path:** Inspect source and target controls in Modifikatoren tab.
- **Expected visible result:** Profan source; distinct Probe/Talent labels and explanatory hint.
- **Visual assertion:** Same screenshot as RV-01.
- **State corroboration:** Persisted `ordinary` and `probe` remain unchanged.
- **`page.evaluate` use:** Only state inspection.
- **Console/page errors:** Captured and classified in E2E case.
- **Evidence:** `e2e-057-effect-config-ui.spec.ts` new case.
- **Cleanup:** Same as RV-01.
- **Result / unverified boundary:** `e2e-057` passed with visible Profan, Probe, and Talent explanations.

### RV-03 — Full-width settings rows

- **Trace:** wide/narrow settings scenarios; task 4.2.
- **Status:** passed.
- **Fixture/setup:** Read-only GM settings dialog.
- **Visible player path:** Open system settings → Automatisierung, Allgemein; view at normal and narrow viewport widths.
- **Expected visible result:** Description column uses most row width; controls visible; narrow rows stack without overflow.
- **Visual assertion:** Measured row geometry and four screenshots in E2E output.
- **State corroboration:** No settings writes.
- **`page.evaluate` use:** Read-only geometry only.
- **Console/page errors:** Captured and classified.
- **Evidence:** `e2e-062-settings-layout.spec.ts`.
- **Cleanup:** Close dialog and session.
- **Result / unverified boundary:** `e2e-062` passed at wide and narrow widths.

## Teardown record

- **Created IDs removed:** the `e2e-057` effect was deleted by its tracked ID.
- **Settings, targets, documents, chat, map objects, and effects restored:** actor snapshot and original effect IDs were verified after teardown; `e2e-062` made no setting writes.
- **Termination/failure cleanup verified:** canonical baseline checks passed on subsequent cases.

## Final assessment

- **Passed cases:** RV-01–03; `e2e-057` and `e2e-062`.
- **Failed / blocked / not-run cases:** none remain for this change.
- **Unexpected console diagnostics and disposition:** none; the expected invalid-choice warning is asserted at the triggering action.
- **Runtime validation conclusion:** passed in the Foundry v14 test world.
