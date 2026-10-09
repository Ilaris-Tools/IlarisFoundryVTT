## 1. Verify Core Effect Config

- [ ] 1.1 Verify ActiveEffectConfig/AppV2 `TABS`, `PARTS`, submit and ActiveEffect duration fields against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.expandObject` patterns.
- [ ] 1.2 Compare current Core duration template/context, Ilaris replacement and inherited tab IDs before changing the override.

## 2. Four-Tab Editor

- [ ] 2.1 Replace duplicate `duration` tab entry and order/label the four tabs; retain inherited details/change behavior and remove redundant tab-context writes.
- [ ] 2.2 Render Ilaris timing and editable Core `duration.value`, `duration.units`, `duration.expiry` in separate valid fieldsets with explicit non-Ilaris-mechanic note.
- [ ] 2.3 Keep footer outside scrollable content, add modifier cards/semantic headings and verify colors remain as before.

## 3. Unit Tests

- [ ] 3.1 Add or extend `scripts/effects/_spec/ilaris-effect-config.spec.js` for unique tab IDs/order and both duration submit paths, preserving existing timing tests.

## 4. E2E Tests

- [ ] 4.1 Add focused effect-config E2E under `e2e/cases/` to save/reopen both duration groups, inspect explanatory note and reach footer after scrolling; rerun effect timing regressions.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
