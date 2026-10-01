## 1. Diagnose and inventory

- [x] 1.1 Inventory every `e2e/cases/**/*.spec.ts` write to Actors, Items, Active Effects, settings, scenes, Tokens, Regions, Combats, chat and browser globals; record owner, canonical precondition and cleanup for each case.
- [x] 1.2 Reproduce the Skelettarius `-36` modifier and capture persisted health/fear data, Active Effects, derived roll inputs and cast result; compare against the published baseline, current tests and requirements before deciding whether the fault is test pollution or production logic.
- [x] 1.3 Capture one Pestgestank mismatch with created IDs, scene documents, canvas placeables, Region membership and `TokenDocument.testInsideRegion` results; determine the causal readiness/geometry issue before changing code.
- [x] 1.4 Verify against Foundry API docs (v14) the Actor/Scene/TokenDocument/RegionDocument/ChatMessage/Combat methods and `game.settings` access needed by the selected cleanup and diagnostics.
- [x] 1.5 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and existing document/cleanup patterns before adding data-manipulation utilities.

## 2. Unit Tests

- [x] 2.1 Add `scripts/testing/_spec_/e2e-isolation.spec.js` for extracted pure baseline comparison/helpers (Jest ignores `e2e/`): clean state, field-level drift, owned-versus-unowned resources and cleanup-failure propagation; confirm it fails before implementing the helper.
- [x] 2.2 For the proven ordinary-Active-Effect physical-exertion defect, add a red/green requirement-derived regression test in `scripts/effects/_spec_/physical-exertion-effects.spec.js`, update the change artifacts to name that production scope, and verify E2E-031 leaves the hero unchanged.

## 3. Shared isolation contract

- [x] 3.1 Implement canonical, scoped pre-test assertions and test-owned resource tracking in `e2e/shared/baseline.ts` and/or `e2e/shared/fixtures/foundry.ts`; preserve per-file session reuse and report actionable drift rather than silently overwriting it.
- [x] 3.2 Implement verified per-case restoration for declared Actor/embedded-document, setting, scene-document, chat and browser override changes; recover only identifiable leftovers after an interrupted run and surface cleanup errors.
- [x] 3.3 Verify against Foundry API docs (v14) the exact document update/delete signatures used in shared setup and teardown.
- [x] 3.4 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before implementing snapshot cloning or comparison.

## 4. E2E Tests

- [x] 4.1 Update `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` to assert clean caster roll inputs, restore all test-owned state including `CONFIG.Dice.randomUniform`, prove Skelettarius cast success before Token existence, and cover the diagnosed `-36` source.
- [x] 4.2 Update `e2e/cases/e2e-038-spell-zone-lifecycle/e2e-038-spell-zone-lifecycle.spec.ts` to use the diagnosed observable readiness predicate instead of its Pestgestank fixed sleep, preserve exact inside/outside assertions and report geometry/membership evidence on failure.
- [x] 4.3 Migrate each additional stateful E2E case identified by 1.1 to the scoped precondition/teardown contract; keep read-only cases unchanged and document any exceptional ownership.
- [x] 4.4 Verify against Foundry API docs (v14) `TokenDocument.testInsideRegion`, `RegionDocument.tokens` and embedded-document lifecycle assumptions used by the updated tests.
- [x] 4.5 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before adding case-local document manipulation code.
- [x] 4.6 Run E2E-035 and E2E-038 alone, repeated and in order-varied focused sequences; then run the serial full E2E suite without retries, skips, longer timeouts or fixed sleeps as a flake workaround.

## 5. Validation and handoff

- [x] 5.1 Run `npm install`, `npm test` and `npm run lint`; use `node utils/foundry-lifecycle.mjs Status` and start/restart Foundry as required before E2E.
- [x] 5.2 Update `e2e/README.md` and/or `docs/develop/e2e-testing.md` with canonical preconditions, ownership/teardown and interrupted-run recovery; record repeat/full-suite evidence and residual uncertainty.
- [x] 5.3 Review the scoped diff and commit only this change after all required E2E tests pass.
