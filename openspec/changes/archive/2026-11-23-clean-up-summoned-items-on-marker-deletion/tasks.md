## 1. Audit and verification

- [x] 1.1 Audit the effect-tab trash action, summon marker and Item provenance, expiry, charged weapon and concentration paths including multi-client authority and veto behavior.
- [x] 1.2 Verify against Foundry API docs (v14) for Actor, Item, ActiveEffect and applicable document operations; verify exact Hook signatures if introducing any, and check foundryvtt.wiki for relevant foundry.utils.\* helpers.

## 2. Unit Tests

- [x] 2.1 Add `scripts/actors/_spec/actor-sheet-summon-deletion.spec.js` cases for the effect-tab action, normal effects, two summons, missing Item, mismatch, veto, ownership and retry; first establish the pre-fix failure.
- [x] 2.2 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` and summon lifecycle tests for exact provenance, repeated and overlapping expiry/manual endings, missing clone and no deletion of unrelated documents.
- [x] 2.3 Preserve and run `scripts/effects/pre-effects/_spec/armed-combat-effects.spec.js` and `scripts/effects/_spec/concentration-lifecycle.spec.js`; add focused regression cases if the shared lifecycle changes their path.

## 3. Implementation

- [x] 3.1 Reuse or extract a summon-specific linked Item cleanup operation from the existing expiry lifecycle; validate Actor ownership, Item ID, summoned flag, application ID and source provenance before deleting.
- [x] 3.2 Route only the Actor sheet's summon marker deletion through that operation; preserve marker on Item deletion failure, handle missing Item, mismatches and retry, and communicate failure in German.
- [x] 3.3 Verify idempotence and permissions for GM, player, simultaneous clients and overlapping existing expiry/charge/concentration paths; preserve manually deleted Item behavior.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-034-summoned-items/` with visible GM and player effect-tab trash actions on two independent summons and a missing-Item case; assert exact resulting Items and markers, screenshots, diagnostics and isolated cleanup.
- [x] 4.2 Run existing E2E-034 expiry, Wurfstern and shared-main-hand cases without weakening assertions; exercise permission or veto failure and concurrent clients where supported.

## 5. Final validation

- [x] 5.1 Use the Foundry runtime verification workflow with a dedicated isolated baseline world and record scenario results; run `npm install`, focused unit tests, `npm test`, `npm run lint`, and applicable E2E tests.
- [x] 5.2 Review the final spec and diff, including every test change, and document manual boundaries and any remaining risks.
