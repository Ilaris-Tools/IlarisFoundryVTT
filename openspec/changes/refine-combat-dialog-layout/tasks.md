## 1. Verify Dialog Contract

- [ ] 1.1 Verify AppV2/DialogV2/Roll and action signatures against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [ ] 1.2 Trace existing roll-mode values, summary action datasets and result-card CSS so labels/markup can change without math or color changes.

## 2. Combat Dialogs

- [ ] 2.1 Give roll modes German display text, render hints below controls, isolate Bannung and MR correctly, and give Manöver a heading/disclosure list.
- [ ] 2.2 Correct ranged size-class label; convert summary click targets to buttons; introduce spell-specific semantic class while retaining existing accent.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/combat/_spec/combat-dialog-handlers.spec.js` for unchanged submitted values/actions and MR independence.

## 4. E2E Tests

- [ ] 4.1 Add/extend focused attack and spell dialog cases under `e2e/cases/` for labels, independent MR and completed roll; rerun affected combat result cases.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and compare result-card appearance with mockup 05/current screen.
