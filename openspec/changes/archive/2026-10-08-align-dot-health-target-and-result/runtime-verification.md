# Runtime Verification: align-dot-health-target-and-result

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `15da0e6d`

## Applicability

DOT ticks change Actor health and render chat during Encounter progression. The key/type contract and the existing Pandämonium and passive-Zone timing need verification in a running Foundry world.

## Traceability

| Case  | Requirement scenario / task                                                            | Player-visible behavior                                                                                                        |
| ----- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| RV-01 | Exhaustion DOT uses matching type; source message reports rolled damage; tasks 4.1–4.2 | Advancing the owner's turn changes exhaustion, leaves wounds unchanged, and shows the source with rolled typed damage in chat. |
| RV-02 | Existing Pandämonium Zone ownership; task 4.2                                          | Pandämonium still creates and removes its wound-targeted Region-owned DOT.                                                     |
| RV-03 | Passive-Zone timing regression; task 4.2                                               | The existing Zone remains active through its documented forward Encounter phases.                                              |

## Preconditions and baseline

- **World / user / scene:** Dedicated v14 E2E world, GM session, active scene, and a test Actor in an Encounter.
- **Actors, items, packs, and settings:** Use a test-owned exhaustion DOT with the configured `STUMPF` type. Existing Pandämonium source has `system.gesundheit.wunden`, `2W6`; no compendium source is changed. Capture the Actor's original wounds and exhaustion, effect IDs, Combat state, chat IDs, and damage type setting.
- **Baseline IDs/state to restore:** Record every test-created ActiveEffect and Combat/document ID. Restore Actor health, Combat progression or created Combat, chat, settings, and targets after each case.
- **Restart action:** `Status` confirmed readiness, then `Restart` refreshed the code. A second `Restart` refreshed the revised source-chat wording. No `_source/` data changed.
- **Foundry v14 API / wiki references consulted:** [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [combatTurn](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html), [combatRound](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html), [updateDocument](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), and [community wiki API guide](https://foundryvtt.wiki/en/development/api). The existing `resolveDamageType` helper provides the registry behavior; no additional Foundry utility is needed.

## UI acceptance contract

Not applicable to layout or control order. Existing Combat controls and chat presentation are the observable surfaces; only message wording changes.

## Cases

### RV-01 — Exhaustion DOT advances through the Encounter

- **Trace:** `Exhaustion DOT uses matching type`, `Source message reports rolled damage rather than health points`; tasks 4.1–4.2.
- **Status:** `pass`
- **Fixture/setup:** E2E-054 creates a finite DOT on `Testlauf-Npc` with key `system.gesundheit.erschoepfung` and the world-configured `STUMPF` type, plus a test-owned empty companion Actor and two tokens. It records baseline health, chat IDs, Combat state, and the threshold-derived expected exhaustion gain.
- **Visible player path:** Start the Encounter and advance twice with the visible Combat controls: the target takes its turn, then its eligible turn end is processed on forward progression.
- **Expected visible result:** The Actor's exhaustion rises while wounds remain unchanged; chat identifies the effect, rolled value, and `STUMPF` type without claiming the value is a count of applied exhaustion points.
- **Visual assertion:** Existing next-turn control and resulting chat card are visible. No layout or theme change is in scope.
- **State corroboration:** Wounds remained 0, exhaustion rose by the WS-derived amount, and finite remaining duration changed 2 → 1. The source card contained the effect name, roll, and configured type label.
- **`page.evaluate` use:** Fixture creation, baseline/state inspection, and cleanup only; the central turn advance uses visible UI.
- **Console/page errors:** None in the passing run. The first draft's numeric effect `mode` and pre-existing `HatAlles` Item warnings were removed from the fixture instead of exempted; subsequent runs had no unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-054-dot-exhaustion/e2e-054-dot-exhaustion.spec.ts`; final focused Playwright run 1/1 passed in 35.7 seconds.
- **Cleanup:** The test's `afterEach` removed exact Combat, token, companion Actor, effect, and chat IDs, restored the target Actor snapshot and previous Combat/pause state, and passed `assertE2EBaseline`.
- **Result / unverified boundary:** Passed for one finite canonical exhaustion DOT. Saved plural and infinite variants are covered by unit tests.

### RV-02 — Pandämonium wound DOT ownership regression

- **Trace:** Existing Pandämonium wound DOT behavior; task 4.2.
- **Status:** `pass`
- **Fixture/setup:** Use the existing E2E-041 Pandämonium fixture.
- **Visible player path:** Run the existing zone casting and removal sequence.
- **Expected visible result:** Its wound-targeted DOT is applied to and removed from the correct Region occupant.
- **Visual assertion:** Existing spell/zone and chat controls remain visible; no new layout contract.
- **State corroboration:** Existing E2E-041 assertions for Region ownership, wound key, type, and cleanup. This case does not exercise a damage tick; focused unit tests cover its wound tick path.
- **`page.evaluate` use:** As constrained by the existing fixture; no new central-action shortcut.
- **Console/page errors:** None reported by E2E-041.
- **Evidence:** E2E-041 passed in the three-case regression run; it asserted a Region-owned wound DOT with the existing Pandämonium type and source value.
- **Cleanup:** Existing fixture teardown and baseline check passed.
- **Result / unverified boundary:** Passed for ownership/materialization and removal. E2E-041 does not advance a wound damage tick; unit tests cover that shared damage path.

### RV-03 — Zone Encounter timing regression

- **Trace:** Shared Zone Encounter timing and passive-Zone dispatch; task 4.2.
- **Status:** `pass`
- **Fixture/setup:** Use the existing E2E-038 Combat Tracker turn-start/round-start Zone case. E2E-041 separately verifies passive-Zone DOT ownership; unit tests verify the exact infinite passive-Zone DOT tick.
- **Visible player path:** Advance the Encounter through the visible next-turn control.
- **Expected visible result:** The existing Zone triggers on forward Encounter progression and retains its Region lifetime as documented by the regression case.
- **Visual assertion:** Existing Combat control and result card remain visible; no new layout contract.
- **State corroboration:** Existing timing and Region assertions. The exact infinite DOT tick count is covered by the new unit tests; this E2E guards the shared Zone dispatch path.
- **`page.evaluate` use:** As constrained by the existing fixture; no new central-action shortcut.
- **Console/page errors:** None reported by the passing Combat Tracker case.
- **Evidence:** The E2E-038 `places and casts opt-in turn-start and round-start Zone triggers through Combat Tracker controls` case passed in the three-case regression run. The new unit cases assert the infinite passive-Zone DOT tick count and unchanged lifetime.
- **Cleanup:** Existing fixture teardown and baseline check passed.
- **Result / unverified boundary:** Shared Combat Tracker dispatch passed. There is no existing E2E that advances a Pandämonium infinite DOT through a damaging turn; its materialization is covered by RV-02 and its ticking by unit tests.

## Separate legacy Zone finding

An additional E2E-038 leave/re-entry case for `Dunkelheit` failed in the three-case run and on isolated reruns. Its target token was outside both Regions and its passive effects were removed, but both Region membership arrays retained the token ID. One earlier teardown also reported a missing embedded Scene ID. `Dunkelheit` has an empty Pre-Effect `changes` array and no DOT, so this failure does not execute the changed DOT validation path. Temporary diagnostic edits to that test were reverted; its membership and cleanup behavior needs a separate investigation.

## Teardown record

- **Created IDs removed:** E2E-054 deleted its exact test-created Combat, token, companion Actor, effect, and chat IDs. E2E-041 and the Combat Tracker timing case passed their own teardown. The unrelated `Dunkelheit` case reported a cleanup error in the first run; its later isolated failures did not report one.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-054 restored its Actor snapshot, Combat view/active state, pause state, and chat, then passed the published baseline assertion. The two required regression cases passed their baselines.
- **Termination/failure cleanup verified:** E2E-054 passed normal teardown. The separate `Dunkelheit` membership test remains failing and should be triaged under its own change.

## Manual confirmation

None requested or received.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03. New E2E 1/1; required Zone and Pandämonium regressions 2/2; full unit suite 80/80 suites and 1066/1066 tests.
- **Failed / blocked / not-run cases:** None within this DOT change. The separate `Dunkelheit` leave/re-entry test remains failing.
- **Unexpected console diagnostics and disposition:** None in the passing DOT and required regression cases. The additional `Dunkelheit` case exposed stale membership and one cleanup diagnostic; it does not contain a DOT change and warrants separate work.
- **Runtime validation conclusion:** The typed exhaustion DOT works in a real Encounter, Pandämonium still materializes its wound DOT, and shared Zone Combat timing passes. No DOT-change runtime blocker remains.
