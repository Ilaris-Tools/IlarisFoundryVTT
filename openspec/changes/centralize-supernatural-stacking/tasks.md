## 1. Contract and API

- [ ] 1.1 Verify against Foundry API docs (v14): `Actor.allApplicableEffects`, ActiveEffect fields, and `ClientSettings.get`.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse the existing resolver and effect collection.
- [ ] 1.3 Audit all shipped and fixture `stacking: add` supernatural modifiers, including Fesselranken and Bannschwert, against their rule text.

## 2. Implementation

- [ ] 2.1 Make the world mode alone select supernatural competition in the resolver, ignoring persisted local stacking flags while keeping ordinary/Vorteil additive.
- [ ] 2.2 Remove local stacking controls from `pre-effect-card.hbs` and `ilaris-modifiers-tab.hbs`; stop writing the field on new modifiers while reading old documents safely.
- [ ] 2.3 Remove local stacking instructions from `llm-prompt-builder.js` and stop emitting the field in new proposals; keep safe legacy parsing during transition.
- [ ] 2.4 Update settings copy, quick-reference guidance, breaking-change/reimport notice, and any affected source defaults. Run `npm run pack-all` if `_source/` data changes.

## 3. Unit Tests

- [ ] 3.1 Update `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for world-only competition, legacy `add` data, signs, overlap, and ordinary/Vorteil controls.
- [ ] 3.2 Update affected editor/model tests for omitted local authoring field without weakening save/reopen coverage.
- [ ] 3.3 Update `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` and parser coverage for no new local stacking output and safe legacy acceptance.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e-031-supernatural-effect-stacking` with existing effects carrying both legacy local flags across a world-mode switch.
- [ ] 4.2 Update `e2e-027` and `e2e-057` to verify neither editor exposes a local stacking dropdown and the selected result remains inspectable.

## 5. Validation

- [ ] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [ ] 5.2 Use lifecycle `Status` plus `Restart` or `PackAndRestart` as required; run focused E2E with GM setting changes restored in teardown.
- [ ] 5.3 Review migration and rollback text, diff, and test integrity; commit only task-owned files after E2E passes.
