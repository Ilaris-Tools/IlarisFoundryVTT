## Why

The spell generator can misclassify `Wahrnehmung (Wachsamkeit)` as an unavailable skill because its prompt lacks the configured skill–talent catalog. It can also attach a resistance test to a damage-only Pre-Effect while omitting the rule's success and failure effects. The GM review must expose these gaps before any Item is changed.

## What Changes

- Modify existing generator behavior to supply configured skill–talent relationships, validate both names and their association, and show a reviewable warning for unresolved terms.
- Extend the supported proposal contract to the existing `resistanceOutcomes` model for bounded success/failure effects. A resistance test must remain attached to its own meaningful outcome; direct damage and its damage-type side effect stay separate.
- Preserve unsupported consequences as explicit manual rules. In the reported sample, `+2 AT` can be proposed only if its target and duration are known; `-4 PA` must not silently become `VT` without an established Ilaris mapping. Ambiguous outcomes remain uncommitted.
- Keep selective GM acceptance and existing Item data protection. This modifies generator behavior; no released data migration or breaking change is expected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm-pre-effect-generation`: Ground resistance choices in configured rules data and support only validated, meaningful outcome branches.
- `supernatural-pre-effects`: Keep generated resistance branches aligned with the existing Pre-Effect outcome semantics.

## Impact

- Generator prompt, validation, review, and supernatural Item sheet; configured `fertigkeitenPacks` and `talentePacks`. Consume the shared resistance patterns from `codify-pre-effect-authoring-knowledge`; no compendium data change is planned.
- Foundry API: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), and [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Hooks: none. Utilities: `foundry.utils.deepClone` if the existing review flow needs copies; no new helper assumed.

## Testing Impact

- Unit: extend prompt and proposal tests with a real Wahrnehmung/Wachsamkeit catalog, wrong pairing, unavailable catalog, malformed outcomes, orphan resistance, and the reported mixed damage/resistance example. Keep existing Ignifaxius and ballistic regressions.
- E2E: extend E2E-059 with stubbed model output, visible GM review, selective acceptance, save/reopen, and unavailable-name warning; extend E2E-027/026 only where the accepted result needs UI or target-owner resistance verification.
- Environment: isolated `ilaris-e2e-world-v14363-r1` baseline, GM authoring and target player for the resistance flow. Reuse existing E2E fixture helpers; promote catalog setup to `e2e/shared` only if repeated.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is limited to B09; no new general combat rule is implied. The affected `llm-pre-effect-generation` and `supernatural-pre-effects` requirements are named. Foundry Item, ItemSheetV2, CompendiumCollection, and ClientSettings APIs are identified above; signatures and index fields must be verified during apply. Tests cover the exact observed failure and preservation of existing data. No migration is needed; canceling the review leaves the Item unchanged. UI order keeps the existing proposal button and review placement. The `PA` terminology requires explicit rules mapping before that branch can be automated; the proposal therefore requires a manual warning instead of guessing.
