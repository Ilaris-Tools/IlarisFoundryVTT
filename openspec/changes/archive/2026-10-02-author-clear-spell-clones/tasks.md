## 1. Verify existing contracts

- [x] 1.1 Verify against Foundry API docs (v14) the Item/Actor/ActiveEffect/Scene/Token/Region methods and `updateActor`/`updateCombat` signatures exercised by the existing sphere, summon, and Zone paths.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers, and verify existing `deepClone`, `getProperty`, `setProperty` usage rather than adding a new source-data helper.
- [x] 1.3 Compare each of the 16 candidate rule texts with its reference Item, and verify the fixed Krähenschwarm source UUID and _Elementarbann_'s comma-separated selector matching.

## 2. Author source data

- [x] 2.1 Add the reviewed `spellSphere` profile, correct element damage type, and `requiresConcentration` to the five non-fire Sphaero `_source` Items.
- [x] 2.2 Add _Krähenruf (Tiergeist)_ and _Tairachs Krieger_ `summonCreature` payloads without asserting automated corpse or readiness rules.
- [x] 2.3 Add the persistent `zone` plus skill-scoped modifier only to `magie-unterdruecken` on the nine remaining antimagical Items; keep all four exclusive forms and their other payloads intact.
- [x] 2.4 Run `npm run pack-all` after `_source/` edits and inspect the pack diff for only these Items.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with table-driven source assertions for all five spheres and two summon counterparts.
- [x] 3.2 Extend the existing antimagical source tests (or `supported-spell-data.spec.js` if that is the canonical test) for all nine form profiles, six _Elementarbann_ selector values, and unchanged non-suppression forms.
- [x] 3.3 Exercise the real `ilaris-modifier-resolver` selector against the affected/unaffected Fertigkeiten; retain existing sphere/summon/Zone unit regressions.
- [x] 3.4 Run `npm install` before testing, then `npm test` and `npm run lint`.

## 4. E2E Tests

- [x] 4.1 Run `node utils/foundry-lifecycle.mjs PackAndRestart` and `Status`; regression-run `e2e-051-ignisphaero-sphere`, `e2e-035-creature-summoning`, and `e2e-037-structured-spell-modifications` in the baseline world. These cover shared capabilities; no per-clone E2E is planned.
- [x] 4.2 If source-data behavior exposes a new runtime branch, add an ability-level scenario before calling the family covered; do not weaken existing cases. No new runtime branch was needed for these direct data clones.

## 5. Handoff

- [x] 5.1 Review the diff, exclude unrelated or pre-existing work, and commit only after required E2E passes.
