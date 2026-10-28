## Why

Bannschwert works at runtime but its Item-target Pre-Effect is rendered as “Noch keine Wirkung” in the spell editor. A user cannot see or edit that the selected weapon becomes magical.

## What Changes

- Render the selected Item target types, item-path changes, and `MAGISCH` damage-type override as editable controls and a concise Pre-Effect summary.
- Show the effective enchantment and source on the affected weapon sheet, using existing Item Active Effects and configurable damage types.
- Preserve existing source documents and actor-owned enchantments without silently rewriting their values.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `item-target-pre-effects`: visible authoring of Item-target changes.
- `weapon-enchantments`: weapon-sheet presentation of effective enchantment.

## Impact

Pre-Effect Item sheet, weapon sheet, item-target schema and display context. Foundry [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); no new Hook planned; inspect `foundry.utils.getProperty`/`setProperty` before any path helper.

## Testing Impact

Unit: summarize and validate an Item-target damage-type override. Extend E2E-049 to assert Bannschwert authoring and weapon display alongside its existing combat assertion. GM authoring and player visibility in the same test world.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: specified in What Changes and refined in design.md. Note: this is author self-review; implementation still needs focused runtime verification.
