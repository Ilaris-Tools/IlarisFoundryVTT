## Why

Pre-Effect item sheets expose raw keys, oversized inputs, ambiguous controls and mixed duration language. The [UI review A1–A17](../../../docs/develop/ui-review/index.md), [mockup 01](../../../docs/develop/ui-review/mockups/01-pre-effect-authoring.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#1--pre-effect-authoring) establish a clearer authoring hierarchy.

## What Changes

- Modify the existing editor presentation: one titled card per Pre-Effect with human-readable summary chips and grouped trigger/duration, effects and Ilaris modifier controls.
- Put technical paths, operations, priorities and IDs in a collapsed `Erweitert` area. Keep the current add/remove/save behavior and persisted data.
- Make delete and other icon actions labeled buttons with tooltips; place delete outside card `<summary>`. Use bounded label/control rows, `Initiativephasen` and configured damage-type display names.
- Correct misleading instant wording and one-option controls, and give nested modifier actions distinct targets. No compendium or color changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pre-effect-item-sheet-base`: Add the authoring presentation and action contract.

## Impact

Likely files: `scripts/items/templates/pre-effects.hbs`, its `partials/`, `scripts/items/styles/pre-effects.css`, `scripts/items/sheets/pre-effect-item.js` and summary/context helpers. Foundry API touched: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). No new Hook; review `foundry.utils.*` only if context shaping needs a helper.

## Testing Impact

Unit: cover displayed summaries, damage labels and distinct action routing, retaining existing sheet-data assertions in `scripts/items/sheets/_spec/pre-effect-item.spec.js`. E2E: extend `e2e-027-pre-effect-sheet-config` for card structure, conditional technical fields, add/delete and persistence; keep `e2e-044` regression coverage. One GM in `ilaris-e2e-world-v14363-r1` with an editable supernatural Item; no extra players. Share a card-locator helper only if repeated across cases.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Editor presentation and controls; no schema or runtime effect changes. A3/A8–A10 belong to the dependent spell-form/zone proposals.
- **Affected requirements:** Adds authoring UI scenarios to `pre-effect-item-sheet-base`; existing persistence and effect semantics remain.
- **API evidence:** Existing AppV2 Item sheet and document paths were inspected; apply must verify exact v14 actions/render signatures in the official pages linked above and check the community wiki for helpers.
- **Testing impact:** Existing behavioral E2E remains; new assertions observe a saved configuration, not only markup.
- **Migration/rollback:** No migration; revert template, context and style changes together.
- **UI ordering:** Card title and summary precede grouped controls, then collapsed advanced fields. Retain the current `<details>` card to limit changes; mockup structure and German labels are acceptance references, not CSS.
