## 1. Configuration and resolution

- [x] 1.1 Verify Item, Actor, ActiveEffect and ItemSheetV2 against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.2 Separate inherited damage-type side effects from standalone selections in the editor and warn on redundant configuration.
- [x] 1.3 De-duplicate identical side-effect IDs per hit without removing standalone no-damage support.
- [x] 1.4 Expose ballistic setting and defense profile in the spell/cast UI; show Nachbrennen rule and remaining owner turns in effect UI.

## 2. Unit Tests

- [x] 2.1 Add automatic-only, standalone-only and duplicate-resolution tests.
- [x] 2.2 Add Nachbrennen duration context unit tests; verify ballistic visibility through the rendered E2E sheet and cast dialog.

## 3. E2E Tests

- [x] 3.1 Extend `e2e-042-ballistic-spell-resolution` and `e2e-043-nachbrennen-effect` with stale owned copy, single prompt and visible information.
- [x] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; restore fixtures, inspect diff and capture evidence.
