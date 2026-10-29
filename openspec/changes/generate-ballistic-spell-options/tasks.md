## 1. Contract and API

- [x] 1.1 Verify against Foundry API docs (v14): `Item.update`, `ItemSheetV2` actions, and target Actor/Token identity used by ballistic resolution.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse existing clone and Item update paths.
- [x] 1.3 Trace current “Gezielter Strahl” text fallback, hit-zone selector, and structured form profile before choosing final field names.

## 2. Implementation

- [x] 2.1 Add validated `ballistic` and bounded aimed-form profile fields to LLM capabilities, prompt, and parser; reject unknown keys and contradictions.
- [x] 2.2 Support profile-only forms and conflict-safe merge in review/accept flow; preserve unrelated existing forms and field-level opt-in.
- [x] 2.3 Add structured aimed-hit-zone selection and -4 application to spell-form normalization and cast dialog, reusing existing hit-zone controls.
- [x] 2.4 Make preview language distinguish recognized, automatically written, and still-manual rules.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/effects/utils/_spec/llm-pre-effect-proposal.spec.js` for valid/invalid ballistic and form proposals, conflicts, stale Items, and selective acceptance.
- [x] 3.2 Extend `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` and spell-form model tests for the supported profile contract and no invented automation.

## 4. E2E Tests

- [x] 4.1 Extend `e2e-059-llm-pre-effect-review` with a stubbed Ignifaxius proposal, GM review, acceptance, and Item reopen.
- [x] 4.2 Extend `e2e-042-ballistic-spell-resolution` or a focused form case to cast with/without Gezielter Strahl and verify -4, selected zone, and defense gate.

## 5. Validation

- [x] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [x] 5.2 Use lifecycle `Status` and `Restart`, run focused E2E with GM and target player, and restore test Items.
- [x] 5.3 Review diff and test assertions for unsupported-rule safety; commit only task-owned files after E2E passes.
