# Runtime Verification: correct-resistance-talent-data

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** local worktree; C08 source, unit, and E2E edits present

## Applicability

The change corrects shipped resistance data consumed by the live spell-cast and resistance-dialog flow. Runtime verification must use the packed spell compendium and observe both the selected resistance pair and the resulting outcome. A second case checks the established GM fallback when a creature has no matching skill.

## Traceability

| Case  | Requirement scenario / task                                        | Player-visible behavior                                                                                                                                            |
| ----- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RV-01 | Shipped resistance entries / Fluch des Gewürms / tasks 4.1 and 5.2 | The imported spell opens a resistance dialog preselected to Selbstbeherrschung and Willenskraft; a failed resistance applies the shipped Handlungsunfähig outcome. |
| RV-02 | Creature-missing-skill fallback / tasks 4.2 and 5.2                | A creature without Selbstbeherrschung receives the GM's manual resistance decision; the UI shows no fabricated PW and the chosen branch resolves.                  |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`; GM session. E2E-026 uses `HatAlles`; E2E-060 uses `Testlauf-Npc` and `HatAlles`.
- **Actors, items, packs, and settings:** packed `Ilaris.zauberspruche-und-rituale` includes Fluch des Gewürms with Selbstbeherrschung/Willenskraft; the dedicated test world baseline is clean; `useTargetSelection` is restored after E2E-026.
- **Baseline IDs/state to restore:** E2E-026 snapshots HatAlles system data and embedded Items, captures initial Actor Active Effect IDs, dice source, chat state, and target-selection setting. E2E-060 tracks the temporary world Item, prompt message IDs, and initial creature Active Effect IDs, then checks the published baseline.
- **Restart action:** `PackAndRestart`, because four compendium `_source/` Items changed. Run `Status` immediately before the suite.
- **Foundry v14 API / wiki references consulted:** [CompendiumCollection `getDocuments`](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [Item `createEmbeddedDocuments`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and [community helper guidance for `foundry.utils.deepClone`](https://github.com/foundry-vtt-community/wiki.js/blob/main/development/api/helpers.md).

## UI acceptance contract

- **Affected surface(s):** Existing resistance dialog and GM manual-decision dialog; no layout change is proposed.
- **Required order / placement:** Not applicable; the source data changes the selected skill/talent only.
- **Must remain visible / unchanged:** Resistance dialog shows Selbstbeherrschung, selected Willenskraft, and difficulty 16. The manual dialog states the missing skill and offers the two existing outcome buttons without a PW.
- **Shared vs. concrete ownership:** Existing shared resistance flow; no sheet/template ownership changes.
- **Theme scope:** not applicable; no theme-sensitive presentation changes.
- **Visual reference:** Existing dialogs; E2E screenshots capture the selected pair and manual fallback.

## Cases

### RV-01 — Fluch des Gewürms selects the corrected resistance pair

- **Trace:** Shipped resistance entries scenario; tasks 4.1 and 5.2.
- **Status:** `passed`
- **Fixture/setup:** E2E-026 imports the packed Fluch des Gewürms source into HatAlles after asserting its configured pair. Actor snapshot cleanup removes the imported Item and restores Actor state.
- **Visible player path:** Open HatAlles sheet, cast Fluch des Gewürms, select the target, submit the spell, click the rendered resistance button, and inspect the real FertigkeitDialog.
- **Expected visible result:** Selbstbeherrschung is the selected skill, Willenskraft is selected as talent, and difficulty 16 is shown. A deterministic failure result applies the shipped Handlungsunfähig resistance outcome.
- **Visual assertion:** Screenshot `fluch-resistance-pair.png` records the rendered resistance dialog.
- **State corroboration:** Assert the created resistance outcome references the imported Item and has `resistanceOutcome: failure` plus `markerId: handlungsunfaehig`.
- **`page.evaluate` use:** Compendium source import and deterministic resistance-result selection only; casting and opening/inspecting dialogs remain visible UI actions.
- **Console/page errors:** Collected and asserted empty except the already accepted test-specific diagnostic.
- **Evidence:** E2E-026 test and its Playwright screenshot.
- **Cleanup:** Close applications, restore the actor snapshot (including exact embedded Item IDs), remove only newly created effects, restore dice and target-selection setting, and clear chat.
- **Result / unverified boundary:** E2E-026 passed with Willenskraft classified as a talent for Fluch des Gewürms.

### RV-02 — Corrected resistance pair enters creature fallback without a fabricated value

- **Trace:** Shipped resistance entries scenario; task 4.2.
- **Status:** `passed`
- **Fixture/setup:** E2E-060 imports the shipped Fluch source as a uniquely named temporary world Item and asserts Testlauf-Npc lacks the configured Selbstbeherrschung skill.
- **Visible player path:** Click the rendered resistance prompt and choose success or failure in the GM manual-decision dialog.
- **Expected visible result:** Dialog identifies Selbstbeherrschung and Fluch des Gewürms, shows no PW, and exposes the existing manual outcome buttons. Each choice resolves its corresponding outcome.
- **Visual assertion:** Screenshot `manual-resistance-success.png` and `manual-resistance-failure.png` records both dialog states.
- **State corroboration:** Verify outcome effects on Testlauf-Npc and no invented skill value.
- **`page.evaluate` use:** Import the shipped source and create the existing rendered-prompt fixture; opening the prompt and choosing a result use visible UI actions.
- **Console/page errors:** Captured; unexpected diagnostics fail the case.
- **Evidence:** E2E-060 test and its Playwright screenshots.
- **Cleanup:** Close applications, remove outcome effects linked to the exact temporary spell ID, delete only the created world Item and chat messages, and verify published baseline.
- **Result / unverified boundary:** E2E-060 passed the creature fallback without inventing a missing skill or talent value.

## Teardown record

- **Created IDs removed:** E2E-026 and E2E-060 removed their tracked temporary spell, chat messages, outcome effects, and embedded Item.
- **Settings, targets, documents, chat, map objects, and effects restored:** Their fixture teardowns restored test settings and actor state.
- **Termination/failure cleanup verified:** Both scoped E2E suites passed in the broad run.

## Manual confirmation

| Tester | Verified behavior                          | Result           | Remaining automated or unverified boundary              |
| ------ | ------------------------------------------ | ---------------- | ------------------------------------------------------- |
| —      | No separate manual confirmation requested. | `not-applicable` | Both cases passed automated Foundry runtime validation. |

## Final assessment

- **Passed cases:** RV-01 and RV-02 in E2E-026 and E2E-060.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** No unexpected product diagnostics in passing cases.
- **Runtime validation conclusion:** Corrected resistance data and the missing-creature-data decision path are verified.
