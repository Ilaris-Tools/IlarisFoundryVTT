## 1. Talent Source and Roll Contract

- [x] 1.1 Verify `Actor` owned Items, `CompendiumCollection#getIndex({fields})`, and `ApplicationV2` context/render signatures against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers and record any unavailable page.
- [x] 1.2 Audit every `FertigkeitDialog` opener, the generic talent choice, and `Ilaris.postSkillRoll` consumers; record the current PW/PW(T) and selected-name contract before changing it.
- [x] 1.3 Implement a shared associated-talent option builder using configured `talentePacks`, skill name, and owned talents, with deterministic deduplication and missing-pack diagnostics; preserve owned options and `ohne Talent` when packs are unavailable.

## 2. Dialog and Resistance Integration

- [x] 2.1 Pass structured talent options from ordinary profane skill checks and resistance checks into `FertigkeitDialog`; retain compatibility for existing specialized callers.
- [x] 2.2 Update the current Handlebars talent selector to show purchased and unpurchased choices in German, including when the Actor owns none; use PW for unpurchased, PW(T) for purchased, and the selected name for semantic effects.
- [x] 2.3 Keep a configured unpurchased resistance talent selected; retain `ohne Talent` only for a truly unavailable configured name and preserve existing attribute-resistance behavior.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/dice/_spec/skill-dialog-options.spec.js` with associated, owned, duplicate, empty, and unavailable pack cases based on the `dice` delta requirement.
- [x] 3.2 Extend `scripts/skills/_spec/skills-api.spec.js` for purchased PW(T), unpurchased PW, explicit no-talent, talent context, and the generic-choice contract; preserve existing observable regression coverage.
- [x] 3.3 Extend the focused resistance handler tests for configured owned, configured unpurchased, absent, and attribute alternatives from the `supernatural-pre-effects` delta requirement.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-006-fertigkeit-wuerfeldialog-profan/e2e-006-fertigkeit-wuerfeldialog-profan.spec.ts` with a skill whose configured pack contains purchased and unpurchased associated talents; assert labels, preview PW, contextual talent effect, and roll result.
- [x] 4.2 Extend `e2e/cases/e2e-026-pre-effect-resist-flow/e2e-026-pre-effect-resist-flow.spec.ts` for a configured unpurchased talent while preserving purchased, absent, and attribute cases; use deterministic setup/teardown and shared fixtures.

## 5. Documentation and Validation

- [x] 5.1 Update the manual beta test expectations and prepare a German release/forum note explaining selectable unpurchased talents, PW versus PW(T), and talent-only effects.
- [x] 5.2 Run `npm install` before validation, then focused unit tests, `npm test`, and `npm run lint`; diagnose regressions before changing existing tests.
- [x] 5.3 Use `node utils/foundry-lifecycle.mjs Status` and `Restart` as needed, run the required E2E cases in the configured test world, review the final diff, and commit only task-owned changes after E2E passes.
