## 1. Investigation and implementation

- [x] 1.1 Review relevant current specifications and existing helpers; reproduce the report and record the actual initial state and result.
- [x] 1.2 Verify applicable Foundry v14 APIs and Hooks in official documentation and check the community wiki for helpers.
- [x] 1.3 Reproduce wall preview edit, placement and finalization in GM and player paths. Address confirmed cause; implement touch placement and range-increase maneuver while preserving explicit preview invalidation rules.
- [x] 1.4 If compendium `_source/` data changes, run `npm run pack-all` and restart through the Foundry lifecycle helper before runtime tests. No compendium source changes were needed.

## 2. Unit Tests

- [x] 2.1 Add requirement-derived regression cases in or near `scripts/combat/zones/_spec/zone-region-adapter.spec.js`, confirming the actual repository test location first; preserve existing assertions.

## 3. E2E Tests

- [x] 3.1 Exercise the proposal's scenarios through visible Foundry interactions in an isolated world, starting with `e2e/cases/e2e-048-wall-of-flames-zone and e2e/cases/e2e-047-zone-target-filters`; include GM and player clients when relevant and clean up fixtures.
- [x] 3.2 Record runtime verification and screenshots for any changed UI, including errors, visible results and any remaining gaps.

## 4. Validation

- [x] 4.1 Run `npm install`, appropriate focused tests, `npm test` and `npm run lint`; investigate failures rather than weaken tests.
- [x] 4.2 Review the final diff against all scenarios, related existing specifications, and user-reported behavior.
