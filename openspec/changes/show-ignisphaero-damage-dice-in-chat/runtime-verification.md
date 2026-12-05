# Runtime verification for show-ignisphaero-damage-dice-in-chat

- **Scope** Runtime-relevant
- **World** `ilaris-e2e-world-v14363-r1` on port 30153 in the isolated Foundry v14 copy
- **Status** Passed for the changed flow

## UI acceptance

Spell-sphere damage in Foundry chat. Place the sphere name and retained dice above the existing damage result. The existing message and its visibility are the reference.

## Cases

| Coverage                  | Expected result                                                                                                                                                                                                                        | Status |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| E2E-051 sphere detonation | Centre and edge show the exact retained counts and the applied TP. The edge receives positive damage below WS\*, while the outside token receives no damage message. Concentration loss and duration expiry use the same presentation. | Pass   |

World settings and fixture documents are scoped to the isolated world. The tests restore their baseline through the shared fixtures and their own teardown.

The visible owner action, concentration interruption and duration expiry ran in the existing E2E-051 detonation case after a lifecycle restart. The screenshot `test-results/e2e-051-ignisphaero-chat.png` shows the actual edge result with one of four dice, 1 TP and no wound. The dice detail precedes the outcome and has no separate message. Unit tests also cover the LeP setting with positive raw damage below WS\*.

In the earlier full directory run, six concentration configuration regressions reported the fixture warning `Waffeneigenschaft "Test" not found - skipping`. The unowned-target test still expected the old `keine Willenskraft` wording. The existing concentration assertions were left in place. The six cases in the detonation and visible-melee spec passed in that run, and the changed detonation case passed again with the exact chat assertions.
