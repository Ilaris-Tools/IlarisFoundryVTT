# Runtime Verification: redesign-system-settings-ui

**Scope:** runtime-relevant
**Status:** complete
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current uncommitted implementation

## Applicability

The change alters a visible settings dialog and a persisted ClientSettings registry. It requires an actual Foundry render and save/reopen check.

## Traceability and UI acceptance contract

| Case  | Scenario / task                         | Player-visible behavior                                                                           |
| ----- | --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| RV-01 | Default damage types; tasks 2.1/2.3/4.1 | Five aligned columns, 14 rows, six named elemental effects and behavior chips                     |
| RV-02 | GM navigates and saves; tasks 2.2/4.1   | Three consistent tabs, bounded label/control rows, two grouped automation settings, CRUD persists |

Settings opens from the Foundry sidebar through Configure Settings → Ilaris. General, automation and compendium tabs remain. No palette changes. Existing configured keys and values are preserved. The table can scroll horizontally only when the window is too narrow; at the default width, all row cells align under their five headings. Icon actions have `data-tooltip` and accessible names.

## Preconditions and baseline

- GM session and published world baseline; E2E-031 snapshots damage type and weapon-damage settings and restores both. The default-registry case explicitly installs `serializeDefaultDamageTypes()` after that snapshot because the published world may retain an older 14-entry registry without elemental behaviors.
- The orchestrator completed `node utils/foundry-lifecycle.mjs Restart` and `Status` before the corrected runtime run.
- API evidence: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [SettingsConfig.reloadConfirm](https://foundryvtt.com/api/v14/classes/foundry.applications.settings.SettingsConfig.html), [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html), [wiki](https://foundryvtt.wiki/en/development/api).

## Cases

### RV-01 — Default registry and visible navigation

- **Status:** passed on 2026-10-10 in the corrected E2E-031 three-case run
- **Visible path:** sidebar Settings → Configure Settings → system category → Ilaris menu; visit automation and general tabs.
- **Expected result:** 14 rows, named side effects and attributes for Feuer/Eis/Erz/Humus/Luft/Wasser; each table cell aligned under its heading; two automation settings; one caption for each tab.
- **Evidence:** `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts`; screenshot `test-results/ui-settings-weapons-corrected/e2e-031-damage-type-settin-9fc53-mes-and-three-settings-tabs-chromium/settings-damage-types.png`. The orchestrator and specialist inspected the image: the five columns remain aligned and the dark theme rows, labels and elemental names are readable. The earlier beige rows came from global `tr` rules in `scripts/actors/styles/sidebar.css`; the scoped table now uses Foundry's existing theme table tokens.
- **State corroboration:** installs the exact exported system default registry through ClientSettings, confirms its serialized value, and verifies 14/six rendered rows. `page.evaluate` is limited to fixture, setting/document inspection and DOM geometry; UI opening/navigation is visible.
- **Cleanup:** original damage-type and weapon-damage setting values were restored through ClientSettings snapshots. The case passed its warning/error/page-error assertion.

### RV-02 — Registry CRUD and setting persistence

- **Status:** passed on 2026-10-10 in the same corrected E2E-031 run
- **Visible path:** edit default type, add custom type, save, reopen, clear side effect, delete custom type, save; toggle existing weapon-damage setting and save.
- **Expected result:** custom key/behavior persist on reopen; controls retain label associations and the other tabs remain reachable.
- **Evidence:** E2E-031 CRUD and weapon-damage setting cases passed: edit/add/delete, save/reopen, attribute and behavior persistence, plus setting toggle. The earlier run exposed a deprecated global `SettingsConfig` reference despite correct data behavior; the save path now uses documented `foundry.applications.settings.SettingsConfig.reloadConfirm`, and the corrected rerun passed without a diagnostic exception.
- **Cleanup:** both settings restored from captured values even on assertion failure.

## Final assessment

All three E2E-031 cases passed after Restart/Status. The default-width screenshot passed readability review, and the save path completed without the old Foundry v14 deprecation. The final full Jest run passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review.
