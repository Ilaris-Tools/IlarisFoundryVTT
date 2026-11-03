# Runtime Verification: correct-attributo-form-selection-and-bonuses

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** `uncommitted shared worktree`

## Applicability

This change alters the visible structured spell form selection, the skill-roll dialog preview, and the ActiveEffect modifier outcomes shown in rolls. The parent task owner is coordinating Foundry lifecycle and E2E execution after the source packs and shared resolver are ready.

## Traceability

| Case  | Requirement scenario / task                                                            | Player-visible behavior                                                                                                                      |
| ----- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Structured spell modifications — “Configured Attributo form is preselected”; tasks 4.1 | MU is selected when Attributo opens, and selecting KL changes the dialog-local choice.                                                       |
| RV-02 | Supported spell pre-effects — “MU and related skill” / “Unrelated skill”; tasks 4.2    | Direct MU shows +2, MU-based skill shows +1, unrelated skill shows no Attributo line, under both stacking settings.                          |
| RV-03 | Supported spell pre-effects — related-skill scope preview; task 2.4                    | Base and nested Attributo form editors list configured skills based on the selected attribute, or explain when pack metadata is unavailable. |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`; execute as GM with the published baseline checks enabled.
- **Actors, items, packs, and settings:** `HatAlles`; Attributo from `Ilaris.zauberspruche-und-rituale`; `Selbstbeherrschung` and a skill without MU among its base attributes; both `Ilaris.supernaturalEffectStacking` values (`ilaris`, `foundry`).
- **Baseline IDs/state to restore:** Record IDs for the temporary owned Attributo and ActiveEffect, baseline chat message IDs, and the initial stacking setting. Remove only recorded IDs and restore the exact setting.
- **Restart action:** `PackAndRestart`, because Attributo `_source/` data changed.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); [community API guidance](https://foundryvtt.wiki/en/development/api). No new Foundry helper or Hook is introduced by these cases.

## UI acceptance contract

- **Affected surface(s):** supernatural spell dialog and skill/attribute roll dialog.
- **Required order / placement:** The configured MU radio appears in the spell’s existing `Zaubermodifikationen` section and is selected on initial open; skill modifiers remain in the roll preview summary.
- **Must remain visible / unchanged:** All eight attribute radios remain available; required-group validation stays absent for the configured default; skill dialogs retain their normal roll controls and summary.
- **Shared vs. concrete ownership:** The supernatural dialog owns selected form state; `FertigkeitDialog` supplies semantic roll kind; each authored Attributo form scopes its modifiers.
- **Theme scope:** `light`; no color or theme-sensitive styling change is in scope.
- **Visual reference:** E2E screenshot `attributo-default-and-override.png` and `attributo-related-skill-<mode>.png`; compare against the written selection and summary requirements above.

## Cases

### RV-01 — Attributo default and dialog-local override

- **Trace:** Structured spell modifications — “Configured Attributo form is preselected”; task 4.1.
- **Status:** `passed`
- **Fixture/setup:** Copy the shipped Attributo to `HatAlles` under a unique test name and record its Item ID.
- **Visible player path:** Open HatAlles’s supernatural tab, open the copied Attributo dialog, confirm MU, choose KL, close, and reopen the spell dialog.
- **Expected visible result:** MU is checked initially with no validation error; KL replaces MU when chosen; reopening a fresh dialog selects MU again.
- **Visual assertion:** Confirm the `Zaubermodifikationen` section, group label, all attribute choices, and screenshot the dialog after selection.
- **State corroboration:** Inspect the owned Item to confirm dialog selection did not alter its source form data.
- **`page.evaluate` use:** Setup and source inspection only; selection is performed through visible controls.
- **Console/page errors:** Capture console warnings/errors and `pageerror`; investigate unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-037-structured-spell-modifications/e2e-037-structured-spell-modifications.spec.ts`; screenshot path from Playwright output.
- **Cleanup:** Delete only the recorded copied Item; verify baseline actor and chat state.
- **Result / unverified boundary:** E2E-037 passed: the default form and dialog-local selection were presented and applied in the isolated Foundry world.

### RV-02 — Direct, related, and unrelated rolls under both stacking modes

- **Trace:** Supported spell pre-effects — “MU and related skill” / “Unrelated skill”; task 4.2.
- **Status:** `passed`
- **Fixture/setup:** Create a temporary MU Attributo ActiveEffect from the shipped form and record its ID; record the initial stacking setting.
- **Visible player path:** For Ilaris and Foundry stacking modes, open and roll direct MU, `Selbstbeherrschung`, and an actor skill whose base attributes omit MU.
- **Expected visible result:** Direct MU’s preview and roll show +2; the MU-based skill shows +1; the unrelated skill has no Attributo modifier line.
- **Visual assertion:** Capture the related-skill dialog summary and inspect that the modifier line is visible without clipping.
- **State corroboration:** Confirm the ActiveEffect contains separate `attribut` and `fertigkeit` probe-kind components and that all rolls are posted.
- **`page.evaluate` use:** Effect fixture creation and setting control only; all roll dialogs and rolls use visible player controls.
- **Console/page errors:** Capture console warnings/errors and `pageerror`; investigate unexpected diagnostics.
- **Evidence:** Focused E2E case and screenshots in Playwright output.
- **Cleanup:** Delete only the recorded effect; restore the exact original stacking setting and clear generated chat messages.
- **Result / unverified boundary:** E2E-037 passed the direct, related, and unrelated roll checks under both global stacking modes.

### RV-03 — Read-only related-skill scope in Item authoring

- **Trace:** Supported spell pre-effects — “MU and related skill”; task 2.4.
- **Status:** `passed`
- **Fixture/setup:** Use configured Fertigkeiten packs with `system.attribut_0`, `system.attribut_1`, and `system.attribut_2` index metadata; include a base Pre-Effect and a nested form Pre-Effect scoped to MU.
- **Visible authoring path:** Open the supernatural Item editor and inspect both modifier cards; change the selector attribute to one with a different skill set and reopen the editor. Also inspect behavior with no readable configured Fertigkeiten pack.
- **Expected visible result:** The read-only preview lists only Fertigkeiten whose base attributes contain the selected attribute. When metadata cannot be read, it tells the author to check configured Fertigkeiten packs.
- **State corroboration:** Save and reopen the Item; the selected attribute remains authored while `relatedSkillPreview` is absent from the Item source.
- **`page.evaluate` use:** Read-only source inspection after visible editing; no programmatic mutation is used for the authoring action.
- **Console/page errors:** Capture console warnings/errors and `pageerror`; investigate unexpected diagnostics.
- **Evidence:** Supernatural Item editor screenshot showing the base and nested preview; Playwright output path to be recorded by the coordinated runtime pass.
- **Cleanup:** Restore any temporary pack setting or Item edits made for the case.
- **Result / unverified boundary:** E2E-027 passed the Item editor's read-only related-skill scope check.

## Teardown record

- **Created IDs removed:** E2E-027 and E2E-037 removed their temporary effects and Items by recorded IDs.
- **Settings, targets, documents, chat, map objects, and effects restored:** The global stacking setting, actor fixtures, and owned spell copies were restored by teardown.
- **Termination/failure cleanup verified:** E2E-027 passed again 15/15 after the broad run; E2E-037 passed in the broad run.

## Manual confirmation

| Tester | Verified behavior                          | Result           | Remaining automated or unverified boundary                              |
| ------ | ------------------------------------------ | ---------------- | ----------------------------------------------------------------------- |
| —      | No separate manual confirmation requested. | `not-applicable` | Automated Foundry cases cover the scoped forms and both stacking modes. |

## Final assessment

- **Passed cases:** RV-01 through RV-03 in E2E-027 and E2E-037.
- **Failed / blocked / not-run cases:** None in the scoped cases; E2E-027 also passed 15/15 on the final UI rerun.
- **Unexpected console diagnostics and disposition:** No unexpected product diagnostics in passing cases.
- **Runtime validation conclusion:** Attributo defaults, local form selection, derived related-skill scope, and both global stacking modes are verified.
