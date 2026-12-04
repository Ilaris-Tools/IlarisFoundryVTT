# Runtime Verification: apply-maneuver-effects-after-hit

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

This change affects the attack-defense comparison and on-hit maneuver effects.

| Case  | Requirement / task      | Player-visible behavior                                                        |
| ----- | ----------------------- | ------------------------------------------------------------------------------ |
| RV-01 | Confirmed hit, 3.1      | Failed defense creates a Niederwerfen resistance prompt with the attack total. |
| RV-02 | Resistance failure, 3.1 | A failed resistance produces Liegend on the defender.                          |
| RV-03 | Successful defense, 3.1 | No on-hit resistance prompt is created.                                        |

## Preconditions and baseline

Use HatAlles, Testlauf-Npc and the packed Niederwerfen maneuver. The wrapper preserves the identified pre-existing Item/Active Effect changes, wounds and setting, restoring their exact IDs and values. Foundry was restarted and checked with `Status`. Consulted Foundry v14 Actor and ActiveEffect and foundryvtt.wiki helper guidance.

## UI acceptance contract

No new layout is introduced. The existing chat resistance prompt appears once after a failed defense. Its failed result is visible as Liegend on the defender. No on-hit prompt appears after successful defense. Check the dark-theme chat/dialog and effect row for clipping.

## Cases and evidence

- **RV-01 — pass:** E2E-035 opens a melee weapon attack on HatAlles, selects Niederwerfen and Testlauf-Held, then submits the visible attack and defense controls. It checks the rendered chat resistance prompt after the defense fails. `page.evaluate` only prepares the temporary advantage, sets deterministic dice and inspects documents. Evidence: `e2e/cases/e2e-035-maneuver-pre-effects/e2e-035-maneuver-pre-effects.spec.ts`.
- **RV-02 — pass:** The player clicks the visible resistance prompt and roll control; a failed roll creates `Position4` Liegend on the defender. Evidence: the same spec and `evidence/niederwerfen-resistance.png`.
- **RV-03 — pass:** A separate visible attack and successful defense create no on-hit resistance prompt. The unit truth table also covers ordinary, critical and fumble outcomes.

## Teardown and final assessment

The test records and deletes its generated advantage, chat and effect IDs and restores both actor snapshots, dice sources and target-selection setting. The wrapper restores the identified pre-existing actor, Item, effect and setting changes. The visible E2E-035 path passed; the complete Jest suite and lint passed. No unexpected browser diagnostic was reported by the case. Dice are seeded to make both combat outcomes deterministic.
