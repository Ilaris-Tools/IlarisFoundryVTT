## 1. Verify Form Contract

- [ ] 1.1 Verify ItemSheetV2/AppV2 input and action APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [ ] 1.2 Inspect structured group/form data and implement after `redesign-pre-effect-authoring` so its shared row/button style is reused.

## 2. Form Presentation

- [ ] 2.1 Build group display-name options retaining IDs; label `profile.cost.value` and title cards from name/designation with a blank fallback.
- [ ] 2.2 Move IDs under `Erweitert`, correct umlauts and put accessible reorder/delete buttons beside their cards without changing data operations.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` for ID/name mapping, cost field and reorder payload without weakening existing tests.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` for selecting/reordering a form and save/reopen of cost and group key.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
