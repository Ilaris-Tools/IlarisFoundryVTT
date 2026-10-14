## Why

The beta has a substantial shared Pre-Effect runtime, but most spell and liturgy compendium entries have not been authored against it. The 13 October 2026 feasibility audit classifies all 814 non-Zaubertrick sources on `feature/effect-extension-2` at `c70aafb1`; this change turns every currently representable rule effect or useful table marker into a reviewable, bounded source-data pass.

## What Changes

- Review all 814 source Items against the audit and the current beta behavior, using stable compendium IDs in an item-level coverage ledger. The audit is a starting assessment, not proof that an effect is complete or safe to author.
- Author the 43 entries classified **Mit vorhandenen Bausteinen** as complete effects where their full mechanical text is representable. Reuse existing damage, healing, numeric modifier, target resistance, Item effect, zone, summon, and duration profiles as applicable.
- For the 346 **Nur teilweise** entries, author only the supported mechanical slice and/or a visible marker. Append a concise German `Automatisierung:` paragraph to `system.text` that names precisely which rule clauses still require manual handling; record the same boundary and reason in the ledger. Never describe a partial source as fully automated.
- Review the 251 apparent target- or zone-bearing **Erzählung/Spielleitung** entries for a truthful visible Actor effect or real area marker, without inventing numerical rules. Preserve the seven explicitly marker-free or hint-only narrative entries as such. A spell whose text affects one chosen person uses target selection, not a Zone merely because it has a radius in prose. Object-only markers are excluded when the existing Item effect path cannot create a marker without a supported change.
- Audit the 92 **Quelldaten vorhanden** entries for conformance and omissions. Keep correct authored data; adjust only demonstrable gaps supported by current runtime and the existing specs.
- Exclude the 75 **Neue Laufzeitlogik nötig** entries from implementation. Their source JSON stays untouched; the feasibility audit remains the reference for their missing mechanics. Zaubertricks remain out of scope.
- This changes/adds compendium source data and coverage documentation. Runtime verification found that rendering a required-form spell such as _Attributo_ emits a premature validation error before the player can choose its form. The shared dialog preview suppresses that error while an attempted cast without a required choice still reports it. A pre-existing resistance regression also surfaced: when the target lacks the configured talent, the dialog currently starts on the unchosen sentinel rather than the specified "ohne Talent" PW option. The resistance path explicitly selects that existing option, while ordinary skill dialogs retain their unchosen default. Immediate closing after a persistent-zone cast exposed concurrent deletion of the same placement draft; that cleanup is deduplicated while the final Region remains. No new UI control is introduced. Existing imported world Items require reimport to receive revised source data; custom Hausregeln need review using the project's breaking-change notice flow.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `spell-pre-effect-data`: Extend source-data coverage to every currently authorable spell and liturgy effect, including bounded partial effects and narrative markers, with per-entry traceability.
- `supported-spell-pre-effects`: Clarify that a source may carry a supported partial effect or marker while its unsupported mechanic remains deferred, and require explicit manual boundaries.

## Impact

- Planned edits: eligible JSON Items under `comp_packs/zauberspruche-und-rituale/_source/` and `comp_packs/liturgien-und-mirakel/_source/`, the coverage ledger and related documentation, and focused source-data/unit and representative E2E tests. Exact touched files follow the per-ID ledger during apply. No LevelDB edits.
- Existing runtime paths use Foundry v14 [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). The narrow dialog and cleanup fixes call no new Foundry API, Hook, or `foundry.utils.*` helper; effect processors remain unchanged.
- No new dependency or schema migration is planned. Pack the edited `_source/` data before runtime verification.

## Testing Impact

- Add a ledger-driven source-data unit test that resolves each `_id` from the two packs, checks disposition and authored payload shape, and fails on missing, duplicated, or newly unreviewed entries. Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` or split focused test files by family; preserve existing assertions.
- Test representative complete, bounded-partial, target-marker, zone-marker, Item-target, and already-authored cases against observable requirements. Update existing tests only when the reviewed rule deliberately changes; do not weaken regression assertions to fit new data.
- Add deterministic E2E cases for representative casts and verify the existing Pre-Effect, resistance, zone, summon, and Item-effect cases where corresponding source data changes. Use the local test world, a GM and one player when target-owned resistance is involved, explicit Actor/Token fixtures, and cleanup/restoration. Promote setup shared across cases to `e2e/shared/` only when it is genuinely reused.
- Run `npm install` before tests/build, `npm test`, `npm run lint`, `npm run pack-all`, and the Foundry lifecycle `PackAndRestart`/`Status` flow before E2E. Record change-specific runtime evidence.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** All 814 audited non-Zaubertrick sources remain visible in the planning ledger. The implementation target is 43 complete candidates, 346 explicitly bounded partial candidates, and 251 narrative marker candidates; 92 existing sources are audited. The 75 runtime-dependent sources are excluded without source edits, and seven marker-free/hint-only sources have no new effect planned. Classification of in-scope items can change only with item-level rule evidence recorded in the ledger.
- **Affected requirements:** `spell-pre-effect-data` gains catalog-wide source authoring and marker requirements; `supported-spell-pre-effects` distinguishes supported partial data from deferred full mechanics and requires idempotent zone-draft cleanup. Existing resistance requirements remain authoritative, including the "ohne Talent" fallback; no requirement is weakened to make the existing E2E pass.
- **API evidence:** The Foundry v14 document classes used by existing paths are linked above. The preview/cast distinction and in-flight draft deletion guard change only existing dialog methods and introduce no Hook or utility.
- **Testing impact:** Ledger coverage, family-level source assertions, representative E2E flows, and existing regression cases are specified above. The large data scope makes per-item ledger evidence essential.
- **Migration/rollback:** Repack and reimport to update world copies; use the breaking-change dialog to notify about reimport and Hausregel review. Rollback restores the changed `_source/` JSON and repacks; no persistent schema migration.
- **UI ordering:** Existing cast/target/zone selection stays in its current order. A required-form dialog opens without an error toast; the player chooses the form before casting, and an attempted cast without the choice still shows the existing validation error. A resistance dialog opens with the configured owned talent or the existing "ohne Talent" fallback selected. The finalized Zone remains visible after immediate dialog close without a missing-Region toast. Representative E2E tests check the resulting marker and effect placement.
- **Notes:** The 346 partial entries require source-by-source supported-slice decisions before authoring. The existing Item-target processor cannot create a marker-only Item effect, so object-only candidates without a supported change remain manual. Unsupported mechanics must remain manual and visible, not be inferred from a generic category label.
