# Runtime verification for require-target-for-ballistic-spell-effects

- **Scope** Runtime-relevant
- **World** `ilaris-e2e-world-v14363-r1` on port 30154 in the isolated Foundry v14 copy
- **Status** Passed

## UI acceptance

Supernatural cast dialog and effect recipient. Missing-target guidance belongs next to the target controls. Self casts and Zone casts continue to use their existing surfaces.

## Cases

| Coverage                                | Expected result                                                                                                                                            | Status |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| E2E-042 ballistic cast without a target | The target warning appears beside the target controls. Clicking the cast action spends no energy and causes no roll, wound or effect.                      | Pass   |
| E2E-042 manual targeting                | A ballistic cast posts its roll and spends energy without applying the damage to the caster.                                                               | Pass   |
| E2E-042 non-ballistic single target     | Empty selection blocks the cast. The visible Selbst row explicitly selects the caster. Selecting another actor preserves the configured resistance prompt. | Pass   |
| E2E-042 self spell                      | Both an empty selection and an unrelated selected token produce a new effect on the caster. The foreign token receives no effect.                          | Pass   |
| Existing E2E-042 defense and Zone cases | Ignifaxius after defense or decline, Gezielter Strahl, Aeolitus Basis and Langer Atem follow their established resolution paths.                           | Pass   |

World settings and fixture documents are scoped to the isolated world. The tests restore their baseline through the shared fixtures and their own teardown.

The blocking warning was inspected in `missing-target.png` under `.tmp/pre-effect-follow-ups-target-final/`. The E2E cases use the actual spell dialog and target selector. The temporary source Items and their effects are cleaned up by fixture identity. The unit suite also covers stale targets before and after the roll, an explicitly selected caster, effective form changes and preservation of owner-local operations in manual mode.

The initial E2E-042 suite passed eight of eleven cases. The manual case needed the chat panel open and a positive AsP fixture to observe the debit. The explicitly selected caster case passed its gameplay assertions but initially left a temporary ActiveEffect, which prevented the next case from starting. The leaked effect was removed by verified document identity in the isolated world. The final reruns passed the four target cases across `.tmp/pre-effect-follow-ups-target-final/` and `.tmp/pre-effect-follow-ups-manual-final/`.
