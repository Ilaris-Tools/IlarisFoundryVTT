## Why

Ignifaxius produces a rejected LLM proposal because the prompt permits a disabled `avoidTest` object while the validator accepts only enabled ones. The generator action also appears inside the Automation subsection although it proposes the whole spell configuration.

## What Changes

- Require omission of `avoidTest` when no independent resistance exists; keep it enabled only when rules explicitly grant one.
- Include configured elemental damage-type side effects and the existing ballistic profile in prompt context, with correct limits on what the generator can author.
- Move the generator action after standard spell fields and before the Automation section, with a clear whole-spell label.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm-pre-effect-generation`: prompt contract, validation, and generator placement.

## Impact

`scripts/effects/utils/llm-prompt-builder.js`, `llm-pre-effect-proposal.js`, supernatural Item sheet/templates. Foundry [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html); no Hooks or new `foundry.utils.*` helper planned.

## Testing Impact

Unit: prompt omission/acceptance and Ignifaxius classification. Existing E2E-059 review fixture remains; add a browser case for placement and disabled-test response. World `ilaris-e2e-world-v14363-r1`, GM for generator, player negative permission case.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: specified in What Changes and refined in design.md. Note: this is author self-review; implementation still needs focused runtime verification.
