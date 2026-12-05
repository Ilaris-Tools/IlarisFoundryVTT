# Runtime Verification: harden-e2e-test-isolation

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** uncommitted `feature/effect-extension-2` worktree

## Applicability

The change alters live Foundry E2E setup, document teardown and test assertions. A real world is required to verify persistence, Region geometry and cross-test isolation; pure helper unit tests cannot prove these.

## Traceability

| Case  | Requirement scenario / task                        | Observable outcome                                                                                           |
| ----- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| RV-01 | Clean canonical precondition; tasks 1.2, 3.1, 4.1  | Skelettarius roll uses zero inherited status modifier and creates its creature only after a successful cast. |
| RV-02 | Test-owned document lifecycle; tasks 1.3, 3.2, 4.2 | Pestgestank cone selects only the contained Token regardless of document return order.                       |
| RV-03 | Cross-case isolation; tasks 4.3, 4.6               | Stateful cases leave the published Actor and settings baseline available to the next case.                   |

## Preconditions and baseline

- **World / user / scene:** dedicated `r1` world, `e2e-gm`, `e2e-player`, active gridded scene.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, and `Testlauf-Npc`; `Skelettarius`, `Krähenruf`, and `Tlalucs Odem Pestgestank` in the spell pack. All three published Actors have zero persisted wounds, exhaustion, fear, and manual modifier. `HatAlles` has no Active Effects and zero prepared global modifier; the hero retains exactly nine published effects and the NPC none. Their Item ID counts/signatures are 555, 85, and 27 respectively. `useTargetSelection=false`, `lepSystem=false`.
- **Baseline IDs/state to restore:** Capture exact IDs of created Item, Token, Region, Combat and chat documents, and the prior setting/RNG values. Remove only marked test-owned resources.
- **Restart action:** the physical-exertion production guard requires a fresh client after its code change; subsequent E2E-only edits require `Status` before each browser run. Foundry was ready on port 30000 for the recorded focused and serial runs.
- **Foundry v14 API / wiki references consulted:** [Actor](https://foundryvtt.com/api/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/classes/foundry.documents.RegionDocument.html), [ChatMessage](https://foundryvtt.com/api/classes/foundry.documents.ChatMessage.html), [Combat](https://foundryvtt.com/api/classes/foundry.documents.Combat.html), [ClientSettings](https://foundryvtt.com/api/classes/foundry.helpers.ClientSettings.html), [Foundry community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

Not applicable. This change does not alter a rendered Foundry surface; existing player-path tests retain their visible controls and results.

## Cases

### RV-01 — Skelettarius clean cast

- **Trace:** canonical Actor precondition; tasks 1.2, 4.1.
- **Status:** passed in focused runs and the final post-chat-cleanup 145-case serial run.
- **Fixture/setup:** published `r1` world. A diagnostic found live `HatAlles._source.system.gesundheit.wunden=20` and derived global modifier `-36`, while the published baseline archive has `wunden=0`. Only that known field was restored through Foundry for local validation.
- **Visible player path:** open `HatAlles` sheet, open Skelettarius, select creature, roll the spell, inspect the result and summoned Token.
- **Expected visible result:** the roll succeeds without an inherited negative modifier; the creature appears afterward.
- **Visual assertion:** existing sheet, dialog, chat and token assertions in E2E-035; no new layout contract.
- **State corroboration:** persisted status fields and roll input values checked before cast; temporary Token and item IDs removed afterward.
- **`page.evaluate` use:** fixture setup, persisted-source inspection, exact-ID cleanup, and pre-roll input diagnostics only; cast and result remain player-path driven.
- **Console/page errors:** no new console or page error observed in the focused passing case.
- **Evidence:** focused E2E-035 passed in the 17-case sequence, the Skelettarius picker passed five further repetitions, and all four E2E-035 cases passed in the first complete serial run; `scripts/testing/_spec_/e2e-isolation.spec.js` 4/4 passed; published archive comparison recorded in `state-inventory.md`.
- **Cleanup:** exact captured documents, setting, RNG and chat state restored; final canonical baseline asserted.
- **Result / unverified boundary:** passed locally; origin of the earlier 20 persisted wounds is not identified to one prior test or interrupted run.

### RV-02 — Pestgestank Token identity and geometry

- **Trace:** tasks 1.3, 4.2.
- **Status:** passed in eight focused repetitions and the final post-chat-cleanup 145-case serial run.
- **Fixture/setup:** create two named, flagged Token documents and one flagged cone Region.
- **Visible player path:** not applicable to this low-level geometry edge: the case verifies Foundry's `TokenDocument.testInsideRegion` and the system target resolver with constructed scene documents. Separate cases cover visible placement and casting.
- **Expected visible result:** only the contained Token is targeted.
- **Visual assertion:** not applicable to the low-level Region containment edge.
- **State corroboration:** scene and canvas IDs, Region membership, shape, Token positions and inside/outside geometry are recorded on failure.
- **`page.evaluate` use:** narrow exception for low-level document setup, containment inspection and exact-ID cleanup; no player action is replaced in the surrounding zone suite.
- **Console/page errors:** none in the eight passing focused repetitions.
- **Evidence:** 8/8 focused repeats; failing diagnostic showed returned batch Token order reversed relative to input, not a geometry defect. The corrected case finds Tokens by unique name and waits for their placeables by ID.
- **Cleanup:** flagged Region and Token IDs deleted in `finally`, with shared owned-document cleanup before/after each test.
- **Result / unverified boundary:** the observed flake is resolved by stable identity matching; the broader zone sequence passed in the final 145-case run.

### RV-03 — Serial cross-case behavior

- **Trace:** tasks 3.1, 3.2, 4.3, 4.6.
- **Status:** passed in the final post-chat-cleanup 145/145 serial run. Earlier diagnostic serial runs exposed fixture faults (143/145, 139/145, 144/145), then a complete 145/145 run passed. After wider cleanup migration, one 144/145 run exposed reversed Corpofesso effect IDs; the correction passed 10 focused repetitions and another complete 145/145 run before the final run.
- **Fixture/setup:** 17-case E2E-035 plus E2E-038 sequence using one worker and shared per-file sessions.
- **Visible player path:** existing sheet, cast, zone placement, resistance and Combat Tracker paths.
- **Expected visible result:** no inherited Actor/status/settings drift and no leaked test documents or duplicate prompt.
- **Visual assertion:** existing case assertions; no new layout acceptance.
- **State corroboration:** canonical precondition at session/case boundaries and owned-document cleanup.
- **`page.evaluate` use:** setup, source/setting inspection, cleanup, and low-level Region edge only.
- **Console/page errors:** per-case checks remain active.
- **Evidence:** the 17-case E2E-035/E2E-038 sequence passed after the previously observed extra-prompt diagnostic was found to be transient; the exact three-prompt assertion remains. The first full serial run passed 143/145; E2E-041 and E2E-047 fixture failures were diagnosed and each passed three focused repeats after correction. Later serial runs exposed reversed batch IDs in E2E-040, incorrect Held energy setup in E2E-043/E2E-050, and an unfunded cast in E2E-038; focused repetitions passed after each fixture correction. Wider cleanup migration passed 27 focused cases, eight E2E-009 cases and a further 71-case focused sequence. The reverse E2E-038 then E2E-035 order passed all four summoning cases. E2E-047's two test-created effects were then identified by unique name instead of batch return order; 10 focused repetitions and a complete 145-case serial run passed. E2E-001, E2E-006 and E2E-024 chat teardown passed four focused cases after the final audit.
- **Cleanup:** the failing case's `finally` and outer teardown completed; subsequent cases continued to pass.
- **Result / unverified boundary:** the final post-chat-cleanup serial run passed 145/145 without retries or skipped cases. Hard process termination cannot execute `finally`; marked leftovers are recovered or reported on the next setup, while unexplained baseline drift fails visibly.

### RV-04 — Embedded Item identity after synchronization

- **Trace:** stateful Actor/embedded-document restoration; tasks 3.2, 4.3.
- **Status:** passed in focused E2E-017 run and the final post-chat-cleanup serial run.
- **Fixture/setup:** published `HatAlles` Item ID set, including the original synchronized `Tierempathie` Items.
- **Visible player path:** open combat sheet, select a fighting style, use the rendered synchronization control, then inspect the attack dialog's humanoid target option.
- **Expected visible result:** the option remains available and the Actor's original Item IDs are restored afterward.
- **Visual assertion:** existing E2E-017 sheet/dialog assertions; no new layout contract.
- **State corroboration:** after restoration, compare all embedded Item IDs with the pre-test snapshot; login/beforeEach also compare counts and sorted-ID SHA-256 with the published archive.
- **`page.evaluate` use:** persisted Item inspection and exact-ID cleanup only; synchronization remains UI-driven.
- **Console/page errors:** none newly observed in the focused pass.
- **Evidence:** E2E-017 8/8 passed after replacing the restore helper's ID-dropping recreation with Foundry v14 `keepId`/`keepEmbeddedIds`.
- **Cleanup:** temporary synchronization changes restored with original embedded IDs.
- **Result / unverified boundary:** focused and complete serial passes; prior world pollution (14 extra/two missing `HatAlles` Items and six extra/one missing hero Item) was repaired from published sources through Foundry, but its original generating run is unknown.

## Teardown record

- **Created IDs removed:** case-captured Items, Tokens, Regions and Combats; shared cleanup verifies no `Ilaris.e2eZone` documents remain in the active scene.
- **Settings, targets, documents, chat, map objects, and effects restored:** `useTargetSelection` and Actor source restored and checked in selected cases; exact previous dice RNG restored for E2E-035. One-off local repairs restored the published Actor health/effect and embedded Item ID sets, plus the known `useTargetSelection=false` setting, after pollution or an interrupted diagnostic run; all temporary repair tests were removed.
- **Termination/failure cleanup verified:** ordinary failed assertions ran `finally` and later cases; hard process termination cannot run `finally` and relies on next-run baseline diagnostics or marked-resource recovery.

### RV-05 — Multi-document identity and token-owned zone effects

- **Trace:** stateful fixture migration; tasks 3.2, 4.3, 4.6.
- **Status:** E2E-041 and E2E-047 each passed three focused repetitions and the final post-chat-cleanup serial run.
- **Fixture/setup:** create flagged normal/Unheilig Tokens for Pandämonium and three typed Actor/Token pairs for Schutzkreis.
- **Expected observable result:** normal Pandämonium target receives its Region-owned DOT while Unheilig is excluded; Schutzkreis marks only the Daimonid token, and a separate humanoid filter marks the Held token.
- **State corroboration:** exact Actor/Token names, IDs, Region membership, `system.kreaturentyp`, synthetic Token Actor effects and `flags.ilaris.markerId` inspected. The world Actors behind unlinked Tokens correctly have no Zone marker.
- **`page.evaluate` use:** low-level document fixture, Region creation and source inspection; no visible user-action claim for these edge cases.
- **Console/page errors:** the minimal Held fixture produced `Cannot convert undefined or null to object`; cloning a complete published Held source eliminated this error in focused runs.
- **Cleanup:** flagged Regions, Tokens and temporary Actors/Items/Effects removed using Foundry Document APIs; cleanup failures surface.

## Manual confirmation

No user-performed manual runtime confirmation was requested or recorded.

## Final assessment

- **Passed cases:** RV-01 focused and complete serial runs, RV-02 eight focused repetitions and complete serial runs, RV-04 focused 8/8 and complete serial runs, RV-05 three focused repetitions per case and complete serial runs; complete unit suite 78/78 suites and 972/972 tests. The corrected Corpofesso pair passed 10 focused repetitions. E2E-001/E2E-006/E2E-024 chat teardown passed four focused cases.
- **Failed / blocked / not-run cases:** none in the final 145/145 serial run. Earlier diagnostic runs failed at identified fixture assumptions and were repaired with focused regression checks.
- **Unexpected console diagnostics and disposition:** incomplete `held` test data produced page errors in E2E-047 and was replaced with a complete published Actor source. No console errors remained in its focused repetitions.
- **Runtime validation conclusion:** passed; the final post-chat-cleanup serial run passed 145/145 in 20.5 minutes with one worker, no retries and no skipped cases.

## Implementation review

**Decision: PASS_WITH_NOTES.** The scoped diff changes E2E isolation, documentation and one proven physical-exertion guard; the production behavior retains configured Corpofesso intervals and the separate DOT path. Unit, lint, strict OpenSpec validation and the final full Foundry suite passed. The historical origin of the pre-existing polluted world data remains unknown, and an abruptly killed process cannot execute teardown; canonical baseline diagnostics and marked-document recovery make those cases visible rather than silently accepting them. No high-confidence functional or security blocker remains.
