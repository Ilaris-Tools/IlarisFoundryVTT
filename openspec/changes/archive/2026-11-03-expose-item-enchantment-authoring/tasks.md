## 1. Item authoring and display

- [x] 1.1 Verify Item, ActiveEffect and ItemSheetV2 against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.2 Extend the Pre-Effect card and summary to display/edit supported Item targets and damage-type overrides.
- [x] 1.3 Show effective enchanted weapon damage type and source plus a German tooltip describing the actual enchantment changes, preserving base-value clarity.

## 2. Unit Tests

- [x] 2.1 Add item-target summary, supported-path, damage-type option and effect-derived tooltip tests.

## 3. E2E Tests

- [x] 3.1 Extend `e2e-049-weapon-enchantments` with Bannschwert source editor, weapon display and enchantment-tooltip assertions.
- [x] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; inspect diff and capture editor/weapon evidence.
