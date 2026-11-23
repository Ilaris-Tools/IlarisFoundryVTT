# Runtime Verification: prevent-duplicate-zone-resistance-prompts

**Scope:** runtime-relevant
**Status:** complete
**World:** isolated `ilaris-e2e-world-v14363-r1` baseline on port 30001
**Source revision:** current worktree

## Applicability

Movement hooks and GM/player delivery affect visible resistance prompts.

## Traceability

| Case  | Requirement scenario                 | Player-visible behavior                           |
| ----- | ------------------------------------ | ------------------------------------------------- |
| RV-01 | Multi-client movement / New movement | Exactly one GE prompt for each eligible movement. |

## Preconditions and baseline

- **World / users / scene:** isolated E2E world; GM and player; grid scene.
- **Actors, items and settings:** Pandämonium with an eligible token, target selection enabled.
- **Baseline IDs/state to restore:** record test-created Region, Token, Actor effects, messages and changed settings.
- **Restart action:** Restart after all concurrent implementation changes; PackAndRestart if compendium sources change.
- **Foundry v14 API:** `hookEvents.moveToken` fires on all connected clients.

## UI acceptance contract

Not applicable: no layout changes; the existing resistance prompt count changes.

## Cases

### RV-01 — Exactly one prompt per movement

- **Trace:** Multi-client movement and New movement; task 3.1.
- **Status:** pass
- **Fixture/setup:** GM and player connected; token and Pandämonium zone placed in isolated world.
- **Visible player path:** move inside, leave, and enter the zone using the canvas; repeat a distinct movement.
- **Expected visible result:** exactly one GE prompt for each eligible movement; separately configured effects remain intact.
- **Visual assertion:** prompt names the zone; screenshot not required for unchanged prompt layout.
- **State corroboration:** inspect actual chat-message deltas and effect ownership.
- **`page.evaluate` use:** fixture creation, state inspection and exact-ID cleanup only.
- **Console/page errors:** not yet collected.
- **Evidence:** the regression unit test first failed and then passed. `e2e-041-player-movement.spec.ts` passed on 2026-11-19 with GM and player clients, exact prompt counts, real token drags and a repeated actual forwarded movement packet. The test records a screenshot in its Playwright attachment.
- **Cleanup:** test-owned Region, Token and related messages are identified by a per-run flag and removed; original pause state is restored.
- **Result / unverified boundary:** internal movement, exit and re-entry verified in the isolated baseline; other zone profiles remain covered by existing tests.

## Teardown record

The E2E cleanup removed test-owned records and restored pause state; cleanup failures are surfaced by the test.

## Final assessment

- **Passed cases:** RV-01.
- **Failed / blocked / not-run cases:** none for this case.
- **Runtime validation conclusion:** the user-reported multi-client flow passes with exact prompt counts.
