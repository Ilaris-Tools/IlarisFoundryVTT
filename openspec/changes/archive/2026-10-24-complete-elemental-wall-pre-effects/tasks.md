## 1. Baseline and API

- [x] 1.1 Verify against Foundry API docs (v14): `moveToken(document, movement, operation, user)`, `TokenDocument.segmentizeRegionMovementPath`, Scene/RegionDocument lifecycle, Actor.update, ChatMessage.create, and the existing `combatRound` signature. Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and existing system Zone helpers.
- [x] 1.2 Run `npm install` before any build or test operation; inspect baseline E2E-039/E2E-048 and the six spell `_source` Items. Record current manual behavior and any pre-existing test-world owned copies without changing unrelated world data.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/combat/zones/_spec/zone-profile.spec.js` with red tests for optional traversal `event: "enter"`, default legacy `enterOrExit`, valid fixed-exhaustion base/per-QS configuration, invalid amounts, and no mutation of source data. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 2.2 Extend `scripts/combat/zones/_spec/zone-lifecycle.spec.js` with red tests for Wasser entry-only KO 16 and silent ordinary exit, Orkan exact flat exhaustion at QS 0/1/2 without wound-threshold conversion, one update per movement, independent KK outcome, correct generic failure notices, and unchanged Flammen/Dornen effects. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 2.3 Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with red source-data tests for each new wall's height, range, duration, triggers, scaling, manual exclusions, Dornen's new scaling, and Flammen's retained profile. Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before adding data-specific utilities.
- [x] 2.4 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` to prove an unrelated Zone form save retains source-authored traversal filtering, fixed exhaustion, and scaling fields; do not add new editor controls for this beta. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.

## 3. Implementation and source data

- [x] 3.1 Add optional, validated traversal event filtering and fixed-exhaustion normalization/materialization in `scripts/combat/zones/zone-profile.js`, preserving legacy defaults. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.2 Extend `scripts/combat/zones/zone-lifecycle.js` to apply exact Actor exhaustion once per eligible traversal, exclude Wasser exits by profile, and replace the hard-coded thorn failure sentence with a spell-neutral or authored notice rendered from a feature-specific `.hbs` template. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.3 Author `_source` Zone profiles for Gletscherwand, Orkanwand, Wasserwand, and Wand aus Erz; add height and +QS dimension scaling to Wand aus Dornen; preserve Wand aus Flammen. Add distinct German Foundry notes for manual hardness, movement, climbing, regeneration, and timed exits without rewriting spell rules. Verify against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 3.4 Update `comp_packs/kurzuebersichten/_source/Zonen_Automatisierung_Quick_Reference_zone001.json` for all six walls, then run `npm run pack-all` after all `_source/` edits. Do not edit LevelDB directly. Check foundryvtt.wiki for relevant `foundry.utils.*` helpers before any data conversion utility.
- [x] 3.5 Update `docs/develop/pre-effect-family-audit.md`, `pre-effect-coverage-gaps.md`, and `spell-liturgy-effect-inventory.md` to reflect the implemented wall coverage and remaining manual boundaries; keep English OpenSpec artifacts and German user-facing guidance.

## 4. E2E Tests

- [x] 4.1 Extend E2E-039 or add a focused wall case for a visible Orkan traversal with exact Actor exhaustion and KK outcome, plus Wasser KO 16 entry/failure marker, correct notice, and no automatic exit prompt or exhaustion. Regress existing Dornen cases. Verify against Foundry API docs (v14). Implemented in E2E-049 while retaining E2E-039 unchanged.
- [x] 4.2 Extend `e2e/cases/e2e-048-wall-of-flames-zone/e2e-048-wall-of-flames-zone.spec.ts` or add a focused wall case for visible Gletscher KO 12 / Erfrieren and one QS-scaled Dornen Region; regress Flammen. Add a placement-only Erz assertion if existing wall setup can reuse it without brittle duplication. Verify against Foundry API docs (v14). Implemented in E2E-049 with visible Erz casting while retaining E2E-048 unchanged.
- [x] 4.3 Create `runtime-verification.md`; run lifecycle `Status` and `PackAndRestart`, execute targeted wall E2E in the dedicated test world, inspect screenshots and console diagnostics, and record Actor/Region/marker/chat cleanup. Verify against Foundry API docs (v14).

## 5. Validation and handoff

- [x] 5.1 Run `npm test`, `npm run lint`, and `openspec validate complete-elemental-wall-pre-effects --strict`; diagnose failures against requirements without weakening existing assertions.
- [x] 5.2 Review the diff and obtain an independent PASS/PASS_WITH_NOTES/BLOCK assessment of wall rule fidelity, regression risk, deterministic E2E, German source guidance, and rollback scope. Independent reviewer: PASS_WITH_NOTES, no blocker.
- [x] 5.3 After required E2E passes, commit only this change's files with an imperative message; leave unrelated user changes unstaged.
