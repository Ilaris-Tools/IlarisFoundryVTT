## Context

The runtime supports `itemTarget`, but the Pre-Effect card and summary omit it. System Bannschwert consequently displays “Noch keine Wirkung” while changing a weapon to MAGISCH.

## Decisions

1. Extend the existing Pre-Effect card with supported Item target types and bounded Item changes; use configured damage-type options for `system.schadenstyp`.
2. Summarize Actor and Item payloads together. Show effective damage type and enchantment source on the weapon sheet through existing Item Active Effects. Each enchantment row gets a short tooltip derived from its supported changes; Bannschwert says it changes the weapon's damage type to MAGISCH. A tooltip never claims an effect that is not present in the Item Active Effect.
3. Preserve existing item-target JSON and active enchantments without a bulk migration.

## API Surface

Use Foundry v14 [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html). No Hook changes. Verify `foundry.utils.getProperty` and [community helper guidance](https://foundryvtt.wiki/en/development/api) before any path helper.

## UI Acceptance Contract

Spell sheet: the Pre-Effect card shows target item types, changes and a readable summary together. Weapon sheet: the existing enchantment row shows source and effective value; its tooltip explains the concrete transformation in German. The tooltip must remain readable within the sheet and must not hide the base damage type. Inspect the rendered sheet in its existing theme.

## Risks and Rollback

Reject unsupported Item paths; never label source data as an effective value. Revert UI/code to roll back; existing documents remain valid.

## Testing Strategy

Unit tests verify item-target summary, editing validation and tooltip text derived from active changes. Extend E2E-049 to assert Bannschwert editor controls, selected weapon, effective MAGISCH, the enchantment tooltip and restoration after expiry.
