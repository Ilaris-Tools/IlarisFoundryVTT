## 1. Evidence and API Audit

- [ ] 1.1 Verify against Foundry API docs (v14): `combatTurnChange` and existing Combat Hook signatures/order, `Actor`/`Item` embedded update and delete methods, `ActiveEffect` parent behavior, `Combat` history fields, and `foundry.documents.modifyBatch` limitations. Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and existing collection patterns before adding a utility.
- [ ] 1.2 Run `npm install` before build/test operations; check or start the isolated Foundry runtime with `node utils/foundry-lifecycle.mjs` and preserve the active test world's user changes.
- [ ] 1.3 Record a baseline on an isolated world for 1, 10, and 30 ordinary timed effects plus a mixed Actor/Item/condition fixture: document writes, Actor preparation, sheet renders, and transition-to-stable-counter timings on GM and player clients.
- [ ] 1.4 Compare current owner-start/end and round-wrap behavior with the applicable specs and E2E assertions; write an explicit phase truth table, including first turn, single combatant, self-cast, rewind, and rapid successive advances.

## 2. Unit Tests

- [ ] 2.1 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` first with failing requirement-derived cases for the transition truth table, duplicate/overlapping Hook delivery, failure/retry, one grouped ordinary update per parent, no persisted pending flags, and correct Actor- versus Item-owned effects.
- [ ] 2.2 Extend `scripts/effects/_spec/status-conditions.spec.js` first with a failing two-combatant scenario proving that another actor's transition does not reduce an owner-turn-end source; preserve manual and Nachbrennen source tests.
- [ ] 2.3 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` with final-phase DOT, Corpofesso, summoned Item/Token, sphere, weapon-enchantment, condition, and chat ordering cases; use real system modules and boundary spies instead of mocking system-internal APIs.

## 3. Implementation

- [ ] 3.1 Implement one authoritative, serialized, deduplicated forward-transition path in `scripts/effects/combat-turn-hooks.js`, using the verified post-update Combat event and only a proven fallback. Verify against Foundry API docs (v14) before replacing old Hooks.
- [ ] 3.2 Compute the due owner-phase plan before mutation, then group ordinary `ActiveEffect` updates/deletions by Actor or Item parent. Eliminate intermediate pending writes and do not tick ineligible effects. Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before adding data-copy utilities.
- [ ] 3.3 Scope timed condition-source reduction to its owner's phase and batch its surviving source-ledger update with other Actor-owned effects when safe. Preserve independent manual and automated sources.
- [ ] 3.4 Preserve ordered DOT/exertion/expiry, linked summon cleanup, sphere detonation, weapon enchantments, and chat.
- [ ] 3.5 Inventory and back up development/test-world Actor- and Item-owned effects with pending fields; verify a targeted one-time Document-API cleanup in an isolated world, then apply it after checking current world changes. Verify unchanged unrelated data. Do not edit LevelDB.
- [ ] 3.6 Remove `_pendingExpiry` and `_pendingDurationChange` from the timing schema after the replacement path and migration have been verified; confirm that new effects no longer persist those fields.

## 4. E2E Tests

- [ ] 4.1 Add `e2e/cases/e2e-063-owner-turn-advancement/e2e-063-owner-turn-advancement.spec.ts` with deterministic setup/teardown: GM and player, two combatants, many ordinary Actor effects, Item effect, timed and manual condition sources, start/end/round wrap, and visible final counters. Assert rule outcomes and grouped write counts without a wall-clock pass threshold.
- [ ] 4.2 Regression-run E2E-015, E2E-034, E2E-035, E2E-041, E2E-043, E2E-046, E2E-047, and E2E-049 where affected. For each failure, compare implementation, prior assertion, and OpenSpec rule before changing code or test; document any intentional expectation change and retain equivalent regression coverage. Do not skip, weaken, add retries, or add arbitrary waits.
- [ ] 4.3 Repeat the isolated 1/10/30-effect performance observations under the same conditions and record the before/after write, preparation, render, and timing data. If writes decrease but visible lag remains, identify the remaining measured cost before declaring the objective achieved.

## 5. Validation and Handoff

- [ ] 5.1 Run `npm test`, `npm run lint`, `git diff --check`, and the change-specific Foundry runtime checks using `node utils/foundry-lifecycle.mjs` for status/start/restart. No compendium `_source/` change is planned; if implementation introduces one, add and run `npm run pack-all` before E2E.
- [ ] 5.2 Review the complete diff and test changes for behavior-based justification, record runtime evidence and any remaining limitation, obtain an independent risk-based review where warranted, and commit only task-owned changes after required E2E passes.
