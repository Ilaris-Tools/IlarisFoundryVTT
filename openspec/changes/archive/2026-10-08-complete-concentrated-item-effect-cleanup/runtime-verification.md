# Runtime Verification: complete-concentrated-item-effect-cleanup

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `e318abc8` plus this change's working-tree edits

## Applicability

Concentration cleanup changes persisted Item-owned ActiveEffects and an Item's prepared values after visible casting and interruption. Unit tests alone cannot establish the Foundry document and sheet behavior.

## Traceability

| Case  | Requirement scenario / task                                                      | Player-visible behavior                                                                         |
| ----- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| RV-01 | `Item effect is the only artifact`; `Concentrated Item buff ends`; tasks 4.1–4.2 | A subsequent cast ends the old concentrated Item buff while leaving the weapon or armor usable. |
| RV-02 | `Damage disturbance interrupts an Item application`; tasks 4.1–4.2               | A failed concentration disturbance ends the Item buff and restores its prepared value.          |
| RV-03 | `Multiple casts share an Item`; `Non-concentrated Item buff persists`; task 4.1  | Ending one application does not remove an independent effect or the owned Item.                 |

## Preconditions and baseline

- **World / user / scene:** Dedicated v14 E2E world at port 30000, active GM, and active Scene. The E2E fixture logs in through `createE2ESession` and asserts the published world baseline before taking a snapshot.
- **Actors, items, packs, and settings:** `HatAlles`; source Item UUID `Compendium.Ilaris.zauberspruche-und-rituale.Item.QWvcmxbDxTgNnA33`; cloned concentrated Adamantium Item `E2E Konzentriertes Adamantium`; test weapons `E2E Konzentrationswaffe 1/2`. The test temporarily clears the published Actor's placeholder `Test` weapon property, then restores all Item sources from the snapshot.
- **Baseline IDs/state to restore:** `captureActorDefaultSnapshot` records the exact Actor ID, every owned Item ID/source, and Actor system source. The test stores `firstWeaponId`, `secondWeaponId`, the independent effect ID, both concentrated effect IDs/application IDs, initial Actor effect IDs, and the dice source in runtime variables; cleanup compares against these IDs and restores the published baseline. No setting or Combat is changed.
- **Restart action:** `Status` found Foundry unavailable, so `Start` launched the updated system; a second `Status` confirmed readiness. No `_source/` pack changed.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [updateDocument Hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), and [community wiki API guide](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

Not applicable to UI layout: this change alters effect lifecycle without changing a rendered control, ordering, styling, or theme. Existing cast and effect surfaces remain the visible path and result to assert.

## Cases

### RV-01 — Subsequent cast ends an Item-only concentration effect

- **Trace:** `Item effect is the only artifact`; `Concentrated Item buff ends`; tasks 4.1–4.2.
- **Status:** `pass`
- **Fixture/setup:** Create a test-owned concentrated Item-target spell and eligible owned Item; record created IDs and source/prepared values.
- **Visible player path:** Open the spell from the caster sheet, choose the owned Item in the cast dialog, cast successfully, then start another spell or skill roll through its visible control.
- **Expected visible result:** The first Item buff disappears from the Item/effect surface; the second action proceeds; the Item remains accessible.
- **Visual assertion:** No new layout contract; assert the existing control and effect row are visibly reachable. Capture a screenshot only if the case changes or exposes unexpected rendering.
- **State corroboration:** The matching Item-owned ActiveEffect ID disappears; source value remains fixed and prepared value returns to source-derived state; Item ID persists.
- **`page.evaluate` use:** Fixture setup, state inspection, and cleanup only; no cast or interruption action.
- **Console/page errors:** Record and investigate unexpected diagnostics.
- **Evidence:** `e2e-048-concentrated-item-effect.spec.ts`, first test; final Playwright run 2/2 passed. It observed hardness 3→6→3, damage bonus 0→2→1 after removal, exact old-effect deletion, exact independent ID survival, and a visible Item effect row. The prior E2E-048, E2E-049, and E2E-053 regression run passed 5/5.
- **Cleanup:** Shared snapshot restoration removes only test-created Item IDs and restores Actor/Item sources, dice source, and chat; `assertE2EBaseline` passed in teardown.
- **Result / unverified boundary:** Passed for non-transferred Item effects. Transferred variants are covered by unit tests, not this runtime case.

### RV-02 — Failed disturbance ends an Item-only concentration effect

- **Trace:** `Damage disturbance interrupts an Item application`; tasks 4.1–4.2.
- **Status:** `pass`
- **Fixture/setup:** Recreate a test-owned Item-only concentrated cast and a deterministic failed disturbance condition.
- **Visible player path:** Cast through the real sheet/dialog, trigger the documented disturbance, and resolve the Willenskraft prompt through visible controls.
- **Expected visible result:** On failed disturbance, the Item effect is gone and its prepared buff no longer appears.
- **Visual assertion:** No new layout contract; verify the existing effect result through the rendered Item/effect surface.
- **State corroboration:** Item and source data remain; only matching effect IDs disappear.
- **`page.evaluate` use:** An existing E2E low-level damage injection may be used only to establish the disturbance edge, if no visible damage UI can create the deterministic event; the cast and failure roll remain visible.
- **Console/page errors:** Record and investigate unexpected diagnostics.
- **Evidence:** `e2e-048-concentrated-item-effect.spec.ts`, second test; final Playwright run 2/2 passed. The visible Willenskraft dialog showed difficulty 24 and the failed roll removed the exact Item effect; hardness returned 6→3 and damage bonus 2→0 while source values stayed unchanged.
- **Cleanup:** Shared snapshot restoration returns health, Item sources, dice source, and chat; `assertE2EBaseline` passed in teardown.
- **Result / unverified boundary:** Passed. Deterministic injury used the existing shared damage helper as low-level edge setup; the disturbance prompt and roll remained visible.

### RV-03 — Independent Item application survives interruption

- **Trace:** `Multiple casts share an Item`; `Non-concentrated Item buff persists`; task 4.1.
- **Status:** `pass`
- **Fixture/setup:** Add a second, independently identified Item effect to the selected Item and record both IDs.
- **Visible player path:** Apply the concentrated buff through a visible cast, then interrupt it through the visible path used in RV-01 or RV-02.
- **Expected visible result:** The unrelated buff remains available on the Item after concentration ends.
- **Visual assertion:** No layout change; assert the independent effect row remains visible.
- **State corroboration:** The independent effect ID remains, while the matching concentration effect ID is absent.
- **`page.evaluate` use:** Independent effect fixture setup and inspection only.
- **Console/page errors:** Record and investigate unexpected diagnostics.
- **Evidence:** First new E2E test; exact independent effect ID remained on the same first weapon after the concentrated effect ID disappeared, its visible effect row remained, and the second concentrated application on a different weapon remained active.
- **Cleanup:** The independent effect belonged to a test-created weapon removed by snapshot restoration; published baseline assertion passed.
- **Result / unverified boundary:** Passed.

## Teardown record

- **Created IDs removed:** The test-created spell and weapon IDs are captured by the Actor snapshot delta and removed; new Actor effect IDs are compared with initial IDs and deleted. The independent Item effect ID is removed with its test-created Item. No broad name-based deletion is used.
- **Settings, targets, documents, chat, map objects, and effects restored:** Actor source and all original Item sources restored through `restoreActorFromDefaultSnapshot`; dice source and chat restored/cleared by fixture helpers. The tests make no setting, Token, Region, or Combat changes.
- **Termination/failure cleanup verified:** `afterEach` uses `runE2ECleanups`, which runs cleanup after ordinary failures; both diagnostic-investigation failures and the final passing run reached teardown with a successful published baseline assertion. Process termination remains outside JavaScript `finally`; the next run checks the baseline before mutating it.

## Manual confirmation

None requested or received.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03. New E2E: 2/2; existing E2E-048/E2E-049/E2E-053 regressions: 5/5.
- **Failed / blocked / not-run cases:** None after final run.
- **Unexpected console diagnostics and disposition:** The first diagnostic-enabled run exposed the published test Actor's invalid placeholder `Test` weapon property and Foundry v14's numeric `#mode` compatibility warning from the pre-existing `item-target-effects.js` preparation path. The test temporarily removes the invalid fixture property and restores it afterward. It accepts only the exact known `#mode` warning at that call site and fails on every other browser warning or error. The warning is a pre-existing compatibility issue outside this concentration cleanup change; it should be addressed in a separate Item-effect modernization task before Foundry v16.
- **Runtime validation conclusion:** The visible concentration interruption paths remove only the matching Item effect, preserve the Item and independent effect, and restore prepared values. No functional runtime blocker found.
