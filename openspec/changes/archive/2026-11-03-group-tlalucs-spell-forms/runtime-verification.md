# Runtime Verification: group-tlalucs-spell-forms

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

Tlalucs source data and the cast dialog change. The source was packed via `PackAndRestart` before runtime validation.

| Case  | Requirement / task         | Player-visible behavior                                                                          |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| RV-01 | Exclusive spell forms, 3.1 | Miasmasphaero and Miasmafaxius appear in a collapsible group; selecting one deselects the other. |
| RV-02 | Effective profile, 3.1     | Miasmafaxius changes the target/cost/difficulty while retaining Pestgestank effects.             |

## Preconditions and baseline

Use the Tlalucs compendium source and a temporary owned copy on HatAlles. The wrapper preserves the test world's pre-existing changes. Consulted Foundry v14 Item and foundryvtt.wiki helper guidance.

## UI acceptance contract

The collapsible Zaubermodifikationen row sits above maneuvers. It reveals names, descriptions and effective profile, and permits one radio selection. Inspect the existing dark-theme dialog for clipping.

## Cases and evidence

- **RV-01 — pass:** E2E-037 opens the real cast dialog, asserts one group and radio controls, selects each Tlalucs form, then confirms exclusivity. Evidence: `e2e/cases/e2e-037-structured-spell-modifications/e2e-037-structured-spell-modifications.spec.ts` and `evidence/tlalucs-exclusive-forms.png`.
- **RV-02 — pass:** E2E-037 resolves Miasmafaxius against the packed compendium Item and checks target, difficulty, cost and inherited Pre-Effects. Unit tests reject programmatic dual selection.

## Teardown and final assessment

The test removes its temporary owned Item and clears its chat; the wrapper restores the identified pre-existing actor, Item, effect and setting changes with original IDs. The focused E2E case, complete Jest suite and lint passed. No unexpected browser diagnostic was reported by the case. Older owned copies require the normal update path to gain group metadata.
