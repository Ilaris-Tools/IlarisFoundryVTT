## 1. API and baseline

- [x] 1.1 Run `npm install` before build or test operations; record the current relevant unit and E2E baseline.
- [x] 1.2 Verify against Foundry API docs (v14): Actor/Item preparation, `ActiveEffect.applyChange` and transfer, embedded-document create/delete, `Actor.allApplicableEffects`, and the existing combat-turn Hook signature before implementation.
- [x] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and Item Active Effect preparation patterns; reuse documented helpers and existing system utilities.

## 2. Item effect infrastructure

- [x] 2.1 Add Item target profile validation, an owned-Item selector in the cast dialog, and final ID/type/weight validation with German-facing errors.
- [x] 2.2 Materialize Item-owned Active Effects with separate Item-only and transferred payloads, application provenance, source-and-Item-scoped replacement, and no legacy flag write.
- [x] 2.3 Apply active, non-transferred changes exactly once during Item preparation from source-backed data; support valid numeric `ADD`/`MULTIPLY` and typed `OVERRIDE`, and reject invalid paths or operands.
- [x] 2.4 Extend owner-turn expiry and explicit release to Item-owned effects without deleting other applications; preserve legacy enchantment expiry/release.
- [x] 2.5 Scope transferred semantic modifiers to the source Item ID and the configured roll situation; ensure Item-only changes never modify the Actor.

## 3. Weapon and spell behavior

- [x] 3.1 Add `system.schadenstyp` and a numeric prepared damage-bonus component to melee/ranged weapon schemas and plain-data defaults; consume both in derived weapon calculations and damage routing.
- [x] 3.2 Route melee and ranged attacks through the selected weapon's prepared damage type; honor legacy `magisch` flags as a fallback and avoid double-counting legacy and new banishment bonuses.
- [x] 3.3 Replace _Bannschwert_ `_source/` flag authoring with linked persistent Item effects for `MAGISCH` and exact-weapon banishment +2; retain the reviewed range scaling.
- [x] 3.4 Add _Adamantium Erzstruktur_ `_source/` Item effect profile for hardness, weapon damage, armor RS, one-hour expiry, and Mächtige-Magie scaling; document unsupported optional choices and weight adjudication in the spell-facing text as needed.
- [x] 3.5 Run `npm run pack-all` after editing compendium `_source/` data.

## 4. Unit Tests

- [x] 4.1 Update `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` for owned-Item selection, invalid targets, materialization, and transfer separation; cover replacement in the focused Item-effect spec.
- [x] 4.2 Update `scripts/effects/pre-effects/_spec/weapon-enchantments.spec.js` for legacy compatibility, exact-weapon banishment, persistence, expiry, and release.
- [x] 4.3 Add a focused Item-preparation unit spec for positive/negative `ADD`, `MULTIPLY`, `OVERRIDE`, source preservation, repeat preparation, and deletion; assert observable prepared values with real system modules where possible.
- [x] 4.4 Update `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` for both source profiles and Adamantium type-specific Mächtige-Magie scaling.
- [x] 4.5 Update weapon/armor calculation and melee/ranged damage-type unit specs to cover `PROFAN`, `MAGISCH`, numeric damage bonuses, and legacy fallback.
- [x] 4.6 Run `npm test` and `npm run lint`; diagnose any regression before changing an existing expectation.

## 5. E2E Tests

- [x] 5.1 Extend `e2e-049-weapon-enchantments` with _Bannschwert_ Item-effect inspection, `MAGISCH` ordinary damage, exact-weapon banishment +2, and release.
- [x] 5.2 Add a deterministic _Adamantium_ E2E case for Item selection, weapon/armor changes, and restoration after expiry or release, with fixture and setting cleanup.
- [x] 5.3 Run `node utils/foundry-lifecycle.mjs PackAndRestart` after packing, then `Status`; run the affected E2E cases and re-run `e2e-010` damage routing and `e2e-036` damage-type regressions in the dedicated world.

## 6. Review and handoff

- [x] 6.1 Review the diff against every delta requirement and the proposal self-review notes; confirm source/UI text, migration compatibility, and no unrelated files.
- [x] 6.2 After required E2E passes, commit only this task's changes with an imperative message and report validation and remaining risks.
