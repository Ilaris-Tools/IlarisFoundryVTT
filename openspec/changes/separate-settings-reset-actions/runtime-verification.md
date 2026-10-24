# Runtime Verification: separate-settings-reset-actions

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

The change alters the ApplicationV2 settings dialog, world and client settings, confirmation dialogs, and persisted registries.

## Traceability

| Case  | Requirement scenario                                | Visible result                                                               |
| ----- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| RV-01 | Side-effect and damage-type reset/restore scenarios | Four independent buttons, accurate preview and warning, no write before Save |
| RV-02 | GM global reset and hidden-state exclusion          | Registered defaults in all tabs, custom registries removed only on Save      |
| RV-03 | Player global reset and permission boundary         | Only three local preferences reset; no registry or world controls            |

## Preconditions and baseline

- **World / users:** `ilaris-e2e-world-v14363-r1`, free GM `e2e-gm`, free player `e2e-player`.
- **Settings:** Snapshot every touched world and client setting before test; restore in teardown.
- **Restart:** `Status` then `Restart` before the complete run and again before the final targeted run, because JavaScript, CSS, and Handlebars changed. No compendium source changed.
- **API evidence:** Foundry v14 `ApplicationV2`, `DialogV2.confirm`, `ClientSettings.settings/get/set`, `SettingConfig.default/scope`, `foundry.utils.deepClone`. The community wiki API overview was checked; it did not add applicable helper guidance. Existing `renderTemplate` use remains the same.
- **Audit:** Dialog exposes nine compendium selections, two automation toggles, nine GM world General controls, three shared local controls, three GM-only local LLM controls, and two registries. `lastSeenBreakingChangesVersion` and `worldSchemaVersion` are hidden and excluded. `realFumbleCrits` and `renameTriumphWithCrit` had implicit Boolean defaults where the old handler hard-coded `false`; registration now states these defaults explicitly. Other hard-coded reset values matched registration, but were duplicated.
- **Delta order:** Sync `configure-side-effect-definitions`, then `describe-side-effect-rule-outcomes`, then `reset-default-side-effects-and-mappings`, then this change. This change removes the older combined reset requirement.

## UI acceptance contract

- **Surface:** Ilaris settings dialog at its configured 900-pixel width.
- **Order:** Nebeneffekte table → Add → Reset present → Restore missing; Schadensarten table → Add → Reset present → Restore missing; footer Global Reset → Save.
- **Visibility:** Four registry actions are GM-only; player sees General local preferences and own Global Reset only.
- **Theme:** Existing Foundry theme styling is used; inspect the active theme for clipping and legibility.
- **Reference:** The written order and confirmation behavior in `design.md`.

## Cases

### RV-01 — Separate registry actions

- **Trace:** `configurable-side-effects`, `configurable-damage-types`; tasks 5.1 and 5.3.
- **Status:** pass.
- **Visible path:** Open the real settings dialog as GM, test cancellation, reset present definitions, reset present damage types, restore missing definitions/types, close without Save, then reopen and Save a damage reset.
- **Expected:** Custom entries remain; missing defaults stay missing until their own Restore action. Missing `Erfrieren` is named in damage confirmation and does not block. Persisted settings change only after Save.
- **Visual assertion:** Buttons wrap and remain visible in the written order at 900 pixels; inspect confirmation and list screenshots.
- **State corroboration:** Read the two registered settings before and after Save.
- **`page.evaluate`:** Fixture setup and persisted-setting inspection only.
- **Cleanup:** Restore both setting snapshots in teardown.
- **Evidence:** `e2e-031-damage-type-settings.spec.ts`, complete eight-test run passed; `test-results/e2e-031-damage-type-settin-e0e84-ions-independent-and-staged-chromium/damage-reset-missing-dependency.png`, `separate-registry-actions.png`, and `test-results/separate-reset-side-effect-actions.png`.

### RV-02 — GM global reset

- **Trace:** `settings` GM global reset; tasks 5.1 and 5.3.
- **Status:** pass.
- **Visible path:** Open as GM, confirm Global Reset, inspect staged defaults and registry replacement, Save, reopen.
- **Expected:** All dialog-editable world and own-client settings reset; hidden state remains unchanged.
- **Visual assertion:** Confirm custom-registry loss warning and footer order.
- **State corroboration:** Snapshot and compare editable and hidden settings.
- **`page.evaluate`:** Setup and inspection only.
- **Cleanup:** Restore all touched settings.
- **Evidence:** GM global reset E2E passed; `test-results/e2e-031-damage-type-settin-38105-tom-registries-only-on-Save-chromium/gm-global-reset-confirmation.png`.

### RV-03 — Player global reset

- **Trace:** `settings` player global reset; tasks 5.2 and 5.3.
- **Status:** pass.
- **Visible path:** Log in as player in a separate browser context, confirm own Global Reset, Save, reopen.
- **Expected:** Only three local preferences reset; no world or registry writes.
- **Visual assertion:** General tab and footer only, no GM controls.
- **State corroboration:** Compare world and client setting snapshots.
- **`page.evaluate`:** Setup and inspection only.
- **Cleanup:** Restore player client settings.
- **Evidence:** Player global reset E2E passed; `test-results/e2e-031-damage-type-settin-a890c-y-visible-local-preferences-chromium/player-global-reset-confirmation.png`.

## Teardown record

- The suite restored all world/client setting snapshots in teardown, including the player context.
- The three pre-existing B03 test documents were backed up, temporarily removed to satisfy the canonical E2E baseline, then restored with their original IDs and all content fields. Foundry regenerated `_stats.createdTime` and `_stats.modifiedTime`; `updateEmbeddedDocuments` did not accept restoration of these metadata timestamps. The full source backup remains at `.tmp/separate-reset-b03-backup.json`.
- No new test documents were created.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03; the complete E2E-031 case passed 8/8, and the three affected reset cases passed again after the final code changes (3/3).
- **Other validation:** `npm test -- --runInBand --silent` passed 93 suites and 1,245 tests; `npm run lint` and `openspec validate separate-settings-reset-actions --strict` passed.
- **Failed / blocked / not-run cases:** None.
- **Console diagnostics:** The player browser emitted only the exact baseline startup warning `Waffeneigenschaft "Test" not found - skipping`; it was recorded before opening settings. No warnings or page errors occurred during the tested settings actions.
- **Visual inspection:** At 900 pixels, both action rows fit in the ordered layout with readable labels and no clipping. Confirmation text names missing dependencies and saves only after the settings Save action.
- **Runtime conclusion:** The settings reset contract passed in the running Foundry world. Foundry metadata timestamps on the three restored baseline documents are the only cleanup deviation; their IDs and content match the backup.
