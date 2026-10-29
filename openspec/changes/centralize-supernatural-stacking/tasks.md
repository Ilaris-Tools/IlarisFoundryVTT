## 1. Contract and API

- [x] 1.1 Verify against Foundry API docs (v14): `Actor.allApplicableEffects`, ActiveEffect fields, and `ClientSettings.get`.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse the existing resolver and effect collection.
- [x] 1.3 Audit all shipped and fixture `stacking: add` modifiers, including supernatural Fesselranken/Bannschwert and ordinary maneuver effects, against their rule text.

## 2. Implementation

- [x] 2.1 Make the world mode alone select supernatural competition in the resolver without reading a local stacking field; preserve ordinary/Vorteil additions.
- [x] 2.2 Remove local stacking controls and field defaults/schema from Pre-Effect and ActiveEffect editors and modifier normalization.
- [x] 2.3 Remove local stacking from LLM prompt, capabilities, and validator; reject it rather than keeping a compatibility branch.
- [x] 2.4 Remove local stacking from all affected compendium `_source` spell/liturgy/maneuver/Item/ActiveEffect data, including nested forms; run `npm run pack-all`.
- [x] 2.5 Back up and migrate owned spells and Actor/Item ActiveEffects in the pre-release test world through Foundry Document APIs; verify zero remaining local stacking keys in source, packed entries, and owned documents.
- [x] 2.6 Update settings and quick-reference copy; remove the proposed breaking-change dialog/reimport notice because this behavior has not shipped.

## 3. Unit Tests

- [x] 3.1 Update `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for world-only competition, signs, overlap, and ordinary/Vorteil controls.
- [x] 3.2 Update affected editor/model tests for omitted local authoring field without weakening save/reopen coverage.
- [x] 3.3 Update `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` and parser coverage for no local stacking output or acceptance.
- [x] 3.4 Add a source-data/migration audit test that fails if any relevant modifier retains a local stacking key.

## 4. E2E Tests

- [x] 4.1 Extend `e2e-031-supernatural-effect-stacking` with migrated effects across a world-mode switch and inspect zero local stacking keys.
- [x] 4.2 Update `e2e-027` and `e2e-057` to verify neither editor exposes a local stacking dropdown and the selected result remains inspectable.

## 5. Validation

- [x] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [x] 5.2 Use lifecycle `Status` and `PackAndRestart`; run focused E2E with GM setting changes restored in teardown.
- [x] 5.3 Review migration and rollback text, diff, and test integrity; commit only task-owned files after E2E passes.
