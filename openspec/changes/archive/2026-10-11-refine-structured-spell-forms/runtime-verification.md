# Runtime Verification: refine-structured-spell-forms

**Scope:** runtime-relevant
**Status:** complete — runtime, visual and global validation passed
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current working tree

## Applicability and traceability

The named group/form editor changes display names, technical IDs, cost labels and action placement. Requirement scenarios Existing group is selected for a form, Cost and technical ID are edited, and Actions and German labels are readable are covered by E2E-027 `named forms retain cost and group IDs when reordered and reopened`. Existing E2E-044 covers the shared nested form editor.

## Environment and API evidence

The parent ran the final batch after Foundry Restart through `utils/foundry-lifecycle.mjs`. E2E-027 imports exact-ID, uniquely named temporary Ignifaxius Items and restores the published HatAlles snapshot; two named groups/forms are authored only on that disposable document. No compendium source changed.

References: [AppV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [utilities](https://foundryvtt.com/api/v14/modules/foundry.utils.html), [wiki](https://foundryvtt.wiki/en/development/api). Core part-state synchronization preserves disclosed sections through distinct data-sync keys.

## UI acceptance contract and visual evidence

Reference mockup 02 and acceptance criteria section 2. Bezeichnung/Name titles cards with blank-name fallback. Gruppe uses display labels with stable ID values. Kostenwert has its own label. Reorder/delete icons sit beside the title with accessible labels; IDs start in closed Erweitert. Ordinary profile rows fit the default width, umlauts are correct, and existing colors/PARTS order remain.

The parent inspected the real screenshot against this contract. Reviewed copy: `docs/develop/ui-review/implemented/structured-spell-forms.png`. Original: `test-results/ui-authoring-final/e2e-027-pre-effect-sheet-c-31a85-when-reordered-and-reopened-chromium/structured-spell-forms.png`. Default-width containment is also asserted automatically.

## RV-01 — Named group, cost and order persist: pass

Visible path: Items directory → unique imported spell → Strukturierte Zaubermodifikationen → choose Schadensform by display label → set Kostenwert 7 → move Gegenzauber down → reopen → inspect selected group/cost and technical ID.

Assertions verify Antimagie/Gegenzauber titles, collapsed IDs, labeled cost, selection, reordered names and retained values. Saved ordered IDs are damage-form-key then counter-key; group damage-key and cost 7 survive without rewriting the form ID. page.evaluate is limited to fixture setup, corroborating state, containment and cleanup; form edits use visible controls.

## RV-02 — Shared structured form regression: pass

Existing E2E-044 cases and the E2E-038 contextual form-zone case passed. Aeolitus form profile/nested resistance remains usable. Shape and duration-source submissions keep the structured form disclosure open and relevant controls visible, while inactive alternatives persist.

## Diagnostics and teardown

E2E-027 collects console warnings/errors and page errors. Only exact baseline warnings classified by `e2e/shared/ui-diagnostics.ts` are accepted and attached; unknown warnings/errors/page errors remain failures. The final batch reported no unexpected diagnostics. Every imported Item's exact-ID deletion and Actor snapshot restoration completed with assertions. No setting was changed by the named-form case; other suite settings/scene fixtures were restored by their own checked teardown.

## Corrections and test integrity

The initial legacy data-document-id opener was replaced by visible double-click of the uniquely named Item's observed v14 directory entry. Core data-sync keys fix disclosure collapse during partial submission; runtime checks assert the section stays open without reopening it.

The independent reviewer reproduced omitted inactive nested summon configuration loss through the actual shared form handler. Optional branch normalization was corrected for base and form effects. Four parameterized handler tests cover omitted branches and partial unchecked creature data; a fifth checks explicit null/false/empty semantics. All focused item-sheet tests passed: four suites, 61 tests. Existing ID/name, cost, reorder and nested delete assertions remain intact.

## Final assessment

The parent ran `npm run test:e2e -- e2e-027-pre-effect-sheet-config e2e-038-spell-zone-lifecycle e2e-044-edit-sheet-information-architecture e2e-047-zone-target-filters e2e-048-wall-of-flames-zone --max-failures=1 --output=test-results/ui-authoring-final`: **33/33 passed in 4.6 minutes** after Restart. Visual acceptance passed. The final full unit suite passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review.
