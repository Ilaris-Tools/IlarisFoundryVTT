# Runtime Verification: reset-default-side-effects-and-mappings

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

The change adds a rendered GM settings control and confirmation dialog, changes the staged settings preview, and saves two world settings. Visible UI and persisted state require Foundry verification.

## Traceability

| Case  | Requirement scenario / task                                               | Player-visible behavior                                                                 |
| ----- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| RV-01 | GM cancels confirmation; 2.3, 4.1                                         | Reset confirmation opens, explains scope, and cancel leaves the list unchanged.         |
| RV-02 | GM confirms and reviews preview; GM closes without saving; 4.1            | Default rows appear in the settings dialog before Save and closing discards the change. |
| RV-03 | GM saves the confirmed reset; scoped reset preserves non-target data; 4.1 | Reopened settings show restored defaults and retained custom entries.                   |

## Preconditions and baseline

- **World / user / scene:** GM in `ilaris-e2e-world-v14363-r1`; no scene interaction.
- **Actors, items, packs, and settings:** E2E snapshots `Ilaris.damageTypes` and `Ilaris.sideEffectDefinitions` before fixture setup, then installs test-owned values. Three pre-existing B03 documents on `Testlauf-Held` were backed up and temporarily removed under the user's prior approval to restore the published-world E2E baseline; they were restored afterward with their original IDs.
- **Baseline IDs/state to restore:** Exact original JSON strings for both settings; B03 effects `SAYJB2o6TkoBOkyy`, `ctPiv4bXzvosDE33` and item `4urZqyL3vZjK8eNj` on actor `CYQ1UdptFXgrF2M0`.
- **Restart action:** `Status` followed by `Start` because Foundry was not reachable; restart after code/template change if a client was already running.
- **Foundry v14 API / wiki references consulted:** `DialogV2.confirm`, `ApplicationV2.render`, `renderTemplate`, `ClientSettings.get/set`; the community wiki API page exposed no relevant flat-array utility.

## UI acceptance contract

- **Affected surface(s):** Ilaris Settings > Allgemein and its scoped reset confirmation.
- **Required order / placement:** Nebeneffekte list above Schadenstypen; within damage-type actions, add, missing-default repair, then scoped reset. Confirmation lists only currently present built-in elemental mappings before preservation and Save explanation.
- **Must remain visible / unchanged:** Existing missing-default repair, custom entries, settings footer Save, and other tabs.
- **Shared vs. concrete ownership:** Pure reset helper is reusable; General-settings template owns button placement and dedicated confirmation template owns copy.
- **Theme scope:** Current world theme; CSS uses existing Foundry theme variables and no new colors.
- **Visual reference:** Written UI acceptance contract in `design.md`; E2E confirmation and preview screenshots.

## Cases

### RV-01 — Confirm or cancel

- **Trace:** GM cancels confirmation; task 4.1.
- **Status:** passed
- **Fixture/setup:** Modified FEUER and EIS mappings, modified built-in definition, and one custom definition/type.
- **Visible player path:** Open Foundry Settings, open Ilaris Settings > Allgemein, click the scoped reset button, inspect the confirmation, click Abbrechen.
- **Expected visible result:** Explicit preservation and Save copy; unchanged FEUER and EIS rows after cancel.
- **Visual assertion:** Confirmation content and buttons visible without clipping; `test-results/e2e-031-damage-type-settin-c5905-et-and-stages-it-until-Save-chromium/side-effect-reset-confirmation.png` inspected.
- **State corroboration:** Both world-setting JSON strings unchanged.
- **`page.evaluate` use:** Fixture setup and read-only settings inspection only.
- **Console/page errors:** None; E2E afterEach asserts an empty runtime-diagnostics list.
- **Evidence:** `e2e-031-damage-type-settings.spec.ts`.
- **Cleanup:** Restore both setting snapshots in fixture teardown.
- **Result / unverified boundary:** Passed in the full E2E-031 suite.

### RV-02 — Preview and discard

- **Trace:** GM confirms and reviews preview; GM closes without saving; task 4.1.
- **Status:** passed
- **Fixture/setup:** Same test-owned settings fixture.
- **Visible player path:** Confirm reset, inspect rows, close Settings without saving, reopen.
- **Expected visible result:** Six standard definitions and present elemental mappings in preview; old values after reopening.
- **Visual assertion:** Preview table and all three action controls visible without clipping; `side-effect-reset-preview.png` and `side-effect-reset-actions.png` in the same test-results folder inspected.
- **State corroboration:** Original test-owned JSON persists until Save.
- **`page.evaluate` use:** Read-only settings inspection.
- **Console/page errors:** None; E2E afterEach asserts an empty runtime-diagnostics list.
- **Evidence:** `e2e-031-damage-type-settings.spec.ts`.
- **Cleanup:** Restore both setting snapshots in fixture teardown.
- **Result / unverified boundary:** Passed in the full E2E-031 suite.

### RV-03 — Save and reopen

- **Trace:** GM saves confirmed reset; scoped reset preserves non-target data; task 4.1.
- **Status:** passed
- **Fixture/setup:** Same test-owned settings fixture, including removed WASSER and custom TEST_GLUT.
- **Visible player path:** Confirm reset, save settings, reopen Allgemein.
- **Expected visible result:** FEUER and EIS defaults restored; custom rows remain; WASSER remains absent.
- **Visual assertion:** Reopened FEUER row and restored Nachbrennen (KO) verified in the live dialog; preview and action screenshots above cover layout.
- **State corroboration:** Stored JSON has default IDs/attributes and retained custom records.
- **`page.evaluate` use:** Read-only settings inspection.
- **Console/page errors:** None; E2E afterEach asserts an empty runtime-diagnostics list.
- **Evidence:** `e2e-031-damage-type-settings.spec.ts`.
- **Cleanup:** Restore both setting snapshots in fixture teardown.
- **Result / unverified boundary:** Passed in the full E2E-031 suite.

## Teardown record

- **Created IDs removed:** None.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E afterEach restored both settings and the adjacent weapon-damage setting after each of five passing cases. The three temporarily removed B03 documents were recreated from full saved sources using Foundry embedded-document APIs and then verified by ID and name. The task-owned temporary backup and helper were deleted; the older user backup was preserved.
- **Termination/failure cleanup verified:** E2E uses `runE2ECleanups` in afterEach; the full file passed 5/5 with no runtime diagnostics.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03; full `e2e-031-damage-type-settings.spec.ts` passed 5/5.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** None from the browser; Node emitted only a `NO_COLOR`/`FORCE_COLOR` runner warning.
- **Runtime validation conclusion:** The scoped reset UI, staging, persistence, and cleanup meet the change's acceptance cases.
