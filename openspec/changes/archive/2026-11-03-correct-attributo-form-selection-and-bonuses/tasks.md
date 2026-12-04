## 1. Contract and API

- [x] 1.1 Verify against Foundry API docs (v14): Item form data, `Actor.allApplicableEffects`, and ActiveEffect semantics.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse existing skill metadata and form normalization. The community API page was checked; no helper is needed for the dialog/source changes, and the existing skill attribute metadata and form resolution are reused.
- [x] 1.3 Record direct-attribute versus related-skill roll contexts for all Attributo variants and audit Mächtige scaling.

## 2. Implementation

- [x] 2.1 Add validated optional `defaultFormId` to structured form groups and dialog-local initial selection; preserve later user choice.
- [x] 2.2 Add optional semantic `selector.probeKind`, pass actual roll kind from dialog options, and filter before comparison without altering absent-selector behavior.
- [x] 2.3 Update Attributo `_source/` forms with MU default and mutually exclusive attribute/skill selectors for all variants; run `npm run pack-all`.
- [x] 2.4 Show the dynamic scope of each form's related-skill bonus in Item authoring/preview.

## 3. Unit Tests

- [x] 3.1 Extend spell-form model `_spec/` tests for valid/invalid default IDs and user override.
- [x] 3.2 Extend `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for direct attribute, related and unrelated skills, both stacking modes, and absent probe-kind selectors.
- [x] 3.3 Update `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for all eight Attributo forms and Mächtige scaling.

## 4. E2E Tests

- [x] 4.1 Extend `e2e-037-structured-spell-modifications` to verify MU preselection and switching to another attribute.
- [x] 4.2 Add visible roll flows for direct MU, a MU-based skill, and an unrelated skill in both world stacking modes; assert +2/+1/0. Mächtige scaling is asserted by the all-form source/unit test.

## 5. Validation

- [x] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [x] 5.2 Use lifecycle `Status` and `PackAndRestart`; run focused E2E with restored world setting, actors, and owned spell copies.
- [x] 5.3 Review diff, pack changes, and owned-copy guidance; commit only task-owned files after E2E passes.
