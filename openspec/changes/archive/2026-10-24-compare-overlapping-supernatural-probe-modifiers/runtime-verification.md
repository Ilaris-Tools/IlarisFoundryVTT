# Runtime Verification: compare-overlapping-supernatural-probe-modifiers

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

One visible skill-roll result changes when supernatural effects target different semantic aspects of the same roll.

## Traceability

| Case  | Requirement scenario / task                       | Player-visible behavior                                   |
| ----- | ------------------------------------------------- | --------------------------------------------------------- |
| RV-01 | General and talent targets overlap; tasks 4.1–4.2 | Zähigkeit preview applies +10 and shows +1 as suppressed. |
| RV-02 | Ordinary component still adds; unit controls      | Ordinary +1 plus supernatural +10 remains +11.            |

## Preconditions and baseline

- **World / user / scene:** Dedicated `r1` world, one GM.
- **Actors, items, packs, and settings:** `HatAlles`, Selbstbeherrschung, configured Zähigkeit talent, Ilaris stacking mode.
- **Baseline IDs/state to restore:** Record exact created ActiveEffect and ChatMessage IDs. Existing B03 manual-test effects on `Testlauf-Held` are user-owned and must be preserved.
- **Restart action:** `Restart`, because resolver and dialog JavaScript changed.
- **Foundry v14 API / wiki references consulted:** Official Actor#allApplicableEffects documentation; community wiki timed out.

## UI acceptance contract

- **Affected surface:** existing profane skill-roll dialog and chat result.
- **Required order / placement:** No new UI section; existing modifier list and suppression disclosure remain in their original places.
- **Must remain visible / unchanged:** Selected talent, PW/PW(T), modifier summary, and roll action.
- **Shared vs. concrete ownership:** Resolver groups eligible targets; concrete dialog renders its current summary.
- **Theme scope:** active theme; no color or CSS change.
- **Visual reference:** Existing `e2e-006` dialog plus the written total and suppression requirements.

## Cases

### RV-01 — One strongest supernatural winner

- **Trace:** General and talent targets overlap; tasks 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** Create two exact-ID tracked effects on `HatAlles`: +1 `probe` for Selbstbeherrschung and +10 `talent` for Zähigkeit, both supernatural strongest mode.
- **Visible player path:** Open the Actor's Selbstbeherrschung roll, choose Zähigkeit, inspect modifier summary, then roll.
- **Expected visible result:** +10 talent component selected, +1 general component shown only as suppressed, with a correct chat result.
- **Visual assertion:** Screenshot dialog; inspect modifier and suppression lines for clipping and hierarchy.
- **State corroboration:** Unit result ledger selects +10 and suppresses +1; runtime ChatMessage represents the +10 contribution.
- **`page.evaluate` use:** Fixture creation, exact-ID cleanup, and post-roll document inspection only.
- **Console/page errors:** Capture and require none.
- **Evidence:** `e2e/cases/e2e-006-fertigkeit-wuerfeldialog-profan/e2e-006-fertigkeit-wuerfeldialog-profan.spec.ts`.
- **Cleanup:** Delete only created effect/message IDs.
- **Result / unverified boundary:** `e2e-006` passed. Zähigkeit preview showed +10, the +1 general supernatural effect was absent from the selected modifier list and shown as suppressed with the stronger-effect reason; the chat result used the +10 component.

### RV-02 — Ordinary remains additive

- **Trace:** Ordinary component still adds; task 2.2.
- **Status:** pass (unit only)
- **Fixture/setup:** Same semantic targets, but +1 component has ordinary source.
- **Visible player path:** Not separately executed in Foundry; unit controls the calculation, and the user's manual B03 run observed the ordinary case.
- **Expected visible result:** +11 without supernatural suppression of ordinary +1.
- **Visual assertion:** Not applicable to this unit control.
- **State corroboration:** `scripts/skills/_spec/skills-api.spec.js`.
- **`page.evaluate` use:** None.
- **Console/page errors:** Not applicable.
- **Evidence:** Focused Jest test passes; user-reported B03 test used profan source.
- **Cleanup:** No runtime fixture.
- **Result / unverified boundary:** The user's report did not independently record both effect source fields, so the unit test is the precise contract check.

## Teardown record

- **Created IDs removed:** the two E2E-created effects and new chat messages were removed by their recorded IDs.
- **Settings, targets, documents, chat, map objects, and effects restored:** the canonical actor baseline passed on the following cases. The user's three B03 documents were temporarily backed up and removed with permission, then restored with their original IDs and application data; Foundry regenerated only their `_stats` timestamps.
- **Termination/failure cleanup verified:** the first interrupted test left one test-owned effect; its ID and name were checked and it was removed before the clean rerun.

## Final assessment

- **Passed cases:** RV-01 in Foundry E2E; RV-02 in unit tests. The full `e2e-006` suite passed 5/5.
- **Failed / blocked / not-run cases:** none remain for this change.
- **Unexpected console diagnostics and disposition:** no unexpected diagnostics remained. The exact known test-world warning about Waffeneigenschaft `Test` was classified in the affected cases.
- **Runtime validation conclusion:** passed in the Foundry v14 test world.
