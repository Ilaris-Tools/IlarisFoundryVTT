## Why

Structured spell groups and forms currently make authors read index numbers and technical IDs while the cost field lacks a label. [Review B1–B6](../../../docs/develop/ui-review/index.md), [mockup 02](../../../docs/develop/ui-review/mockups/02-spell-forms.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#2--strukturierte-zaubermodifikationen) define a legible editor.

## What Changes

- Modify existing group/form cards to identify entries by `Bezeichnung` or name, give `profile.cost.value` its own label, and choose a group by display name from existing groups.
- Place IDs in collapsed `Erweitert`; label reorder/delete icon buttons with tooltips near their affected card; correct German umlauts.
- Reuse the form-row and icon-button conventions from `redesign-pre-effect-authoring`. Persist the same structured spell data and preserve ordering operations. No color changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `structured-spell-modifications`: Add authoring UI requirements for group and form configuration.

## Impact

`scripts/items/templates/pre-effects.hbs`, related context/actions in `scripts/items/sheets/pre-effect-item.js`, and `scripts/items/styles/pre-effects.css`. Foundry API: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). No new Hook or required `foundry.utils.*` helper.

## Testing Impact

Unit: extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` for display-name options and retained group IDs. E2E: extend `e2e-027-pre-effect-sheet-config` or its structured-form case to select/reorder/save/reopen a form and verify the saved group key and cost. One GM, editable supernatural Item in `ilaris-e2e-world-v14363-r1`; no other players. Reuse the item-sheet fixture rather than duplicate setup.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Form editing only; depends on the shared authoring presentation change and does not alter spell resolution.
- **Affected requirements:** One UI requirement added to `structured-spell-modifications`.
- **API evidence:** Existing ItemSheetV2 flow is the surface; apply verifies v14 API links and community helper availability.
- **Testing impact:** Tests must preserve actual serialized IDs and ordering, not simply new labels.
- **Migration/rollback:** No stored-data migration; old data remains readable. Revert template/context changes together.
- **UI ordering:** Card name precedes semantic profile controls; technical IDs are last under `Erweitert`. Group/form nesting may follow the existing structure as allowed by mockup 02.
