## Why

The illustrated exercises help readers find the right controls in Foundry. The reference pages should offer the same orientation when a reader wants to look up one setting or action.

## What Changes

- Add focused Foundry screenshots beside relevant explanations in the three existing Pre-Effect reference pages. Cover the automation controls, a resistance check, and the creature picker.
- Reuse verified captures where their labels and results match the current text. Include a short caption and descriptive alt text. Keep the four exercises in the same journal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-pre-effect-quick-reference`: Show the relevant controls and outcomes directly on the lookup pages.

## Impact

- This is an additive change to the bundled [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and its existing [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) HTML. The images use local paths included in the release package. No new hooks, utilities, schema changes or mechanics are needed.
- Pack the journal in an isolated Foundry system copy. Rollback reverts the HTML and any newly included images, then repacks the compendium. The original journal and page IDs remain stable.

## Testing Impact

Check image references and alt text. Extend the packed journal's existing read test to check the screenshots on the three reference pages. One GM in the isolated E2E baseline suffices.

## Proposal Self-Review

Decision: **PASS**. The first increment covers the three existing lookup pages, their local images and the affected reference capability. The Foundry API evidence is linked above, and the packed journal test exercises the actual reader path. There is no migration. Rollback is by source revert and repack. Images follow the relevant explanation and retain the page order.
