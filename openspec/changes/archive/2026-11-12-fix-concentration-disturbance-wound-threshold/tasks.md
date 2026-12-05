## 1. Unit Tests

- [x] 1.1 Add focused threshold and LEP cases to `scripts/combat/_spec/shared_dialog_helpers.test.js`: subthreshold damage requests no check; exactly one wound requests one check; distinct qualifying damage applications each request one check.
- [x] 1.2 Run the focused unit test before implementation and confirm the LEP regression failed because one inflicted wound passed residual LEP damage (4) to the check instead of 1.

## 2. Implementation

- [x] 2.1 Pass the pre-LEP `inflictedWounds` count to concentration disturbance handling in `scripts/combat/dialogs/shared-dialog-helpers.js`.
- [x] 2.2 Run the focused unit test and confirm all new cases pass (92/92).
- [x] 2.3 Verify against Foundry API docs (v14); no API surface is expected to change.
- [x] 2.4 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; none are used by this arithmetic-only change.

## 3. E2E Tests

- [x] 3.1 Coordinate with the concurrent E2E-051 edit, then extend `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` per the concentration disturbance scenarios: assert no dialog at the wound threshold, exactly one dialog for one wound, and one detonation after a failed check.
- [x] 3.2 Run the updated E2E-051 in a private isolated clone and record runtime evidence for required cases RV-01/RV-02 in `runtime-verification.md`. Combined targeted Playwright run passed 8/8. Optional RV-03/RV-04 browser coverage was not run; RV-03 has unit evidence and RV-04 code-review evidence only.

## 4. Validation

- [x] 4.1 Run `npm install`, `npm test`, and `npm run lint`; diagnose failures without weakening regression assertions. All 104 suites / 1,374 tests and lint passed. `npm install` completed, although its Husky prepare hook could not lock the protected `.git/config`.
