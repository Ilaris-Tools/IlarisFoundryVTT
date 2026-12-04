## Why

The zone editor displays mutually exclusive fields at once and hides important explanation in an HTML tooltip. [Review C1–C7](../../../docs/develop/ui-review/index.md), [mockup 03](../../../docs/develop/ui-review/mockups/03-zone-editor.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#3--zonen-editor) specify the contextual form.

## What Changes

- Modify the current zone profile form so shape, lifecycle, duration source and movement-resistance controls reveal only applicable fields.
- Use one label/control pair per row, correct German labels (`Länge`, `auslösen`), supply a meaningful difficulty default, and show explanations as visible hints.
- Keep existing zone data and runtime behavior. Reuse pre-effect form conventions; no color or compendium changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-zone-lifecycle`: Add zone-profile authoring presentation and conditional-control requirements.

## Impact

`scripts/items/templates/partials/zone-editor.hbs`, `scripts/items/sheets/pre-effect-item.js`, `scripts/items/styles/pre-effects.css`, and current zone defaults. Foundry API: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html). No Hook; inspect `foundry.utils.*` only for existing form-object conversion.

## Testing Impact

Unit: test context flags/default difficulty and preserved zone value serialization. E2E: extend `e2e-038-spell-zone-lifecycle` or `e2e-027` to switch shape/lifecycle/duration source, save and reopen; keep `e2e-047` and `e2e-048` regression checks. One GM with an editable zoned spell Item in `ilaris-e2e-world-v14363-r1`; no other players. Reuse current item-sheet opening helpers.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Conditional editor UI; zone placement and tick logic stay intact.
- **Affected requirements:** Adds an authoring UI requirement to `spell-zone-lifecycle`.
- **API evidence:** Existing Item sheet and zone fields inspected; apply verifies v14 document/render API and wiki helpers.
- **Testing impact:** Persistence and toggling are tested; existing zone runtime scenarios are preserved.
- **Migration/rollback:** No migration; do not erase hidden values. Revert presentation/context together.
- **UI ordering:** Shape and lifecycle before their dependent settings. An unset zone remains represented by the existing add-automation affordance, consistent with the review's open option.
