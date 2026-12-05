# Runtime Verification: complete-elemental-wall-pre-effects

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `84116a66` proposal and the implementation commit for this change

## Applicability

The change alters spell compendium Items, Region placement and movement dispatch, Actor exhaustion, Active Effect markers, and chat notices. These require a running Foundry world and player-visible E2E verification.

## Traceability

| Case  | Requirement scenario / task                           | Player-visible behavior                                                             |
| ----- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| RV-01 | Orkanwand fixed exhaustion and entry-side KK; 4.1     | A placed wall prompts KK on entry and adds the exact exhaustion points on crossing. |
| RV-02 | Wasserwand entry-only and neutral failure notice; 4.1 | KO 16 entry may leave a marker; ordinary exit adds no prompt or exhaustion.         |
| RV-03 | Gletscherwand entry side effect; 4.2                  | Entering a placed wall prompts KO 12 against Erfrieren.                             |
| RV-04 | Scaled wall geometry and legacy regressions; 4.2      | Dornen length/height scale; Flammen and Dornen existing consequences remain.        |

## Preconditions and baseline

- **World / user / scene:** Dedicated E2E world, active Scene, GM and a player-owned target Token.
- **Actors, items, packs, and settings:** Fresh spell and quick-reference packs, `HatAlles` caster, player-owned `Testlauf-Held` Token, published E2E baseline, and case-owned Regions/chat. A read-only audit found that `HatAlles` owns none of the six wall Items, so no stale owned copy needed refresh.
- **Baseline IDs/state to restore:** Each case captured its generated Region/Token/temporary Item IDs, initial chat-message IDs, synthetic Actor health, caster AsP, pause state, and target-selection setting; cleanup and the published baseline assertion passed after every case.
- **Restart action:** `Status` reported Foundry ready; `PackAndRestart` succeeded after both rounds of `_source/` edits and immediately before final E2E. Final combined suite used the freshly packed sources.
- **Foundry v14 API / wiki references consulted:** [moveToken](https://foundryvtt.com/api/v14/functions/hookEvents.moveToken.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [combatRound](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html), [community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surface(s):** Existing Zone placement preview, chat resistance/result notices, Item descriptions.
- **Required order / placement:** No editor or sheet layout change. Existing placement and chat controls retain their order.
- **Must remain visible / unchanged:** Flammen/Dornen control paths and authored rule text; new German Foundry notes follow the spell text.
- **Shared vs. concrete ownership:** Shared traversal handling; each spell owns its source Zone profile and note.
- **Theme scope:** Not applicable; no theme-sensitive styling changes.
- **Visual reference:** Existing E2E-039 and E2E-048 surfaces, plus the written acceptance criteria above.

## Cases

### RV-01 — Orkanwand traversal

- **Trace:** `elemental-wall-spells` Orkan scenarios; `wall-traversal-triggers` fixed exhaustion; task 4.1.
- **Status:** passed
- **Fixture/setup:** A freshly packed Orkanwand Item, player-owned Token, Actor exhaustion snapshot, one purchased Mächtige QS.
- **Visible player path:** With a case-owned Region prepared from the packed Orkan source, drag the player-owned Token across it and resolve the KK prompt through the rendered dialog.
- **Expected visible result:** KK 16 prompt on entry and exact `+3` exhaustion regardless of KK result.
- **Visual assertion:** Region and chat result visible, without clipped or displaced controls; capture screenshot path during run.
- **State corroboration:** Exact Actor field delta, one consequence per movement, Region and chat IDs.
- **`page.evaluate` use:** Fixture setup, state inspection, and cleanup only.
- **Console/page errors:** None in the passing combined run.
- **Evidence:** E2E-049 Orkan case passed; `test-results/e2e-049-elemental-walls-e2-4bce2-xhaustion-and-prompts-KK-16-chromium/orkanwand-result.png` shows the KK dialog and `+3 Erschöpfung` message.
- **Cleanup:** The case-owned Region/Token/messages and synthetic Actor state were removed or restored; published baseline passed.
- **Result / unverified boundary:** Exact `+3` at QS 1, one KK 16 prompt, and Zurückstoßen outcome passed. Hard barrier and movement enforcement remain table-managed.

### RV-02 — Wasserwand entry and exit

- **Trace:** `elemental-wall-spells` Wasser scenarios; entry-only traversal; task 4.1.
- **Status:** passed
- **Fixture/setup:** Fresh Wasserwand Item and player-owned Token.
- **Visible player path:** With a case-owned Region prepared from the packed Wasser source over an initial occupant, drag the Token out, then visibly drag it back in and fail KO 16 through the rendered dialog.
- **Expected visible result:** Entry prompt and neutral GM reset notice; exit gives no automatic prompt or exhaustion.
- **Visual assertion:** Region, resistance card, and notice visible; screenshot during run.
- **State corroboration:** Marker flags, unchanged exhaustion, chat delta.
- **`page.evaluate` use:** Fixture setup, state inspection, and cleanup only.
- **Console/page errors:** None in the passing combined run.
- **Evidence:** E2E-049 Wasser case passed; `test-results/e2e-049-elemental-walls-e2-d4632-on-entry-without-exhaustion-chromium/wasserwand-entry.png` shows the KO dialog. The test asserts zero exit prompts, exactly one entry prompt, the marker, the region-tagged generic notice, and unchanged exhaustion.
- **Cleanup:** The case-owned Region/Token/marker/messages and synthetic Actor state were removed or restored; published baseline passed.
- **Result / unverified boundary:** Passed after replacing a premature reverse drag and chat read with predicate waits. Timed exit attempts remain manual.

### RV-03 — Gletscherwand entry

- **Trace:** `elemental-wall-spells` Gletscher scenarios; task 4.2.
- **Status:** passed
- **Fixture/setup:** Fresh Gletscherwand Item and player-owned Token.
- **Visible player path:** With a case-owned Region prepared from the packed Gletscher source, drag the Token into it and resolve the KO prompt through the rendered dialog.
- **Expected visible result:** KO 12 resistance against Erfrieren.
- **Visual assertion:** Region and resistance card visible; screenshot during run.
- **State corroboration:** Effect and chat delta, precise cleanup.
- **`page.evaluate` use:** Fixture setup, state inspection, and cleanup only.
- **Console/page errors:** None in the passing combined run.
- **Evidence:** E2E-049 Gletscher/Dornen case passed; `test-results/e2e-049-elemental-walls-e2-0ed8e-en-retains-its-wall-profile-chromium/gletscherwand-dornen.png` records the rendered result.
- **Cleanup:** Case-owned documents/effects/messages were removed; published baseline passed.
- **Result / unverified boundary:** KO 12 / Erfrieren on entry passed. Hardness remains manual.

### RV-04 — Geometry and regressions

- **Trace:** `scalable-zone-spells` wall scenarios; tasks 4.1 and 4.2.
- **Status:** passed
- **Fixture/setup:** Fresh Dornen and Flammen Items, representative purchased QS.
- **Visible player path:** Drag through case-owned Dornen/Flammen Regions for regression; also open a temporary owned Erz spell from the Actor sheet, click the visible Zone placement control and canvas, then cast through the rendered roll control.
- **Expected visible result:** Dornen length 8 and height 5 at QS 2; existing GE 16/2W6 and Flammen damage/Nachbrennen remain.
- **Visual assertion:** Region placement and chat outcomes visible; screenshot during run.
- **State corroboration:** Region dimensions and exact damage/effect/chat deltas.
- **`page.evaluate` use:** Fixture setup, state inspection, and cleanup only.
- **Console/page errors:** None in the passing combined run.
- **Evidence:** E2E-039 Dornen (2 cases), E2E-048 Flammen (1 case), and E2E-049 Dornen QS 2 / visible Erzwand placement passed. Screenshots: `test-results/e2e-039-wall-traversal-failure.png`, `test-results/e2e-048-wall-of-flames.png`, and `test-results/e2e-049-elemental-walls-e2-f463e-l-sheet-as-a-visible-Region-chromium/erzwand-visible-placement.png`. The Erz screenshot shows the placed Region and confirmation without clipping of the tested controls.
- **Cleanup:** Actor health/effects, caster AsP, exact case-owned documents/messages, settings, and pause state were restored; published baseline passed.
- **Result / unverified boundary:** Dornen QS 2 region dimensions and legacy traversal, Flammen damage/Nachbrennen, and Erz UI placement as a 4×1×3 Region passed. Dornen timed exit remains manual.

## Teardown record

- **Created IDs removed:** Tests captured the exact generated Region, Token, and temporary Item IDs, deleted those documents, and asserted no test-flagged document or rendered placeable remained. Ephemeral generated ID strings were not emitted in the test report.
- **Settings, targets, documents, chat, map objects, and effects restored:** Target selection, pause, caster AsP, synthetic Actor state, effects, and chat were restored; `assertE2EBaseline` passed after each E2E-049 case and the existing regression cases also passed cleanup.
- **Termination/failure cleanup verified:** E2E-049 `beforeEach` recovers identifiable flagged leftovers from an interrupted run; final combined run had no leftovers or baseline drift.

## Manual confirmation

| Tester | Verified behavior | Result | Remaining automated or unverified boundary |
| ------ | ----------------- | ------ | ------------------------------------------ |

## Final assessment

- **Passed cases:** RV-01 through RV-04; combined E2E-039/E2E-048/E2E-049 result was 7/7 passed in 3.3 minutes.
- **Failed / blocked / not-run cases:** None in the final run. Earlier Wasser failures were traced to test setup movement, viewport position, and reading chat before asynchronous creation; the deterministic fixture and predicate waits resolved them without weakening behavior assertions.
- **Unexpected console diagnostics and disposition:** None in the final run. A visible-placement test hover over the caster Token had triggered a Foundry core tracker error; placing on an uncovered, in-range grid cell removed it.
- **Runtime validation conclusion:** The implemented beta wall behavior, visible Region placement, existing wall regressions, and test-world cleanup are verified. Physical blocking, hardness, climbing, regeneration, and timed exit attempts remain the documented manual boundary.
