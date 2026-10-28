## 1. Item authoring and display

- [ ] 1.1 Verify Item, ActiveEffect and ItemSheetV2 against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [ ] 1.2 Extend the Pre-Effect card and summary to display/edit supported Item targets and damage-type overrides.
- [ ] 1.3 Show effective enchanted weapon damage type and source, preserving base-value clarity.

## 2. Unit Tests

- [ ] 2.1 Add item-target summary, supported-path and damage-type option tests.

## 3. E2E Tests

- [ ] 3.1 Extend `e2e-049-weapon-enchantments` with Bannschwert source editor and weapon display assertions.
- [ ] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; inspect diff and capture editor/weapon evidence.
