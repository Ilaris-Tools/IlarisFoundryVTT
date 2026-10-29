## 1. Source and API audit

- [ ] 1.1 Verify against Foundry API docs (v14): Item compendium import/index and Actor skill context used by resistance.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse the existing pack lookup rather than a parallel name map.
- [ ] 1.3 Audit every explicitly enabled spell/liturgy `avoidTest` against configured skill and talent pack relationships.

## 2. Compendium data

- [ ] 2.1 Correct Fluch des Gewürms and Krabbelnder Schrecken to Selbstbeherrschung/Willenskraft.
- [ ] 2.2 Correct Hexengalle and Tlalucs Odem Pestgestank to Selbstbeherrschung/Zähigkeit; retain Aeolitus KK.
- [ ] 2.3 Run `npm run pack-all` after `_source/` edits; update owned-copy reimport guidance without overwriting custom world Items.

## 3. Unit Tests

- [ ] 3.1 Correct `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` assertions with the changed rule data, retaining outcome coverage.
- [ ] 3.2 Add a source-audit test for valid skill/talent parent pairs and attribute-only entries across all enabled spell/liturgy checks.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e-044` or `e2e-026` to import a corrected shipped spell and verify selected Selbstbeherrschung plus talent and the resulting branch.
- [ ] 4.2 Verify the established creature-missing-skill fallback for one corrected entry without inventing a skill value.

## 5. Validation

- [ ] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [ ] 5.2 Use lifecycle `Status` and `PackAndRestart`, then run focused E2E with deterministic actor/Item restoration.
- [ ] 5.3 Review pack diff, test changes, and reimport note; commit only task-owned files after E2E passes.
