## 1. Resolver Integration

- [x] 1.1 Trace existing resolver candidate, source classification, armed snapshot, and `armedAttackResolved` boundaries; record the exact data passed from attack start through final outcome before changing behavior. See the trace in `runtime-verification.md`.
- [x] 1.2 Verify every touched Foundry class, embedded-document method, and any existing Hook signature against Foundry API docs (v14); check the community wiki for relevant `foundry.utils.*` snapshot helpers. `Actor.updateEmbeddedDocuments`/`deleteEmbeddedDocuments` and `ActiveEffect.update` signatures match usage; no Hook signature changed. Official `foundry.utils.deepClone` is appropriate for the nested damage snapshot. The community API page was consulted but returned no readable helper guidance.
- [x] 1.3 Add an ephemeral armed-candidate adapter to the existing Ilaris modifier resolver with explicit melee/ranged context and source-name/status ledger output; preserve the stored armed payload and current source classification.
- [x] 1.4 Wire both melee and ranged attack dialogs to use one resolved AT result for formula and display; remove duplicate armed-only row/subtotal presentation and the misleading modifier-list disclaimer.
- [x] 1.5 Update the armed-effect sheet presentation to show configured bonus, trigger, scope/source-item restriction, remaining charge, and hit-only damage; explain attack-context stacking without presenting an unsupported selected/suppressed ledger or total.
- [x] 1.6 Preserve attack-start snapshot authority, optional source-Item matching, wrong-scope non-consumption, exactly-once resolution, all-matching-outcome charge consumption including suppressed bonus/miss/defense, confirmed-hit-only damage, and `onExhaust` owning-item/linked-marker cleanup. Nested damage configuration is deep-cloned at capture; a regression verifies later source changes do not alter captured hit damage.
- [x] 1.7 Confirm no persisted schema migration or compendium source data change is introduced; document rollback as code/template revert only. Rollback is a code/template revert; no schema or `_source/` data changed.

## 2. Unit Tests

- [x] 2.1 Update `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js` for armed transient candidates, melee/ranged context, Ilaris strongest-positive/negative selection, ordinary additive behavior, Foundry additive mode, and selected/suppressed source ledger.
- [x] 2.2 Update `scripts/combat/_spec/angriff.spec.js` for melee formula/display agreement, unique source rows, unified total, and suppressed armed candidate visibility.
- [x] 2.3 Update `scripts/combat/_spec/fernkampf_angriff.spec.js` for ranged formula/display agreement, unique source rows, unified total, and suppressed armed candidate visibility.
- [x] 2.4 Update `scripts/combat/_spec/armed-defense-resolution.spec.js` and `scripts/combat/_spec/armed-combat-effects.spec.js` to prove suppression does not change exactly-once charge consumption, miss/defense behavior, wrong scope/source-item behavior, hit-only damage, or `onExhaust` cleanup.

## 3. E2E Tests

- [x] 3.1 Extend `e2e/cases/e2e-033-armed-combat-effects/e2e-033-armed-combat-effects.spec.ts` with deterministic overlapping armed and supernatural AT effects; verify applied/suppressed source rows, one total matching the roll, and charge consumption despite numeric suppression. Preserve existing matching, wrong-scope, miss/defense, hit damage, source-Item, and exhaustion cases.
- [x] 3.2 Use the isolated E2E world and deterministic fixture cleanup; document required actors/effects and confirm no additional player or promoted `e2e/shared/` helper is needed (or add one only if genuinely reusable).
- [x] 3.3 Run the change-specific Foundry runtime verification for both attack dialogs and the effect sheet; verify ledger/total behavior in dialogs and configured lifecycle/context disclosure on the sheet; record environment, observed results, and evidence in the change's `runtime-verification.md` without mutating the user's active world.

## 4. Validation

- [x] 4.1 Run `npm install`, focused unit tests, `npm test`, and `npm run lint`; diagnose failures against the requirements and retain regression assertions.
- [x] 4.2 Review the feature diff and confirm one AT calculation/total, no duplicate armed row, no persisted suppression, no schema/compendium changes, and unchanged armed lifecycle invariants; see the trace and regression evidence in `runtime-verification.md`.
