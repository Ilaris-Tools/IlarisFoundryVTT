## Why

Tlalucs has both Miasmasphaero and Miasmafaxius in source data, but no exclusive group. The casting dialog therefore permits a rules-invalid combination and presents the forms as cramped inline checkboxes.

## What Changes

- Put the two Tlalucs forms in one exclusive group in compendium source data.
- Present forms in a dedicated collapsible row above maneuvers with readable names, descriptions and the selected effective profile.
- Retain the existing structured-form resolver and reject an invalid dual selection even when supplied programmatically.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `structured-spell-modifications`: source exclusivity and clear cast-dialog presentation.

## Impact

Tlalucs `_source` JSON, form resolver, supernatural cast dialog template/CSS. Foundry [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html); no new Hook or utility planned. Packing the compendium is required.

## Testing Impact

Unit: both IDs selected returns exclusivity error, each alone remains valid. Extend E2E-037 to select both in UI and verify the layout. GM/player test-world copy and pack refresh required.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: specified in What Changes and refined in design.md. Note: this is author self-review; implementation still needs focused runtime verification.
