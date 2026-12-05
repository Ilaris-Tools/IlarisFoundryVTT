## 1. API and editor context

- [x] 1.1 Verify against Foundry API docs (v14): `Item.update`, `ItemSheetV2` context/render, and ActiveEffect sheet rendering.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and reuse the existing editor draft/action helpers. (No helper-specific wiki result was available; retained the existing `deepClone`, `expandObject`, and Item update lifecycle.)
- [x] 1.3 Audit current saved duplicate IDs and the `e2e-027` heading mismatch before changing assertions.

## 2. Implementation

- [x] 2.1 Refactor `pre-effect-card.hbs` into one Wirkungen group with Schaden, Nebeneffekt, and Ilaris-Modifikator add choices.
- [x] 2.2 Update `pre-effect-item.js` option context/save normalization to hide only damage-derived duplicate choices and preserve independent/unknown IDs.
- [x] 2.3 Collapse irrelevant empty side-effect controls while keeping the independent no-damage add path visible.
- [x] 2.4 Style the Foundry-duration notice in `ilaris-duration-tab.hbs` with accessible warning semantics and theme colors.

## 3. Unit Tests

- [x] 3.1 Add/update the `scripts/items/sheets/_spec/` editor-context test for derived, independent, duplicate, and unknown side-effect IDs.
- [x] 3.2 Add/update a focused duration-template/context assertion if its warning state is computed in JavaScript. (Not applicable: the warning is static template content.)

## 4. E2E Tests

- [x] 4.1 Update `e2e-027-pre-effect-sheet-config` to assert the intended heading and all three add/save/reopen flows without weakening existing persistence checks.
- [x] 4.2 Extend `e2e-027` to cast an independent no-damage side effect and verify its resistance request.
- [x] 4.3 Extend `e2e-057-effect-config-ui` to verify the warning in Foundry light and dark themes.

## 5. Validation

- [x] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [x] 5.2 Use `node utils/foundry-lifecycle.mjs Status` and `Restart`, run the focused E2E cases, and inspect both themes.
- [x] 5.3 Review the diff, test changes, and release notes; commit only task-owned files after required E2E passes.
