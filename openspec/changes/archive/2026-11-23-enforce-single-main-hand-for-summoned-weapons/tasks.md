## 1. Hand-selection audit

- [x] 1.1 Compare current Actor-sheet selection, prepared weapon data, two-handed/off-hand behavior, summon lifecycle and the modified main-spec requirement.
- [x] 1.2 Verify Foundry v14 Actor, Item and ActiveEffect embedded-document APIs and community wiki helpers; identify existing shared hand-selection utilities.

## 2. Unit Tests

- [x] 2.1 First add behavioral regression cases to `scripts/effects/pre-effects/_spec/summoned-items.spec.js` and relevant Actor weapon tests for both weapon orders, same-type recasts, off-hand rules, failure rollback, overlapping requests and independent expiry; establish the pre-fix failures without weakening existing assertions.

## 3. Implementation

- [x] 3.1 Reuse or extend existing Actor hand-selection behavior to ensure one main weapon across both types after a successful weapon summon; leave ordinary Item summons unchanged.
- [x] 3.2 Preserve independent summon/marker/charge lifecycles and implement safe failure handling and concurrency; retain existing off-hand and two-handed semantics.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-034-summoned-items/e2e-034-summoned-items.spec.ts` or add a focused case covering both melee/ranged summon orders, visible hand icons, retained copies and independent expiry/charges.
- [x] 4.2 Use isolated fixtures and restore exact prior hand flags or a test-owned Actor; record runtime results and screenshots, including console diagnostics.

## 5. Final validation

- [x] 5.1 Run `npm install`, focused tests, `npm test` and `npm run lint`; investigate failures against the intended behavior and audit the final diff.
