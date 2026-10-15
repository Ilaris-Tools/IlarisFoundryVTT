# Runtime Verification: make-llm-pre-effect-generation-reviewable

- **Scope:** runtime-relevant
- **Status:** complete
- **World:** `ilaris-e2e-world-v14363-r1`
- **Server:** `http://127.0.0.1:30000`
- **Source revision:** working tree on `feature/effect-extension-2`

## Applicability

The change alters a Foundry Item sheet, client settings use, persistent Item updates, and in-game journal data. Its core safety claim requires a real sheet and document transition.

## Traceability

| Case  | Requirement scenario / task                                          | Player-visible behavior                                                              |
| ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| RV-01 | Generate button; successful generation opens review; bounded partial | GM sees classification, manual remainder, and old/new values before any Item update. |
| RV-02 | GM accepts a fresh preview; cancel; invalid proposal                 | Selected update persists; cancel and no-op output preserve the Item.                 |
| RV-03 | Button hidden from non-GMs                                           | Configured player Item sheet has no generation control.                              |
| RV-04 | Existing Item-sheet regression                                       | Shared Pre-Effect and structured-form editors still work.                            |

## Preconditions and baseline

- **World / users:** dedicated r1 test world, GM and baseline player; active Scene is incidental.
- **Actors, items, packs, and settings:** `Bannbaladin` from `Ilaris.zauberspruche-und-rituale` is cloned as a uniquely named disposable world Item. Existing `llmApiUrl`, `llmApiKey`, and `llmModel` values are captured separately per client; provider traffic is intercepted in Playwright.
- **Baseline IDs/state to restore:** the temporary Item ID is captured and deleted; both clients' setting values are restored. `assertE2EBaseline()` checks the published world before setup.
- **Restart action:** `PackAndRestart` after the journal `_source` change and `Restart` after sheet code changes.
- **Foundry references consulted:** [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2.render](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [v14 utils namespace](https://foundryvtt.com/api/modules/foundry.utils.html), and [community wiki API guidance](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Surface:** supernatural Item sheet, Pre-Effects automation section.
- **Order:** existing automation controls and `🤖 Generieren` button, followed by the transient review; inside review: heading, classification, assessed rules and manual remainder, field comparisons and opt-in, accept/cancel controls.
- **Must remain visible:** ordinary Pre-Effect editor, zone editor, and structured spell modifications; generator absent from player and maneuver sheets.
- **Ownership:** the shared Pre-Effect partial hosts the review markup, but only `UebernatuerlichTalentSheet` supplies request, review context, and actions.
- **Theme scope:** existing Foundry theme; new CSS uses Foundry border tokens and adds no fixed colors.
- **Visual reference:** the written UI ordering in `proposal.md`; `llm-review.png` is captured by E2E-059 for inspection.

## Cases

### RV-01 — Preview and manual remainder

- **Trace:** successful generation and bounded-partial scenarios; E2E-059.
- **Status:** pass.
- **Fixture/setup:** GM, cloned `Bannbaladin`, intercepted OpenAI-compatible response.
- **Visible player path:** open Item sheet, open Pre-Effects, click `🤖 Generieren`.
- **Expected visible result:** classification, manual remainder, and comparison appear below the button; existing field replacement is unchecked.
- **Visual assertion:** heading and order asserted; overflow checked; `test-results/e2e-059-llm-pre-effect-rev-33873--op-player-has-no-generator-chromium/llm-review.png` inspected in the Foundry dark theme.
- **State corroboration:** `system.preEffects` remains unchanged while preview is shown.
- **`page.evaluate` use:** isolated Item/settings setup and document inspection only.
- **Console/page errors:** expected no-op error and manual-guidance warning are individually asserted; all other console errors, unexpected warnings, and page errors fail the test.
- **Evidence:** `e2e-059-llm-pre-effect-review.spec.ts` passed with screenshot and diagnostic assertions.
- **Cleanup:** captured Item ID deleted; client settings restored.
- **Result / unverified boundary:** provider interpretation of arbitrary house rules remains subject to GM review.

### RV-02 — Accept, cancel, invalid output

- **Trace:** accept/cancel/invalid proposal scenarios; E2E-059.
- **Status:** pass.
- **Visible player path:** opt into existing-field replacement and accept; generate another draft and cancel; generate a no-op draft.
- **Expected visible result:** review closes on accept/cancel; no-op is rejected.
- **State corroboration:** only the accepted marker label persists; later cancel and no-op retain it.
- **`page.evaluate` use:** Item state inspection only after visible actions.
- **Console/page errors:** deliberate no-op error is asserted exactly; no unexpected diagnostics.
- **Evidence:** E2E-059 passed after the no-op and manual-only cases were included.
- **Cleanup:** as RV-01.
- **Result / unverified boundary:** no real provider account or key is used.

### RV-03 — Player restriction

- **Trace:** button hidden from non-GMs; E2E-059.
- **Status:** pass.
- **Fixture/setup:** baseline player receives owner access to the temporary Item and has a configured placeholder API URL/key on their client.
- **Visible player path:** open the Item sheet and Pre-Effects section.
- **Expected visible result:** no generation button.
- **State corroboration:** no provider request is made from the player page.
- **`page.evaluate` use:** Item sheet opening for a temporary fixture; visibility assertion uses Playwright locator.
- **Evidence:** E2E-059 passed with a configured player client and owner access to the disposable Item.
- **Cleanup:** player client settings restored.
- **Result / unverified boundary:** none.

### RV-04 — Existing sheet regressions

- **Trace:** tasks 5.2 and 6.1; E2E-027 and E2E-037.
- **Status:** pass.
- **Evidence:** `e2e-027-pre-effect-sheet-config` and `e2e-037-structured-spell-modifications` passed, 20 tests total; no existing E2E assertions were changed.

## Teardown record

- **Created IDs removed:** E2E-059 cleanup removes its captured world Item ID.
- **Settings restored:** both clients' three LLM settings are restored in `finally`.
- **Termination/failure cleanup:** `finally` cleanup ran after earlier failed assertions and the final passing run. Baseline check passed at the start of each run.

## Final assessment

- **Passed cases:** RV-01 through RV-04.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics:** none; the two deliberate notifications are asserted separately.
- **Runtime validation conclusion:** PASS_WITH_NOTES. Deterministic UI and document checks establish preview-before-write, selective acceptance, cancellation, no-op rejection, manual guidance, and player restriction. Arbitrary provider interpretations still require GM judgment.
