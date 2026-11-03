## Context

The prompt in `llm-prompt-builder.js` lists damage types and Actor paths, but not configured profane skills and talents. `parsePreEffectProposal` checks `avoidTest` field shapes without resolving a skill–talent pair. The sheet then labels an unknown skill as unavailable. The production Pre-Effect editor and `resist-handler.js` already support `resistanceOutcomes`, but the LLM capability list excludes that field. The reported spell mixes instant Feuer damage (with damage-type Nachbrennen) and a separate Wahrnehmung/Wachsamkeit resistance with success/failure modifiers.

## Goals / Non-Goals

**Goals:** Resolve names against selected packs, validate pair membership, preserve separate rule clauses, and generate only outcomes representable by the current runtime.

**Non-Goals:** Invent a PA-to-VT alias, add new combat targets, repair arbitrary historical Items, or accept model output without GM review.

## Decisions

1. Build a compact skill/talent catalog from the configured pack indexes in the Item sheet and pass it to a shared pure prompt/validator helper. The catalog records each talent's `system.fertigkeit`; it is not inferred from Actor purchases. Reuse the resistance patterns from `codify-pre-effect-authoring-knowledge` and supply the current `Wahrnehmung`/`Wachsamkeit` relationship dynamically. Alternatives of string heuristics or every pack's full documents are less reliable or unnecessarily expensive.
2. Validate the pair against the same snapshot before review; unresolved or mismatched names reject the unsafe automatic field and provide a German explanation. The existing Item stays unchanged. Check current `CompendiumCollection.getIndex` fields and Foundry `ClientSettings.get` usage at implementation time.
3. Extend the proposal whitelist with the existing `resistanceOutcomes` structure, but require each enabled branch to contain a supported effect and a meaningful duration. Attach `avoidTest` only to that outcome-bearing Pre-Effect. Keep unconditional damage in a separate instant Pre-Effect; Feuer already owns Nachbrennen. A dangling resistance or unsupported `PA` branch is classified manual, with a visible remainder in the review. Do not silently substitute `VT` for `PA`.
4. Preserve whole-field preview, opt-in replacement, stale-Item protection, and cancellation. The review should identify each source clause and whether it becomes damage, a resistance outcome, or a manual remainder.

## API Surface

- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): read configured source and update the selected Item only through the existing `Item.update` path.
- [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html): existing render/actions; no new base override expected.
- [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html): index entries with `type` and `system.fertigkeit` for configured packs.
- [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html): read configured pack IDs.
- Hooks: none.
- `foundry.utils.*`: use existing `deepClone` for review snapshots if needed; check the [community API guide](https://foundryvtt.wiki/en/development/api) before introducing data helpers.

## Risks / Trade-offs

- A pack can be missing or reconfigured between proposal and acceptance → fail closed and require regeneration on changed catalog context.
- LLM text may be mechanically ambiguous → keep unsupported clauses manual in a bounded partial review; never create a no-op resistance card.
- A valid pair can be absent from selected packs → show the unavailable-name reason and permit the GM to configure the pack or author manually.

## Testing Strategy

Use pure function tests in `scripts/effects/utils/_spec/llm-prompt-builder.spec.js` and `llm-pre-effect-proposal.spec.js`, plus sheet tests with boundary mocks for pack index retrieval. Extend E2E-059 to verify the GM review and accepted Item; E2E-027/026 cover editor rendering and owner-side resistance. Preserve existing no-resistance and ballistic test assertions.

## Migration Plan

No data migration. Rollback removes generator support; previously accepted Pre-Effects use the existing runtime schema.

## Open Questions

No implementation blocker. The exact semantics of `PA` require a separate rules decision before that branch can be automated.
