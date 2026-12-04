## 1. API and Current-State Audit

- [x] 1.1 Verify against Foundry API docs (v14) the `ApplicationV2`, `DialogV2.confirm`, `ClientSettings.settings/get/set`, `SettingConfig.default/scope`, and `renderTemplate` interfaces before changing the dialog.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers, especially `deepClone`, before implementing non-mutating registry transforms or draft snapshots.
- [x] 1.3 Inventory every Ilaris-dialog-editable setting and its GM/player visibility against registration and templates; explicitly exclude internal acknowledgement and schema settings. Record which currently registered defaults differ from the hard-coded Reset handler.
- [x] 1.4 Review the still-active `configure-side-effect-definitions`, `reset-default-side-effects-and-mappings`, and `describe-side-effect-rule-outcomes` deltas so removed controls and requirement sync order are documented before implementation.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/settings/_spec/side-effect-definitions.spec.js` with test-first cases for reset-present and restore-missing definitions by ID, custom preservation, order, idempotence, non-mutation, and duplicate-label rejection without partial staging.
- [x] 2.2 Extend `scripts/settings/_spec/damage-types.spec.js` with test-first cases for full-field reset of `FEUER` and other built-ins, restore-missing behavior, unchanged custom types, missing-side-effect warning data, and an allowed unresolved mapping.
- [x] 2.3 Add a focused settings-reset unit spec for the role-aware editable-key allowlist, registered defaults, hidden-state exclusion, confirmation cancellation, staged values, and manual edits after reset; use boundary mocks for Foundry settings and DialogV2 only.
- [x] 2.4 Update `scripts/settings/_spec/creature-packs-setting.spec.js` and `weapon-damage-roll-setting.spec.js` for the intentional change from immediate Reset writes to confirmed draft plus Save, preserving their existing persistence assertions.

## 3. Registry Reset Logic

- [x] 3.1 Replace the combined `resetDefaultSideEffectsAndMappings` behavior with pure, separate reset-present and restore-missing transforms for `DEFAULT_SIDE_EFFECT_DEFINITIONS`; validate the complete prospective list before staging.
- [x] 3.2 Add corresponding pure transforms for `DEFAULT_DAMAGE_TYPES`, restoring each present built-in's complete default object or adding only absent built-ins; preserve custom entries and existing-row order.
- [x] 3.3 Derive, from the prospective damage-type result and staged side-effect definitions, a deterministic list of missing referenced standard side effects for the confirmation; do not block the action or mutate the side-effect registry.

## 4. Settings Dialog and Documentation

- [x] 4.1 Centralize the dialog-editable setting keys and role visibility, take each permitted default from registered `SettingConfig`, and stage scalar, pack, and registry values in one dialog draft shared by all tabs.
- [x] 4.2 Change the global Reset action to a role-aware `DialogV2.confirm` preview; stage only world plus own editable client defaults for a GM or own visible client defaults for a player. Explicitly disclose removal of custom registry entries to the GM.
- [x] 4.3 Replace the two old combined/empty-mapping controls with two reset controls beside Nebeneffekte and two beside Schadensarten in feature-specific Handlebars templates; render the exact changed entries, retained custom data, and missing-dependency warning in their confirmations.
- [x] 4.4 Make Save use the validated draft and recheck GM permissions at write time; ensure cancel/close writes nothing, later manual edits win, and a failed write never reports complete success.
- [x] 4.5 Update `docs/einstellungen.md` with the five action meanings, GM/player boundary, dependency warning, and confirm/preview/Save behavior; inspect the rendered 900-pixel dialog for button order, wrapping, and theme legibility.

## 5. E2E Tests

- [x] 5.1 Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` for GM reset-present and restore-missing actions in both registries, `FEUER` rebound to `fesseln`, unresolved Nachbrennen warning that does not block, confirmation cancellation, staged preview, Save/reopen, custom preservation, and global-reset custom-entry removal. Preserve the existing CRUD and settings behavior coverage.
- [x] 5.2 Add a player-context case in the settings E2E area using a separate browser context: reset only the player's visible client controls, prove world and GM-only values stay unchanged, and verify the player cannot trigger registry actions. Snapshot and restore each world/client setting touched by the cases.
- [x] 5.3 Run `npm install`, then `node utils/foundry-lifecycle.mjs Status` and `Restart` after code/template changes. Run the affected E2E cases in `ilaris-e2e-world-v14363-r1`; inspect confirmation and list screenshots, check browser diagnostics, and record evidence and teardown in `runtime-verification.md`.

## 6. Validation and Handoff

- [x] 6.1 Run `npm test`, `npm run lint`, and `openspec validate separate-settings-reset-actions --strict`; diagnose failing tests against the agreed behavior before changing expectations.
- [x] 6.2 Review the final diff, preserve unrelated working-tree changes, and commit only this change after required E2E passes. Document that `configure-side-effect-definitions`, `describe-side-effect-rule-outcomes`, and the older combined reset delta must be reconciled before this change is synced or archived.
