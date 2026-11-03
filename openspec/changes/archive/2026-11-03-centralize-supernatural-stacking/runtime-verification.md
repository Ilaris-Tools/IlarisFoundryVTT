# Runtime Verification: centralize-supernatural-stacking

**Scope:** runtime-relevant
**Status:** passed with migration note
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** original-world migration on `http://127.0.0.1:30000`; isolated E2E clone on `http://127.0.0.1:30001`
**Source revision:** `feature/effect-extension-2` worktree

## Applicability

The world setting, modifier result, ActiveEffect and spell editors, packed spells, and existing test-world documents change.

## Traceability

| Case  | Requirement scenario / task          | Visible outcome                                                                                                                   |
| ----- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Rule-aware modifier policy; task 4.1 | Combat ledger selects the strongest positive and negative supernatural components in Ilaris mode, then adds them in Foundry mode. |
| RV-02 | No local policy; task 4.2            | Neither spell Pre-Effect nor ActiveEffect editor has a local stacking choice.                                                     |
| RV-03 | Pre-release migration; task 2.5      | Existing test-world owned spells and ActiveEffects no longer store local stacking keys.                                           |

## Preconditions and baseline

- **World / user / scene:** Dedicated E2E world, GM; `Testlauf-Held` for melee checks.
- **Existing user data:** The original test world contained three additional `HatAlles` Items compared with the published baseline (`Tlalucs Odem Pestgestank`, `Niederwerfen`, and `Balsam Salabunde`). They were preserved. Browser tests use a private copy of the published baseline because removing and restoring those Items in the live world was rejected by automatic approval review.
- **Actors, items, packs, and settings:** Snapshot `supernaturalEffectStacking`; inventory source packs, owned Items, Actor and Item ActiveEffects before migration.
- **Baseline IDs/state to restore:** Temporary effect IDs and world setting. Keep a full backup of every migrated document's original source for rollback.
- **One-time migration backup:** `C:\Users\padiq\AppData\Local\Temp\ilaris-b03-world-backup-1793280773953.json` holds the complete sources of the 18 affected world documents. The migration used Foundry Document APIs; a post-migration audit found zero local stacking keys in world documents and 1,690 packed Items.
- **Restart action:** `Status`, then `PackAndRestart` because `_source` data changed.
- **API references:** [Actor.allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [community API guidance](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surfaces:** Spell Pre-Effect card and ActiveEffect modifier tab.
- **Required order / placement:** Existing modifier fields remain in their current order after removing the local stacking row.
- **Must remain visible:** World setting and modifier ledger with selected/suppressed reasons.
- **Shared vs. concrete ownership:** World policy is shared resolver behavior; each editor owns its concrete markup.
- **Theme scope:** Current dark E2E theme; no theme-specific color change.
- **Visual reference:** Written acceptance in delta specs and existing e2e-027/e2e-057 surfaces.

## Cases

### RV-01 — World policy decides the result

- **Trace:** `rule-aware-active-effect-modifiers`; task 4.1.
- **Status:** passed.
- **Fixture/setup:** Create tracked temporary ordinary and supernatural effects on `Testlauf-Held`; snapshot setting.
- **Visible player path:** Open the actor's melee attack dialog, expand the suppression explanation, switch world setting, and reopen the dialog.
- **Expected visible result:** Ilaris shows strongest positive and negative supernatural modifiers and ordinary additive bonus; Foundry shows all.
- **Visual assertion:** Rows and disclosure are readable without clipping; capture real dialog screenshot.
- **State corroboration:** Inspect resolved values and effect document modifiers after the UI assertion.
- **`page.evaluate` use:** Fixture setup, result inspection, cleanup, and world-setting change only.
- **Console/page errors:** Investigate unexpected messages.
- **Evidence:** `e2e-031-supernatural-effect-stacking` output and screenshot.
- **Cleanup:** Delete only captured temporary effect IDs and restore setting.
- **Result / unverified boundary:** Passed in E2E-031 on the isolated Foundry world; the global setting selected the expected ledger components.

### RV-02 — Editors expose no local override

- **Trace:** `rule-aware-active-effect-modifiers`; task 4.2.
- **Status:** passed.
- **Fixture/setup:** Existing test spell and disposable ActiveEffect.
- **Visible player path:** Open the spell Pre-Effect editor and ActiveEffect modifier tab, save and reopen a modifier.
- **Expected visible result:** No local Stapelung dropdown; values persist and the ledger still displays source and result.
- **Visual assertion:** Check field order and clipping in real Foundry sheets; save screenshots.
- **State corroboration:** Inspect saved modifier keys after reopen.
- **`page.evaluate` use:** Fixture setup, inspection, cleanup only.
- **Console/page errors:** Investigate unexpected messages.
- **Evidence:** `e2e-027` and `e2e-057` outputs/screenshots.
- **Cleanup:** Restore test spell and delete disposable effect by ID.
- **Result / unverified boundary:** Passed in E2E-027 and E2E-057. The editors did not expose or persist a local stacking policy.

### RV-03 — Existing test-world data is migrated

- **Trace:** Migration requirement; task 2.5.
- **Status:** passed with note.
- **Fixture/setup:** Inventory and back up all affected owned Item and ActiveEffect sources before edits.
- **Visible player path:** Reopen an existing owned spell and Actor effect after migration; observe normal modifier UI and effect result.
- **Expected visible result:** The same configured spell/effect remains usable with no legacy local choice.
- **Visual assertion:** Normal editor presentation after reload; no overflow.
- **State corroboration:** Assert zero local `stacking` keys in packed Item entries and owned Items/effects, including nested forms.
- **`page.evaluate` use:** One-time administrative migration through Foundry Document APIs and inspection; no player action replaced.
- **Console/page errors:** Investigate unexpected messages.
- **Evidence:** Backup path, inventory counts, post-migration audit, E2E output.
- **Cleanup:** Persistent migration is intentional; backup retained for rollback.
- **Result / unverified boundary:** The original world migration updated 18 documents through Foundry APIs; the post-migration inventory found zero local stacking keys in world documents and 1,690 packed Items. The original world was not used for browser E2E because its additional user Items were preserved; the isolated baseline supplied the UI evidence.

## Teardown record

- **Created IDs removed:** Passing E2E cases removed their recorded temporary Items, effects, and chat messages.
- **Settings and documents restored:** E2E world settings and fixtures were restored by case teardown. The original-world migration is intentionally retained; its complete pre-migration source backup is listed above.
- **Failure cleanup verified:** The failed first E2E-039 attempt was traced to an empty caster energy pool, corrected by deterministic setup and restoration, and passed 3/3 on rerun.

## Final assessment

- **Passed cases:** RV-01 and RV-02; RV-03 data audit passed with the original-world UI boundary noted above.
- **Failed / blocked / not-run cases:** None in the final focused cases. The broad run passed 67/68, then corrected E2E-039 passed 3/3; E2E-027 and E2E-057 passed 19/19 on the final visual rerun.
- **Unexpected console diagnostics and disposition:** No product error was observed in the passing cases. Browser launch failures in an unprivileged rerun were resolved by rerunning the focused suites with the required Windows process permissions.
- **Runtime validation conclusion:** The global stacking policy, editor removal, packed migration, and world-document audit are verified. The original world retains its user Items and migrated data.
