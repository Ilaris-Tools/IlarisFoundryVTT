## 1. Verify Settings Contract

- [x] 1.1 Verify AppV2/DialogV2/ClientSettings access and save APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Inspect all 14 defaults, elemental side-effect label source and existing automation setting navigation before changing the view.

## 2. Settings Presentation

- [x] 2.1 Prepare damage rows with five headings, separate behavior chips and six localized elemental side-effect/check labels while retaining keys and CRUD.
- [x] 2.2 Align setting controls with labels, remove inline widths, make tab captions single-source and add a concise hint/compact group to the retained automation tab.
- [x] 2.3 Use `data-tooltip` plus accessible names on icon actions and verify default-window width without new colors.
- [x] 2.4 Correct the damage-type header's dark-theme text/background contrast using verified Foundry v14 theme colors, without changing the registry or introducing a palette.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/settings/_spec/damage-types.spec.js` for display model and unchanged registry serialization.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` for 14 defaults, six elemental effects, CRUD and tab navigation, restoring settings afterward.
- [x] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record default-width screenshot/runtime verification.
- [x] 4.3 Restart and check Foundry, rerun E2E-031 with a readable header capture, inspect the real screenshot, and update runtime evidence for the contrast correction.
