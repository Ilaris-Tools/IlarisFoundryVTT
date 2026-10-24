## 1. API and Data Contract

- [x] 1.1 Verify against Foundry API docs (v14): `DialogV2.confirm`, `ApplicationV2.render`, `renderTemplate`, and `ClientSettings.get/set` signatures and cancellation behavior.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before implementing the registry transformation; record whether a helper is useful. The flat arrays need no helper beyond native `Map`, `Set`, and object spread.
- [x] 1.3 Implement a pure, non-mutating reset helper using `DEFAULT_SIDE_EFFECT_DEFINITIONS` and `DEFAULT_DAMAGE_TYPES`; restore only the six built-in definitions and mappings on elemental types still present, while retaining custom entries and unrelated fields.
- [x] 1.4 Validate the combined result before returning it; reject duplicate-label conflicts without changing either input array.

## 2. Settings UI and Documentation

- [x] 2.1 Add the scoped reset button beside the existing missing-default repair action in the General-settings Handlebars template; retain the existing repair action.
- [x] 2.2 Add a feature-specific Handlebars confirmation template that explains overwritten defaults, preserved custom and unrelated data, and the need to save the settings dialog.
- [x] 2.3 Wire the GM-only button through `DialogV2.confirm`; cancel/close leaves the working arrays unchanged, confirm stages both arrays, conflicts show an actionable German error, and the dialog rerenders for review.
- [x] 2.4 Update `docs/einstellungen.md` to distinguish the additive repair action from the confirmed scoped reset and explain save/cancel behavior.

## 3. Unit Tests

- [x] 3.1 Update `scripts/settings/_spec/side-effect-definitions.spec.js` for restoring modified/missing built-in definitions while preserving custom ones, and for duplicate-label rejection without input mutation.
- [x] 3.2 Update `scripts/settings/_spec/damage-types.spec.js` for all six default mappings, explicit null/rebound values, preserved custom types and unrelated flags, removed default types, and reset idempotence; keep existing repair regression coverage.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` for confirmation wording, cancel, confirmed unsaved preview, close without saving, save/reopen, preserved custom entries, and restored world settings in teardown.
- [x] 4.2 Run `npm install` before build or test work; use `node utils/foundry-lifecycle.mjs Status` and `Restart` as needed, then run the affected settings E2E against `ilaris-e2e-world-v14363-r1` and inspect visible UI plus saved state.
- [x] 4.3 Record the change-specific runtime result and cleanup evidence in `runtime-verification.md`.

## 5. Validation and Handoff

- [x] 5.1 Run `npm test`, `npm run lint`, and `openspec validate reset-default-side-effects-and-mappings --strict`; diagnose any regression before changing existing test expectations.
- [x] 5.2 Review the final diff, preserve unrelated working-tree files, and commit only this change after required E2E passes.
