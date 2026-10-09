## 1. Verify Skill Dialog Contract

- [ ] 1.1 Verify current AppV2/Roll submission APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` form helpers.
- [ ] 1.2 Trace existing talent select IDs, situation selectors, quality read path and W20 values before changing controls.

## 2. Skill Controls

- [ ] 2.1 Give talent choices rule-relevant German text and show warning only until a conscious selection is made, preserving its current accent.
- [ ] 2.2 Add the correct `name` for Hohe Qualität, avoid duplicate application and use one coherent W20 control pattern while retaining handler selectors.

## 3. Unit Tests

- [ ] 3.1 Extend the existing skill dialog `_spec` for empty/valid talent states, quality submission and unchanged modifiers.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e/cases/e2e-006-fertigkeit-wuerfeldialog-profan/e2e-006-fertigkeit-wuerfeldialog-profan.spec.ts` and `e2e-019-freie-fertigkeit-dialog` for warning transition and completed quality roll.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
