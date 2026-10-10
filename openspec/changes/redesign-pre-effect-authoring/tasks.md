## 1. Verify Existing Editor Contract

- [x] 1.1 Verify ItemSheetV2/AppV2 rendering, actions and Item updates against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Inspect current summary/context sources and all nested delete handlers; map A1–A17 to the shared editor, spell-form and zone changes before editing.

## 2. Authoring UI

- [x] 2.1 Build card title/chips and grouped ordinary/advanced fields in the existing Handlebars partials, preserving every input name and saved value.
- [x] 2.2 Move delete outside `<summary>`, route labeled/tooltip icon buttons through distinct `data-action` targets, and align bounded form rows with sheet-local CSS, including `.ilaris-info` and consistent button hierarchy.
- [x] 2.3 Use `Initiativephasen`, configured damage display labels and unambiguous instant wording; remove misleading one-option controls without losing their values.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` for display labels, nested action routing and save payload while retaining existing persistence assertions.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` for card groups, advanced fields, delete/add and save/reopen; rerun `e2e-044-edit-sheet-information-architecture`.
- [x] 4.2 Run `npm install`, `npm test`, `npm run lint`; use `node utils/foundry-lifecycle.mjs Restart` and `Status` before focused E2E, then record runtime verification and review the diff.
