## 1. Preparation

- [x] 1.1 Verify the Foundry v14 Roll, ChatMessage, Actor and template APIs and the existing Ilaris hook signatures and listeners; check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Trace cost calculation, resource update, failure behavior, manual accounting, cast provenance and downstream spell messages; record the intended behavior before changing code.

## 2. Unit Tests

- [x] 2.1 Update `scripts/combat/_spec/uebernatuerlich_roll.spec.js` for one rolled card, correct costs and resource updates, existing hook/cast identity, difficulty-free and failure cases; preserve remaining regression assertions.
- [x] 2.2 Cover reusable roll/template behavior in `scripts/dice/_spec/wuerfel_misc.spec.js` as needed, including unchanged non-spell callers and roll-mode propagation.
- [x] 2.3 Cover manual accounting, modified/failed cost calculations and resource/message failures using relevant existing combat tests and boundary mocks.

## 3. Implementation

- [x] 3.1 Refactor energy calculation/application to provide the actual cost to the rolled chat rendering without duplicate resource changes; preserve manual accounting and warnings.
- [x] 3.2 Render a single Roll card with name, outcome, cost and existing roll details, preserving roll modes, `spellCast` flags, primary message ID and existing hooks.
- [x] 3.3 Preserve ballistic, zone, concentration and pre-effect behavior without blocking on Dice So Nice; inspect and document any remaining early-visible outcomes.

## 4. E2E Tests

- [x] 4.1 Add isolated UI E2E coverage for success/failure, one card, actual resource cost, manual accounting and module absent/inactive; exercise public and restricted rolls with GM and player clients.
- [x] 4.2 Run a real isolated Dice So Nice integration case for deferred and immediate chat preferences, confirming the combined card's visible timing and exact cleanup without making the module a system dependency.
- [x] 4.3 Update `e2e/cases/e2e-009-uebernatuerlich-dialog/e2e-009-uebernatuerlich-dialog.spec.ts` only for intentional message merging while retaining equivalent assertions for all calculations, effects and messages that remain required.
- [x] 4.4 Regression-run relevant ballistic, GM spell request and zone cases, and inspect downstream messages and visual state for possible early spoilers; record actual evidence and limitations.
- [x] 4.5 Run `npm test` and `npm run lint`, and complete the Foundry runtime-verification record for the isolated world and supported Dice So Nice version.
