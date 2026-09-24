# Runtime Verification — Corpofesso exhaustion

## Environment

- World: `ilaris-e2e-world-v14363-r1`
- Foundry: local v14 test world on port `30000`
- Preparation: `PackAndRestart` after source-pack changes; `Restart` after the
  category compatibility adjustment.

## Checks

| ID    | Scenario                                                                    | Expected observable result                                                               | Result                                                                                                                                   |
| ----- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Cast Corpofesso on one selected target after the ordinary target-MR gate    | A timed target ActiveEffect has an effect-owned `{ interval: DH*, progress: 0 }` payload | PASS — source data preserves `{ enabled: true }` MR; materialization test and E2E post-MR path confirm the target effect with interval 2 |
| RV-02 | Roll Athletik without the movement situation, then roll a nonphysical skill | Neither completed roll advances the Corpofesso progress                                  | PASS — browser test uses both controls                                                                                                   |
| RV-03 | Roll Athletik with `Körperliche Anstrengung (z. B. Laufen)` selected        | Exactly one progress step is persisted                                                   | PASS — browser test observes progress 0 → 1                                                                                              |
| RV-04 | Emit the normal combat-completion path at a DH\* boundary                   | One Erschöpfung is applied and that effect resets to progress 0                          | PASS — browser test observes one exhaustion and progress reset                                                                           |
| RV-05 | Two active Corpofesso effects at different progress/intervals               | Only the mature effect applies exhaustion; the other retains independent progress        | PASS — browser test observes `[0, 2]` after one combat event                                                                             |
| RV-06 | Existing actor with an embedded pre-category Athletik Item                  | The player can still select the physical-exertion situation and the roll qualifies       | PASS — browser test exposed this real baseline case; compatibility map covers it                                                         |

## Evidence

- Focused E2E: `npm run test:e2e -- e2e/cases/e2e-047-corpofesso-exhaustion/e2e-047-corpofesso-exhaustion.spec.ts`
- Focused unit suites cover source data, pre-effect materialization, completed
  activity normalization, counter boundaries, deletion/no-effect behavior, and
  existing embedded Athletik documents.

## Notes

The Corpofesso E2E clone deliberately removes only its MR configuration after
the source spell is copied. This keeps the interactive test deterministic after
the normal MR-gated source path; target-MR routing and failed-cast noncreation
remain covered by the dedicated MR regression suite and source/materialization
tests.

The official Foundry v14 `ActiveEffect` and `Actor` API confirms incremental
document updates and actor-owned embedded effects. The community wiki search
did not identify a v14-specific ActiveEffect helper that improves on those
documented APIs, so this change uses the standard `effect.update` and
`actor.update` calls.
