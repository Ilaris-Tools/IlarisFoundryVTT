## 1. Verify Core Effect Config

- [x] 1.1 Verify ActiveEffectConfig/AppV2 `TABS`, `PARTS`, submit and ActiveEffect duration fields against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.expandObject` patterns.
- [x] 1.2 Compare current Core duration template/context, Ilaris replacement and inherited tab IDs before changing the override.

## 2. Four-Tab Editor

- [x] 2.1 Replace duplicate `duration` tab entry and order/label the four tabs; retain inherited details/change behavior and remove redundant tab-context writes.
- [x] 2.2 Render Ilaris timing and editable Core `duration.value`, `duration.units`, `duration.expiry` in separate valid fieldsets with explicit non-Ilaris-mechanic note.
- [x] 2.3 Keep footer outside scrollable content, add modifier cards/semantic headings and verify colors remain as before.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/effects/_spec/active-effect-timing.test.js` for unique tab IDs/order and both duration submit paths, preserving existing timing tests.

## 4. E2E Tests

- [x] 4.1 Add focused effect-config E2E under `e2e/cases/` to save/reopen both duration groups, inspect explanatory note and reach footer after scrolling; rerun effect timing regressions.
- [x] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
