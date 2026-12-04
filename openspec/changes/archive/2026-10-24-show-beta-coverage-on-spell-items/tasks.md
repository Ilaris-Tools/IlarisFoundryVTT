## 1. API and source checks

- [x] 1.1 Verify Item UUID, compendium provenance, and ItemSheetV2 context rendering against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers; record when the wiki is unavailable and use the official API as the source of truth.
- [x] 1.3 Confirm the reviewed ledger, existing generator, sheet, and screenshot sources and preserve current catalog prose.

## 2. Unit Tests

- [x] 2.1 Add generator tests for all 814 exact pack/ID entries and check-mode drift detection for both outputs.
- [x] 2.2 Add lookup tests for exact compendium identity, owned provenance, duplicate names, unknown IDs, and unavailable registry.
- [x] 2.3 Extend Item-sheet tests for the prepared read-only coverage context.

## 3. Implementation

- [x] 3.1 Extend the catalog generator to produce a deterministic JSON coverage registry and update both generated outputs.
- [x] 3.2 Implement the cached registry loader and exact-identity lookup helper.
- [x] 3.3 Render the German beta category and manual remainder in the supernatural Item sheet, with provenance wording on owned copies.
- [x] 3.4 Write the illustrated German beta guide and link it to the full catalog.

## 4. E2E Tests

- [x] 4.1 Add a Foundry E2E case for a partial compendium spell, a provenance-linked owned copy, and an unrelated same-name Item.
- [x] 4.2 Run Foundry lifecycle Status/Restart as needed and verify the case and a screenshot in the active theme.

## 5. Validation and handoff

- [x] 5.1 Run the generator in check mode, npm test, and npm run lint after npm install.
- [x] 5.2 Validate the OpenSpec change, review the task diff, and record any remaining limitations.
