# Runtime Verification: generate-ballistic-spell-options

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** `shared worktree state; implementation in progress`

## Applicability

This change affects the GM Item review surface, saved Item fields, the supernatural casting dialog, and the target-defense flow. Runtime verification is required for both persistence after acceptance and the player-visible cast path.

## Traceability

| Case  | Requirement scenario / task                                                                                        | Player-visible behavior                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | LLM review scenarios: accepted Ignifaxius ballistic state and generated Gezielter Strahl; tasks 2.1, 2.2, 2.4, 4.1 | GM sees separate ballistic and form fields, explicit manual remainder, selectively accepts them, then reopens the Item and sees saved configuration.    |
| RV-02 | Selected Gezielter Strahl and form-not-selected scenarios; tasks 2.3, 4.2                                          | Caster can leave the form off or select it, choose a hit zone, cast at difficulty 8, and see the target defense gate and chosen zone in the resolution. |

## Preconditions and baseline

- **World / user / scene:** Dedicated E2E world; GM authoring and caster/target player path.
- **Actors, items, packs, and settings:** Ignifaxius Flammenstrahl; `Ilaris.zauberspruche-und-rituale`; caster `HatAlles`; target `Testlauf-Held`; target-selection automation enabled for the cast case.
- **Baseline IDs/state to restore:** E2E-059 temporary Item IDs; E2E-042 actor snapshot, target token ID, target-selection setting, chat, dice source, and user targets.
- **Restart action:** `Restart`, required after the code and template changes; parent coordinates lifecycle and runtime execution.
- **Foundry v14 API / wiki references consulted:** [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), and [community API guidance](https://foundryvtt.wiki/en/development/api). Updates use `Item.update`; form data uses session-local state and existing Foundry controls.

## UI acceptance contract

- **Affected surface(s):** GM Item pre-effect review and supernatural casting dialog.
- **Required order / placement:** GM opens the generator, reviews each proposed field and the still-manual rules, then selects fields to accept. In the casting dialog, the form choice precedes the conditional hit-zone selector.
- **Must remain visible / unchanged:** Separate field-level choices, the no-form baseline, the selected -4 difficulty, the selected zone, and the existing ballistic defense notice.
- **Shared vs. concrete ownership:** Shared proposal/review data is field-scoped; the Item sheet owns review layout. The supernatural dialog owns the cast form control.
- **Theme scope:** `not applicable`; no theme-specific styling or color change is part of this implementation.
- **Visual reference:** Existing GM review and cast surfaces; the ordering above is the written acceptance contract.

## Cases

### RV-01 — Accept generated Ignifaxius fields and reopen the Item

- **Trace:** LLM review scenarios; tasks 2.1, 2.2, 2.4, 4.1.
- **Status:** `passed`
- **Fixture/setup:** Stub the completion endpoint with a proposal containing `ballistic.enabled`, a profile-only `Gezielter Strahl` form, and manual flight/cover consequences. Create a temporary Item from the Ignifaxius compendium source.
- **Visible player path:** Open the GM Item sheet, generate the proposal, inspect the two independent field controls and the manual remainder, select each desired field, accept, close the sheet, then reopen it.
- **Expected visible result:** Review does not write before acceptance. Accepted data contains `ballistic.enabled === true` and a `Gezielter Strahl` form with difficulty `-4` and `aimedHitZone.enabled === true`; unrelated forms remain present. The reopened sheet displays the accepted form.
- **Visual assertion:** Review controls appear after the generator control; no clipping; reopened Item shows the accepted form. Capture `llm-review.png` and an Item reopen screenshot under E2E output.
- **State corroboration:** Inspect Item data after acceptance and after reopen. Check that unrelated existing `spellModifications` remain unchanged.
- **`page.evaluate` use:** Fixture creation, post-acceptance Item inspection, and teardown only; GM generation and review acceptance remain visible UI actions.
- **Console/page errors:** Collect console warnings/errors and page errors; investigate all unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-059-llm-pre-effect-review/e2e-059-llm-pre-effect-review.spec.ts`.
- **Cleanup:** Delete both temporary Item IDs and restore LLM settings; close both browser contexts.
- **Result / unverified boundary:** E2E-059 passed: accepting the generated proposal persisted ballistic fields and Gezielter Strahl; cancel and rejection paths stayed unchanged.

### RV-02 — Cast with and without Gezielter Strahl

- **Trace:** Selected Gezielter Strahl and form-not-selected scenarios; tasks 2.3, 4.2.
- **Status:** `passed`
- **Fixture/setup:** Use the published Ignifaxius caster/target fixture, enable target-selection automation for the case, add the supported profile-only form to the caster's Item, and set deterministic dice.
- **Visible player path:** Open the spell dialog without the form and verify its hit-zone control is absent. Reopen, select Gezielter Strahl, choose `Kopf`, cast, then resolve the visible `Nicht verteidigen` target action.
- **Expected visible result:** Without the form, no aimed-zone control or override appears. With it, the cast summary reports difficulty `8` from base `12` plus `-4`, asks for a zone, shows `Kopf`, and waits for the target defense decision before applying the Pre-Effect. The resolved target message associates `Kopf` with the target.
- **Visual assertion:** Inspect the rendered dialog for visible form/zone controls and no overflow; capture the selected form state. Theme check is not applicable.
- **State corroboration:** Verify no target damage before defense resolution, then confirm the target Pre-Effect and the resolution message after `Nicht verteidigen`; actor snapshot and target token are restored.
- **`page.evaluate` use:** Fixture setup, deterministic dice, state inspection, and cleanup only; selecting the form, choosing the zone, casting, and resolving defense use visible controls.
- **Console/page errors:** Collect console warnings/errors and page errors; investigate all unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-042-ballistic-spell-resolution/e2e-042-ballistic-spell-resolution.spec.ts`.
- **Cleanup:** Remove exact test token ID, restore actor snapshot, dice source, target-selection setting, targets, and chat.
- **Result / unverified boundary:** E2E-042 passed the cast with and without Gezielter Strahl, including the target defense outcome.

## Teardown record

- **Created IDs removed:** E2E-059 and E2E-042 removed their temporary spell Items and outcome documents by recorded IDs.
- **Settings, targets, documents, chat, map objects, and effects restored:** Their fixture teardowns restored actor state, targets, and chat.
- **Termination/failure cleanup verified:** Both scoped E2E suites passed in the broad run.

## Manual confirmation

| Tester | Verified behavior                          | Result           | Remaining automated or unverified boundary |
| ------ | ------------------------------------------ | ---------------- | ------------------------------------------ |
| —      | No separate manual confirmation requested. | `not-applicable` | Both scoped browser cases passed.          |

## Final assessment

- **Passed cases:** RV-01 and RV-02 in E2E-059 and E2E-042.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** No unexpected product diagnostics in passing cases.
- **Runtime validation conclusion:** Generated ballistic options and their cast behavior are verified; unsupported rules remain review-only.
