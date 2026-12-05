## Context

The two supernatural compendium packs contain 814 audited non-Zaubertrick source Items. `docs/develop/spell-liturgy-pre-effect-feasibility.md` records a rule-based first pass; the companion [coverage ledger](coverage-ledger.md) pins every row to a pack and stable `_id`. Current runtime already supports targeted [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) creation, Item-target effects, immediate damage/healing, resistance, summons, and persistent zones. The audit also identifies many rules that only a human can currently resolve.

## Goals / Non-Goals

**Goals:**

- Give every audited source one evidence-backed disposition and author every safe current-beta effect or useful marker.
- Preserve the distinction between a complete rule effect, a bounded partial effect, and a narrative marker.
- Keep variants and liturgies independently traceable by `_id` while sharing equivalent profiles where their rule text is equal.
- Make the result testable through source-data coverage and representative Foundry runtime cases.

**Non-Goals:**

- New effect-processing capability, hooks, UI controls, generic next-roll consumption, form changes, resource transfer, or automatic GM adjudication. A narrow existing-dialog validation-timing fix is included after runtime verification exposed a premature required-form error.
- Automatic conversion of existing world Items or overwriting Hausregeln.
- Zaubertricks and the 75 sources whose core requires unsupported runtime behavior.

## Decisions

### 1. Use an exhaustive ID ledger as the completion gate

The ledger includes all 553 spells and 261 liturgies. During apply, each row gains a reviewed outcome, exact supported rule, manual remainder, source-file path, and test/evidence reference. A row is complete only when its chosen source state and stated rule boundary agree. Use `_id` plus pack, not the display name, as identity. The alternative of tracking only newly edited JSON would lose existing entries and similarly named variants.

The preliminary treatments are: 43 `complete`, 346 `bounded-partial`, 251 `narrative-marker`, 92 `verify-existing`, 75 `defer-runtime`, and seven `no-effect`. These counts are a baseline, not a quota. A reclassification requires an individual explanation; discovered runtime gaps remain deferred rather than silently becoming data approximations.

### 2. Author only effects the existing processor can deliver

For each complete or partial candidate, read its full source text, forms/modifications, target, duration, and Mächtige scaling. Choose an existing Pre-Effect/zone schema only after mapping the actual rule to observable behavior. Reuse reviewed source profiles for equal variants, then check every variant's own wording and values. Do not copy a pre-effect solely because names are related. The alternative of mass-generating `preEffects` from audit categories would misstate conditional and timing rules.

Partial sources may contain a supported numeric effect plus a marker, or only a marker when the numeric part has no safe current representation. The omitted part is recorded in the ledger and in a concise German `Automatisierung:` paragraph appended to the existing `system.text`. That field is already visible on the Item sheet and Actor supernatural tab, so no new data field or UI runtime is required. Preserve the original rule wording before the new paragraph. Do not add a generic global modifier to imitate a conditional bonus, a one-time direct hit to imitate periodic damage, or a Zone for a single selected target.

### 3. Keep marker semantics explicit

Targeted narrative effects use the existing marker-only ActiveEffect path on a selected Actor. The current Item-target processor returns no effect for an Item payload without a supported change or modifier, so an object-only narrative source remains manual rather than receiving a fictitious Item marker. Narrative zones use the existing persistent zone/Region path only when the rules actually describe an area with a duration; a zone is not inferred from a range. Where the narrative object cannot be selected as a supported Foundry document, the ledger records that limitation. The marker has no numeric change and does not claim to enforce story outcomes. The seven `no-effect` sources remain without marker unless the item-level rule review overturns the audit. This avoids clutter for purely descriptive effects while preserving table visibility for supported target and area states.

### 4. Audit existing data before replacing it

For the 92 `verify-existing` rows, compare source data and observable beta behavior with the spell/liturgy text and current specs. Preserve correct profiles and their regression tests. If a gap is safely expressible, modify only the relevant source fields; if it needs runtime logic, leave the source stable and record the limitation. This protects authored effects from a broad rewrite.

### 5. Execute in small, independently verifiable families

Apply work proceeds by complete effects, narrative markers, bounded partial families, then existing-data audit, with spell and liturgy variants included in each family. Each batch updates ledger evidence and focused tests before packing. A final coverage check confirms every in-scope ID has a reviewed outcome and no additional source appeared unnoticed. The 75 runtime-dependent rows remain excluded references and receive no source edits. This is a single OpenSpec change with granular checkpoints; individual batches are not declared complete while another eligible source remains unreviewed.

### 6. Keep required-form validation on the cast action

The existing dialog's `_onRender` calls `setupModifierDisplay`, which calls `updateModifierDisplay`. That preview path calls `manoeverAuswaehlen`; for _Attributo_, the required form is still unselected and the method emits an error toast before the player can choose one. Pass a silent-preview option from `updateModifierDisplay` to `manoeverAuswaehlen`. Only the invalid-form notification is suppressed during preview. A real cast calls the method without that option and retains the error and early return. This changes neither form selection nor effect materialization.

### 7. Preserve the specified resistance talent fallback

The earlier skill-dialog UI review introduced an explicit unchosen `-3` sentinel as the general default. Existing resistance specs still require `-2` ("ohne Talent", PW) if the target lacks the configured talent. Keep the general default and pass an explicit initial selection for this resistance case. Preserve an owned configured talent as the selected PW(T) option. The old E2E's exact option-label comparison must account for the earlier UI's intentional `(PW(T))` suffix while continuing to assert that the configured talent is selected.

### 8. Deduplicate overlapping zone-draft deletion

The _Solidirid_ runtime screenshot exposed a red missing-Region notification when a cast and immediate dialog close both entered `_discardZoneDraft` before either deletion finished. Keep one in-flight deletion promise per dialog and let concurrent callers await it. Clear the placement state after the deletion completes, and clear the promise guard in `finally` so a later placement can be discarded independently. This preserves the final persistent Region while avoiding a second delete request for its draft. Test the overlap with a delayed real draft document boundary and assert the visible close path in Foundry.

## API Surface

- Existing Foundry v14 classes used indirectly by the data: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). No Foundry class is extended by this source-data change.
- Hook events listened to or triggered by this change: none. Existing runtime listeners are left intact, so no new Hook signature is assumed.
- `foundry.utils.*` helpers relied upon by new code: none. The dialog preview fix changes only an internal method argument, with no new Foundry API call. The [community API wiki](https://foundryvtt.wiki/en/development/api) and the official v14 API were checked for the document paths used by the authored data.

## Testing Strategy

- Testable unit: ledger reconciliation against both `_source/` directories, including unique pack/ID, exact 814-source coverage, treatment vocabulary, and no unreviewed entry. Use real JSON parsing and requirement-derived assertions, not a mock of the processor.
- Testable unit: authored Pre-Effect payloads by rule family and representative edge cases (duration, QS scaling, target kind, resistance branch, marker-only semantics, Item transfer, and partial omissions). Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` and focused neighboring `_spec_/` files where an existing family test is a better fit. Preserve existing test expectations unless the source rule proves them wrong.
- E2E: cast representative complete spell and liturgy, partial numeric-plus-manual source, target narrative marker, narrative zone marker, and Item-target source. Use deterministic owned Actors, selected targets, packed compendiums, and cleanup. Re-run affected existing Pre-Effect, resistance, zone, summon, and Item-target cases. A GM is needed for casts; a second player is needed only for target-owned resistance. Reuse `e2e/shared/` setup when the same fixture occurs across cases.
- E2E: opening _Attributo_ with its required form unset produces no validation error; selecting one form and casting applies it. A separate invalid cast still reports the requirement. These are observable dialog behaviors, so the E2E case is the regression test for the validation-timing fix. Re-run the existing resistance E2E and retain its owned-talent and missing-talent assertions; only adapt its option-label expectation to the intentional `(PW(T))` UI suffix. Close the _Solidirid_ dialog immediately after zone creation and assert the final Region survives without a missing-Region notification.
- Run `npm install` before build/test, `npm test`, `npm run lint`, `npm run pack-all`, and change-specific Foundry runtime verification using the lifecycle helper. Existing failing tests are diagnosed against the rule and spec before adjustment.

## Risks / Trade-offs

- **Audit category overstates capability** → Review the full text and runtime profile per ID; reclassify with evidence and defer unsupported mechanics.
- **Partial data appears complete to players** → Append the exact manual remainder in a German `Automatisierung:` paragraph in `system.text` and assert it in tests; avoid unsupported automatic effects.
- **Large pack change hides regressions** → Batch by family, keep per-ID ledger evidence, run targeted and full suite checks, and inspect the final diff.
- **Marker-only zones clutter scenes or imply enforcement** → Create zones only for actual area effects with duration; no numeric or movement enforcement is implied.
- **Reimport changes world Items and Hausregeln** → Announce via the existing breaking-change dialog and require user review of customized entries.

## Migration Plan

Apply edits to `_source/` JSON, pack through `npm run pack-all`, then reimport affected compendium entries in the test world. For user worlds, release notes/breaking-change dialog explain reimport and Hausregel review. Rollback restores the source JSON and prior packed data; no schema migration is involved.

## Open Questions

None blocking proposal readiness. Each partial source still needs an item-level supported-slice decision during apply; the ledger makes that decision and any deferral explicit.
