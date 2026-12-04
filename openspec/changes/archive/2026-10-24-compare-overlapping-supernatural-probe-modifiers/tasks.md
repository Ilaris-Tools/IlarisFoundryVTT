## 1. Evidence and API

- [x] 1.1 Verify against Foundry API docs (v14) for Actor#allApplicableEffects and the ActiveEffect collection used by the resolver.
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers, and document its availability.
- [x] 1.3 Record the confirmed +11 supernatural overlap and verify the intended +11 ordinary control against the existing spec.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for grouped eligible targets and unchanged single-target calls; observe the new test fail first.
- [x] 2.2 Extend `scripts/skills/_spec/skills-api.spec.js` for supernatural +10 winner and suppressed +1 ledger, ordinary +11, no-talent +1, and Foundry-mode +11; observe the new test fail first.

## 3. Implementation

- [x] 3.1 Make the resolver match one target or an eligible target set without changing phase or selector semantics.
- [x] 3.2 Resolve the skill dialog's eligible semantic targets in one comparison group and preserve selected/suppressed output.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-006-fertigkeit-wuerfeldialog-profan/e2e-006-fertigkeit-wuerfeldialog-profan.spec.ts` with a visible Zähigkeit roll and temporary supernatural effects; include exact-ID cleanup.
- [x] 4.2 Run Foundry lifecycle Status/Restart and the affected E2E cases on a canonical baseline, inspect the preview/result and screenshot, and record `runtime-verification.md`.

## 5. Validation

- [x] 5.1 Run focused unit tests, npm test, npm run lint, and strict OpenSpec validation after npm install.
- [x] 5.2 Review the diff for unchanged ordinary behavior and test integrity; hand off only task-owned changes.
