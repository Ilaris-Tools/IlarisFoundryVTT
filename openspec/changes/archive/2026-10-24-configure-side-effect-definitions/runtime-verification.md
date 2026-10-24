# Runtime Verification: configure-side-effect-definitions

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree on `feature/effect-extension-2`

## Applicability

The change affects Foundry world settings, DialogV2 editors, item-sheet controls, and side-effect dispatch.

## Traceability

| Case  | Requirement scenario                                 | Player-visible behavior                                        |
| ----- | ---------------------------------------------------- | -------------------------------------------------------------- |
| RV-01 | Searchable binding; legacy repair; world definitions | GM sees names, repairs FEUER, and saves stable IDs             |
| RV-02 | Pre-Effect choices follow configured definitions     | Spell editor shows `Nebeneffekte` and only mapped damage types |
| RV-03 | Configured IDs dispatch known behaviors              | Elemental check uses the configured ID, label, and attribute   |

## Preconditions and baseline

- **World / user / scene:** GM session in the dedicated test world.
- **Actors, items, packs, and settings:** `damageTypes` and `sideEffectDefinitions` settings snapshotted by E2E fixtures. `e2e-027` creates and deletes one uniquely identified imported spell.
- **Baseline IDs/state to restore:** exact JSON strings of both settings, imported spell ID.
- **Restart action:** `Status` confirmed readiness; `Restart` loaded the changed code and templates before E2E.
- **Foundry v14 API / wiki references consulted:** DialogV2, ApplicationV2, ClientSettings, Handlebars renderTemplate; community wiki package/API patterns checked. No new document or Hook API introduced.

## UI acceptance contract

- **Affected surfaces:** Ilaris Settings General tab, damage-type editor, side-effect editor, Pre-Effect item editor.
- **Required order / placement:** side-effect definitions above damage types; damage-type behavior flags before side-effect completion and check attribute; Pre-Effect `Nebeneffekte` remains ahead of resistance controls.
- **Must remain visible / unchanged:** configured damage types and their behavior chips, all six supported default outcomes, existing Pre-Effect controls.
- **Shared vs. concrete ownership:** settings dialog owns the registry UI; Pre-Effect sheet owns the options; runtime registry helper is shared.
- **Theme scope:** current Foundry theme; CSS is reused from the damage-type table. Dark-theme heading legibility is covered by existing e2e-031.
- **Visual reference:** review screenshots in the user's report and `test-results/configured-side-effects.png` from the successful E2E run.

## Cases

### RV-01 — GM configures and repairs side effects

- **Trace:** Configurable-side-effects searchable selection and configurable-damage-types repair scenarios; tasks 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** create a temporary legacy `FEUER` mapping with no side effect; snapshot original settings.
- **Visible player path:** open Ilaris Settings, inspect `FEUER`, invoke repair, add a side effect, assign it to a new damage type, save.
- **Expected visible result:** `FEUER` shows Nachbrennen; custom type shows configured label; invalid free text is rejected.
- **Visual assertion:** section order, table alignment, autocomplete and dialog order, screenshot.
- **State corroboration:** persisted `damageTypes` stores `nachbrennen` and custom ID; `sideEffectDefinitions` stores selected behavior kind.
- **`page.evaluate` use:** fixture setup, setting inspection, and restoration only.
- **Console/page errors:** collected; the deliberately rejected free-text value and blocked deletion each produced their expected warning, asserted at the action and excluded from unexpected diagnostics.
- **Evidence:** `e2e-031-damage-type-settings.spec.ts`, `configured-side-effects.png`.
- **Cleanup:** restore both settings in `afterEach`.
- **Result / unverified boundary:** passed in `e2e-031`; the settings were restored after each case.

### RV-02 — Pre-Effect choices follow valid mappings

- **Trace:** Pre-Effect choices scenario; task 4.1.
- **Status:** passed
- **Fixture/setup:** install current default damage mappings temporarily; create disposable imported spell.
- **Visible player path:** open spell sheet, Pre-Effects tab, add resistance feature, inspect options and select FEUER.
- **Expected visible result:** heading `Nebeneffekte`; FEUER option includes Nachbrennen; PROFAN is absent; chosen IDs persist after reopening.
- **Visual assertion:** section precedes resistance controls; screenshot.
- **State corroboration:** item `elementalDamageType` and `elementalSideEffectIds`.
- **`page.evaluate` use:** fixture creation/inspection/cleanup only.
- **Console/page errors:** collected and expected empty.
- **Evidence:** `e2e-027-pre-effect-sheet-config.spec.ts`, `elemental-pre-effect-editor.png`.
- **Cleanup:** delete imported spell by ID, restore exact setting string.
- **Result / unverified boundary:** passed in `e2e-027`.

### RV-03 — Existing elemental behavior remains operational

- **Trace:** Elemental-side-effects existing and configured alias scenarios.
- **Status:** passed
- **Fixture/setup:** dedicated actor and damage-type fixture from existing E2E elemental-effect case.
- **Visible player path:** trigger a damage attack that inflicts at least two wounds and complete the target-owned check.
- **Expected visible result:** resistance prompt and outcome use the selected effect's label and attribute.
- **Visual assertion:** not applicable beyond prompt visibility; no layout change to combat dialog.
- **State corroboration:** check payload and effect state.
- **`page.evaluate` use:** fixture setup/inspection/cleanup only.
- **Console/page errors:** collected and expected empty.
- **Evidence:** `e2e-043-nachbrennen-effect.spec.ts` and focused runtime unit tests.
- **Cleanup:** existing case teardown.
- **Result / unverified boundary:** all five existing `e2e-043` cases passed, including Nachbrennen, Erfrieren, Fesseln, Zurückstoßen, and effect removal. Custom-ID dispatch is also covered by the focused unit tests; no new E2E case for the custom-ID dispatch was added.

## Teardown record

- **Created IDs removed:** `e2e-027` and `e2e-043` removed only their tracked test documents.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E teardown restored setting snapshots and actor state; canonical baseline checks passed on subsequent cases.
- **Termination/failure cleanup verified:** an interrupted earlier run left one test effect; it was identified by exact ID/name and removed before rerunning. The final runs completed without baseline drift.

## Final assessment

- **Passed cases:** RV-01–03; `e2e-027`, `e2e-031`, and `e2e-043` relevant cases.
- **Failed / blocked / not-run cases:** none remain for this change.
- **Unexpected console diagnostics and disposition:** none in the successful runs. The expected validation warnings are asserted where triggered.
- **Runtime validation conclusion:** passed in the Foundry v14 test world.
