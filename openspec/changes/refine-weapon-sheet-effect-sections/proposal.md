## Why

Melee and ranged weapon sheets can show `Aktive Verzauberungen` twice, leave properties empty without explanation, and expose a migration tool without context. [Review J1–J4](../../../docs/develop/ui-review/index.md) records these issues; no dedicated HTML mockup exists.

## What Changes

- Modify both weapon templates to present one unified active-enchantments section for legacy and Item-owned effects without dropping either source.
- Show a useful empty state for weapon properties; label/explain the migration action as an exceptional data operation and restrict its availability appropriately to authorized users.
- Preserve enchantment data, damage routing, existing property actions and colors.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weapon-enchantments`: Add a unified enchantment section requirement.
- `weapons`: Add properties empty-state and migration-control requirements.

## Impact

`scripts/waffe/templates/nahkampfwaffe.hbs`, `fernkampfwaffe.hbs`, `scripts/items/templates/partials/item-effect-applications.hbs` and weapon sheet context/actions. Foundry API: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). No new Hook or required utility.

## Testing Impact

Unit: add/extend weapon sheet context tests for zero/legacy/Item-owned/both enchantments and migration visibility. E2E: extend `e2e-049-weapon-enchantments` to see one heading with both effect sources and verify existing action still works; add empty-property state. One GM and editable melee/ranged weapon Items in `ilaris-e2e-world-v14363-r1`; no extra players. Reuse weapon fixture.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Sheet presentation and migration-action affordance; no weapon effect model changes.
- **Affected requirements:** Adds UI requirements to `weapon-enchantments` and `weapons`.
- **API evidence:** Both templates and partial inspected; apply verifies v14 Item/ActiveEffect APIs and community helpers.
- **Testing impact:** Check legacy and Item-owned visibility together, with action regression.
- **Migration/rollback:** The UI may explain/restrict the existing migration command; it does not run a migration automatically. Revert templates/context together.
- **UI ordering:** One enchantment section after weapon properties; migration control remains beside properties with a clear warning. Review section J is the acceptance reference; J2 color work is excluded.
