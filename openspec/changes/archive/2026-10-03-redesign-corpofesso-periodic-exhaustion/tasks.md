## 1. Rule and API gate

- [x] 1.1 Verify against Foundry API docs (v14) `Combat.started`, `Combat.turns`, `Combatant.actor`, `Actor.update`, `ActiveEffect.update`, and the exact `combatTurn`, `combatRound`, and `updateCombat` signatures and ordering. Check the existing owner-turn and final-turn behavior in the system.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and use existing document/collection methods before adding state logic.
- [x] 1.3 Run `npm install` before any build or test operation.

## 2. Unit Tests

- [x] 2.1 Update `scripts/effects/_spec/physical-exertion-effects.spec.js` to assert one phase without a roll, no extra progress from several rolls, independent effects, target-DH\* maturity, direct Erschöpfung, invalid interval, and disabled/suppressed effect behavior. Preserve the existing materializer snapshot coverage in `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js`.
- [x] 2.2 Update `scripts/effects/_spec/combat-turn-hooks.spec.js` to assert started/unstarted Encounter, participating/nonparticipating Actor, one count per forward owner phase, last-combatant round wrap, rewind, final-turn expiry, and unchanged finite/infinite typed DOT behavior.

## 3. Encounter-phase implementation

- [x] 3.1 Replace Corpofesso's roll-completion listener in `scripts/effects/physical-exertion-effects.js` with a settlement function using the existing effect-owned interval/progress and direct Erschöpfung. Remove only its obsolete `Ilaris.postSkillRoll`/`Ilaris.postAngriff`/`Ilaris.completedActivity` subscription; leave other subscribers intact. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.2 Call that settlement once for each beginning owner phase from the GM-authoritative `updateCombat` path in `scripts/effects/combat-turn-hooks.js`, before deferred natural effect expiry. Preserve round-wrap, rewind, and ordinary DOT processing. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.3 Guard the delayed skill-dialog preview after its dialog closes, as exposed by E2E-047's repeated physical rolls; preserve the visible roll path.

## 4. E2E Tests

- [x] 4.1 Rewrite `e2e/cases/e2e-047-corpofesso-exhaustion/e2e-047-corpofesso-exhaustion.spec.ts` to apply the spell, start a controlled Encounter, advance DH\* owner phases without rolls, verify direct +1 Erschöpfung, prove several rolls do not add progress, and check the unstarted/nonparticipant cases with deterministic cleanup.
- [x] 4.2 Identify and regression-run existing finite DOT and passive-Zone E2E cases; preserve their typed-damage behavior. (No dedicated finite typed-DOT E2E exists; see `runtime-verification.md` for the four nearest runtime cases and unit coverage.)
- [x] 4.3 Before E2E run `node utils/foundry-lifecycle.mjs Status`, then `Restart` for the code-only change, starting Foundry if unavailable. Run the targeted E2E set without fixed sleeps or retries.

## 5. Guidance, validation, and handoff

- [x] 5.1 Update `docs/faq.md` with the Encounter requirement outside combat, the rule that every participant owner phase counts even without action, and the instruction to expire/reapply Corpofesso effects active during deployment. Update the development coverage note in `docs/develop/pre-effect-coverage-gaps.md` when the fix is implemented.
- [x] 5.2 Run `npm test` and `npm run lint`; diagnose failures against the delta requirement instead of weakening existing tests.
- [x] 5.3 Review code, tests, docs, and spec diffs. After required E2E tests pass, commit only this change's artifacts and implementation with an accurate message; leave unrelated user changes untouched.
