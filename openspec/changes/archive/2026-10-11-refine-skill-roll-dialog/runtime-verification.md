# Runtime Verification: refine-skill-roll-dialog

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

Skill dialog warning, named form input and coherent W20 controls change. Runtime must prove selected PW/PW(T), quality, dice count and chat.

## Traceability and UI acceptance contract

| Case  | Requirement / task                         | Player-visible behavior                                                                               |
| ----- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| RV-01 | Talent choice explicit; tasks 2.1/3.1/4.1  | Initial unchosen -3 shows warning; explicit -2/-1/specific talent clear it; respective PW/PW(T) stays |
| RV-02 | Quality/die count submitted                | Named quality=2 and 1W20 reach chat exactly once                                                      |
| RV-03 | Quality/die count submitted for free skill | No talent warning; named quality=1 and 1W20 produce free-skill result                                 |

Talent select ID and situation select IDs are preserved. Warning follows talent selection. Quality remains in modifier group; die modes are radios in one fieldset. Inputs stay left; action card stays right. Mockup 08/acceptance section 8 are structural references. Existing #b8860b warning accent was moved from inline markup to scoped CSS unchanged, resolving the no-inline-style requirement while honoring global color preservation. Other colors unchanged; current theme screenshots suffice because palette/theme behavior is outside this change.

## Cases

### RV-01 / RV-02 — Talent transition and high-quality roll

- **Status:** passed — corrected central E2E-006
- **Fixture/setup:** E2E-006 selects an existing HatAlles skill with a talent; no permanent actor mutation in added case. Existing combination regression restores actor snapshot.
- **Visible player path:** actor sheet → Fertigkeiten → real roll icon; inspect initial warning; choose without talent, general talent and specific talent; verify basis PW/PW(T), warning hidden; enter quality=2, choose 1W20; click result button; assert visible quality chat.
- **Expected visible result:** named quality field, one -8 term and one quality flavor entry, correct W20.
- **Visual assertion/evidence:** testInfo.outputPath `skill-dialog-quality.png`; check order, field visibility and clipping at standard dialog width.
- **State corroboration:** resulting formula/flavor inspected only after visible chat assertion.
- **page.evaluate use:** skill discovery, message inspection and exact message-delta cleanup only.
- **Cleanup:** exact new message IDs removed in finally; existing regression snapshot restores actor.
- **Console/page errors:** warnings/errors/pageerror captured; the scenario collector passed with no diagnostics.
- **Visual review:** root inspected the corrected quality screenshot; warning placement, named field, grouped W20 controls and result preview are readable at standard width.

### RV-03 — Free skill quality

- **Status:** passed — corrected central E2E-019
- **Evidence:** E2E-019, testInfo.outputPath `free-skill-quality.png`.
- **Visible player path:** free-skill roll icon → enter quality=1 → choose 1W20 → result button → visible chat.
- **Expected result:** no talent warning, one -4 formula term and one quality flavor entry.
- **page.evaluate use:** fixture discovery, resulting message inspection and cleanup only.
- **Cleanup:** snapshot restores actor source/items; exact newly created message IDs removed.
- **Console/page errors:** collector passed: no unexpected warnings, console errors or page errors. Only exact known baseline console warnings can be classified; both error channels always fail.

## Unit evidence

Test-first skill tests failed before implementation and passed after. Four talent choices retain existing PW/PW(T) and modifier totals; warning transitions are asserted. A named field value deliberately differs from the old DOM ID value and only the named form data reaches the submitted formula once. Six focused suites pass (53 tests total).

## Teardown / final assessment

Root completed Restart/Status and the corrected E2E-006/019/040/056 batch: **7/7 passed in 1.7 minutes**. The final full Jest run passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review.

## Confirmed central runtime evidence

- E2E-006 proves initial warning and conscious talent transitions, PW/PW(T) basis, named quality=2 applied once as -8, 1W20 and visible quality chat. Existing six Schips/dice combinations also passed.
- E2E-019 proves visible free-skill result, no talent warning, named quality=1 applied once as -4 and 1W20.
- Passing cleanup removed exact new-message delta IDs and restored actor source/embedded items for the modified free-skill and existing combination fixtures. Baseline preconditions passed; no retained fixture was reported. Existing E2E-006 suite chat cleanup is preserved.
- Screenshot: `test-results/ui-dialogs-corrected/e2e-006-fertigkeit-wuerfel-9b048--Hohe-Qualität-genau-einmal-chromium/skill-dialog-quality.png` — root visually inspected.
- Screenshot: `test-results/ui-dialogs-corrected/e2e-019-freie-fertigkeit-d-38360-ern-und-Würfeldialog-öffnen-chromium/free-skill-quality.png` — retained with passing rendered assertions.

## Initial central runtime attempt and diagnosed correction

The new talent and quality assertions rendered correctly, but chat assertion failed because the Actors sidebar remained active. The final passing E2E-006 and E2E-019 open the Chat sidebar after the visible roll and assert `.chat-message`, then retain exact formula/flavor checks. Baseline actor restoration in E2E-019 records only the exact known missing Waffeneigenschaft Test message and numeric ActiveEffect.mode compatibility stacks from item-target-effects.js:204/205 as an attached baseline diagnostic list when observed. Collector channels are preserved: only console warnings enter this classifier; console errors and page errors always fail even if their text matches a known baseline warning. Other warnings also fail.
