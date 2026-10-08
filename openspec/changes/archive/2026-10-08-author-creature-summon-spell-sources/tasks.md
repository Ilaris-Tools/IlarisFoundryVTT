## 1. API and Source Review

- [x] 1.1 Verify against Foundry API docs (v14) the existing Item, CompendiumCollection, Actor, Scene, and TokenDocument methods used by the summon flow; confirm no new Hook is needed.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and confirm the existing summon flow can be reused without new data manipulation code.
- [x] 1.3 Confirm the fourteen source filenames, type mappings, existing rule text, and current creature Actor options.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with a failing table-driven expectation for the fourteen exact source profiles and preserved text.
- [x] 2.2 After source authoring, run that test and the full `npm test` suite; diagnose any failures against the delta requirements.

## 3. Compendium Source Data

- [x] 3.1 Add the base `elementar` summon Pre-Effect to all six _Herbeirufung_ and five elemental _Macht_ spell `_source/` Items.
- [x] 3.2 Add the base `daemon` profile to _Invocatio_ and _Macht der Ungeformten_, and the base `untot` profile to _Totes handle!_, without changing existing German rule text.
- [x] 3.3 Run `npm run pack-all` after `_source/` changes, through `node utils/foundry-lifecycle.mjs PackAndRestart` before E2E.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` with a deterministic cast of packed _Herbeirufung des Feuers_ selecting a Fire elemental Actor and checking token/provenance cleanup.
- [x] 4.2 Run `node utils/foundry-lifecycle.mjs Status`, start Foundry if unavailable, then run E2E-035 and record change-specific runtime evidence in `runtime-verification.md`.

## 5. Final Validation and Handoff

- [x] 5.1 Run `npm run lint` and `openspec validate author-creature-summon-spell-sources --strict`; resolve failures.
- [x] 5.2 Review the diff against every delta scenario and obtain a separate reviewer gate decision.
- [x] 5.3 Update the two pre-effect coverage overviews to reflect the fourteen authored summons and the three unresolved creature mappings.
- [x] 5.4 After required E2E passes, commit only this change's files with an imperative message; leave unrelated workspace changes untouched.
