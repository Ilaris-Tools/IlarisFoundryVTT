## 1. Source and API Review

- [x] 1.1 Verify against Foundry API docs (v14) the existing Item, Actor, CompendiumCollection, Scene, and TokenDocument summon path; confirm no Hook or runtime API change is needed.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and confirm existing helpers and selector behavior are sufficient.
- [x] 1.3 Confirm the three spell source texts, current creature Actor classifications, and exact `golem`/`chimaere` type mappings.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with a failing source-data test for the three exact summon profiles, unchanged rule text, and unchanged `Alter Golem`/`Weißer Hetzer` classifications.
- [x] 2.2 After source authoring, run the focused test and full `npm test`; diagnose failures against the delta requirements.

## 3. Spell Sources and Documentation

- [x] 3.1 Add a base `golem` summon Pre-Effect to _Staub wandle!_ and _Stein wandle!_.
- [x] 3.2 Add a base `chimaere` summon Pre-Effect to _Chimaeroform Hybridgestalt_, preserving German source text and existing creature Actor types.
- [x] 3.3 Update `docs/develop/pre-effect-coverage-gaps.md` and `docs/develop/pre-effect-family-audit.md` to describe authored spell types and the lack of matching default-pack Actors.
- [x] 3.4 Run `npm run pack-all` after `_source/` changes through `node utils/foundry-lifecycle.mjs PackAndRestart` before E2E.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` with visible packed Golem and Chimera picker checks for the default pack's no-match warning; keep exact-ID fixture cleanup and do not claim a successful summon.
- [x] 4.2 Run Foundry `Status`, the full E2E-035 group, and record change-specific evidence in `runtime-verification.md`.

## 5. Validation and Handoff

- [x] 5.1 Run `npm install` before tests/builds, `npm run lint`, strict OpenSpec validation, and `git diff --check`.
- [x] 5.2 Review the complete diff and obtain an independent reviewer gate decision.
- [x] 5.3 After required E2E passes, commit only this change's files; leave unrelated workspace changes untouched.
