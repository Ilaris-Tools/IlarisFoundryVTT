## 1. API and source confirmation

- [ ] 1.1 Verify against Foundry API docs (v14) the Item source and Scene/Region document APIs used by the existing Zone path; confirm no Hook signature changes.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and retain existing `deepClone`-based profile handling.

## 2. Compendium authoring

- [ ] 2.1 Add `system.zone.scaling.distancePerQs: 4` to `Pand_monium_veNTD1rnQURhqGjs.json` without altering the base radius, _Unheilig_ filter, DOT, or movement resistance.
- [ ] 2.2 Run `npm run pack-all` after modifying `_source/` and review the generated compendium diff.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for the authored radius increment and the unchanged Pandämonium profile.
- [ ] 3.2 Verify QS 0/1/2 materialized radii (2/6/10) using the real geometry functions, following `scripts/combat/zones/_spec/zone-profile.spec.js`.
- [ ] 3.3 Run `npm install` before tests, then `npm test` and `npm run lint`.

## 4. E2E Tests

- [ ] 4.1 Use `node utils/foundry-lifecycle.mjs PackAndRestart`, then `Status`; re-run `e2e/cases/e2e-041-pandemonium-zone/e2e-041-pandemonium-zone.spec.ts` as regression evidence for the existing Zone flow. No new E2E case is required for this source-only scaling field.
- [ ] 4.2 Record the tested world, result, and any radius observation; diagnose failures without skipping or weakening the case.

## 5. Handoff

- [ ] 5.1 Review the diff, exclude unrelated work, and commit only after required E2E passes.
