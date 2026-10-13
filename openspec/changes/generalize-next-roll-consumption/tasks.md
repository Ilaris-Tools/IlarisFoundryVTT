## 1. API and roll-boundary audit

- [ ] 1.1 Verify against Foundry API docs (v14) the Actor, Item, ActiveEffect methods and data used for charge persistence.
- [ ] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers and record why the existing semantic resolver remains necessary.
- [ ] 1.3 Identify every actual roll completion boundary, including MR, and distinguish previews, cancellations, and hook vetoes.

## 2. Shared one-shot runtime

- [ ] 2.1 Add declarative `ilarisRollConsumption` materialization and a shared snapshot/consume helper reusing semantic modifier results.
- [ ] 2.2 Integrate consumption at skill, attribute, spell/liturgy, MR, melee, and ranged roll boundaries without altering existing armed-attack charges.
- [ ] 2.3 Add explicit physical-activity selection for skill rolls and cast-time skill selection for variable Mirakel, using feature-specific Handlebars templates.

## 3. Source data and guidance

- [ ] 3.1 Author all 32 Mirakel `_source/` Items with their correct +4 selector and one-shot marker.
- [ ] 3.2 Author Aufpeitschender Klang `_source/` Item for the next matching physical activity or attack.
- [ ] 3.3 Update the quick reference, inventory, deferred-mechanics note, and feasibility audit for the implemented behavior.
- [ ] 3.4 Run `npm run pack-all` after all compendium `_source/` changes.

## 4. Unit Tests

- [ ] 4.1 Add shared helper unit tests for selector matching, selected/suppressed modifiers, failed rolls, multiple components, repeated charges, and Actor/Item ownership.
- [ ] 4.2 Add dialog boundary tests for cancellation, hook veto, skill, attribute, spell/liturgy, MR, melee, and ranged rolls.
- [ ] 4.3 Add source data tests for all 32 Mirakel and Aufpeitschender Klang; preserve existing armed-attack regression tests.
- [ ] 4.4 Run `npm test` and `npm run lint`; diagnose failures against the specs before changing any test.

## 5. E2E Tests and handoff

- [ ] 5.1 Use `node utils/foundry-lifecycle.mjs PackAndRestart` and `Status` for the local E2E world.
- [ ] 5.2 Add/run a Mirakel E2E case: cast, unrelated roll, matching roll, visible marker removal.
- [ ] 5.3 Add/run an Aufpeitschender Klang E2E case across physical skill and attack rolls with restored Actor state.
- [ ] 5.4 Review the diff, record risk-based review, and commit only task files after required E2E passes.
