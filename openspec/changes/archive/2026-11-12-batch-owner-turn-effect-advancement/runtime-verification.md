# Runtime verification: batch-owner-turn-effect-advancement

**Scope:** runtime-relevant
**Status:** complete; isolated and active-world migration, final E2E, and independent review verified
**World:** private copy of `ilaris-e2e-world-v14363-r1` from `e2e/fixtures/baselines/ilaris-e2e-world-v14363-r1.zip`
**Server:** `http://127.0.0.1:30001`
**Pre-change system revision:** `b9912f529d80436ab0ed89cf5ffc257865f25a36` (tracked files exported from `HEAD`, before implementation edits)
**Runtime:** Foundry v14 build 363, Node.js 24.22.1, Windows, two headless Edge clients, one GM and one player

## Applicability and traceability

This changes Foundry Combat Hooks and persistent Actor/Item Active Effects. The relevant owner-phase requirements and API audit are in [phase-truth-table.md](phase-truth-table.md). The baseline covers tasks 1.2–1.3; the same fixture must be repeated for task 4.3 after implementation. E2E-063 and the listed regression cases remain the rule-based acceptance path. UI layout acceptance is not applicable; sheet render counts are measured because the existing Effects tab visibly updates after each effect write.

## Isolated setup

- `npm install` completed on 2026-11-03 before runtime testing; package install reported current dependencies. The global Foundry instance on port 30000 was checked with `node utils/foundry-lifecycle.mjs Status --world ilaris-e2e-world-v14363-r1 --port 30000` and was left running and unchanged.
- A private Foundry data directory was placed at `node_modules/.cache/batch-owner-turn-baseline/FoundryData` (ignored by Git and Jest). It has its own world from the published `r1` zip and its own system copy from the revision above. `fvtt launch --config node_modules/.cache/batch-owner-turn-baseline/fvtt-config.yml --world ilaris-e2e-world-v14363-r1 --port 30001 --noupnp` launched this copy. The private world migrated on first launch. No active-world LevelDB was edited.
- Playwright joined `e2e-gm` and `e2e-player` in separate browser contexts. The fixture used `Testlauf-Npc` (initiative 20) and player-owned `Testlauf-Held` (initiative 10) as tokenless Combatants in the published default Scene. `startCombat()` placed the NPC at round 1 turn 0. Each measured `nextTurn()` entered the Hero's turn, decrementing Hero-owned `ownerTurns`/`turnStart` effects. An intervening `nextTurn()` returned to the NPC. All effects started at `remaining: 6`, so three measurements did not expire them.
- The benchmark source is the ignored `node_modules/.cache/batch-owner-turn-baseline/benchmark.mjs`. Its setup and cleanup use Foundry Document APIs; the central advance is `Combat#nextTurn()` in the GM client. This is instrumentation, not the player UI acceptance test. GM and player sheets were open. `preUpdateActiveEffect` counted effect document writes on the GM, an instance `prepareData` wrapper counted Hero preparations, and a sheet `render` wrapper counted renders. The GM's `ActiveEffect#update` and `Actor#updateEmbeddedDocuments` calls were also counted. The timer began immediately before GM `nextTurn()` and stopped after both clients' effects reached the expected numeric counters. Each case ran three times with exact predicate waits; no fixed sleeps or pass/fail time threshold were used.

## Pre-change baseline observations

| Fixture                                                                               | GM writes / effect update calls / grouped Actor calls | Actor preparations, GM / player | Sheet renders, GM / player | Both-client stable times (ms) | Median (ms) |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------- | -------------------------- | ----------------------------- | ----------- |
| 1 ordinary Actor effect                                                               | 1 / 1 / 0                                             | 1 / 1                           | 2 / 2                      | 162, 168, 151                 | 162         |
| 10 ordinary Actor effects                                                             | 10 / 10 / 0                                           | 10 / 10                         | 11 / 11                    | 784, 917, 823                 | 823         |
| 30 ordinary Actor effects                                                             | 30 / 30 / 0                                           | 30 / 30                         | 31 / 31                    | 3925, 3395, 3470              | 3470        |
| Mixed: 6 Actor effects, 4 Item effects, 1 timed condition source plus 1 manual source | 11 / 11 / 0                                           | 11 / 11                         | 12 / 12                    | 945, 883, 1218                | 945         |

In the mixed fixture, the 11th write was the `Furcht1` condition source ledger. The manual source remained present on both clients; the timed source and all ten ordinary counters each fell by one on every measured Hero entry. The Item was a temporary clone of an existing Hero Item, with four Item-owned Active Effects. The effect counts and preparations increased linearly. The extra sheet render above the write count is associated with the Combat transition. The player client performed zero local writes and observed the same preparations and renders from synchronized updates.

These are comparative observations on one local machine, not a latency guarantee. The elapsed figure includes Playwright command and polling overhead as well as Foundry's document processing, socket delivery, Actor preparation, and sheet rendering. No network request tracing was added, so `preUpdateActiveEffect` counts document writes rather than transport requests. The later comparison must use the same fixture and instrumentation and inspect both write grouping and visible completion time.

## Combat Hook delivery probe

The ignored `node_modules/.cache/batch-owner-turn-baseline/probe.mjs` observed `combatTurnChange` on the GM client. With each action isolated by an exact round/turn predicate, `startCombat()` emitted `0:null → 1:0`, ordinary `nextTurn()` emitted `1:0 → 1:1`, round wrap emitted `1:1 → 2:0`, direct `combat.update({turn: 1})` emitted `2:0 → 2:1`, and `previousTurn()` emitted `2:1 → 2:0`. Each action yielded one event in its own slice, and `combat.current` at callback time matched the event's `current` history. The event payload contained the expected combatant IDs. An initial probe that printed accumulated events before waiting for the exact target gave a misleading impression of extra events; the per-action rerun resolved that probe race.

## Post-change comparison

The private system copy was updated with only the four task-owned runtime files (`combat-turn-hooks.js`, `status-conditions.js`, `nachbrennen-effect.js`, and `physical-exertion-effects.js`) from the working tree. The same private Foundry v14.363 world, GM/player browser setup, benchmark script, fixture sizes, and three-trial counter predicates were used. The private world was launched on port 30001; the active world on port 30000 remained untouched.

| Fixture                                                                               | Grouped Actor update calls / effect document writes | Actor preparations, GM / player | Sheet renders, GM / player | Both-client stable times (ms) | Median (ms) |
| ------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------- | -------------------------- | ----------------------------- | ----------- |
| 1 ordinary Actor effect                                                               | 1 / 1                                               | 1 / 1                           | 2 / 2                      | 101, 118, 127                 | 118         |
| 10 ordinary Actor effects                                                             | 1 / 10                                              | 1 / 1                           | 2 / 2                      | 163, 137, 150                 | 150         |
| 30 ordinary Actor effects                                                             | 1 / 30                                              | 1 / 1                           | 2 / 2                      | 177, 192, 181                 | 181         |
| Mixed: 6 Actor effects, 4 Item effects, 1 timed condition source plus 1 manual source | 1 Actor call plus 1 Item call / 11                  | 2 / 2                           | 3 / 3                      | 217, 217, 247                 | 217         |

The ten-effect median fell from 823 ms to 150 ms; the thirty-effect median fell from 3470 ms to 181 ms on this machine. The mixed median fell from 945 ms to 217 ms. The `preUpdateActiveEffect` hook still fires once per changed effect (10, 30, or 11 document writes); the improvement is one grouped Actor request for ordinary effects and one Actor preparation per Actor batch, rather than one request/preparation per effect. The mixed Item parent requires its own update and leads to a second preparation/render. All expected counters and the independent manual condition source were observed on both clients, and benchmark fixtures were removed by captured IDs after each case. Times are comparative evidence, not a pass threshold.

## Teardown and remaining work

The benchmark deleted every created Actor effect by captured ID, the temporary Item (including its Item-owned effects), the `Furcht1` fixture condition by captured ID, and the temporary Combat. The Hook probe likewise deleted its temporary Combat. GM and player contexts closed. The original port-30000 world was not used for setup, transitions, or cleanup.

## E2E and migration results

E2E-063 passed with GM and player views and grouped write assertions on the private world. The affected E2E regression cases and the specific corrections to stale assumptions or fixture setup are recorded in [e2e-migration-notes.md](e2e-migration-notes.md). After the transition-retry fix, final combined runs passed 19/19 owner-turn and regression cases and 23/23 summoning, maneuver, sphere, and DH cases. A Binden fixture initially assumed that `createEmbeddedDocuments('Token')` returned Tokens in input order; instrumentation showed the owner entered turn 1 instead of leaving turn 0. The fixture now identifies each Token by Actor ID, and the original owner-turn-end expiry assertion passes. The independent risk review issued `PASS_WITH_NOTES` on the implementation and `PASS` on the final fixture correction.

The private world first exposed 22 Actor/Item Active Effects carrying the two obsolete pending fields. A full source backup was saved before the change. Under the old schema, a targeted `_del` update caused the schema defaults to reinsert both fields, so verification stopped after the first effect. With the two schema declarations removed only from the private system copy, a one-effect `system.ilarisTiming` replacement through `ActiveEffect#update` was checked against an untouched control in a read-only LevelDB copy: the treated effect had neither key and the control retained both. The guarded helper then updated all 22 backed-up effects through the Document API. Reload comparison found no differences outside Foundry's update metadata, and a final read-only database copy found all 22 effects with zero obsolete fields. E2E-063 passed again with the cleaned schema. The detailed operator procedure is in [pending-timing-migration.md](pending-timing-migration.md).

The user finished manual testing and freed the active test world. Before touching it, the complete world directory was copied into the ignored workspace cache. A temporary old-schema startup inventoried and backed up 35 current Actor/Item effects, including two effects with a true pending flag; both were `E2E Adamantium Erzstruktur` Item effects. After restoring the final schema, the guarded Document-API migration updated all 35. Reload comparison found zero unrelated data mismatches. With the world stopped, a read-only copy of its Actor database found all 35 target effects and no obsolete fields. The world was restarted on port 30000 and is ready. No LevelDB file was edited directly.

The migration snapshots and full world backup are in ignored `node_modules/.cache/batch-owner-turn-baseline/` paths, outside the Git handoff. They contain user-world data and must not be committed.

The final unit suite passed 100/100 suites and 1348/1348 tests. `npm run lint -- --ignore-pattern '.tmp/**'`, `git diff --check`, and strict OpenSpec validation passed. No compendium `_source/` data was changed by this implementation; `npm run pack-all` was run only in the private system copy to make its baseline packs available for E2E.
