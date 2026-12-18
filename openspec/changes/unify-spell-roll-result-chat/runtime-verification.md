# Runtime Verification: unified spell roll result chat

**Scope:** runtime-relevant. **Status:** pass.

## Environment

Isolated copy of `ilaris-e2e-world-v14363-r1`, port 30158, Foundry 14.363. Dice So Nice 6.4.6 was installed only in the isolated runtime, not the user's worlds. The earlier exploration established that the old separate success card rendered before the animation ended.

## UI contract and cases

The rolled chat card shows spell name, outcome and actual cost in its flavor followed by the Foundry roll, in one message; it retains cast evidence, mode and dice. Manual accounting without a roll remains immediate. Dice So Nice remains optional and its own display preference governs the card. Mechanics are not delayed for an animation.

| Case                                                                                         | Status | Evidence                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public successful and failed casts, cost variants and manual accounting without Dice So Nice | pass   | Existing `e2e-009` eight cases passed in `.tmp/e2e-unify-spell-roll`.                                                                                                                                                           |
| GM-only card seen by GM but not player                                                       | pass   | `e2e-063` passed public, GM, blind and self modes with two clients in `.tmp/e2e-unify-private-all`.                                                                                                                             |
| Actual Dice So Nice deferred and immediate display                                           | pass   | Isolated 6.4.6 run passed both modes in `.tmp/e2e-dsn-unified`; no Dice So Nice system dependency.                                                                                                                              |
| Ballistic, instant damage and zone regressions                                               | pass   | 28 tests passed in `.tmp/e2e-unify-regressions`.                                                                                                                                                                                |
| Follow-up spoilers                                                                           | noted  | Ballistic defense prompts and other automation are dispatched immediately by the existing `Ilaris.postAngriff` / effect paths and may reveal outcome while the originating roll animates; this change does not delay mechanics. |

## Automated tests and cleanup

The full Jest run passed 120 suites / 1598 tests before the final message-ID guard; the affected dialog suite passed again after that guard. The two-client and module tests use the isolated world and restore their owned actor and chat state. No user world was mutated. `npm run lint` passed with temporary and coverage directories excluded.
