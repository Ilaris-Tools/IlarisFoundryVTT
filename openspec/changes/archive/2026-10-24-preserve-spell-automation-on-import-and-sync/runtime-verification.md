# Runtime Verification: preserve-spell-automation-on-import-and-sync

- **Scope:** runtime-relevant
- **Status:** complete
- **World:** `ilaris-e2e-world-v14363-r1`
- **Server:** `http://127.0.0.1:30000`
- **Source revision:** `a1ab388d` plus this change's worktree edits

## Applicability

The sheet action and XML dialog update persisted Foundry Items and compendium documents, so both user paths require runtime verification.

## Traceability

| Case  | Requirement scenario / task                                                         | Player-visible behavior                                                                 |
| ----- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| RV-01 | Actor-sheets: restore automation, structural equality, recorded source; task 4.1    | The existing sheet button reports one updated Item and then that all Items are current. |
| RV-02 | Importer: refresh existing supernatural rule entry and preserve beta note; task 4.2 | The XML update dialog reports one updated entry.                                        |

## Preconditions and baseline

- **World / user / scene:** Dedicated `ilaris-e2e-world-v14363-r1`; GM; no scene required.
- **Actors, items, packs, and settings:** System spell pack `Ilaris.zauberspruche-und-rituale` with Adamantium. E2E creates one isolated Held and one isolated world Item pack. The client setting `hideSyncKampfstileButton` is captured, disabled for RV-01, and restored.
- **Baseline IDs/state to restore:** Test captures created Actor, embedded Item, pack, and pack Item IDs; baseline Actors and system packs are not edited.
- **Restart action:** `Restart` after code changes; `Status` confirmed ready immediately before E2E.
- **API / wiki:** [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html), and [community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surfaces:** Existing Held sheet sync action and existing XML rule import dialog.
- **Placement and order:** No rendered layout changes. The sync action remains at the bottom of the Held sidebar; the XML update action remains in the Compendium directory header.
- **Must remain visible:** Sync button when its client setting is disabled; XML file input and Importieren button.
- **Theme scope:** Not applicable; no styling changed.
- **Visual reference:** `test-results/e2e-060-supernatural-sync--0f955--retaining-character-values-chromium/actor-sync.png` from the passing E2E run. The button, toast, sheet tabs, and sidebar render without clipping.

## Cases

### RV-01 — Sheet compendium update

- **Trace:** Actor-sheets synchronization scenarios; task 4.1.
- **Status:** pass.
- **Fixture/setup:** Create a disposable Held with a copy of Adamantium, stale text and empty Pre-Effects, and character-local selected skill/PW/group.
- **Visible player path:** Open the actor from the Actors directory and click **Charakter mit Kompendium synchronisieren** twice.
- **Expected visible result:** First click reports one synchronized Item; second reports that all Items are current.
- **Visual assertion:** The passing run captured the unchanged sheet and toast in `actor-sync.png`; no layout or theme change was expected.
- **State corroboration:** Persisted embedded Item has source Pre-Effects and `Automatisierung:` text; selected skill, stored PW, and group remain intact.
- **`page.evaluate` use:** Fixture creation, setting setup/restoration, and document inspection only; the sync action uses the visible button.
- **Console/page errors:** E2E collects and asserts none.
- **Evidence:** `e2e/cases/e2e-060-supernatural-sync-import/e2e-060-supernatural-sync-import.spec.ts`, two passing tests in 51.1 seconds.
- **Cleanup:** Delete the captured Actor ID and restore the captured client setting.
- **Result / unverified boundary:** Runtime path passed; ambiguous same-name selection is covered by unit tests, not this browser case.

### RV-02 — XML refresh of authored spell

- **Trace:** Importer refresh and beta note scenarios; task 4.2.
- **Status:** pass.
- **Fixture/setup:** Create a disposable world pack and a spell with Pre-Effects, zone, Item Active Effect, selected skill/PW/group, and an automation note.
- **Visible player path:** Open Compendiums, click **Update Regeln XML**, choose the test XML file, and click **Importieren**.
- **Expected visible result:** One entry reported as updated.
- **Visual assertion:** Existing dialog controls are visible and usable; no layout change was expected.
- **State corroboration:** Reload the client, then read the pack Item: new XML text/skill are present; automation, Item Active Effect, note, and local values persist.
- **`page.evaluate` use:** Disposable fixture setup, post-action persisted-state inspection, and cleanup only.
- **Console/page errors:** E2E collects and asserts none.
- **Evidence:** Same E2E file; existing `e2e-016-xml-import` regression also passed in 40.3 seconds.
- **Cleanup:** Delete the captured world pack ID (and its Item).
- **Result / unverified boundary:** Runtime path passed; newly imported XML entries still require manually authored automation, as specified.

## Teardown record

- **Created IDs removed:** The test's Actor and world compendium pack are deleted by captured IDs in `afterEach`.
- **Settings and documents restored:** `hideSyncKampfstileButton` restored; no shared Actor, scene, target, chat, or system pack changed.
- **Termination/failure cleanup verified:** Ordinary failures execute `afterEach`. A hard process termination would need fixture-specific recovery by the recorded unique Actor and pack names.

## Manual confirmation

No user confirmation was used as test evidence.

## Final assessment

- **Passed cases:** RV-01 and RV-02; existing E2E-016 regression.
- **Failed / blocked / not-run cases:** None in the required scope.
- **Unexpected browser diagnostics:** None in the passing run.
- **Runtime conclusion:** The sheet and XML update flows preserve their respective field ownership in the dedicated Foundry test world.
