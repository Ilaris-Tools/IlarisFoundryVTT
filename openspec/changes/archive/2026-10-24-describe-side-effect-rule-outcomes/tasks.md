## 1. API and Wording Contract

- [x] 1.1 Verify against Foundry API docs (v14) the existing `DialogV2.input`, `ApplicationV2.render`, `renderTemplate`, and `ClientSettings.get/set` interfaces used by the side-effect editor and settings list.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before changing the display-option mapping; document whether any helper is appropriate for the six static labels.
- [x] 1.3 Cross-check all six proposed German outcome phrases against `applyElementalSideEffectOutcomes`, the Nachbrennen timing code, and the Liegend condition; keep checks and difficulties out of the labels.

## 2. Unit Tests

- [x] 2.1 Update `scripts/settings/_spec/side-effect-definitions.spec.js` first: require six distinct consequence descriptions attached to the existing technical values, including marker/manual limits; verify stored definitions and validation remain compatible. Run the targeted test and observe its expected failure before changing production code.

## 3. Settings UI and Documentation

- [x] 3.1 Change only the visible labels in `SIDE_EFFECT_BEHAVIOR_OPTIONS`, preserving every `value`, default definition name, and persisted `behaviorKind`.
- [x] 3.2 Rename the field in `side-effect-definition-dialog.hbs` and the General-settings list column to **Regelwirkung**; retain Key, Anzeigename, Prüfattribut, and action order.
- [x] 3.3 Inspect actual dialog/table rendering at the standard width and adjust feature-scoped settings CSS only if a description or edit/delete control is clipped.
- [x] 3.4 Update `docs/einstellungen.md` to explain that Regelwirkung selects one implemented consequence, while the configurable Prüfattribut and triggering source determine the check.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` with a GM authoring case: inspect all six visible choices, select an outcome for a custom label, inspect the list, save/reopen, and confirm the original technical `behaviorKind` remains stored. Preserve the file's existing custom-definition and missing-binding regression cases.
- [x] 4.2 Run `npm install` before test work; use `node utils/foundry-lifecycle.mjs Status` and `Restart` after the code/template edit, then run the affected settings E2E in `ilaris-e2e-world-v14363-r1`. Inspect editor and list screenshots for wording, wrapping, order, and visible actions; restore test-owned world settings in teardown.
- [x] 4.3 Record change-specific runtime evidence and cleanup in `runtime-verification.md`.

## 5. Validation and Handoff

- [x] 5.1 Run `npm test`, `npm run lint`, and `openspec validate describe-side-effect-rule-outcomes --strict`; diagnose regressions without weakening existing tests.
- [x] 5.2 Review the final diff, preserve unrelated working-tree changes, and commit only this change after required E2E passes. Keep `configurable-side-effects` spec sync order in the handoff notes.
