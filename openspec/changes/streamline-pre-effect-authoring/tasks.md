## 1. API and editor context

- [ ] 1.1 Verify against Foundry API docs (v14): `Item.update`, `ItemSheetV2` context/render, and ActiveEffect sheet rendering.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and reuse the existing editor draft/action helpers.
- [ ] 1.3 Audit current saved duplicate IDs and the `e2e-027` heading mismatch before changing assertions.

## 2. Implementation

- [ ] 2.1 Refactor `pre-effect-card.hbs` into one Wirkungen group with Schaden, Nebeneffekt, and Ilaris-Modifikator add choices.
- [ ] 2.2 Update `pre-effect-item.js` option context/save normalization to hide only damage-derived duplicate choices and preserve independent/unknown IDs.
- [ ] 2.3 Collapse irrelevant empty side-effect controls while keeping the independent no-damage add path visible.
- [ ] 2.4 Style the Foundry-duration notice in `ilaris-duration-tab.hbs` with accessible warning semantics and theme colors.

## 3. Unit Tests

- [ ] 3.1 Add/update the `scripts/items/sheets/_spec/` editor-context test for derived, independent, duplicate, and unknown side-effect IDs.
- [ ] 3.2 Add/update a focused duration-template/context assertion if its warning state is computed in JavaScript.

## 4. E2E Tests

- [ ] 4.1 Update `e2e-027-pre-effect-sheet-config` to assert the intended heading and all three add/save/reopen flows without weakening existing persistence checks.
- [ ] 4.2 Extend `e2e-027` to cast an independent no-damage side effect and verify its resistance request.
- [ ] 4.3 Extend `e2e-057-effect-config-ui` to verify the warning in Foundry light and dark themes.

## 5. Validation

- [ ] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [ ] 5.2 Use `node utils/foundry-lifecycle.mjs Status` and `Restart`, run the focused E2E cases, and inspect both themes.
- [ ] 5.3 Review the diff, test changes, and release notes; commit only task-owned files after required E2E passes.
