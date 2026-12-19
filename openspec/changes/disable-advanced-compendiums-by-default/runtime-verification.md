# Runtime Verification: Advanced compendium defaults

**Status:** pass. **Environment:** isolated copy of `ilaris-e2e-world-v14363-r1`, Foundry v14, port 30158. The user's worlds were not changed.

## UI contract

The existing Ilaris settings dialog retains its tab and section order. The GM can select the Advanced packs in the Fertigkeiten and Talente sections. The 14.3 release dialog explains the default change, saved selections and manual opt-in/out without a reimport warning.

## Results

- **Pass:** The registration unit test asserts the exact new skill and talent defaults and unchanged standard pack IDs. A confirmed reset continues to use registered defaults; the existing reset unit suite passes.
- **Pass:** In Foundry, the new default selections were used to initialize the settings dialog; both Advanced packs were unchecked. The GM selected them, saved, reloaded and found all three relevant checkboxes still selected. The GM then deselected them and saved, retaining other standard packs. World settings were restored.
- **Pass:** The generated 14.3 dialog displayed both pack names and the instructions for existing worlds, with no character reimport demand. Screenshots: `.tmp/e2e-advanced-release-verified`.
- **Pass:** The existing 14.1-to-14.3 beta tutorial announcement and clickable journal link remained functional. The final isolated run passed all three E2E cases.
- **Pass:** `npm test` passed 120 suites / 1599 tests; `npm run lint` passed with temporary and coverage directories excluded.

The initial failed test run was diagnosed as the shared fixture auto-closing the dialog under inspection; the test removes that handler for this case. A later cleanup failure treated a client setting as a world document; cleanup now restores its original client value. Neither fix weakened the UI assertions. The test verifies other standard packs remain selected; it does not exercise a separately installed custom pack.
