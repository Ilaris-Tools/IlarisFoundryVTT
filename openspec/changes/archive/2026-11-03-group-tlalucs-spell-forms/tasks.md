## 1. Source and dialog

- [x] 1.1 Verify Item against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.2 Add one exclusive group to Tlalucs `_source` data and preserve stable form IDs.
- [x] 1.3 Render forms as a dedicated collapsible row before maneuvers with descriptions and effective profile; reject dual selection.
- [x] 1.4 Run `npm run pack-all` after compendium source changes.

## 2. Unit Tests

- [x] 2.1 Add one-form and invalid dual-form resolver tests.

## 3. E2E Tests

- [x] 3.1 Extend `e2e-037-structured-spell-modifications` for visible grouping and exclusivity.
- [x] 3.2 Run PackAndRestart before Foundry E2E, then `npm test` and `npm run lint`; inspect diff and capture dialog evidence.
