# Runtime Verification: author-wall-of-flames-zone

**Scope:** runtime-relevant

**Status:** complete

**World:** `ilaris-e2e-world-v14363-r1`

**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree after `9b423611`

## Applicability

The change alters a packed spell, Region geometry, Token movement triggers, damage, and target-owned resistance prompts. A running-world check is required.

## Traceability

| Case  | Requirement scenario / task          | Player-visible behavior                                               |
| ----- | ------------------------------------ | --------------------------------------------------------------------- |
| RV-01 | Scaled Wall geometry; tasks 7, 10–11 | A rotated rectangular Region remains visible and traversable.         |
| RV-02 | Traversal damage; task 11            | One damage outcome appears after a normal Token drag.                 |
| RV-03 | KO-12 Nachbrennen; task 12           | The target owner receives one KO prompt, rolls, and sees Nachbrennen. |

## Preconditions and baseline

- **World / user / scene:** Local E2E world; GM `e2e-gm`, player `e2e-player`, active Scene.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, packed `Wand aus Flammen`; normal damage-type defaults.
- **Baseline IDs/state to restore:** Test records exact created Token/Region/Combat IDs, previously active Combat IDs, and initial chat-message IDs, then deletes only its created documents and messages; previous Combat and pause states are restored.
- **Restart action:** `PackAndRestart` after the `_source` edit, then `Status` before E2E.
- **Foundry v14 API / wiki references consulted:** [`RegionLayer#placeRegion`](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html), [`TokenDocument#segmentizeRegionMovementPath` and `testInsideRegion`](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). Community wiki search found no more specific v14 geometry helper; the documented built-in segmentizer is used.

## UI acceptance contract

- **Affected surfaces:** Canvas Region, chat damage and KO prompt, target-owned Fertigkeit dialog, target effect status.
- **Required order / placement:** The Region persists; movement generates one traversal damage outcome and one separate resistance prompt. The KO dialog opens from the player's visible chat button.
- **Must remain visible / unchanged:** The player's Token stays at its moved position; no blocking, relocation, or extra generic fire prompt.
- **Shared vs. concrete ownership:** Existing Region and resistance UI are reused; spell-specific geometry and trigger data belong to `Wand aus Flammen`.
- **Theme scope:** Existing dark theme only; no CSS or theme-sensitive surface changed.
- **Visual reference:** `test-results/e2e-048-wall-of-flames.png` from the focused E2E.

## Cases

### RV-01 — Rotated scaled wall

- **Trace:** `scalable-zone-spells` scenario; tasks 7, 10–11.
- **Status:** passed.
- **Fixture/setup:** E2E creates one unlinked player-owned Token, one active Combat, and one persistent Region from the packed source with QS 1 and rotation 90°.
- **Visible player path:** Player sees the map and drags the Token through the wall.
- **Expected visible result:** Final rectangle length is 6 Schritt; profile retains width 1 and descriptive height 4; Token can cross.
- **Visual assertion:** Region/Token displayed on the canvas; screenshot is retained. No new panel order or theme behavior.
- **State corroboration:** Region shape rotation, pixel length, and profile metadata are asserted.
- **`page.evaluate` use:** Fixture creation, shape inspection, panning, and exact-ID cleanup; the player drag is through Playwright mouse events.
- **Console/page errors:** None in the passing focused run.
- **Evidence:** `e2e/cases/e2e-048-wall-of-flames-zone/e2e-048-wall-of-flames-zone.spec.ts`; focused test passed (1/1).
- **Cleanup:** Exact Region, Token, and Combat IDs, new chat-message IDs, previously active Combat, and prior pause state.
- **Result / unverified boundary:** Runtime materialization verified; the casting-dialog placement preview is separately covered by existing zone tests, not this case.

### RV-02 — One crossing damage outcome

- **Trace:** `scalable-zone-spells` scenario; task 11.
- **Status:** passed.
- **Fixture/setup:** Same Region and Token.
- **Visible player path:** One normal mouse drag across the wall.
- **Expected visible result:** Exactly one new damage chat message; Token remains at destination.
- **Visual assertion:** Chat damage result and map position remain visible.
- **State corroboration:** Exact new message count and updated Token coordinate.
- **`page.evaluate` use:** Read-only inspection of chat and Token state.
- **Console/page errors:** None.
- **Evidence:** Focused E2E and screenshot above.
- **Cleanup:** As RV-01.
- **Result / unverified boundary:** Passed.

### RV-03 — Target-owned KO/Nachbrennen

- **Trace:** `scalable-zone-spells` scenario; task 12.
- **Status:** passed.
- **Fixture/setup:** Same unlinked Token with player ownership; QS 1.
- **Visible player path:** Player clicks the resistance button and rolls through the Fertigkeit dialog.
- **Expected visible result:** One KO-12 source prompt (effective 16 with QS 1), then Nachbrennen after a deterministic failed roll.
- **Visual assertion:** The KO dialog and chat are visible in the screenshot.
- **State corroboration:** Serialized prompt contains `nachbrennen`; exactly one resistance prompt appears; target Actor acquires the Nachbrennen status; Token is not relocated.
- **`page.evaluate` use:** Deterministic RNG fixture, read-only prompt/effect inspection, cleanup; the button click and roll use rendered controls.
- **Console/page errors:** None.
- **Evidence:** Focused E2E and screenshot above.
- **Cleanup:** As RV-01, including RNG restoration.
- **Result / unverified boundary:** Passed.

## Teardown record

- **Created IDs removed:** Exact Region, Token, and Combat IDs recorded during setup, including when setup fails before returning the complete fixture.
- **Settings, targets, documents, chat, map objects, and effects restored:** No settings altered; unlinked Token deletion removes its effect; new messages deleted by ID; previous Combat activation and pause state restored.
- **Termination/failure cleanup verified:** `try/finally` reads the progressively recorded exact IDs, even if setup fails before returning; the normal passing run left no fixture documents.

## Manual confirmation

No manual confirmation was requested or used.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03.
- **Failed / blocked / not-run cases:** None. The earlier Dornenwand regression failure was traced to a missing legacy `enabled` field and corrected without changing the existing test.
- **Unexpected console diagnostics and disposition:** None in the focused run.
- **Runtime validation conclusion:** The packed Wall works in the live Scene/Combat for one rotated, QS-scaled crossing and target-owned failed countercheck. Final focused E2E: 1/1; combined Wall regression: 3/3; full unit suite: 959/959; lint and diff checks passed.
