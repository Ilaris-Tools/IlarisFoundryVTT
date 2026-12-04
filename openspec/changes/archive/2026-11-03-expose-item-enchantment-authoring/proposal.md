## Why

Bannschwert works at runtime but its Item-target Pre-Effect is rendered as “Noch keine Wirkung” in the spell editor. A user cannot see or edit that the selected weapon becomes magical.

## What Changes

- Render the selected Item target types, item-path changes, and `MAGISCH` damage-type override as editable controls and a concise Pre-Effect summary.
- Show the effective enchantment and source on the affected weapon sheet. Each displayed weapon enchantment also gets a concise tooltip explaining its actual effect, for example that Bannschwert makes the weapon's damage type magical.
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

Unit: summarize and validate an Item-target damage-type override and its plain-language enchantment tooltip. Extend E2E-049 to assert Bannschwert authoring, weapon display and tooltip alongside its existing combat assertion. GM authoring and player visibility in the same test world.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope includes both spell authoring and readable weapon-enchantment feedback; affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact includes the tooltip. Migration/rollback: preserve existing documents and restore test-world fixtures after E2E; reverting code restores the prior behavior. UI ordering: tooltip belongs to each enchantment row on the weapon sheet, beside the source and effective value; detailed ordering is in design.md. Note: this is author self-review; implementation still needs focused runtime verification.
