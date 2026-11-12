## 1. Contract and settings

- [x] 1.1 Reconcile this change's concentration requirement with the completed `trigger-concentration-check-on-any-damage` delta before any spec synchronization; preserve its entire positive-damage and lifecycle contract.
- [x] 1.2 Verify against Foundry API docs (v14) the `ClientSettings`, `CompendiumCollection`, `Item`, `Actor`, `DialogV2` and existing `updateActor` Hook interfaces used; check foundryvtt.wiki for relevant foundry.utils.\* helpers and reuse the existing settings/compendium patterns.
- [x] 1.3 Add the world setting, constant, dialog-editable registration, GM permissions, reset behavior and default empty value alongside the ranged-dodge alternative; provide skill/talent choices with stable identity, explicit kind/name and a visible unavailable selection.
- [x] 1.4 Add the General-tab label, help text, ordering and accessibility per the UI acceptance contract; ensure ordinary settings saves preserve the value and player reset cannot alter it.

## 2. Concentration check resolution

- [x] 2.1 Resolve the setting per disturbance into the default Willenskraft check, a profane skill, or a talent and its parent; retain Actor matching, ordinary PW/PWT and modifier semantics and reject ambiguous or invalid mappings.
- [x] 2.2 Pass the actual selected check name/identity and existing concentration context into the roll, keeping wounds, difficulty, deduplication, authorization, distinct requests, success/failure and cleanup unchanged.
- [x] 2.3 Extend the GM Probenwert prompt and missing-data notifications to name the chosen check or identify an unavailable selection; preserve no-GM and cancellation behavior without silently substituting Willenskraft.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/effects/_spec/concentration-lifecycle.spec.js` for default, configured skill, owned/unowned talent, missing or ambiguous compendium/parent/Actor data, manual fallback, distinct hits and success/failure regression.
- [x] 3.2 Extend the appropriate `scripts/settings/_spec/settings-dialog-reset.spec.js` and settings dialog tests for option generation, stale values, persistence, reset and GM/player access.
- [x] 3.3 Preserve existing damage-trigger tests in `scripts/combat/_spec/shared_dialog_helpers.test.js` and relevant resolver tests; diagnose any failing expectation against the intended behavior before changing it.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-062-settings-layout/e2e-062-settings-layout.spec.ts` or the appropriate settings case: GM chooses skill/talent, save/reopen/reset and player permissions. Use an isolated world, GM and player, restore settings and preserve existing assertions.
- [x] 4.2 Extend `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` and/or `e2e-051-foreign-spell.spec.ts`: visible standard, alternative skill, owned/unowned talent and missing-selection fallback checks; verify labels, PW, difficulty and concentration outcomes without weakening existing E2E coverage.
- [x] 4.3 Create `runtime-verification.md` from the change's scenarios, use the Foundry lifecycle helper and change-specific isolated fixtures; inspect real settings/check/fallback screenshots, browser diagnostics and exact cleanup. Reuse existing shared helpers when appropriate.

## 5. Validation

- [x] 5.1 Run `npm install`, focused and full unit tests, `npm run lint` and the required E2E cases. Run `npm run pack-all` if compendium `_source/` data is changed.
- [x] 5.2 Review the final diff for correct settings/reset permissions, stable selection, unavailable references and unchanged concentration mechanics; document verification results and any remaining boundary.
