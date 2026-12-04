# Runtime Verification: redesign-corpofesso-periodic-exhaustion

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** implementation worktree before handoff commit, tested on 3 October 2026

## Applicability

Corpofesso changes observable Active Effect and Actor health state during Foundry Encounter progression. E2E-047 must exercise the real spell path and combat controls.

## Traceability

| Case  | Requirement scenario / task                                | Player-visible behavior                                                                                                |
| ----- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| RV-01 | No-roll phase; DH\* interval; final active phase; task 4.1 | Corpofesso is applied through the spell dialog; Encounter turns add Erschöpfung and the final turn expires the effect. |
| RV-02 | Rolls do not add phases; task 4.1                          | Skill or combat rolls during one phase do not accelerate the effect.                                                   |
| RV-03 | Encounter must be running and contain target; task 4.1     | An unstarted Encounter or missing target Combatant does not advance exhaustion.                                        |
| RV-04 | Ordinary effects keep behavior; task 4.2                   | Existing finite DOT and passive-Zone cases retain their outcomes.                                                      |

## Preconditions and baseline

- **World / user / scene:** canonical `ilaris-e2e-world-v14363-r1`, GM session and active scene with Combat Tracker.
- **Actors, items, packs, and settings:** `HatAlles` caster, `Testlauf-Held` target, Corpofesso in `Ilaris.zauberspruche-und-rituale`; assert canonical baseline before snapshots.
- **Baseline IDs/state to restore:** caster and target Actor snapshots, target Active Effect IDs, test `combatId`, `tokenIds`, temporary Item ID through the caster snapshot, target-selection setting, dice source, prior active Combats, paused state, and chat state.
- **Restart action:** `Status` followed by `Restart`, because this is a code-only change.
- **Foundry v14 API / wiki references consulted:** Combat, Combatant, Actor, ActiveEffect, `combatTurn`, `combatRound`, `updateDocument`, and the community API helper guide linked in the design.

## UI acceptance contract

Not applicable: no rendered UI surface changes. Existing spell and Combat Tracker controls are used for verification.

## Cases

### RV-01 — No-roll phases reach DH\*

- **Trace:** no-roll phase and DH\* interval scenarios; task 4.1.
- **Status:** pass
- **Fixture/setup:** apply a temporary Corpofesso copy to the target, snapshot target health/effects, and create a test-owned Encounter.
- **Visible player path:** cast through the Actor sheet and spell dialog, start the Encounter in Combat Tracker, and advance turns with its next-turn control without rolling.
- **Expected visible result:** target receives exactly one Erschöpfung after DH\* eligible owner phases; a later final eligible phase can award another point before the effect expires.
- **Visual assertion:** not applicable; no UI design changed.
- **State corroboration:** applied effect interval 2, progress 0→1→0, Actor Erschöpfung +1 at the second owner phase; an edge fixture with remaining duration 1 and progress 1 awards one more point and then deletes the effect.
- **`page.evaluate` use:** fixture setup, state inspection, and cleanup only.
- **Console/page errors:** collect and investigate unexpected diagnostics.
- **Evidence:** E2E-047, `counts Encounter phases without rolls and ignores extra physical rolls`; both Corpofesso cases passed after the final restart.
- **Cleanup:** delete only recorded test Combat and temporary effect/item IDs; restore snapshots, settings, dice source, and chat.
- **Result / unverified boundary:** passed. The test shortens DH\* to 2 through prepared target data and sets the final duration/progress as an edge fixture; ordinary spell application and turn advancement use visible controls.

### RV-02 — Rolls add no phase

- **Trace:** rolls do not add extra phases scenario; task 4.1.
- **Status:** pass
- **Fixture/setup:** use the same controlled Encounter and Corpofesso effect.
- **Visible player path:** roll from the target's real sheet during one owner phase, then advance through Combat Tracker.
- **Expected visible result:** the effect progresses only once at that phase boundary.
- **Visual assertion:** not applicable; no UI design changed.
- **State corroboration:** unchanged progress after rolls and one increment after turn advance.
- **`page.evaluate` use:** state inspection only.
- **Console/page errors:** collect and investigate unexpected diagnostics.
- **Evidence:** E2E-047 shows progress remains 1 after two visible physical-skill rolls in the same owner phase, then becomes 0 with exactly +1 Erschöpfung at the next eligible owner phase.
- **Cleanup:** same case-owned cleanup as RV-01.
- **Result / unverified boundary:** passed.

### RV-03 — Encounter gate

- **Trace:** Encounter must be running and contain target scenario; task 4.1.
- **Status:** pass
- **Fixture/setup:** effect applied before Encounter start, then test-owned Encounter with and without the target Combatant.
- **Visible player path:** inspect effect before starting, then start and advance the Encounter via Combat Tracker.
- **Expected visible result:** no progress before start or while the target has no participating owner phase.
- **Visual assertion:** not applicable; no UI design changed.
- **State corroboration:** effect progress and Actor Erschöpfung remain unchanged.
- **`page.evaluate` use:** fixture setup, state inspection, and cleanup only.
- **Console/page errors:** collect and investigate unexpected diagnostics.
- **Evidence:** E2E-047 verifies no progress while the Encounter is unstarted and a separate started Encounter with only the caster leaves the affected target's progress and Erschöpfung unchanged.
- **Cleanup:** exact test-owned IDs and restored snapshots.
- **Result / unverified boundary:** passed.

### RV-04 — Existing DOTs

- **Trace:** ordinary effects keep behavior scenario; task 4.2.
- **Status:** pass
- **Fixture/setup:** existing finite DOT and passive-Zone E2E fixtures.
- **Visible player path:** existing spell/Zone and Combat Tracker flows.
- **Expected visible result:** typed DOT outcomes and expiry remain as before.
- **Visual assertion:** not applicable; no UI design changed.
- **State corroboration:** Actor health, effect state, and cleanup.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only as defined in existing cases.
- **Console/page errors:** collect and investigate unexpected diagnostics.
- **Evidence:** four targeted regression cases passed: E2E-038 passive Zone effects, E2E-041 Region-owned DOT, E2E-043 four-phase Nachbrennen, and E2E-051 Ignisphaero action/concentration/duration expiry. No separate finite typed-DOT E2E case exists; the unchanged finite DOT path is covered by the existing combat-turn unit tests and the full unit suite.
- **Cleanup:** existing case teardown.
- **Result / unverified boundary:** passed for the existing runtime cases; finite typed DOT remains unit-level coverage.

## Teardown record

- **Created IDs removed:** E2E-047 captures exact test Combat and Token IDs, deletes those IDs in teardown, and removes only target Active Effect IDs absent from the pre-test snapshot. The caster snapshot removes its temporary spell Item.
- **Settings, targets, documents, chat, map objects, and effects restored:** target-selection setting, dice function, chat log, prior active Combat IDs, paused state, and Actor snapshots were restored; the canonical baseline assertion passed after both cases.
- **Termination/failure cleanup verified:** `runE2ECleanups` runs on pass or ordinary failure. No termination occurred; test-owned Combat and Token IDs are tracked for teardown.

## Final assessment

- **Passed cases:** RV-01 through RV-04; E2E-047 2/2 and related runtime regressions 4/4 after final restart.
- **Failed / blocked / not-run cases:** none required. A dedicated finite typed-DOT E2E case does not exist; full unit coverage remains.
- **Unexpected console diagnostics and disposition:** no unexpected browser errors after a one-line guard prevented a closed Fertigkeit dialog's delayed preview from reading its removed element. The exact pre-existing fixture warning `Waffeneigenschaft "Test" not found - skipping` is accepted only for E2E-047's canonical `HatAlles` sheet; other warnings/errors fail the case.
- **Runtime validation conclusion:** passed for the Encounter clock, direct exhaustion, final-phase expiry, and neighboring Zone/duration flows. Full unit suite: 991/991; lint passed.

## Implementation review

**Decision: PASS_WITH_NOTES.** The result follows the agreed Encounter convention, keeps each Corpofesso counter on its own effect, leaves typed DOT calculation intact, and uses one active GM for turn processing. The roll-based assertions were replaced because the expected behavior changed; other regression assertions remain. User guidance explains the Combat requirement and reapplication of old live effects. The only coverage note is that the repository has no dedicated finite typed-DOT E2E case; existing finite DOT unit coverage and four nearby runtime cases passed. No high-confidence functional or regression blocker remains.
