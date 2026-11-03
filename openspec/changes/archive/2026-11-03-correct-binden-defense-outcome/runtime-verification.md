# Runtime Verification: correct-binden-defense-outcome

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** `working tree`

## Applicability

The successful-defense dispatch and rendered defense dialog affect Foundry combat behavior. The cross-owner path was exercised in the isolated Foundry baseline world.

## Traceability

| Case  | Requirement scenario / task                                                | Player-visible behavior                                                                                                  |
| ----- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| RV-01 | Binden separates current defense cost from opponent penalty; tasks 4.1–4.2 | A defender selects Binden, sees the immediate `VT -X` cost, and on a win applies one continuing penalty to the attacker. |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`; GM and `e2e-player`.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, melee weapons, Binden maneuver, target selection enabled for the test.
- **Baseline IDs/state to restore:** actor snapshots and effect IDs are captured in E2E-035; setting, dice source, chat, created effect, and player session are restored by teardown.
- **Restart action:** `Restart`, after code/template changes; parent coordinates the shared server.
- **Foundry v14 API / wiki references consulted:** Actor, ActiveEffect, and Combat documentation at `https://foundryvtt.com/api/v14/`; community helper guidance at `https://foundryvtt.wiki/en/development/api`.

## UI acceptance contract

- **Affected surface(s):** melee defense dialog and its resolution/chat outcome.
- **Required order / placement:** Binden remains in the maneuver section; defense summary remains visible before the defense roll.
- **Must remain visible / unchanged:** Binden’s `VT -X` applies to the current defense; attacker identity and defense outcome remain visible.
- **Shared vs. concrete ownership:** The shared maneuver dispatcher applies the effect; the defense dialog owns the player action.
- **Theme scope:** `not applicable`; no theme-sensitive styling changed.
- **Visual reference:** E2E-035 screenshot/artifact from the coordinated runtime run.

## Cases

### RV-01 — Successful Binden defense

- **Trace:** Binden separates current defense cost from opponent penalty; tasks 4.1–4.2.
- **Status:** `passed`
- **Fixture/setup:** E2E-035 uses a real attacker, defender, Binden defense dialog, and deterministic dice.
- **Visible player path:** attacker opens a melee attack and selects the defender; defender opens the real defense prompt, enters Binden X=2, verifies `Binden: -2`, and rolls a winning defense.
- **Expected visible result:** the attack is successfully defended; Binden’s current check shows the -2 cost.
- **Visual assertion:** The real defense dialog and resulting modifier ledger were checked in E2E-035.
- **State corroboration:** exactly one new -2 VT effect on the attacker, source is defender; no new Binden effect on defender; effect expires during the attacker’s initiative phase.
- **`page.evaluate` use:** fixture inspection, deterministic dice setup, and expiry/state inspection only; the attack and defense actions use visible controls.
- **Console/page errors:** None in the passing browser case.
- **Evidence:** `e2e/cases/e2e-035-maneuver-pre-effects/e2e-035-maneuver-pre-effects.spec.ts`.
- **Cleanup:** remove only the created effect; restore both actor snapshots, dice sources, target selection, chat, and player session.
- **Result / unverified boundary:** E2E-035 passed for a cross-owner winning defense: Binden charged the defender's current VT and applied exactly one persistent penalty to the attacker. Unit tests also reject mismatched, unauthorized, replayed, and concurrent forged defense messages.

## Teardown record

- **Created IDs removed:** E2E-035 removed the exact temporary effect and combat messages it created.
- **Settings, targets, documents, chat, map objects, and effects restored:** Actor snapshots, dice source, target selection, and player session were restored by teardown.
- **Termination/failure cleanup verified:** E2E-035 passed in the broad run; the independent final reviewer returned PASS after the authorization and replay fixes.

## Final assessment

- **Passed cases:** RV-01.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** No unexpected product diagnostics in the passing case.
- **Runtime validation conclusion:** Correct defender cost, attacker effect ownership, cross-owner authorization, and replay resistance are verified.
