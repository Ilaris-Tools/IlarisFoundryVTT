## 1. Baseline and API Checks

- [ ] 1.1 Inspect the `HatAlles` Actor, configured profane/supernatural packs, `e2e/shared/baseline.ts`, and fixture snapshots to choose the smallest deterministic setup.
- [ ] 1.2 Verify against Foundry API docs (v14): Actor/Item updates and embedded Item methods used for test-owned setup and restoration.
- [ ] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and reuse shared E2E snapshot/restore utilities rather than adding duplicate cloning logic.

## 2. Fixture and Documentation Work

- [ ] 2.1 Establish an equal-best supernatural skill pair for E2E-026 through test-owned data or a guaranteed baseline, then restore any mutation on success and failure.
- [ ] 2.2 Establish or assert a stable compatible profane skill/talent pair for E2E-027; make missing pack data fail with a precise setup diagnostic.
- [ ] 2.3 Update `e2e/README.md` with the cases' required packs, Actor/Item data, and isolation contract; do not modify compendium `_source/` data merely for these tests.

## 3. E2E Tests

- [ ] 3.1 Update `e2e/cases/e2e-026-pre-effect-resist-flow/e2e-026-pre-effect-resist-flow.spec.ts` to remove the tied-skill skip and preserve its automatic-selection assertion.
- [ ] 3.2 Update `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` to remove skill/talent skips and preserve source, dropdown, save/reopen, and negative-option assertions.
- [ ] 3.3 Run Foundry `Status`/`Restart` through `utils/foundry-lifecycle.mjs`; execute each case alone, twice, and in reversed order, checking fixture restoration.
- [ ] 3.4 Run the wider Pre-Effect E2E slice and record any baseline failures separately from behavior failures; do not quarantine or relax assertions to obtain a green run.

## 4. Validation and Review

- [ ] 4.1 Run `npm install`, `npm test`, and `npm run lint`; add a unit test only if reusable pure fixture-selection logic is extracted.
- [ ] 4.2 Review the diff for test skips, weaker assertions, leaked test data, and unrelated production changes; complete Git handoff after required E2E passes.
