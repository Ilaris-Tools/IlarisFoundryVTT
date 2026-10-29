## Why

The generator recognizes ballistic spells and “Gezielter Strahl” but currently marks both manual because its validated update contract cannot write the relevant fields. Recognition should produce a reviewable, usable Item configuration when the beta already supports the rule.

## What Changes

- **Adds capability:** Permit a validated, opt-in update of a spell's top-level `ballistic` flag.
- **Adds capability:** Generate structured spell modifications for supported attack penalties and target-zone choices, including “Gezielter Strahl,” without inventing effects or silently replacing existing forms.
- Keep unsupported flight, cover, or target-zone consequences explicitly manual, and distinguish recognized rules from actually written fields in the review UI.
- Retain field-by-field acceptance, stale-source detection, and no-op rejection. Do not let model output write arbitrary Item paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm-pre-effect-generation`: Validated ballistic and structured-form proposals plus accurate review wording.
- `structured-spell-modifications`: Generated supported form profile and selection semantics.

## Impact

The generator capability schema, prompt, parser, review/accept flow, spell-form model and Item sheet change. Foundry APIs touched: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Hook events: none added or changed. Reuse `Item.update` and `foundry.utils.deepClone` for selective, validated changes; no new persistence channel.

## Testing Impact

Unit scenarios: valid ballistic/form proposal, malformed profile rejection, duplicate form IDs, existing-form conflict, stale Item, and unsupported rule remaining manual. Update LLM prompt/parser tests and keep the prior `avoidTest` contract coverage. E2E: extend `e2e-059` with stubbed Ignifaxius proposal, review/accept/reopen, and test the resulting form in `e2e-042` where useful. World: `ilaris-e2e-world-v14363-r1`, GM authoring plus player cast; promote repeated proposal helpers to `e2e/shared` only if reused.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is B09's actionable ballistic and aimed-strike generation, including the runtime form behavior needed to make the generated data useful. The two delta specs cover proposal safety and spell-form execution. Foundry Item/ItemSheet API evidence is linked; no Hooks are introduced. Parser, merge, and E2E cast assertions are required. Existing Items are not migrated; selective acceptance and Item backup provide rollback. UI ordering is generator review first, field-by-field selection second, then cast-form controls. The aimed-hit-zone field name is a design choice to verify against current form normalization during apply; a separate reviewer should inspect the security boundary.
