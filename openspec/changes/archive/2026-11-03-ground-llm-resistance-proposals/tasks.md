## 1. Catalog and API evidence

- [x] 1.1 Apply `codify-pre-effect-authoring-knowledge` first; verify `CompendiumCollection.getIndex`, `Item.update`, `ItemSheetV2` actions, and `ClientSettings.get` against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Build a reusable catalog of configured skills and their associated talents from selected pack indexes; handle missing packs and changed settings.

## 2. Proposal contract and review

- [x] 2.1 Add catalog relationships and paired resistance examples to `llm-prompt-builder.js` without relying on Actor purchases.
- [x] 2.2 Validate `avoidTest` names and pair membership in `llm-pre-effect-proposal.js`; reject unsafe automatic fields with a reviewable reason.
- [x] 2.3 Support only meaningful `resistanceOutcomes` branches in the proposal whitelist, keeping separate instant damage and configured damage-type side effects independent.
- [x] 2.4 Preserve selective GM acceptance, stale-Item protection, and explicit manual `PA` remainder; verify against Foundry API docs (v14) and check foundryvtt.wiki for relevant `foundry.utils.*` helpers before data handling changes.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` for Wahrnehmung/Wachsamkeit, configured catalogs, and missing packs.
- [x] 3.2 Extend `scripts/effects/utils/_spec/llm-pre-effect-proposal.spec.js` for valid and wrong pairings, orphan resistance, outcome branches, the reported mixed-rule text, and no silent PA-to-VT mapping.
- [x] 3.3 Extend `scripts/items/sheets/_spec/uebernatuerlich-talent.spec.js` for pack-index loading, review warning, and unchanged Item on rejection.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-059-llm-pre-effect-review/e2e-059-llm-pre-effect-review.spec.ts` with a stubbed mixed spell proposal, visible GM review, accept/reopen, and cancel path.
- [x] 4.2 Extend E2E-027 and E2E-026 as needed to verify both valid dropdown names and the target-owner resistance outcome while preserving existing regressions.

## 5. Validation and handoff

- [x] 5.1 Run `npm install`, `npm test`, `npm run lint`, strict OpenSpec validation, and relevant Foundry lifecycle/E2E tests; inspect review UI and restore fixtures.
- [x] 5.2 Review test integrity and diff; document any unsupported PA boundary and commit only task-owned files after E2E passes.
