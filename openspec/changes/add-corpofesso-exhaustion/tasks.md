## 1. Preparation

- [x] Trace skill data, completed skill rolls, combat dialog completion, DH\*, and
      the normal Actor exhaustion update path; identify the existing system Hook
      shared by both dialogs or define one normalized payload boundary.
- [x] Verify Foundry v14 ActiveEffect and Actor update APIs plus Hook behavior;
      check the community wiki for documented ActiveEffect flag/update helpers.
- [x] Run `npm install` before test or build work.

## 2. Unit Tests

- [x] Add classification tests for `körperlich` skill source data, explicit
      movement context, ordinary nonphysical skills, and automatic combat
      qualification from every supported combat dialog.
- [x] Add effect-counter tests for a DH\* boundary, repeated intervals, exactly
      one Erschöpfung per maturity, and no update for nonqualifying rolls.
- [x] Test two Corpofesso effects with different DH\*/progress on the same Actor,
      target MR failure, expiry/deletion, and no residual listener behavior.

## 3. Implementation and Data

- [x] Add a stable `körperlich` category to the appropriate skill data and
      include category/movement/combat facts in one normalized completed-roll
      system event.
- [x] Persist an interval/progress payload on each Corpofesso ActiveEffect,
      calculated from the target's DH\* at creation; advance only the matching
      effect when a qualifying event arrives.
- [x] Apply normal Actor exhaustion when an individual interval matures and use
      existing effect lifecycle cleanup on expiry/dispel.
- [x] Author _Corpofesso Gliederschmerz_ with its existing target MR gate and
      no invented Mächtige-Magie behavior; run `npm run pack-all`.

## 4. E2E Tests

- [x] Add deterministic coverage after `PackAndRestart` for movement-labelled
      physical skill rolls, combat rolls, and nonphysical/nonmovement controls.
- [x] Drive a known DH\* interval to maturity and assert one exhaustion, then
      repeat with two independent effects to prove counters do not merge.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, focused Corpofesso E2E,
      and regression tests for existing skill/combat roll hooks.
- [x] Review and commit only scoped skill data, event/effect, source-pack, test,
      and OpenSpec files.
