## 1. Verify Zone Form Contract

- [ ] 1.1 Verify ItemSheetV2/AppV2 document/form APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [ ] 1.2 Inspect zone schema/default difficulty and hidden-field submission semantics; reuse shared rows from `redesign-pre-effect-authoring`.

## 2. Conditional Editor

- [ ] 2.1 Derive visibility for shape, lifecycle, duration source and movement resistance; render only applicable controls without erasing stored alternatives.
- [ ] 2.2 Correct German labels, remove duplicate empty attribute option, add visible hints and meaningful difficulty default, and align one pair per row.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` or adjacent zone-context spec for conditional flags/default and hidden-value round-trip.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e/cases/e2e-038-spell-zone-lifecycle/e2e-038-spell-zone-lifecycle.spec.ts` for shape/lifecycle/duration toggling and save/reopen; rerun `e2e-047-zone-target-filters` and `e2e-048-wall-of-flames-zone`.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
