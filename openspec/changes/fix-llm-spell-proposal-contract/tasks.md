## 1. Contract and UI

- [ ] 1.1 Verify Item/ItemSheetV2 methods against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [ ] 1.2 Make prompt examples and validator agree: omit absent `avoidTest`, preserve valid enabled tests, and describe inherited side effects and existing ballistic profile.
- [ ] 1.3 Move the whole-spell generator control before Automation and keep preview/permission behavior.

## 2. Unit Tests

- [ ] 2.1 Update LLM prompt/validator tests for Ignifaxius, no-resistance omission, invalid disabled object and supported resistance.

## 3. E2E Tests

- [ ] 3.1 Extend `e2e-059-llm-pre-effect-review` with control order, invalid-response safety, GM access and player non-access.
- [ ] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; inspect diff and capture editor evidence.
