## 1. Evidence and API

- [x] 1.1 Verify against Foundry API docs (v14): sheet context/parts, Actor and ActiveEffect embedded updates, TokenDocument center, and `combatTurnChange(combat, prior, current)`.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and reuse existing document/collection helpers.
- [x] 1.3 Compare source and owned `(Tiergeist)` Falkenauge and Ignisphaero data; reproduce the reported ranged attack failure and verify concentration behavior without mutating the user's current test world.

## 2. Unit Tests

- [x] 2.1 Update `tests` physical-exertion/combat-turn hook specifications to assert no start tick, exactly one end tick, live interval, rewind and final-phase expiry ordering.
- [x] 2.2 Add focused tests for any new armed-effect or sphere presentation projection helper, derived from observable sheet requirements.

## 3. Implementation

- [x] 3.1 Add discoverable disclosure affordance and focus style to the shared Pre-Effect item sheet.
- [x] 3.2 Show resolved armed state and charges on ActiveEffectConfig; correct the `(Tiergeist)` ranged path if reproduction establishes a defect.
- [x] 3.3 Add compact sphere sheet presentation with Token-centered position, effective radius, damage summary, and Detonieren tooltip/disabled explanation.
- [x] 3.4 Move physical-exertion phase settlement to the outgoing turn end before natural effect expiry while preserving transition batching and idempotence.
- [x] 3.5 Compendium `_source/` correction was evaluated and was not needed; the checked Ignisphaero concentration flag is already present, so no packing was required.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-033-armed-combat-effects/e2e-033-armed-combat-effects.spec.ts` with a visible `(Tiergeist)` ranged attack and charge/bonus assertions; rerun ordinary Falkenauge coverage and verify settlement when the defender lacks attacker ownership. Do not repair an owned spell from the compendium inside the test.
- [x] 4.2 Extend `e2e/cases/e2e-051-ignisphaero-sphere/` with compact sheet/tooltip inspection and rerun concentration interruption.
- [x] 4.3 Update and run the E2E-047/E2E-052 Corpofesso phase cases for the explicitly changed end-of-turn rule; retain all unrelated assertions.
- [x] 4.4 Record runtime cases, real UI screenshots, world baseline/cleanup, console errors, and outcomes in `runtime-verification.md`.

## 5. Validation and Handoff

- [x] 5.1 Run `npm install`, `npm test`, `npm run lint`, and change-specific E2E in the isolated Foundry world after lifecycle `Status` and refreshing the isolated system copy; no compendium source data changed.
- [x] 5.2 Review the diff for unrelated edits and test integrity; obtain an independent review decision of PASS, PASS_WITH_NOTES, or BLOCK.
- [x] 5.3 Commit only this task's files after all required E2E cases pass and provide the implementation/validation handoff.
