## 1. API and baseline

- [x] 1.1 Verify against Foundry API docs (v14) for Actor, Item, ActiveEffect, and the existing sheet APIs; confirm no new Hook signature is involved.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and existing system helpers before adding data logic.
- [x] 1.3 Run `npm install` before build or test operations; inspect the nearby visible cast/attack E2E patterns and record baseline state.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/effects/pre-effects/_spec/armed-combat-effects.spec.js` with base, one/two QS, disabled amplification, independent charge count, and miss/hit assertions derived from the delta scenarios; run it red first.
- [x] 2.2 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for both source Items' +2/QS configuration, single charge, scopes, and manual bounded hits; run it red first.
- [x] 2.3 Extend an existing item-sheet editor/summary test for save or rendering of the bonus amplification fields and the corrected trigger caption.

## 3. Implementation

- [x] 3.1 Add independent attack-bonus amplification to armed effect materialization and the editor defaults, form controls, and summary; retain the serialized trigger and charge behavior. Verify against Foundry API docs (v14). Check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.2 Add attack-bonus amplification to the two `_source/` spell Items while preserving Falkenauge targeting and Neun Streiche's manual hit count; run `npm run pack-all`. Verify against Foundry API docs (v14). Check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.3 Restore the shared Mächtige QS modification in the Mächtige Liturgie `_source/` maneuver and assert its data contract in an existing source-data unit test; run `npm run pack-all`. Verify against Foundry API docs (v14). Check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.4 Normalize armed `W` dice at the Foundry Roll boundary using an existing combat pattern, and add a unit regression for a five-hit Neun Streiche damage roll. Verify against Foundry API docs (v14). Check foundryvtt.wiki for relevant `foundry.utils.*` helpers.

## 4. E2E Tests

- [x] 4.1 Update `e2e/cases/e2e-033-armed-combat-effects/e2e-033-armed-combat-effects.spec.ts` with visible Falkenauge casting and a ranged attack: show `Ladungen: 1` before, prove matching-only behavior and charge removal after an attack. Retain existing regression coverage.
- [x] 4.2 Add a visible Neun Streiche casting and attack case in the same file, including the manually entered prior-hit count, charge before/after, and the Mächtige attack modifier.
- [x] 4.3 Create `runtime-verification.md`, run lifecycle `Status` and `PackAndRestart`, execute targeted E2E, inspect real Foundry screenshots and console diagnostics, and record results and cleanup. Verify against Foundry API docs (v14).

## 5. Validation and handoff

- [x] 5.1 Run `npm test`, `npm run lint`, and `openspec validate complete-armed-attack-spell-coverage --strict`; diagnose failures without weakening regression tests.
- [x] 5.2 Review the final diff and have an independent reviewer make a PASS/PASS_WITH_NOTES/BLOCK decision on correctness, regression risk, test integrity, and docs.
- [x] 5.3 After all required E2E passes, commit only task files with a concise imperative message; leave unrelated user changes unstaged.
