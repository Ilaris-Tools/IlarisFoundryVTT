# Runtime Verification: show-all-associated-profane-talents

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Source revision:** working tree on `feature/effect-extension-2`

## Applicability and traceability

The profane skill and resistance dialogs show all associated talents, whether bought or not. `e2e-006` covers a bought talent, an unbought talent, explicit no-talent selection, PW/PW(T), a talent-specific modifier, preview, and chat result. `e2e-026` covers preselection of bought and unbought resistance talents plus the existing absent-talent and attribute paths.

## Preconditions and UI contract

- **World / user / data:** dedicated Foundry v14 world, GM, `HatAlles`, and configured `talentePacks`.
- **Baseline:** the three user-owned B03 documents on `Testlauf-Held` were backed up with their full source JSON, removed temporarily by their exact IDs with user authorization, then restored. Original IDs and all non-timestamp fields were verified. Foundry regenerated only `_stats.createdTime` and `_stats.modifiedTime` during recreation; the full pre-test source remains in a local backup.
- **Lifecycle:** `Status` and `Restart` completed before E2E.
- **API evidence:** official Foundry Actor, embedded Document, CompendiumCollection#getIndex, and ApplicationV2 documentation informed fixture and dialog access. No new low-level data-layer access was introduced.
- **UI order:** the existing talent selector stays between Schips and Situation. Explicit no-talent selection precedes named talents; named options mark `erworben` or `nicht erworben` and PW/PW(T). Other dialog controls remain visible.

## RV-01 — Profane talent selection

**Status:** passed. The `e2e-006` suite passed all five cases. The new case selected a configured unbought talent through the visible dialog, showed Basis PW and its contextual +2 effect, rolled through the visible control, and checked the chat talent name and formula. Existing cases covered bought PW(T), no-talent PW, dice combinations, and roll mode. The E2E-created effect and messages were removed by recorded IDs.

## RV-02 — Resistance preselection

**Status:** passed. The relevant `e2e-026` cases passed after verifying that configured bought and unbought talents remain selected in the resistance dialog with their correct PW mode. The full `e2e-026` suite passed except for two assertion mismatches in its first run; those assertions were corrected to the requested ownership label and to classify the known test-world weapon warning. Their targeted rerun passed. Test fixture state and settings were restored.

## Evidence and diagnostics

- `e2e-006`: 5/5 passed; `e2e-026`: the affected cases passed across the full and rerun executions.
- `npm test`: 90/90 suites, 1229/1229 tests passed; `npm run lint` passed.
- The warning `Waffeneigenschaft "Test" not found - skipping` is pre-existing test-world data and is classified only by exact text. No other unexpected console or page errors remained in successful runs.
- Screenshots were captured by the Playwright cases for the unbought talent and resistance dialog. The visible flows were exercised; `page.evaluate` was used for fixture setup, state inspection, and cleanup.

## Final assessment

Runtime requirements passed. The user-owned B03 documents are present again with their original IDs and application data; only Foundry-generated document timestamps changed during API restoration.
