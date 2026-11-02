## 1. Source and API review

- [ ] 1.1 Audit recurring authored Pre-Effect decisions and current generator examples; select only stable patterns that change authoring decisions.
- [ ] 1.2 Verify `Item` and `ItemSheetV2` usage against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers before adding data transformations.

## 2. Shared authoring knowledge

- [ ] 2.1 Create a browser-loadable, versioned pattern source with applicability, rule cues, supported data shape, manual boundary, and valid/invalid examples.
- [ ] 2.2 Create `.codex/skills/ilaris-pre-effect-authoring/SKILL.md` with a short agent authoring workflow that references the shared source without copying its rules; follow skill-creator guidance and validate skill discovery.
- [ ] 2.3 Make spell prompt construction select a bounded relevant subset of the shared patterns; preserve dynamic catalogs and production validation as separate authoritative inputs.

## 3. Unit Tests

- [ ] 3.1 Add tests for pattern IDs, applicability, browser packaging, and supported examples against the production parser/validator.
- [ ] 3.2 Extend `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` for relevant pattern selection, exclusion of unrelated modes, and prompt regression.
- [ ] 3.3 Test that the skill references the canonical source and that unsupported examples are not accepted as automation.

## 4. E2E Tests

- [ ] 4.1 Extend E2E-059 with a guide-backed GM spell proposal and review; verify unchanged Item on rejection.
- [ ] 4.2 Recheck E2E-027 for unchanged spell authoring; record that the maneuver browser assertion belongs to `generate-maneuver-pre-effects` after its generator action exists.

## 5. Validation and handoff

- [ ] 5.1 Run `npm install`, `npm test`, `npm run lint`, strict OpenSpec validation, and focused Foundry lifecycle/E2E verification; inspect the guide-backed review.
- [ ] 5.2 Review drift protection, prompt size, test integrity, and diff; commit only task-owned files after required E2E passes.
